import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import ImageButton from '../commands/imageButton.vue'
import ImageModal, { type ImageFormData } from '../commands/imageModal.vue'
import { imagePlugin } from '../extensions/image'

interface ImageModalState {
    form: ImageFormData
    handleConfirm: () => void
}

interface ImageButtonState {
    handleConfirm: (data: ImageFormData) => void
}

const editors: Editor[] = []

const createEditor = () => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [Document, Paragraph, Text, ...imagePlugin.extensions],
        content: '<p>hello</p>'
    })
    editors.push(editor)
    return editor
}

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('插入图片 URL 的宽高（P1-06）', () => {
    it('[P1-06] imageModal 把 URL、alt、宽高一起 emit 给父组件', async () => {
        const wrapper = mount(ImageModal, {
            props: { title: '插入图片', open: true, initialValues: {} }
        })
        const state = (wrapper.vm.$ as unknown as { setupState: ImageModalState }).setupState

        state.form.src = 'https://cdn.example.com/a.png'
        state.form.alt = '示例图'
        state.form.width = 320
        state.form.height = 200
        state.handleConfirm()

        const emitted = wrapper.emitted('confirm')
        expect(emitted).toHaveLength(1)
        expect(emitted![0]![0]).toEqual({
            src: 'https://cdn.example.com/a.png',
            alt: '示例图',
            width: 320,
            height: 200
        })
        // 确认后关闭弹窗
        expect(wrapper.emitted('update:open')).toBeTruthy()

        wrapper.unmount()
    })

    it('[P1-06] imageButton 把弹窗收集的 width / height 写进 image 节点属性', async () => {
        const editor = createEditor()
        const wrapper = mount(ImageButton, { props: { editor } })
        const state = (wrapper.vm.$ as unknown as { setupState: ImageButtonState }).setupState

        state.handleConfirm({
            src: 'https://cdn.example.com/a.png',
            alt: '示例图',
            width: 320,
            height: 200
        })

        const image = editor.state.doc.content.firstChild?.firstChild
        expect(image?.type.name).toBe('image')
        expect(image?.attrs.src).toBe('https://cdn.example.com/a.png')
        expect(image?.attrs.alt).toBe('示例图')
        expect(image?.attrs.width).toBe(320)
        expect(image?.attrs.height).toBe(200)
        // 宽高要出现在 HTML 上，导出后才保留
        expect(editor.getHTML()).toContain('width="320"')
        expect(editor.getHTML()).toContain('height="200"')

        wrapper.unmount()
    })
})
