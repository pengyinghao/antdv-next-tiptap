import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount, type VueWrapper } from '@vue/test-utils'
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import TableToolbar from '../commands/tableToolbar.vue'
import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
        // @tiptap/vue-3 的 editor.state 是双 rAF 防抖的，等它刷一次
        await new Promise((resolve) =>
            typeof requestAnimationFrame === 'function'
                ? requestAnimationFrame(() => resolve(null))
                : setTimeout(resolve, 16)
        )
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('工具栏无障碍（P1-11）', () => {
    it('[P1-11] 工具栏容器有 role="toolbar" 与 aria-label', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()

        const toolbar = wrapper.find('.editor-toolbar')
        expect(toolbar.attributes('role')).toBe('toolbar')
        expect(toolbar.attributes('aria-label')).toBe('编辑器工具栏')

        wrapper.unmount()
    })

    it('[P1-11] 工具栏项是真实 button，带 aria-label，toggle 项带 aria-pressed', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()

        const bold = wrapper.find('button[aria-label="加粗"]')
        expect(bold.exists()).toBe(true)
        expect(bold.attributes('type')).toBe('button')
        expect(bold.attributes('aria-pressed')).toBe('false')

        // 下拉型按钮声明 aria-haspopup / aria-expanded
        const image = wrapper.find('button[aria-label="插入图片"]')
        expect(image.attributes('aria-haspopup')).toBe('menu')
        expect(image.attributes('aria-expanded')).toBe('false')

        wrapper.unmount()
    })

    it('[P1-11] 回车键可以触发工具栏命令', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()
        const editor = getEditor(wrapper)
        editor.commands.selectAll()

        const bold = wrapper.find('button[aria-label="加粗"]')
        await bold.trigger('keydown', { key: 'Enter' })
        await flush()

        expect(editor.isActive('bold')).toBe(true)
        expect(wrapper.find('button[aria-label="加粗"]').attributes('aria-pressed')).toBe('true')

        wrapper.unmount()
    })

    it('[P1-11] 不可用的表格操作按钮带 aria-disabled 且是原生 disabled', async () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, Table, TableRow, TableHeader, TableCell],
            content: '<p>hi</p>'
        })
        editors.push(editor)

        const wrapper = mount(TableToolbar, { props: { editor } })
        await flush()

        const merge = wrapper.find('button[aria-label="合并单元格"]')
        expect(merge.exists()).toBe(true)
        expect(merge.attributes('aria-disabled')).toBe('true')
        expect(merge.attributes('disabled')).toBeDefined()

        wrapper.unmount()
    })

    it('[P1-11] 图片/视频编辑浮层按钮是真实 button 且带 aria-label', () => {
        // 浮层内容由 tippy 懒挂载，jsdom 里不稳定；这里校验源码里确实是可访问的 button
        const imageSource = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/commands/imageView.vue'),
            'utf8'
        )
        const videoSource = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/commands/videoView.vue'),
            'utf8'
        )

        for (const source of [imageSource, videoSource]) {
            expect(source).toContain('<button')
            expect(source).toContain('type="button"')
            expect(source).toContain(':aria-label="t(\'edit\')"')
            expect(source).toContain(':aria-label="t(\'delete\')"')
            expect(source).toContain('@keydown.enter.prevent')
            expect(source).toContain('@keydown.space.prevent')
        }
    })
})

describe('对比度（P1-11）', () => {
    it('[P1-11] 字数统计改用 text-secondary，不再用低对比度的 tertiary', () => {
        const scss = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/tiptap.scss'),
            'utf8'
        )

        expect(scss).toContain('--tiptap-text-secondary: var(--ant-color-text-secondary)')

        const wordCountBlock = scss.slice(scss.indexOf('&-word-count'))
        expect(wordCountBlock).toContain('color: var(--tiptap-text-secondary)')
        expect(wordCountBlock).not.toContain('--ant-color-text-tertiary')
    })
})
