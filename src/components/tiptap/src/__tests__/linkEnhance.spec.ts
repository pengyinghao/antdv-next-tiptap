import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

import LinkBubbleMenu from '../commands/linkBubbleMenu.vue'
import LinkButton from '../commands/linkButton.vue'
import { LinkExtension } from '../extensions/link'
import { editableKey } from '../injectionKeys'

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

const createLinkEditor = (content = '<p>hello</p>', editable = true) => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        editable,
        extensions: [Document, Paragraph, Text, LinkExtension],
        content
    })
    editors.push(editor)
    return editor
}

describe('链接弹窗增强与 LinkBubbleMenu（UX-06）', () => {
    it('[UX-06] 无选区打开链接弹窗支持输入链接文本并插入带 link mark 的文本', async () => {
        const editor = createLinkEditor('<p></p>')
        const wrapper = mount(LinkButton, { props: { editor } })
        const state = (
            wrapper.vm.$ as unknown as {
                setupState: {
                    showTextInput: boolean
                    formData: { text: string; href: string; openInNewTab: boolean }
                    openModal: () => void
                    handleConfirm: () => Promise<void>
                    formRef: { validate: () => Promise<void>; resetFields: () => void }
                }
            }
        ).setupState

        state.openModal()
        expect(state.showTextInput).toBe(true)

        state.formRef = {
            validate: () => Promise.resolve(),
            resetFields: () => {}
        }
        state.formData.text = 'Antdv Docs'
        state.formData.href = 'https://antdv-next.cn'
        state.formData.openInNewTab = true
        await state.handleConfirm()

        expect(editor.getHTML()).toContain('href="https://antdv-next.cn"')
        expect(editor.getHTML()).toContain('Antdv Docs')
        wrapper.unmount()
    })

    it('[UX-06] 光标在链接内且选区折叠时 LinkBubbleMenu 显示，支持编辑/移除/只读隐藏', () => {
        const editor = createLinkEditor('<p><a href="https://example.com">link</a></p>', true)
        editor.commands.setTextSelection(2)
        const wrapper = mount(LinkBubbleMenu, { props: { editor } })
        const state = (
            wrapper.vm.$ as unknown as {
                setupState: {
                    shouldShow: (arg: { state: Editor['state'] }) => boolean
                    handleEdit: () => void
                    handleRemove: () => void
                }
            }
        ).setupState

        expect(state.shouldShow({ state: editor.state })).toBe(true)

        const editSpy = vi.fn<() => void>()
        editor.on('link:edit', editSpy)
        state.handleEdit()
        expect(editSpy).toHaveBeenCalledTimes(1)

        state.handleRemove()
        expect(editor.getHTML()).not.toContain('<a ')
        wrapper.unmount()

        // 只读模式下隐藏编辑和移除按钮
        const roEditor = createLinkEditor('<p><a href="https://example.com">link</a></p>', false)
        const roWrapper = mount(LinkBubbleMenu, {
            props: { editor: roEditor },
            global: { provide: { [editableKey as symbol]: ref(false) } }
        })
        expect(roWrapper.find('button[aria-label="编辑"]').exists()).toBe(false)
        expect(roWrapper.find('button[aria-label="移除链接"]').exists()).toBe(false)
        roWrapper.unmount()
    })
})
