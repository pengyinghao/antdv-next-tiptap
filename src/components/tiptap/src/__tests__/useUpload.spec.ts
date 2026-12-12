import { message } from 'antdv-next'
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

import type { UploadFn } from '../tiptapProps'

import { useUpload } from '../commands/useUpload'

const makeFile = (name: string, type: string, size: number) => {
    const file = new File(['x'], name, { type })
    Object.defineProperty(file, 'size', { value: size })
    return file
}

const createUpload = (
    options: { upload?: UploadFn; maxSize?: number; allowBase64?: boolean } = {}
) =>
    useUpload({
        upload: ref(options.upload),
        allowedTypes: ['image/png'],
        allowedExtensions: ['.png'],
        maxSize: ref(options.maxSize ?? 1024),
        invalidTypeMessage: 'bad type',
        tooLargeMessage: (max) => `too large ${max}`,
        failedMessage: 'upload failed',
        allowBase64: options.allowBase64
    })

describe('上传逻辑收敛（C-02）', () => {
    it('[C-02] 校验：类型不合法 / 体积超限 / 无上传函数时拒绝并提示', () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const { validate } = createUpload()

        expect(validate(makeFile('a.txt', 'text/plain', 10))).toBe(false)
        expect(validate(makeFile('a.png', 'image/png', 2048))).toBe(false)
        expect(validate(makeFile('a.png', 'image/png', 10))).toBe(false)
        expect(errorSpy).toHaveBeenCalledTimes(3)

        errorSpy.mockRestore()
    })

    it('[C-02] 配置了上传函数时返回 src 并透出进度', async () => {
        const upload = vi.fn<UploadFn>(async (_file, onProgress) => {
            onProgress(40)
            onProgress(100)
            return 'https://cdn.example.com/a.png'
        })
        const { perform, uploading, progress } = createUpload({ upload })
        const onProgress = vi.fn<() => void>()

        const src = await perform(makeFile('a.png', 'image/png', 10), { onProgress })

        expect(src).toBe('https://cdn.example.com/a.png')
        expect(progress.value).toBe(100)
        expect(uploading.value).toBe(false)
        expect(onProgress).toHaveBeenCalledTimes(2)
    })

    it('[C-02] 上传失败返回 undefined，保留原始错误到 console 并提示用户', async () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const failure = new Error('boom')
        const upload = vi.fn<UploadFn>(async () => {
            throw failure
        })
        const { perform, uploading } = createUpload({ upload })

        const src = await perform(makeFile('a.png', 'image/png', 10))

        expect(src).toBeUndefined()
        expect(uploading.value).toBe(false)
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('upload failed'), failure)
        expect(errorSpy).toHaveBeenCalled()

        consoleSpy.mockRestore()
        errorSpy.mockRestore()
    })

    it('[C-02] allowBase64 时没有上传函数也能拿到 data URL', async () => {
        const { perform } = createUpload({ allowBase64: true })

        const src = await perform(makeFile('a.png', 'image/png', 10))

        expect(src).toMatch(/^data:image\/png;base64,/)
    })
})
