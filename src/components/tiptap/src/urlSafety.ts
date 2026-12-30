/**
 * URL 协议安全白名单校验：
 * - 先去除 ASCII 控制字符与首尾空白，避免 `\tjavascript:` / `java\nscript:` 等绕过
 * - 显式拒绝 javascript: / vbscript: / data:（图片仅放行光栅图 base64）/ file: 等危险协议
 */

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]+/g
const SCHEME_RE = /^([a-zA-Z][a-zA-Z0-9+.-]*):/
const SAFE_LINK_SCHEMES = new Set(['http', 'https', 'mailto', 'tel'])
const SAFE_MEDIA_SCHEMES = new Set(['http', 'https', 'blob'])
const SAFE_IMAGE_DATA_URL_RE =
    /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon);base64,[a-zA-Z0-9+/=\s]+$/i

const sanitizeUrlInput = (raw: string): string => raw.replace(CONTROL_CHARS_RE, '').trim()

const extractScheme = (url: string): string | null => {
    const match = SCHEME_RE.exec(url)
    return match ? match[1]!.toLowerCase() : null
}

/** 校验超链接 URL：允许 http/https/mailto/tel 或相对路径 */
export const isSafeLinkUrl = (raw: string): boolean => {
    const url = sanitizeUrlInput(raw)
    if (!url) return false
    const scheme = extractScheme(url)
    if (!scheme) return true
    return SAFE_LINK_SCHEMES.has(scheme)
}

/** 校验图片 URL：允许 http/https/blob、相对路径或合法光栅图 base64（拒绝 SVG 防 XSS） */
export const isSafeImageUrl = (raw: string): boolean => {
    const url = sanitizeUrlInput(raw)
    if (!url) return false
    const scheme = extractScheme(url)
    if (!scheme) return true
    if (scheme === 'data') return SAFE_IMAGE_DATA_URL_RE.test(url)
    return SAFE_MEDIA_SCHEMES.has(scheme)
}

/** 校验视频 URL：允许 http/https/blob 或相对路径 */
export const isSafeVideoUrl = (raw: string): boolean => {
    const url = sanitizeUrlInput(raw)
    if (!url) return false
    const scheme = extractScheme(url)
    if (!scheme) return true
    return SAFE_MEDIA_SCHEMES.has(scheme)
}
