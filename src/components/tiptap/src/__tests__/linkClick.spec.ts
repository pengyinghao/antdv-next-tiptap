import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import LinkButton from '../commands/linkButton.vue'
import { LinkExtension } from '../extensions/link'

const flush = async (times = 3) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const editors: Editor[] = []

const createEditor = () => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [Document, Paragraph, Text, LinkExtension],
        content: '<p><a href="https://example.com" target="_blank">link</a></p>'
    })
    editors.push(editor)
    return editor
}

const clickLink = (editor: Editor, event: MouseEvent) =>
    editor.view.someProp('handleClick', (handler) => handler(editor.view, 1, event))

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('链接点击与弹窗（P2-07）', () => {
    it('[P2-07] Mod/Ctrl + Click 会打开链接并阻止默认行为', () => {
        const editor = createEditor()
        const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

        const event = new MouseEvent('click', { ctrlKey: true, cancelable: true, bubbles: true })
        const handled = clickLink(editor, event)

        expect(handled).toBe(true)
        expect(event.defaultPrevented).toBe(true)
        expect(openSpy).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer')
    })

    it('[P2-07] 普通点击不打开链接（交给编辑器放光标 / 选词）', () => {
        const editor = createEditor()
        const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

        const event = new MouseEvent('click', { cancelable: true, bubbles: true })
        const handled = clickLink(editor, event)

        expect(handled).toBeFalsy()
        expect(openSpy).not.toHaveBeenCalled()
        expect(event.defaultPrevented).toBe(false)
    })

    it('[P2-07] 链接弹窗可以关闭（不再强制 closable=false）', async () => {
        const editor = createEditor()
        const wrapper = mount(LinkButton, { props: { editor }, attachTo: document.body })
        await flush()

        const modal = wrapper.findComponent({ name: 'AModal' })
        expect(modal.props('closable')).not.toBe(false)

        wrapper.unmount()
    })
})
