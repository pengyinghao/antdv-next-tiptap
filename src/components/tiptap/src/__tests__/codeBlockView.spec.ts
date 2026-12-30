import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import CodeBlockView from '../commands/codeBlockView.vue'
import { codeBlockPlugin, lowlight } from '../extensions/codeBlock'
import { nodeViewProps, nodeViewProvide } from './nodeViewTestUtils'

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
})

const createCodeEditor = (
    content = '<pre><code class="language-javascript">const x = 1</code></pre>'
) => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [Document, Paragraph, Text, ...codeBlockPlugin.extensions],
        content
    })
    editors.push(editor)
    let pos = -1
    editor.state.doc.descendants((node, p) => {
        if (node.type.name === 'codeBlock') pos = p
    })
    return { editor, pos }
}

describe('代码块语言下拉、复制与 Tab 缩进（UX-07）', () => {
    it('[UX-07] 语言下拉包含 lowlight 已注册语言与 plaintext，切换语言调用 updateAttributes', () => {
        const { editor, pos } = createCodeEditor()
        const updateAttributes = vi.fn<(attrs: Record<string, unknown>) => void>()
        const wrapper = mount(CodeBlockView, {
            props: { ...nodeViewProps(editor, pos), updateAttributes },
            global: { provide: nodeViewProvide() }
        })

        const select = wrapper.findComponent({ name: 'ASelect' })
        const options = select.props('options') as Array<{ value: string }>
        const values = options.map((o) => o.value)
        expect(values).toContain('plaintext')
        for (const lang of lowlight.listLanguages()) {
            expect(values).toContain(lang)
        }

        const state = (
            wrapper.vm.$ as unknown as {
                setupState: { handleLanguageChange: (lang: string) => void }
            }
        ).setupState
        state.handleLanguageChange('typescript')
        expect(updateAttributes).toHaveBeenCalledWith({ language: 'typescript' })
        state.handleLanguageChange('plaintext')
        expect(updateAttributes).toHaveBeenLastCalledWith({ language: null })

        wrapper.unmount()
    })

    it('[UX-07] 点击复制代码按钮写入剪贴板并切换为已复制状态', async () => {
        const writeText = vi.fn<(text: string) => Promise<void>>(async () => {})
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText }
        })

        const { editor, pos } = createCodeEditor()
        const wrapper = mount(CodeBlockView, {
            props: nodeViewProps(editor, pos),
            global: { provide: nodeViewProvide() }
        })

        await wrapper.find('.code-block-view__copy').trigger('click')
        await Promise.resolve()

        expect(writeText).toHaveBeenCalledWith('const x = 1')
        expect(wrapper.find('.code-block-view__copy').text()).toBe('已复制')

        wrapper.unmount()
    })

    it('[UX-07] 代码块内 Tab / Shift-Tab 正确增删缩进', () => {
        const { editor } = createCodeEditor('<pre><code>line</code></pre>')
        editor.commands.setTextSelection(1)

        const tabEvent = new KeyboardEvent('keydown', {
            key: 'Tab',
            bubbles: true,
            cancelable: true
        })
        editor.view.someProp('handleKeyDown', (handler) => handler(editor.view, tabEvent))
        expect(editor.getText()).toBe('  line')

        const shiftTabEvent = new KeyboardEvent('keydown', {
            key: 'Tab',
            shiftKey: true,
            bubbles: true,
            cancelable: true
        })
        editor.view.someProp('handleKeyDown', (handler) => handler(editor.view, shiftTabEvent))
        expect(editor.getText()).toBe('line')
    })
})
