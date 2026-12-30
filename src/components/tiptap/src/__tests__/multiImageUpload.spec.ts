import { mount, type VueWrapper } from '@vue/test-utils'
import { message } from 'antdv-next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AEditorExpose, UploadFn } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 6) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const makeImageFile = (name: string) => {
    const file = new File(['x'], name, { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: 512 })
    return file
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('多图粘贴并发队列、失败重试与取消上传（UX-04）', () => {
    it('[UX-04] 一次粘贴 5 张图片全部生成占位节点且并发不超过 3，完成后全部替换为图片', async () => {
        let active = 0
        let maxActive = 0
        const resolvers: Array<(url: string) => void> = []

        const uploadImage = vi.fn<UploadFn>(
            (file) =>
                new Promise<string>((resolve) => {
                    active += 1
                    maxActive = Math.max(maxActive, active)
                    resolvers.push((url) => {
                        active -= 1
                        resolve(`${url}/${file.name}`)
                    })
                })
        )

        const wrapper = mount(AEditor, { props: { modelValue: '', uploadImage } })
        await flush()
        const editor = getEditor(wrapper)
        const files = [1, 2, 3, 4, 5].map((i) => makeImageFile(`img-${i}.png`))
        const event = {
            clipboardData: {
                items: files.map((file) => ({ type: file.type, getAsFile: () => file }))
            },
            preventDefault: vi.fn<() => void>()
        } as unknown as ClipboardEvent

        editor.view.someProp('handlePaste', (handler) =>
            handler(editor.view, event, undefined as never)
        )
        await flush()

        // 并发度上限为 3
        expect(maxActive).toBeLessThanOrEqual(3)
        expect(uploadImage).toHaveBeenCalledTimes(3)

        // 逐批完成
        while (resolvers.length) {
            const batch = resolvers.splice(0)
            batch.forEach((r) => r('https://cdn.example.com'))
            await flush()
        }

        expect(uploadImage).toHaveBeenCalledTimes(5)
        let imageCount = 0
        editor.state.doc.descendants((node) => {
            if (node.type.name === 'image') imageCount += 1
        })
        expect(imageCount).toBe(5)

        wrapper.unmount()
    })

    it('[UX-04] 上传失败后可点击重试按钮重传并成功替换节点', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        let calls = 0
        const uploadImage = vi.fn<UploadFn>(async () => {
            calls += 1
            if (calls === 1) throw new Error('network error')
            return 'https://cdn.example.com/retried.png'
        })

        const wrapper = mount(AEditor, { props: { modelValue: '', uploadImage } })
        await flush()
        const editor = getEditor(wrapper)
        const file = makeImageFile('retry.png')
        const event = {
            clipboardData: { items: [{ type: file.type, getAsFile: () => file }] },
            preventDefault: vi.fn<() => void>()
        } as unknown as ClipboardEvent

        editor.view.someProp('handlePaste', (handler) =>
            handler(editor.view, event, undefined as never)
        )
        await flush()

        expect(calls).toBe(1)
        const retryBtn = wrapper.find('.upload-action-btn')
        expect(retryBtn.exists()).toBe(true)
        await retryBtn.trigger('click')
        await flush()

        expect(calls).toBe(2)
        expect(editor.getHTML()).toContain('https://cdn.example.com/retried.png')

        consoleSpy.mockRestore()
        errorSpy.mockRestore()
        wrapper.unmount()
    })

    it('[UX-04] 上传中点击取消会触发 AbortSignal 且不弹错误提示', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        let capturedSignal: AbortSignal | undefined
        let rejectUpload!: (err: unknown) => void

        const uploadImage = vi.fn<UploadFn>(
            (_file, _progress, signal) =>
                new Promise<string>((_resolve, reject) => {
                    capturedSignal = signal
                    rejectUpload = reject
                })
        )

        const wrapper = mount(AEditor, { props: { modelValue: '', uploadImage } })
        await flush()
        const editor = getEditor(wrapper)
        const file = makeImageFile('abort.png')
        const event = {
            clipboardData: { items: [{ type: file.type, getAsFile: () => file }] },
            preventDefault: vi.fn<() => void>()
        } as unknown as ClipboardEvent

        editor.view.someProp('handlePaste', (handler) =>
            handler(editor.view, event, undefined as never)
        )
        await flush()

        const cancelBtn = wrapper.find('.upload-action-btn')
        expect(cancelBtn.exists()).toBe(true)
        await cancelBtn.trigger('click')
        expect(capturedSignal?.aborted).toBe(true)
        rejectUpload(new DOMException('aborted', 'AbortError'))
        await flush()

        expect(errorSpy).not.toHaveBeenCalled()
        errorSpy.mockRestore()
        wrapper.unmount()
    })
})
