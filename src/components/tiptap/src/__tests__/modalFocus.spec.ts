import Document from '@tiptap/extension-document'
import Link from '@tiptap/extension-link'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import ImageModal from '../commands/imageModal.vue'
import LinkButton from '../commands/linkButton.vue'
import VideoModal from '../commands/videoModal.vue'

interface LinkButtonState {
    openModal: () => void
}

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const editors: Editor[] = []

const createLinkEditor = () => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [Document, Paragraph, Text, Link],
        content: '<p>hello</p>'
    })
    editors.push(editor)
    return editor
}

const getActiveElement = () => document.activeElement as HTMLElement | null

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('弹窗焦点管理（P1-11）', () => {
    it('[P1-11] 链接弹窗打开后聚焦 URL 输入框，Esc 关闭后焦点回到触发按钮', async () => {
        const editor = createLinkEditor()
        const wrapper = mount(LinkButton, { props: { editor }, attachTo: document.body })
        await flush()

        const trigger = wrapper.find('button[aria-label="链接"]')
        ;(trigger.element as HTMLElement).focus()
        expect(getActiveElement()).toBe(trigger.element)

        const state = (wrapper.vm.$ as unknown as { setupState: LinkButtonState }).setupState
        state.openModal()
        await flush()

        expect(getActiveElement()?.getAttribute('aria-label')).toBe('链接地址')

        // Esc 关闭
        getActiveElement()!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        )
        await flush()

        expect(getActiveElement()).toBe(trigger.element)

        wrapper.unmount()
    })

    it('[P1-11] 图片弹窗打开聚焦地址输入框，关闭后焦点还给触发元素', async () => {
        const trigger = document.createElement('button')
        document.body.appendChild(trigger)
        trigger.focus()

        const wrapper = mount(ImageModal, {
            props: { title: '插入图片', open: false },
            attachTo: document.body
        })
        await wrapper.setProps({ open: true })
        await flush()

        expect(getActiveElement()?.getAttribute('aria-label')).toBe('图片地址')

        await wrapper.setProps({ open: false })
        await flush()
        expect(getActiveElement()).toBe(trigger)

        wrapper.unmount()
    })

    it('[P1-11] 视频弹窗同样管理焦点', async () => {
        const trigger = document.createElement('button')
        document.body.appendChild(trigger)
        trigger.focus()

        const wrapper = mount(VideoModal, {
            props: { title: '插入视频', open: false },
            attachTo: document.body
        })
        await wrapper.setProps({ open: true })
        await flush()

        expect(getActiveElement()?.getAttribute('aria-label')).toBe('视频地址')

        await wrapper.setProps({ open: false })
        await flush()
        expect(getActiveElement()).toBe(trigger)

        wrapper.unmount()
    })
})
