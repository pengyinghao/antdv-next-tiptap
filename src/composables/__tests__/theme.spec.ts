import { mount } from '@vue/test-utils'
import { ConfigProvider, theme } from 'antdv-next'
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'

import AEditor from '@/components/tiptap/src/tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getThemeLink = () =>
    document.head.querySelector<HTMLLinkElement>('link[data-tiptap-highlight]')

const ConfigProviderHost = defineComponent({
    props: { dark: { type: Boolean, required: true } },
    setup(props) {
        return () =>
            h(
                ConfigProvider,
                {
                    theme: {
                        algorithm: props.dark ? theme.darkAlgorithm : theme.defaultAlgorithm
                    }
                },
                { default: () => h(AEditor, { modelValue: '<p>hi</p>' }) }
            )
    }
})

const mountInConfigProvider = (dark: boolean) => mount(ConfigProviderHost, { props: { dark } })

afterEach(() => {
    document.documentElement.classList.remove('dark')
    document.body.innerHTML = ''
})

describe('主题跟随（P1-09）', () => {
    it('[P1-09] 跟随 ConfigProvider 的 darkAlgorithm，打上 tiptap-dark 并切深色高亮', async () => {
        const wrapper = mountInConfigProvider(true)
        await flush()

        expect(wrapper.find('.editor').classes()).toContain('tiptap-dark')
        expect(getThemeLink()?.href).toContain('github-dark.css')

        wrapper.unmount()
    })

    it('[P1-09] ConfigProvider 默认算法时是浅色', async () => {
        const wrapper = mountInConfigProvider(false)
        await flush()

        expect(wrapper.find('.editor').classes()).not.toContain('tiptap-dark')
        expect(getThemeLink()?.href).toContain('github.css')

        wrapper.unmount()
    })

    it('[P1-09] 兼容老的 html.dark：运行时切换 class 立即生效', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()
        expect(wrapper.find('.editor').classes()).not.toContain('tiptap-dark')

        document.documentElement.classList.add('dark')
        await flush()
        expect(wrapper.find('.editor').classes()).toContain('tiptap-dark')
        expect(getThemeLink()?.href).toContain('github-dark.css')

        document.documentElement.classList.remove('dark')
        await flush()
        expect(wrapper.find('.editor').classes()).not.toContain('tiptap-dark')
        expect(getThemeLink()?.href).toContain('github.css')

        wrapper.unmount()
    })

    it('[P1-09] theme="light" 时忽略 html.dark 强制浅色', async () => {
        document.documentElement.classList.add('dark')
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>', theme: 'light' } })
        await flush()

        expect(wrapper.find('.editor').classes()).not.toContain('tiptap-dark')

        wrapper.unmount()
    })

    it('[P1-09] 宿主的 --tiptap-highlight-theme-dark 变量可以覆盖高亮主题 URL', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()

        const editorEl = wrapper.find('.editor').element as HTMLElement
        editorEl.style.setProperty(
            '--tiptap-highlight-theme-dark',
            'https://cdn.example.com/monokai.css'
        )

        document.documentElement.classList.add('dark')
        await flush()

        expect(getThemeLink()?.href).toBe('https://cdn.example.com/monokai.css')

        wrapper.unmount()
    })

    it('[P1-09] 样式里抽出 --tiptap-* 变量，不再有 html.dark 全局规则', () => {
        const scss = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/tiptap.scss'),
            'utf8'
        )

        expect(scss).toContain('--tiptap-bg:')
        expect(scss).toContain('--tiptap-highlight-theme:')
        expect(scss).toContain('--tiptap-highlight-theme-dark:')
        expect(scss).toContain('&.tiptap-dark')
        expect(scss).not.toMatch(/html\.dark\s*\{/)
    })
})
