import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getThemeLink = () =>
    document.head.querySelector<HTMLLinkElement>('link[data-tiptap-highlight]')

afterEach(() => {
    document.documentElement.classList.remove('dark', 'unrelated')
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('多实例全屏与高亮主题隔离（B1-02 / UX-11）', () => {
    it('[B1-02] 同页多实例仅进入全屏的实例显示激活态', async () => {
        const first = mount(AEditor, { attachTo: document.body, props: { modelValue: '<p>1</p>' } })
        const second = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>2</p>' }
        })
        await flush()

        const firstRoot = first.find('.antdv-tiptap').element
        Object.defineProperty(document, 'fullscreenElement', {
            configurable: true,
            get: () => firstRoot
        })

        document.dispatchEvent(new Event('fullscreenchange'))
        await nextTick()

        expect(first.find('button[aria-label="退出全屏"]').exists()).toBe(true)
        expect(second.find('button[aria-label="全屏"]').exists()).toBe(true)

        Object.defineProperty(document, 'fullscreenElement', {
            configurable: true,
            get: () => null
        })
        document.dispatchEvent(new Event('fullscreenchange'))
        first.unmount()
        second.unmount()
    })

    it('[UX-11] requestFullscreen 不支持或 reject 时自动降级 CSS 全屏并支持 Esc 退出', async () => {
        const wrapper = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>fs</p>' }
        })
        await flush()

        const root = wrapper.find('.antdv-tiptap').element as HTMLElement
        root.requestFullscreen = () => Promise.reject(new Error('not supported'))

        await wrapper.find('button[aria-label="全屏"]').trigger('click')
        await flush()

        expect(root.classList.contains('antdv-tiptap--fullscreen')).toBe(true)
        expect(wrapper.find('button[aria-label="退出全屏"]').exists()).toBe(true)

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flush()

        expect(root.classList.contains('antdv-tiptap--fullscreen')).toBe(false)
        wrapper.unmount()
    })

    it('[B1-02] theme="dark" 时 html 增加无关 class 不会把代码高亮重置回亮色', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>code</p>', theme: 'dark' }
        })
        await flush()
        expect(getThemeLink()?.href).toContain('github-dark.css')

        document.documentElement.classList.add('unrelated')
        await flush()

        expect(getThemeLink()?.href).toContain('github-dark.css')
        wrapper.unmount()
    })
})
