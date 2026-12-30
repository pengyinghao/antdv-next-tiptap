import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

import type { AEditorExpose } from '../tiptapProps'

import ImageView from '../commands/imageView.vue'
import TableToolbar from '../commands/tableToolbar.vue'
import TaskItemView from '../commands/taskItemView.vue'
import VideoView from '../commands/videoView.vue'
import { imagePlugin } from '../extensions/image'
import { taskListPlugin } from '../extensions/taskList'
import { VideoNode } from '../extensions/videoNode'
import { editableKey } from '../injectionKeys'
import AEditor from '../tiptap.vue'
import { nodeViewProps, nodeViewProvide } from './nodeViewTestUtils'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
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
    vi.restoreAllMocks()
})

describe('只读模式全面防护（B0-03）', () => {
    it('[B0-03] editable=false 时任务清单 checkbox 禁用且无法修改 checked', async () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            editable: false,
            extensions: [Document, Paragraph, Text, ...taskListPlugin.extensions],
            content:
                '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>todo</p></li></ul>'
        })
        editors.push(editor)

        let taskPos = -1
        editor.state.doc.descendants((node, pos) => {
            if (node.type.name === 'taskItem') taskPos = pos
        })
        const updateAttributes = vi.fn<(attrs: Record<string, unknown>) => void>()
        const wrapper = mount(TaskItemView, {
            props: { ...nodeViewProps(editor, taskPos), updateAttributes },
            global: {
                provide: {
                    ...nodeViewProvide(),
                    [editableKey as symbol]: ref(false)
                }
            }
        })

        const checkbox = wrapper.findComponent({ name: 'ACheckbox' })
        expect(checkbox.props('disabled')).toBe(true)

        await checkbox.vm.$emit('update:checked', true)
        expect(updateAttributes).not.toHaveBeenCalled()

        wrapper.unmount()
    })

    it('[B0-03] editable=false 时 TableToolbar 不渲染且不弹出', async () => {
        const wrapper = mount(AEditor, {
            props: {
                modelValue: '<table><tbody><tr><th>A</th></tr><tr><td>B</td></tr></tbody></table>',
                editable: false
            }
        })
        await flush()

        expect(wrapper.findComponent(TableToolbar).exists()).toBe(false)

        await wrapper.setProps({ editable: true })
        await flush()
        expect(wrapper.findComponent(TableToolbar).exists()).toBe(true)

        wrapper.unmount()
    })

    it('[B0-03] editable=false 时 imageView / videoView 不渲染编辑弹层且无 cursor-pointer', () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            editable: false,
            extensions: [Document, Paragraph, Text, ...imagePlugin.extensions, VideoNode],
            content:
                '<p><img src="https://example.com/a.png" /></p><video src="https://example.com/v.mp4"></video>'
        })
        editors.push(editor)

        let imgPos = -1
        let videoPos = -1
        editor.state.doc.descendants((node, pos) => {
            if (node.type.name === 'image') imgPos = pos
            if (node.type.name === 'nativeVideo') videoPos = pos
        })

        const imgWrapper = mount(ImageView, {
            props: nodeViewProps(editor, imgPos),
            global: {
                provide: { ...nodeViewProvide(), [editableKey as symbol]: ref(false) }
            }
        })
        expect(imgWrapper.findComponent({ name: 'APopover' }).exists()).toBe(false)
        expect(imgWrapper.find('.image-view__body--readonly').exists()).toBe(true)
        imgWrapper.unmount()

        const videoWrapper = mount(VideoView, {
            props: nodeViewProps(editor, videoPos),
            global: {
                provide: { ...nodeViewProvide(), [editableKey as symbol]: ref(false) }
            }
        })
        expect(videoWrapper.findComponent({ name: 'APopover' }).exists()).toBe(false)
        expect(videoWrapper.find('.video-view__body--readonly').exists()).toBe(true)
        videoWrapper.unmount()
    })

    it('[B0-03] editable=false 时编辑类工具栏按钮禁用，打印/全屏仍可用；切回可编辑后恢复', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>readonly</p>', editable: false }
        })
        await flush()

        expect(wrapper.find('button[aria-label="加粗"]').attributes('disabled')).toBeDefined()
        expect(wrapper.find('button[aria-label="链接"]').attributes('disabled')).toBeDefined()
        expect(wrapper.find('button[aria-label="插入图片"]').attributes('disabled')).toBeDefined()
        expect(wrapper.find('button[aria-label="打印"]').attributes('disabled')).toBeUndefined()
        expect(wrapper.find('button[aria-label="全屏"]').attributes('disabled')).toBeUndefined()

        // 粘贴图片在只读模式下不应插入占位节点
        const editor = getEditor(wrapper)
        const file = new File(['x'], 'a.png', { type: 'image/png' })
        const event = {
            clipboardData: {
                items: [{ type: 'image/png', getAsFile: () => file }],
                getData: () => ''
            },
            preventDefault: vi.fn<() => void>()
        } as unknown as ClipboardEvent
        const handled = editor.view.someProp('handlePaste', (handler) =>
            handler(editor.view, event, undefined as never)
        )
        expect(handled).toBeFalsy()
        expect(event.preventDefault).not.toHaveBeenCalled()
        expect(editor.getHTML()).not.toContain('data-image-upload')

        await wrapper.setProps({ editable: true })
        await flush()
        expect(wrapper.find('button[aria-label="加粗"]').attributes('disabled')).toBeUndefined()
        expect(wrapper.find('button[aria-label="链接"]').attributes('disabled')).toBeUndefined()

        wrapper.unmount()
    })
})
