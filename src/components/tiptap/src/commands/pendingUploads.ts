/**
 * 粘贴 / 拖拽上传的「待处理文件」登记表。
 *
 * 粘贴图片时先把文件登记成一个 id，写进占位节点（imageUpload）的 pendingId 属性，
 * 节点视图挂载后按 id 取回文件并真正开始上传 —— 这样粘贴/拖拽与工具栏本地上传
 * 复用同一套占位节点、进度展示与错误提示。
 *
 * File 对象不能进 doc（不可序列化），所以只把 id 写进节点属性，File 放在内存 Map 里。
 */
const pendingFiles = new Map<string, File>()

let seq = 0

export const registerPendingUpload = (file: File): string => {
    const id = `pending-${++seq}`
    pendingFiles.set(id, file)
    return id
}

/** 取出并删除，保证同一个占位节点只会触发一次上传 */
export const takePendingUpload = (id: string): File | undefined => {
    const file = pendingFiles.get(id)
    if (file) pendingFiles.delete(id)
    return file
}
