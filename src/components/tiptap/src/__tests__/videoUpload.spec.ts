import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { message } from 'antdv-next'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide, ref } from 'vue'

import type { UploadFn } from '../tiptapProps'

import VideoButton from '../commands/videoButton.vue'
import VideoUploadView from '../commands/videoUploadView.vue'
import { VideoNode } from '../extensions/videoNode'
import { videoUploadPlugin } from '../extensions/videoUpload'
import { uploadVideoKey } from '../injectionKeys'
import { MAX_VIDEO_SIZE } from '../uploadLimits'
import { nodeViewProps, nodeViewProvide } from './nodeViewTestUtils'

const editors: Editor[] = []

beforeEach(() => {
    vi.spyOn(console, 'warn')
})

const flush = async (times = 3) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

/** 用一个宿主组件 provide uploadVideoKey，VTU 的 global.provide 不支持 Symbol key */
const mountWithUploadVideo = (uploadVideo?: UploadFn) => {
    const uploadVideoRef = ref(uploadVideo)
    // 只用到 insertVideoUpload：P2-03 之后入口还要求该命令存在
    const fakeEditor = { commands: { insertVideoUpload: () => true } } as never
    const Host = defineComponent({
        setup() {
            provide(uploadVideoKey, uploadVideoRef)
            return () => h(VideoButton, { editor: fakeEditor })
        }
    })
    return { wrapper: mount(Host, { attachTo: document.body }), uploadVideoRef }
}

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('videoButton（P0-04）', () => {
    it('[P0-04] 未配置 uploadVideo 时不展示本地上传入口', async () => {
        const { wrapper } = mountWithUploadVideo(undefined)
        await flush()
        await wrapper.find('.toolbar-btn').trigger('click')
        await flush()

        expect(document.body.textContent).toContain('插入视频地址')
        expect(document.body.textContent).not.toContain('本地上传')

        wrapper.unmount()
    })

    it('[P0-04] 配置 uploadVideo 后展示本地上传入口', async () => {
        const { wrapper } = mountWithUploadVideo(
            vi.fn<UploadFn>(async () => 'https://cdn.example.com/a.mp4')
        )
        await flush()
        await wrapper.find('.toolbar-btn').trigger('click')
        await flush()

        expect(document.body.textContent).toContain('本地上传')

        wrapper.unmount()
    })
})

describe('videoUploadView（P0-04）', () => {
    const mountUploadView = (uploadVideo?: UploadFn) => {
        const editor = new Editor({
            extensions: [Document, Paragraph, Text, VideoNode, videoUploadPlugin],
            content: { type: 'doc', content: [{ type: 'videoUpload' }] }
        })
        editors.push(editor)
        const uploadVideoRef = ref(uploadVideo)
        const Host = defineComponent({
            setup() {
                provide(uploadVideoKey, uploadVideoRef)
                return () => h(VideoUploadView, nodeViewProps(editor, 0))
            }
        })
        const wrapper = mount(Host, { global: { provide: nodeViewProvide() } })
        const state = (
            wrapper.findComponent(VideoUploadView).vm.$ as unknown as {
                setupState: {
                    beforeUpload: (file: File) => boolean
                    startUpload: (file: File) => Promise<void>
                    uploading: boolean
                    progress: number
                }
            }
        ).setupState
        return { wrapper, state }
    }

    const makeFile = (name: string, type: string, size: number): File => {
        const file = new File(['x'], name, { type })
        Object.defineProperty(file, 'size', { value: size })
        return file
    }

    it('[P0-04] 超过体积上限的文件会被拒绝并提示', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const { wrapper, state } = mountUploadView(vi.fn<UploadFn>())

        const huge = makeFile('big.mp4', 'video/mp4', MAX_VIDEO_SIZE + 1)
        expect(state.beforeUpload(huge)).toBe(false)
        expect(errorSpy).toHaveBeenCalled()

        const ok = makeFile('ok.mp4', 'video/mp4', 1024)
        expect(state.beforeUpload(ok)).toBe(true)

        errorSpy.mockRestore()
        wrapper.unmount()
        expect(console.warn).not.toHaveBeenCalled()
    })

    it('[P0-04] 不支持的格式会被拒绝并提示', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const { wrapper, state } = mountUploadView(vi.fn<UploadFn>())

        expect(state.beforeUpload(makeFile('note.txt', 'text/plain', 10))).toBe(false)
        expect(errorSpy).toHaveBeenCalled()

        errorSpy.mockRestore()
        wrapper.unmount()
        expect(console.warn).not.toHaveBeenCalled()
    })

    it('[P0-04] 上传失败时提示用户并保留原始错误（不吞异常）', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const failure = new Error('network down')
        const uploadVideo = vi.fn<UploadFn>(async () => {
            throw failure
        })
        const { wrapper, state } = mountUploadView(uploadVideo)

        await state.startUpload(makeFile('ok.mp4', 'video/mp4', 1024))

        expect(errorSpy).toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('视频上传失败'), failure)
        expect(state.uploading).toBe(false)

        consoleSpy.mockRestore()
        errorSpy.mockRestore()
        wrapper.unmount()
        expect(console.warn).not.toHaveBeenCalled()
    })

    it('[P0-04] 没有 uploadVideo 时上传会提示且不抛错', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const { wrapper, state } = mountUploadView(undefined)

        await expect(
            state.startUpload(makeFile('ok.mp4', 'video/mp4', 1024))
        ).resolves.toBeUndefined()
        expect(errorSpy).toHaveBeenCalled()

        errorSpy.mockRestore()
        wrapper.unmount()
        expect(console.warn).not.toHaveBeenCalled()
    })
})

describe('videoUploadView 上传成功（P0-04）', () => {
    it('[P0-04] 上传成功后把占位节点替换成 nativeVideo 节点', async () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, VideoNode, videoUploadPlugin],
            content: '<p>before</p>'
        })
        editor.commands.insertVideoUpload()

        let nodePos = -1
        editor.state.doc.descendants((node, pos) => {
            if (node.type.name === 'videoUpload') {
                nodePos = pos
            }
        })
        expect(nodePos).toBeGreaterThanOrEqual(0)

        const uploadVideoRef = ref<UploadFn | undefined>(
            vi.fn(async () => 'https://cdn.example.com/a.mp4')
        )
        const Host = defineComponent({
            setup() {
                provide(uploadVideoKey, uploadVideoRef)
                return () => h(VideoUploadView, nodeViewProps(editor, nodePos))
            }
        })
        const wrapper = mount(Host, { global: { provide: nodeViewProvide() } })
        const state = (
            wrapper.findComponent(VideoUploadView).vm.$ as unknown as {
                setupState: { startUpload: (file: File) => Promise<void> }
            }
        ).setupState

        const file = new File(['x'], 'a.mp4', { type: 'video/mp4' })
        await state.startUpload(file)
        await flush()

        const nodeNames: string[] = []
        editor.state.doc.descendants((node) => {
            nodeNames.push(node.type.name)
        })
        expect(nodeNames).toContain('nativeVideo')
        expect(nodeNames).not.toContain('videoUpload')
        expect(editor.getHTML()).toContain('https://cdn.example.com/a.mp4')

        wrapper.unmount()
        expect(console.warn).not.toHaveBeenCalled()
        editor.destroy()
    })
})
