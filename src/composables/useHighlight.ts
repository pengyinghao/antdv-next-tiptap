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

interface HighlighterEntry {
    target?: Ref<HTMLElement | null | undefined>
    isDark: Ref<boolean>
    enabled?: Ref<boolean>
}

let link: HTMLLinkElement | null = null
let observer: MutationObserver | null = null
let currentHref = ''
const entries = new Set<HighlighterEntry>()

const isClient = () => typeof document !== 'undefined' && !!document.head

const getActiveEntries = () => Array.from(entries).filter((entry) => entry.enabled?.value !== false)

const ensureLink = () => {
    if (!isClient()) return
    if (!link) {
        link = document.createElement('link')
        link.rel = 'stylesheet'
        link.dataset.tiptapHighlight = 'true'
        document.head.appendChild(link)
        currentHref = ''
    }
}

const removeLink = () => {
    link?.remove()
    link = null
    currentHref = ''
}

const applyTheme = (element: HTMLElement | null | undefined, dark: boolean) => {
    if (!isClient() || !link) return

    const variable = dark ? '--tiptap-highlight-theme-dark' : '--tiptap-highlight-theme'
    const fallback = dark ? 'github-dark' : 'github'
    const href = resolveStyleUrl(readCssVariable(element, variable), fallback)

    if (!href || href === currentHref) return
    currentHref = href
    link.href = href
}

/** 由活跃实例列表驱动主题同步：有 target 的实例完全信任其 useThemeMode().isDark，不再盲读 html.dark */
const syncAll = () => {
    if (!isClient()) return
    const active = getActiveEntries()
    if (!active.length) {
        removeLink()
        return
    }
    ensureLink()
    const current = active[active.length - 1]!
    const dark = current.target
        ? current.isDark.value
        : current.isDark.value || document.documentElement.classList.contains('dark')
    applyTheme(current.target?.value, dark)
}

const ensureObserver = () => {
    if (!isClient() || observer) return
    // 仅在存在无 target 的独立调用或 CSS 变量依赖 ancestor class 时重新同步
    observer = new MutationObserver(() => {
        if (typeof document === 'undefined') return
        syncAll()
    })
    observer.observe(document.documentElement, { attributeFilter: ['class'] })
}

const registerEntry = (entry: HighlighterEntry) => {
    if (!isClient()) return
    entries.add(entry)
    ensureObserver()
    syncAll()
}

const unregisterEntry = (entry: HighlighterEntry) => {
    entries.delete(entry)
    if (entries.size === 0) {
        observer?.disconnect()
        observer = null
        removeLink()
        return
    }
    syncAll()
}

export interface UseHighlighterOptions {
    /** 读取 --tiptap-highlight-theme* 变量的宿主元素 */
    target?: Ref<HTMLElement | null | undefined>
    /** 当前是否深色（由 useThemeMode 提供，跟随 ConfigProvider / html.dark） */
    isDark: Ref<boolean>
    /** 是否启用高亮样式注入（例如 codeBlock 被禁用时传 false） */
    enabled?: Ref<boolean>
}

export function useHighlighter(options: UseHighlighterOptions) {
    const entry: HighlighterEntry = {
        target: options.target,
        isDark: options.isDark,
        enabled: options.enabled
    }

    onMounted(() => registerEntry(entry))

    watch([() => options.isDark.value, () => options.enabled?.value], syncAll)

    onUnmounted(() => unregisterEntry(entry))
}
