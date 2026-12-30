import Document from '@tiptap/extension-document'
import Heading from '@tiptap/extension-heading'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { afterEach, describe, expect, it } from 'vitest'

import { bulletListPlugin } from '../extensions/bulletList'
import { indentPlugin } from '../extensions/indent'
import { subscriptPlugin } from '../extensions/subscript'
import { superscriptPlugin } from '../extensions/superscript'

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

const createEditor = (content: string) => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [
            Document,
            Paragraph,
            Heading,
            Text,
            ...bulletListPlugin.extensions,
            ...superscriptPlugin.extensions,
            ...subscriptPlugin.extensions,
            ...indentPlugin.extensions
        ],
        content
    })
    editors.push(editor)
    return editor
}

describe('上下标与段落缩进 / 减少缩进（UX-13）', () => {
    it('[UX-13] 上下标支持往返解析且相互排斥', () => {
        const editor = createEditor('<p>H2O</p>')
        editor.commands.setTextSelection({ from: 2, to: 3 })

        editor.commands.setSubscript()
        expect(editor.getHTML()).toContain('<sub>2</sub>')

        editor.commands.setSuperscript()
        expect(editor.getHTML()).toContain('<sup>2</sup>')
        expect(editor.getHTML()).not.toContain('<sub>')

        editor.commands.toggleSuperscript()
        expect(editor.getHTML()).not.toContain('<sup>')
    })

    it('[UX-13] 段落/标题缩进在 0..8 边界内更新 data-indent 与 padding-left', () => {
        const editor = createEditor('<p>indent me</p>')
        editor.commands.setTextSelection(2)

        editor.commands.indent()
        expect(editor.getHTML()).toContain('data-indent="1"')
        expect(editor.getHTML()).toContain('padding-left: 2em')

        for (let i = 0; i < 12; i++) editor.commands.indent()
        expect(editor.getHTML()).toContain('data-indent="8"')

        for (let i = 0; i < 12; i++) editor.commands.outdent()
        expect(editor.getHTML()).not.toContain('data-indent')
    })
})
