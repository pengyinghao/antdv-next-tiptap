import { Extension, type Editor } from '@tiptap/core'

import PrintLineIcon from '@/assets/icons/ri--printer-line.svg'

import type { EditorPlugin } from './types'

/**
 * 打印实现（稳定版）：
 * - 不再用 document.write、不再抓取全站 <style>/<link>、不再固定 500/800ms 等待
 * - 把内容克隆到一个只属于打印的容器里，用 @media print 把页面其它节点隐藏，
 *   直接复用宿主已经加载的样式（输出效果和编辑器里看到的一致）
 * - 打印结束（afterprint）后清理容器与样式节点
 */

const PRINT_ROOT_CLASS = 'antdv-tiptap-print-root'
const PRINT_STYLE_ID = 'antdv-tiptap-print-style'

export interface PrintOptions {
    /** 打印时是否保留文字颜色与背景高亮（默认 false，强制黑字打印） */
    preserveColors?: boolean
    /** 等待图片加载的超时毫秒数（默认 5000） */
    imageTimeout?: number
}

const buildPrintCss = (preserveColors: boolean) => `
@media screen {
    .${PRINT_ROOT_CLASS} {
        display: none !important;
    }
}
@media print {
    body > *:not(.${PRINT_ROOT_CLASS}) {
        display: none !important;
    }
    html,
    body {
        height: auto !important;
        overflow: visible !important;
        background: #fff !important;
    }
    .${PRINT_ROOT_CLASS} {
        display: block !important;
        width: auto !important;
        max-width: none !important;
        margin: 0 !important;
        border: 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
    }
    .${PRINT_ROOT_CLASS} .antdv-tiptap-content {
        height: auto !important;
        max-height: none !important;
        overflow: visible !important;
    }
    .${PRINT_ROOT_CLASS} .tiptap {
        height: auto !important;
        max-height: none !important;
        overflow: visible !important;
        padding: 0 !important;
    }
    .${PRINT_ROOT_CLASS} .tiptap img[data-display='left'] {
        float: left !important;
        margin: 4px 8px 4px 0 !important;
    }
    .${PRINT_ROOT_CLASS} .tiptap img[data-display='right'] {
        float: right !important;
        margin: 4px 0 4px 8px !important;
    }
    .${PRINT_ROOT_CLASS} .tiptap h1,
    .${PRINT_ROOT_CLASS} .tiptap h2,
    .${PRINT_ROOT_CLASS} .tiptap h3,
    .${PRINT_ROOT_CLASS} .tiptap h4,
    .${PRINT_ROOT_CLASS} .tiptap h5,
    .${PRINT_ROOT_CLASS} .tiptap img,
    .${PRINT_ROOT_CLASS} .tiptap table,
    .${PRINT_ROOT_CLASS} .tiptap blockquote,
    .${PRINT_ROOT_CLASS} .tiptap pre {
        break-inside: avoid;
        page-break-inside: avoid;
    }
    ${
        preserveColors
            ? `
    .${PRINT_ROOT_CLASS} .tiptap,
    .${PRINT_ROOT_CLASS} .tiptap * {
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
    }`
            : `
    .${PRINT_ROOT_CLASS} .tiptap,
    .${PRINT_ROOT_CLASS} .tiptap * {
        color: #000 !important;
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
    }
    .${PRINT_ROOT_CLASS} .tiptap a {
        color: #000 !important;
        text-decoration: underline;
    }`
    }
    @page {
        margin: 16mm;
    }
}
`

let printRoot: HTMLElement | null = null
let printStyle: HTMLStyleElement | null = null
let cleanupHandler: (() => void) | null = null

/** 清理打印用的临时 DOM 与监听（重复调用安全） */
export const cleanupPrint = () => {
    if (cleanupHandler) {
        window.removeEventListener('afterprint', cleanupHandler)
        cleanupHandler = null
    }
    printRoot?.remove()
    printStyle?.remove()
    printRoot = null
    printStyle = null
}

const buildPrintableContent = (html: string) => {
    const content = document.createElement('div')
    content.className = 'antdv-tiptap-content'

    const body = document.createElement('div')
    body.className = 'tiptap'
    body.innerHTML = html

    // 打印不需要编辑器交互痕迹
    body.querySelectorAll('[contenteditable]').forEach((node) =>
        node.removeAttribute('contenteditable')
    )
    body.querySelectorAll('.ProseMirror-selectednode, .selectedCell').forEach((node) => {
        node.classList.remove('ProseMirror-selectednode', 'selectedCell')
    })
    body.querySelectorAll('.column-resize-handle, .image-toolbar, .video-toolbar').forEach((node) =>
        node.remove()
    )

    content.appendChild(body)
    return content
}

const waitForImages = async (root: HTMLElement, timeout = 5000) => {
    const images = Array.from(root.querySelectorAll('img')).filter((image) => !image.complete)
    if (images.length) {
        const waitAll = Promise.all(
            images.map(
                (image) =>
                    new Promise<void>((resolve) => {
                        image.addEventListener('load', () => resolve(), { once: true })
                        image.addEventListener('error', () => resolve(), { once: true })
                    })
            )
        )
        let timer: ReturnType<typeof setTimeout> | null = null
        const waitTimeout = new Promise<void>((resolve) => {
            timer = setTimeout(resolve, timeout)
        })
        await Promise.race([waitAll, waitTimeout])
        if (timer !== null) clearTimeout(timer)
    }
    await document.fonts?.ready.catch(() => undefined)
}

/**
 * 用「隐藏打印容器 + @media print」的方式打印编辑器内容。
 * 多次调用会先清理上一次的临时节点。
 */
export const printEditor = async (editor: Editor, options: PrintOptions = {}) => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return

    cleanupPrint()

    const storageOptions = (editor.storage as { print?: PrintOptions }).print
    const preserveColors = options.preserveColors ?? storageOptions?.preserveColors ?? false

    const root = document.createElement('div')
    root.className = `antdv-tiptap ${PRINT_ROOT_CLASS}`
    if (editor.isEditable) root.dataset.editable = 'true'
    root.appendChild(buildPrintableContent(editor.getHTML()))
    document.body.appendChild(root)

    const style = document.createElement('style')
    style.id = PRINT_STYLE_ID
    style.textContent = buildPrintCss(preserveColors)
    document.head.appendChild(style)

    printRoot = root
    printStyle = style

    cleanupHandler = () => cleanupPrint()
    window.addEventListener('afterprint', cleanupHandler, { once: true })

    // 等图片与字体就绪（带超时兜底，不永久阻塞打印）
    await waitForImages(root, options.imageTimeout ?? 5000)
    window.print()
}

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        print: {
            /** 打印当前编辑器内容 */
            print: (options?: PrintOptions) => ReturnType
        }
    }
}

const PrintCommand = Extension.create({
    name: 'print',
    addStorage() {
        return {
            preserveColors: false
        }
    },
    addCommands() {
        return {
            print: (options?: PrintOptions) => () => {
                void printEditor(this.editor, options)
                return true
            }
        }
    }
})

export const printPlugin: EditorPlugin = {
    name: 'print',
    extensions: [PrintCommand],
    toolbar: [
        { divider: true },
        {
            icon: PrintLineIcon,
            title: 'print',
            allowInReadonly: true,
            action: (editor: Editor) => {
                editor.commands.print()
            }
        }
    ]
}
