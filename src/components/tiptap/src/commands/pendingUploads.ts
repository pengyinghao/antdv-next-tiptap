/**
 * 粘贴 / 拖拽上传的「待处理文件」登记表与受控并发队列。
 *
 * 粘贴图片时先把文件登记成一个 id，写进占位节点（imageUpload）的 pendingId 属性，
 * 节点视图挂载后按 id 取回文件并真正开始上传 —— 这样粘贴/拖拽与工具栏本地上传
 * 复用同一套占位节点、进度展示与错误提示。
 *
 * File 对象不能进 doc（不可序列化），所以只把 id 写进节点属性，File 放在内存 Map 里，
 * 并设置 TTL 自动回收，防止占位节点未挂载或异常中止时泄漏内存。
 */

interface PendingEntry {
    file: File
    timer: ReturnType<typeof setTimeout>
}

export const PENDING_UPLOAD_TTL_MS = 5 * 60 * 1000

const pendingFiles = new Map<string, PendingEntry>()

let seq = 0

export const registerPendingUpload = (file: File, ttlMs = PENDING_UPLOAD_TTL_MS): string => {
    const id = `pending-${++seq}`
    const timer = setTimeout(() => {
        pendingFiles.delete(id)
    }, ttlMs)
    pendingFiles.set(id, { file, timer })
    return id
}

/** 取出并删除，保证同一个占位节点只会触发一次上传 */
export const takePendingUpload = (id: string): File | undefined => {
    const entry = pendingFiles.get(id)
    if (!entry) return undefined
    clearTimeout(entry.timer)
    pendingFiles.delete(id)
    return entry.file
}

/** 主动清理未消费的待上传文件 */
export const removePendingUpload = (id: string): void => {
    const entry = pendingFiles.get(id)
    if (!entry) return
    clearTimeout(entry.timer)
    pendingFiles.delete(id)
}

export const pendingUploadCount = (): number => pendingFiles.size

let activeUploads = 0
const uploadQueue: Array<() => void> = []

/** 受控并发上传队列（默认最多 3 个并发，避免多图粘贴打满连接） */
export const enqueueUpload = <T>(task: () => Promise<T>, concurrency = 3): Promise<T> =>
    new Promise<T>((resolve, reject) => {
        const run = () => {
            activeUploads += 1
            task()
                .then(resolve, reject)
                .finally(() => {
                    activeUploads = Math.max(0, activeUploads - 1)
                    const next = uploadQueue.shift()
                    if (next) next()
                })
        }

        if (activeUploads < concurrency) {
            run()
        } else {
            uploadQueue.push(run)
        }
    })
