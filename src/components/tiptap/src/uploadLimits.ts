/** 图片上传体积上限：10MB（未提供 uploadImage 时会转成 base64 内嵌，太大不适合进 modelValue） */
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024

/** 视频上传体积上限：100MB */
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024

/** 把字节数格式化成展示用的 MB 文案 */
export const toMB = (bytes: number) => `${Math.round(bytes / 1024 / 1024)}MB`
