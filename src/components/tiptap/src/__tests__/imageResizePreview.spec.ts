import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

import ImageView from '../commands/imageView.vue'
import { imagePlugin } from '../extensions/image'
import { editableKey, imagePreviewKey } from '../injectionKeys'
import { nodeViewProps, nodeViewProvide } from './nodeViewTestUtils'

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

const createImageEditor = (editable = true) => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        editable,
        extensions: [Document, Paragraph, Text, ...imagePlugin.extensions],
        content: '<p><img src="https://example.com/a.png" width="200" height="100" /></p>'
    })
    editors.push(editor)
    let pos = -1
    editor.state.doc.descendants((node, p) => {
        if (node.type.name === 'image') pos = p
    })
    return { editor, pos }
}

describe('图片可视化拖拽缩放与双击预览（UX-05）', () => {
    it('[UX-05] 拖拽 se 手柄按等比更新 width/height，按住 Shift 自由缩放，只读态隐藏手柄', () => {
        const { editor, pos } = createImageEditor(true)
        const updateAttributes = vi.fn<(attrs: Record<string, unknown>) => void>()
        const wrapper = mount(ImageView, {
            props: { ...nodeViewProps(editor, pos), updateAttributes },
            global: { provide: nodeViewProvide() }
        })

        const se = wrapper.find('.image-resize-handle--se')
        expect(se.exists()).toBe(true)

        // 等比缩放：200x100 向右拖 +100 => 300x150
        se.element.dispatchEvent(
            new MouseEvent('mousedown', { clientX: 0, clientY: 0, bubbles: true })
        )
        document.dispatchEvent(
            new MouseEvent('mousemove', { clientX: 100, clientY: 20, bubbles: true })
        )
        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
        expect(updateAttributes).toHaveBeenLastCalledWith({ width: 300, height: 150 })

        // Shift 自由缩放：200x100 拖 +100, +80 => 300x180
        se.element.dispatchEvent(
            new MouseEvent('mousedown', { clientX: 0, clientY: 0, bubbles: true })
        )
        document.dispatchEvent(
            new MouseEvent('mousemove', {
                clientX: 100,
                clientY: 80,
                shiftKey: true,
                bubbles: true
            })
        )
        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
        expect(updateAttributes).toHaveBeenLastCalledWith({ width: 300, height: 180 })
        wrapper.unmount()

        // 只读态不渲染手柄
        const ro = createImageEditor(false)
        const roWrapper = mount(ImageView, {
            props: nodeViewProps(ro.editor, ro.pos),
            global: {
                provide: { ...nodeViewProvide(), [editableKey as symbol]: ref(false) }
            }
        })
        expect(roWrapper.find('.image-resize-handle').exists()).toBe(false)
        roWrapper.unmount()
    })

    it('[UX-05] 双击图片打开预览弹层，imagePreview=false 时禁用预览', async () => {
        const { editor, pos } = createImageEditor(true)
        const wrapper = mount(ImageView, {
            props: nodeViewProps(editor, pos),
            global: { provide: { ...nodeViewProvide(), [imagePreviewKey as symbol]: ref(true) } }
        })
        await wrapper.find('img').trigger('dblclick')
        const state = (wrapper.vm.$ as unknown as { setupState: { previewOpen: boolean } })
            .setupState
        expect(state.previewOpen).toBe(true)
        wrapper.unmount()

        const disabledWrapper = mount(ImageView, {
            props: nodeViewProps(editor, pos),
            global: { provide: { ...nodeViewProvide(), [imagePreviewKey as symbol]: ref(false) } }
        })
        await disabledWrapper.find('img').trigger('dblclick')
        const disabledState = (
            disabledWrapper.vm.$ as unknown as { setupState: { previewOpen: boolean } }
        ).setupState
        expect(disabledState.previewOpen).toBe(false)
        disabledWrapper.unmount()
    })
})
