import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

import { useHighlighter } from '../useHighlight'

const HighlighterHost = defineComponent({
    setup() {
        useHighlighter()
        return () => h('div', 'highlighter-host')
    }
})

const getThemeLink = () =>
    document.head.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="highlight.js"]')

describe('useHighlighter（P0-07）', () => {
    afterEach(() => {
        document.documentElement.classList.remove('dark')
        getThemeLink()?.remove()
    })

    it('[P0-07] 挂载后注入浅色样式，切换 dark 类后换成深色样式', async () => {
        expect(getThemeLink()).toBeNull()

        const wrapper = mount(HighlighterHost)
        await wrapper.vm.$nextTick()

        expect(getThemeLink()?.href).toContain('github.css')

        document.documentElement.classList.add('dark')
        // MutationObserver 回调在微任务中执行
        await new Promise((resolve) => setTimeout(resolve, 0))

        expect(getThemeLink()?.href).toContain('github-dark.css')

        wrapper.unmount()
    })
})
