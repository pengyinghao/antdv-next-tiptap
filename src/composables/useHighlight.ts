import type { Ref } from 'vue'

import { onMounted, onUnmounted, watch } from 'vue'

/**
 * highlight.js 主题样式表按页面共享一份：
 * - 第一个挂载的编辑器实例创建 <link>，之后的实例只增加引用计数
 * - 全部实例卸载后断开 MutationObserver 并移除 <link>
 *
 * 主题由宿主的 `--tiptap-highlight-theme` / `--tiptap-highlight-theme-dark` CSS 变量驱动：
 * 值可以是内置主题名（github / github-dark），也可以直接是 CDN / 本地 CSS 完整 URL。
 *
 * SSR 安全：所有 DOM 访问都在 onMounted / watch 回调里，并显式判断 document 是否存在。
 */

/** 随包内置的主题（其它主题请用 CSS 变量传完整 URL，避免把更多主题打进包里） */
const STYLE_URLS: Record<string, string> = {
    github: new URL('highlight.js/styles/github.css', import.meta.url).href,
    'github-dark': new URL('highlight.js/styles/github-dark.css', import.meta.url).href
}

const isAbsoluteUrl = (value: string) =>
    /^(https?:)?\/\//.test(value) || value.startsWith('/') || value.startsWith('data:')

const resolveStyleUrl = (value: string, fallback: keyof typeof STYLE_URLS) => {
    if (!value) return STYLE_URLS[fallback] ?? ''
    if (isAbsoluteUrl(value)) return value
    return STYLE_URLS[value] ?? STYLE_URLS[fallback] ?? ''
}

const readCssVariable = (element: HTMLElement | null | undefined, name: string) => {
    if (!element) return ''
    // 行内样式优先（宿主/测试里常用 style 覆盖），其次读计算样式
    const inline = element.style.getPropertyValue(name).trim()
    if (inline) return inline
    if (typeof window === 'undefined') return ''
    return window.getComputedStyle(element).getPropertyValue(name).trim()
}

let link: HTMLLinkElement | null = null
let observer: MutationObserver | null = null
let refCount = 0
let currentHref = ''

const isClient = () => typeof document !== 'undefined' && !!document.head

const applyTheme = (element: HTMLElement | null | undefined, dark: boolean) => {
    if (!isClient() || !link) return

    const variable = dark ? '--tiptap-highlight-theme-dark' : '--tiptap-highlight-theme'
    const fallback = dark ? 'github-dark' : 'github'
    const href = resolveStyleUrl(readCssVariable(element, variable), fallback)

    if (!href || href === currentHref) return
    currentHref = href
    link.href = href
}

const acquire = () => {
    if (!isClient()) return
    if (!link) {
        link = document.createElement('link')
        link.rel = 'stylesheet'
        link.dataset.tiptapHighlight = 'true'
        document.head.appendChild(link)
        currentHref = ''
    }
    refCount += 1

    if (!observer) {
        // 变量可能挂在 html / body 的 class 上（例如主题切换），统一监听 class 变化
        observer = new MutationObserver(() => {
            if (typeof document === 'undefined') return
            const element = document.querySelector<HTMLElement>('.editor')
            const dark = document.documentElement.classList.contains('dark')
            applyTheme(element, dark)
        })
        observer.observe(document.documentElement, { attributeFilter: ['class'] })
    }
}

const release = () => {
    refCount = Math.max(0, refCount - 1)
    if (refCount > 0) return

    observer?.disconnect()
    observer = null
    link?.remove()
    link = null
    currentHref = ''
}

export interface UseHighlighterOptions {
    /** 读取 --tiptap-highlight-theme* 变量的宿主元素 */
    target?: Ref<HTMLElement | null | undefined>
    /** 当前是否深色（由 useThemeMode 提供，跟随 ConfigProvider / html.dark） */
    isDark: Ref<boolean>
}

export function useHighlighter(options: UseHighlighterOptions) {
    const sync = () => applyTheme(options.target?.value, options.isDark.value)

    onMounted(() => {
        acquire()
        sync()
    })

    watch(() => options.isDark.value, sync)

    onUnmounted(release)
}
