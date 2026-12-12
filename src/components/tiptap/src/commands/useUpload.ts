import type { Ref } from 'vue'

import { message } from 'antdv-next'
import { ref } from 'vue'

import type { UploadFn } from '../tiptapProps'

import { toMB } from '../uploadLimits'

export interface UploadHooks {
    onProgress?: (percent: number) => void
    onSuccess?: (src: string) => void
    onError?: (error: unknown) => void
}

export interface UseUploadOptions {
    /** 宿主配置的上传函数（Ref）；为空时是否允许 base64 兜底由 allowBase64 决定 */
    upload?: Ref<UploadFn | undefined>
    /** 允许的 MIME 类型 */
    allowedTypes: string[]
    /** 允许的扩展名 */
    allowedExtensions: string[]
    /** 单文件上限（字节） */
    maxSize: Ref<number>
    /** 未配置上传函数且不允许 base64 时的提示文案 */
    unavailableMessage?: string
    /** 类型不合法 */
    invalidTypeMessage: string
    /** 体积超限（参数是上限字节数） */
    tooLargeMessage: (max: number) => string
    /** 上传失败 */
    failedMessage: string
    /** 是否允许 base64 兜底（图片 true，视频 false） */
    allowBase64?: boolean
}

const readAsDataURL = (file: File, onProgress?: (percent: number) => void) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'))
        reader.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0) {
                onProgress?.(Math.round((event.loaded / event.total) * 100))
            }
        }
        reader.readAsDataURL(file)
    })

/**
 * 图片 / 视频上传的共享逻辑（C-02）：
 * 校验（类型 + 体积）→ 调 uploadFn 或 base64 → 进度 → 失败提示（不吞异常）。
 * 具体「替换占位节点」由各自的 NodeView 负责。
 */
export function useUpload(options: UseUploadOptions) {
    const uploading = ref(false)
    const progress = ref(0)

    const validate = (file: File) => {
        const isAllowedType = options.allowedTypes.includes(file.type)
        const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
        const isAllowedExtension = options.allowedExtensions.includes(ext)

        if (!isAllowedType && !isAllowedExtension) {
            message.error(options.invalidTypeMessage)
            return false
        }
        if (file.size > options.maxSize.value) {
            message.error(`${options.tooLargeMessage(options.maxSize.value)}`)
            return false
        }
        if (!options.upload?.value && !options.allowBase64) {
            message.error(options.unavailableMessage ?? options.failedMessage)
            return false
        }
        return true
    }

    const perform = async (file: File, hooks: UploadHooks = {}): Promise<string | undefined> => {
        if (!validate(file)) return undefined

        uploading.value = true
        progress.value = 0
        const report = (percent: number) => {
            progress.value = percent
            hooks.onProgress?.(percent)
        }

        try {
            const src = options.upload?.value
                ? await options.upload.value(file, report)
                : await readAsDataURL(file, report)
            hooks.onSuccess?.(src)
            return src
        } catch (error) {
            // 不吞异常：控制台保留原始错误，界面给用户提示
            console.error(`[antdv-next-tiptap] ${options.failedMessage}`, error)
            message.error(options.failedMessage)
            hooks.onError?.(error)
            return undefined
        } finally {
            uploading.value = false
        }
    }

    return { uploading, progress, validate, perform }
}

/** 把字节数上限格式化成提示文案用的 MB（与视频口径一致） */
export const formatMaxSize = (bytes: number) => toMB(bytes)
