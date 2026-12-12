import { mount, type VueWrapper } from '@vue/test-utils'
import { message } from 'antdv-next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AEditorExpose, UploadFn } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 5) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const makeImageFile = (name = 'a.png', size = 1024) => {
    const file = new File(['x'], name, { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: size })
    return file
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

const docNodeNames = (wrapper: VueWrapper) => {
    const names: string[] = []
    getEditor(wrapper).state.doc.descendants((node) => {
        names.push(node.type.name)
    })
    return names
}

/** 直接调用 ProseMirror 的 handlePaste / handleDrop，模拟粘贴 / 拖拽外部文件 */
const triggerPaste = (wrapper: VueWrapper, file: File) => {
    const editor = getEditor(wrapper)
    const event = {
        clipboardData: { items: [{ type: file.type, getAsFile: () => file }] },
        preventDefault: vi.fn<() => void>()
    } as unknown as ClipboardEvent
    const handled = editor.view.someProp('handlePaste', (handler) =>
        handler(editor.view, event, undefined as never)
    )
    return { handled, event }
}

const triggerDrop = (wrapper: VueWrapper, file: File) => {
    const editor = getEditor(wrapper)
    // jsdom 没实现 elementFromPoint，posAtCoords 会抛错，这里固定一个落点
    editor.view.posAtCoords = () => ({ pos: 2, inside: -1, affinity: 0 as const })
    const event = {
        dataTransfer: { files: [file] },
        clientX: 0,
        clientY: 0,
        preventDefault: vi.fn<() => void>()
    } as unknown as DragEvent
    const handled = editor.view.someProp('handleDrop', (handler) =>
        handler(editor.view, event, undefined as never, false)
    )
    return { handled, event }
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('粘贴 / 拖拽插入图片（P0-06）', () => {
    it('[P0-06] 粘贴图片会先插入占位节点，上传成功后替换成真实图片（带进度回调）', async () => {
        const uploadImage = vi.fn<UploadFn>(async (_file, onProgress) => {
            onProgress(30)
            onProgress(100)
            return 'https://cdn.example.com/a.png'
        })
        const wrapper = mount(AEditor, { props: { modelValue: '', uploadImage } })
        await flush()

        const { handled, event } = triggerPaste(wrapper, makeImageFile())
        expect(handled).toBe(true)
        expect(event.preventDefault).toHaveBeenCalled()
        // 立即插入的是占位节点
        expect(docNodeNames(wrapper)).toContain('imageUpload')

        await flush()

        expect(uploadImage).toHaveBeenCalledTimes(1)
        expect(typeof uploadImage.mock.calls[0]![1]).toBe('function')
        expect(docNodeNames(wrapper)).toContain('image')
        expect(docNodeNames(wrapper)).not.toContain('imageUpload')
        expect(getEditor(wrapper).getHTML()).toContain('https://cdn.example.com/a.png')

        wrapper.unmount()
    })

    it('[P0-06] 上传失败时提示用户、保留占位节点并且不吞异常', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const failure = new Error('upload 500')
        const uploadImage = vi.fn<UploadFn>(async () => {
            throw failure
        })
        const wrapper = mount(AEditor, { props: { modelValue: '', uploadImage } })
        await flush()

        triggerPaste(wrapper, makeImageFile())
        await flush()

        expect(errorSpy).toHaveBeenCalled()
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('图片上传失败'), failure)
        // 失败后占位节点仍在，用户可以重试
        expect(docNodeNames(wrapper)).toContain('imageUpload')
        expect(docNodeNames(wrapper)).not.toContain('image')

        consoleSpy.mockRestore()
        errorSpy.mockRestore()
        wrapper.unmount()
    })

    it('[P0-06] 拖拽图片文件同样走占位节点流程', async () => {
        const uploadImage = vi.fn<UploadFn>(async () => 'https://cdn.example.com/drop.png')
        const wrapper = mount(AEditor, { props: { modelValue: '', uploadImage } })
        await flush()

        const { handled, event } = triggerDrop(wrapper, makeImageFile('drop.png'))
        expect(handled).toBe(true)
        expect(event.preventDefault).toHaveBeenCalled()
        expect(docNodeNames(wrapper)).toContain('imageUpload')

        await flush()
        expect(docNodeNames(wrapper)).toContain('image')
        expect(getEditor(wrapper).getHTML()).toContain('https://cdn.example.com/drop.png')

        wrapper.unmount()
    })

    it('[P0-06] 运行时补上 uploadImage 后，粘贴会走自定义上传而不是 base64', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '' } })
        await flush()

        const uploadImage = vi.fn<UploadFn>(async () => 'https://cdn.example.com/late.png')
        await wrapper.setProps({ uploadImage })
        await flush()

        triggerPaste(wrapper, makeImageFile())
        await flush()

        expect(uploadImage).toHaveBeenCalledTimes(1)
        expect(getEditor(wrapper).getHTML()).toContain('https://cdn.example.com/late.png')

        wrapper.unmount()
    })

    it('[P0-06] 未配置 uploadImage 时退化为 base64 内嵌', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '' } })
        await flush()

        triggerPaste(wrapper, makeImageFile())
        await flush(8)

        expect(docNodeNames(wrapper)).toContain('image')
        expect(getEditor(wrapper).getHTML()).toContain('data:image/png;base64')

        wrapper.unmount()
    })
})
