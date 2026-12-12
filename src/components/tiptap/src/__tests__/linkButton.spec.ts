import type { Extensions } from '@tiptap/core'

import Document from '@tiptap/extension-document'
import Link from '@tiptap/extension-link'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import LinkButton from '../commands/linkButton.vue'

interface LinkButtonSetupState {
    formData: { href: string; openInNewTab: boolean }
    handleConfirm: () => Promise<void>
}

const editors: Editor[] = []

const createEditor = (extensions: Extensions) => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({ element, extensions, content: '<p>hello</p>' })
    editors.push(editor)
    return editor
}

/** 直接拿 script setup 的内部状态，避免为了点一次确认去驱动 a-modal / a-form */
const mountLinkButton = (editor: Editor) => {
    const wrapper = mount(LinkButton, { props: { editor } })
    const setupState = (wrapper.vm.$ as unknown as { setupState: LinkButtonSetupState }).setupState
    return { wrapper, setupState }
}

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('linkButton（P0-03）', () => {
    it('[P0-03] 编辑器禁用 color / underline 插件时插入链接不抛错', async () => {
        // 只有 Document / Paragraph / Text / Link，没有 underline、也没有 color
        const editor = createEditor([Document, Paragraph, Text, Link])
        editor.commands.selectAll()
        expect(editor.can().setColor).toBeUndefined()
        expect(editor.can().setUnderline).toBeUndefined()

        const { wrapper, setupState } = mountLinkButton(editor)
        setupState.formData.href = 'https://example.com'
        setupState.formData.openInNewTab = true

        await expect(setupState.handleConfirm()).resolves.toBeUndefined()
        expect(editor.getHTML()).toContain('href="https://example.com"')
        expect(editor.getHTML()).toContain('target="_blank"')

        wrapper.unmount()
    })

    it('[P0-03] 插入链接不会隐式写入下划线与文字颜色，样式交给 CSS', async () => {
        const editor = createEditor([Document, Paragraph, Text, Link])
        editor.commands.selectAll()
        const { wrapper, setupState } = mountLinkButton(editor)
        setupState.formData.href = 'https://example.com'

        await setupState.handleConfirm()

        const html = editor.getHTML()
        expect(html).not.toContain('text-decoration')
        expect(html).not.toContain('color:')

        wrapper.unmount()
    })
})
