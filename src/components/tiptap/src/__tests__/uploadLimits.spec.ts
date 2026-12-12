import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { message } from 'antdv-next'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide, ref } from 'vue'

import type { AEditorExpose, UploadFn } from '../tiptapProps'

import VideoUploadView from '../commands/videoUploadView.vue'
import { videoUploadPlugin } from '../extensions/videoUpload'
import { maxVideoSizeKey, uploadVideoKey } from '../injectionKeys'
import AEditor from '../tiptap.vue'
import { nodeViewProps, nodeViewProvide } from './nodeViewTestUtils'

const editors: Editor[] = []

beforeEach(() => {
    vi.spyOn(console, 'warn')
})

const flush = async (times = 5) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const makeImageFile = (size: number) => {
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: size })
    return file
}

const docNodeNames = (wrapper: ReturnType<typeof mount>) => {
    const names: string[] = []
    const editor = ((wrapper.vm as unknown as AEditorExpose).editor ?? undefined)!
    editor.state.doc.descendants((node) => {
        names.push(node.type.name)
    })
    return names
}

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('图片体积上限可配置（P2-02）', () => {
    it('[P2-02] maxImageSize 小于文件大小时拒绝上传并提示，不会调用 uploadImage', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const uploadImage = vi.fn<UploadFn>(async () => 'https://cdn.example.com/a.png')

        const wrapper = mount(AEditor, {
            props: { modelValue: '', uploadImage, maxImageSize: 100 }
        })
        await flush()

        const editor = (wrapper.vm as unknown as AEditorExpose).editor!
        const event = {
            clipboardData: { items: [{ type: 'image/png', getAsFile: () => makeImageFile(1024) }] },
            preventDefault: vi.fn<() => void>()
        } as unknown as ClipboardEvent
        editor.view.someProp('handlePaste', (handler) =>
            handler(editor.view, event, undefined as never)
        )
        await flush()

        expect(errorSpy).toHaveBeenCalled()
        expect(uploadImage).not.toHaveBeenCalled()
        // 占位节点还在，但不会变成 image
        expect(docNodeNames(wrapper)).toContain('imageUpload')
        expect(docNodeNames(wrapper)).not.toContain('image')

        errorSpy.mockRestore()
        wrapper.unmount()
    })

    it('[P2-02] maxVideoSize 通过 provide 下发给视频上传视图', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const editor = new Editor({
            extensions: [Document, Paragraph, Text, videoUploadPlugin],
            content: { type: 'doc', content: [{ type: 'videoUpload' }] }
        })
        editors.push(editor)

        const Host = defineComponent({
            setup() {
                provide(uploadVideoKey, ref(undefined))
                provide(maxVideoSizeKey, ref(100))
                return () => h(VideoUploadView, nodeViewProps(editor, 0))
            }
        })
        const wrapper = mount(Host, { global: { provide: nodeViewProvide() } })
        const state = (
            wrapper.findComponent(VideoUploadView).vm.$ as unknown as {
                setupState: { beforeUpload: (file: File) => boolean }
            }
        ).setupState

        const file = new File(['x'], 'a.mp4', { type: 'video/mp4' })
        Object.defineProperty(file, 'size', { value: 1024 })

        expect(state.beforeUpload(file)).toBe(false)
        expect(errorSpy).toHaveBeenCalled()

        errorSpy.mockRestore()
        wrapper.unmount()
        expect(console.warn).not.toHaveBeenCalled()
    })
})
