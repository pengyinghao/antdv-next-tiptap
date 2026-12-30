import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AEditorCore } from '@/components/core'
import { boldPlugin } from '@/components/plugins'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getThemeLink = () =>
    document.head.querySelector<HTMLLinkElement>('link[data-tiptap-highlight]')

afterEach(() => {
    document.documentElement.classList.remove('dark')
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('多实例监听与按需加载优化（PF-05）', () => {
    it('[PF-05] 禁用 codeBlock 时不注入 highlight.js <link>，恢复启用后自动注入', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>no code</p>', disabledPlugins: ['codeBlock'] }
        })
        await flush()
        expect(getThemeLink()).toBeNull()

        await wrapper.setProps({ disabledPlugins: [] })
        await flush()
        expect(getThemeLink()).not.toBeNull()

        wrapper.unmount()
    })

    it('[PF-05] 多个编辑器实例共享同一个 html.dark MutationObserver，全部卸载后断开', async () => {
        let htmlClassObserved = 0
        let htmlClassDisconnected = 0
        const OrigObserver = globalThis.MutationObserver
        class SpyObserver extends OrigObserver {
            private isHtmlClass = false
            override observe(target: Node, options?: MutationObserverInit): void {
                if (
                    target === document.documentElement &&
                    options?.attributeFilter?.includes('class')
                ) {
                    this.isHtmlClass = true
                    htmlClassObserved += 1
                }
                super.observe(target, options)
            }
            override disconnect(): void {
                if (this.isHtmlClass) htmlClassDisconnected += 1
                super.disconnect()
            }
        }
        vi.stubGlobal('MutationObserver', SpyObserver)

        const a = mount(AEditor, {
            props: { modelValue: '<p>1</p>', disabledPlugins: ['codeBlock'] }
        })
        const b = mount(AEditor, {
            props: { modelValue: '<p>2</p>', disabledPlugins: ['codeBlock'] }
        })
        const c = mount(AEditor, {
            props: { modelValue: '<p>3</p>', disabledPlugins: ['codeBlock'] }
        })
        await flush()

        // 仅计数 html.class 的观察器（不含 ProseMirror 自身的 DOM observer）
        // useThemeMode 单例 1 个 + useHighlighter 单例 1 个（均不随实例数线性增长）
        expect(htmlClassObserved).toBeLessThanOrEqual(2)
        const observedBeforeUnmount = htmlClassObserved

        a.unmount()
        b.unmount()
        expect(htmlClassDisconnected).toBe(0)

        c.unmount()
        expect(htmlClassDisconnected).toBe(observedBeforeUnmount)

        vi.unstubAllGlobals()
    })

    it('[PF-05] AEditorCore 可独立挂载并按需注入单个插件', async () => {
        const wrapper = mount(AEditorCore, {
            props: { modelValue: '<p>lite</p>', plugins: [boldPlugin] }
        })
        await flush()

        expect(wrapper.find('button[aria-label="加粗"]').exists()).toBe(true)
        expect(wrapper.find('button[aria-label="插入表格"]').exists()).toBe(false)

        wrapper.unmount()
    })
})
