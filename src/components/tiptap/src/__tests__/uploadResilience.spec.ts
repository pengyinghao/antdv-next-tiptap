import { mount, type VueWrapper } from '@vue/test-utils'
import { message } from 'antdv-next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AEditorExpose, UploadFn } from '../tiptapProps'

import {
    pendingUploadCount,
    registerPendingUpload,
    removePendingUpload
} from '../commands/pendingUploads'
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

afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('异步上传竞态、内存回收与运行时 i18n（B1-04）', () => {
    it('[B1-04] 上传中删除占位节点或销毁编辑器，resolve 后不抛错且不误替换其他节点', async () => {
        let resolveUpload!: (url: string) => void
        const uploadImage = vi.fn<UploadFn>(
            () =>
                new Promise<string>((resolve) => {
                    resolveUpload = resolve
                })
        )
        const wrapper = mount(AEditor, { props: { modelValue: '<p>keep me</p>', uploadImage } })
        await flush()
        const editor = getEditor(wrapper)
        const event = {
            clipboardData: { items: [{ type: 'image/png', getAsFile: () => makeImageFile() }] },
            preventDefault: vi.fn<() => void>()
        } as unknown as ClipboardEvent
        editor.view.someProp('handlePaste', (handler) =>
            handler(editor.view, event, undefined as never)
        )
        await flush()

        // 模拟上传完成前删除了占位节点（替换为普通段落）
        editor.commands.setContent('<p>other content</p>')
        await flush()

        expect(() => resolveUpload('https://cdn.example.com/late.png')).not.toThrow()
        await flush()
        expect(editor.getHTML()).toContain('other content')
        expect(editor.getHTML()).not.toContain('late.png')

        wrapper.unmount()
    })

    it('[B1-04] pendingUploads 超时未消费会自动回收', () => {
        vi.useFakeTimers()
        const before = pendingUploadCount()
        const id = registerPendingUpload(makeImageFile('leak.png'), 1000)
        expect(pendingUploadCount()).toBe(before + 1)

        vi.advanceTimersByTime(1001)
        expect(pendingUploadCount()).toBe(before)

        // 重复清理安全
        expect(() => removePendingUpload(id)).not.toThrow()
    })

    it('[B1-04] 运行时切换 locale 后上传失败提示使用新语言', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const uploadImage = vi.fn<UploadFn>(async () => {
            throw new Error('boom')
        })
        const wrapper = mount(AEditor, {
            props: { modelValue: '', uploadImage, locale: 'zh-CN' }
        })
        await flush()

        await wrapper.setProps({ locale: 'en-US' })
        await flush()

        const editor = getEditor(wrapper)
        const event = {
            clipboardData: { items: [{ type: 'image/png', getAsFile: () => makeImageFile() }] },
            preventDefault: vi.fn<() => void>()
        } as unknown as ClipboardEvent
        editor.view.someProp('handlePaste', (handler) =>
            handler(editor.view, event, undefined as never)
        )
        await flush()

        expect(errorSpy).toHaveBeenCalledWith('Image upload failed')
        consoleSpy.mockRestore()
        errorSpy.mockRestore()
        wrapper.unmount()
    })
})
