import Bold from '@tiptap/extension-bold'
import Code from '@tiptap/extension-code'
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import TextBubbleMenu from '../commands/textBubbleMenu.vue'
import { LinkExtension } from '../extensions/link'
import { cleanupPrint, printEditor, printPlugin } from '../extensions/print'

const editors: Editor[] = []

afterEach(() => {
    cleanupPrint()
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('浮动菜单扩展配置与打印颜色保留（UX-09）', () => {
    it('[UX-09] TextBubbleMenu 默认含行内代码/链接/清除格式，传数组时按顺序过滤', () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, Bold, Code, LinkExtension],
            content: '<p>hello</p>'
        })
        editors.push(editor)

        const full = mount(TextBubbleMenu, { props: { editor } })
        expect(full.find('button[aria-label="行内代码"]').exists()).toBe(true)
        expect(full.find('button[aria-label="链接"]').exists()).toBe(true)
        expect(full.find('button[aria-label="清除格式"]').exists()).toBe(true)
        full.unmount()

        const custom = mount(TextBubbleMenu, {
            props: { editor, items: ['code', 'bold'] }
        })
        const labels = custom.findAll('button.bubble-btn').map((b) => b.attributes('aria-label'))
        expect(labels).toEqual(['行内代码', '加粗'])
        custom.unmount()
    })

    it('[UX-09] printEditor preserveColors=true 时不强制黑字覆盖，默认模式保留黑字规则', async () => {
        vi.spyOn(window, 'print').mockImplementation(() => {})
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, ...printPlugin.extensions],
            content: '<p>color text</p>'
        })
        editors.push(editor)

        await printEditor(editor, { preserveColors: true })
        const preservedCss = document.getElementById('antdv-tiptap-print-style')?.textContent ?? ''
        expect(preservedCss).not.toContain('color: #000 !important')
        expect(preservedCss).toContain('print-color-adjust: exact')

        await printEditor(editor, { preserveColors: false })
        const defaultCss = document.getElementById('antdv-tiptap-print-style')?.textContent ?? ''
        expect(defaultCss).toContain('color: #000 !important')
    })
})
