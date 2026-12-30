import type { Ref } from 'vue'

import { message } from 'antdv-next'
import { ref } from 'vue'

import type { UploadFn } from '../tiptapProps'

import { toMB } from '../uploadLimits'
import { enqueueUpload } from './pendingUploads'

type MessageResolver = string | (() => string)

const resolveMessage = (msg: MessageResolver): string => (typeof msg === 'function' ? msg() : msg)

const isAbortError = (error: unknown, signal?: AbortSignal): boolean => {
    if (signal?.aborted) return true
    if (error instanceof DOMException && error.name === 'AbortError') return true
    return (
        typeof error === 'object' &&
        error !== null &&
        (error as { name?: string }).name === 'AbortError'
    )
}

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
    /** 未配置上传函数且不允许 base64 时的提示文案（支持 getter 以响应运行时 locale 切换） */
    unavailableMessage?: MessageResolver
    /** 类型不合法 */
    invalidTypeMessage: MessageResolver
    /** 体积超限（参数是上限字节数） */
    tooLargeMessage: (max: number) => string
    /** 上传失败 */
    failedMessage: MessageResolver
    /** 是否允许 base64 兜底（图片 true，视频 false） */
    allowBase64?: boolean
    /** 并发上限（默认 3） */
    concurrency?: number
}

const readAsDataURL = (file: File, onProgress?: (percent: number) => void, signal?: AbortSignal) =>
    new Promise<string>((resolve, reject) => {
        if (signal?.aborted) {
            reject(new DOMException('Upload aborted', 'AbortError'))
            return
        }
        const reader = new FileReader()
        const onAbort = () => {
            reader.abort()
            reject(new DOMException('Upload aborted', 'AbortError'))
        }
        signal?.addEventListener('abort', onAbort, { once: true })
        const cleanup = () => signal?.removeEventListener('abort', onAbort)
        reader.onload = () => {
            cleanup()
            resolve(reader.result as string)
        }
        reader.onerror = () => {
            cleanup()
            reject(reader.error ?? new Error('FileReader failed'))
        }
        reader.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0) {
                onProgress?.(Math.round((event.loaded / event.total) * 100))
            }
        }
        reader.readAsDataURL(file)
    })

/**
 * 图片 / 视频上传的共享逻辑（C-02 / B1-04 / UX-04）：
 * 校验（类型 + 体积）→ 受控并发队列 → 调 uploadFn 或 base64 → 进度 → 失败重试 / 取消。
 * 具体「替换占位节点」由各自的 NodeView 负责。
 */
export function useUpload(options: UseUploadOptions) {
    const uploading = ref(false)
    const progress = ref(0)
    const failed = ref(false)
    const lastFile = ref<File | null>(null)
    let controller: AbortController | null = null

    const abort = () => {
        controller?.abort()
        controller = null
    }

    const validate = (file: File) => {
        const isAllowedType = options.allowedTypes.includes(file.type)
        const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
        const isAllowedExtension = options.allowedExtensions.includes(ext)

        if (!isAllowedType && !isAllowedExtension) {
            message.error(resolveMessage(options.invalidTypeMessage))
            return false
        }
        if (file.size > options.maxSize.value) {
            message.error(`${options.tooLargeMessage(options.maxSize.value)}`)
            return false
        }
        if (!options.upload?.value && !options.allowBase64) {
            const unavailable = options.unavailableMessage ?? options.failedMessage
            message.error(resolveMessage(unavailable))
            return false
        }
        return true
    }

    const perform = async (file: File, hooks: UploadHooks = {}): Promise<string | undefined> => {
        lastFile.value = file
        if (!validate(file)) {
            failed.value = true
            return undefined
        }

        abort()
        const currentController = new AbortController()
        controller = currentController
        uploading.value = true
        failed.value = false
        progress.value = 0

        const report = (percent: number) => {
            if (currentController.signal.aborted) return
            progress.value = percent
            hooks.onProgress?.(percent)
        }

        try {
            const src = await enqueueUpload(
                () =>
                    currentController.signal.aborted
                        ? Promise.reject(new DOMException('Upload aborted', 'AbortError'))
                        : options.upload?.value
                          ? options.upload.value(file, report, currentController.signal)
                          : readAsDataURL(file, report, currentController.signal),
                options.concurrency ?? 3
            )
            if (currentController.signal.aborted) return undefined
            hooks.onSuccess?.(src)
            return src
        } catch (error) {
            if (isAbortError(error, currentController.signal)) {
                return undefined
            }
            failed.value = true
            const failedMsg = resolveMessage(options.failedMessage)
            // 不吞异常：控制台保留原始错误，界面给用户提示
            console.error(`[antdv-next-tiptap] ${failedMsg}`, error)
            message.error(failedMsg)
            hooks.onError?.(error)
            return undefined
        } finally {
            if (controller === currentController) controller = null
            uploading.value = false
        }
    }

    const retry = async (hooks: UploadHooks = {}): Promise<string | undefined> => {
        if (!lastFile.value) return undefined
        return perform(lastFile.value, hooks)
    }

    return { uploading, progress, failed, lastFile, validate, perform, abort, retry }
}

/** 把字节数上限格式化成提示文案用的 MB（与视频口径一致） */
export const formatMaxSize = (bytes: number) => toMB(bytes)
