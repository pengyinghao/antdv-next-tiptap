import { onMounted, onUnmounted } from 'vue'

/**
 * highlight.js 主题样式表按页面共享一份：
 * - 第一个挂载的编辑器实例创建 <link>，之后的实例只增加引用计数
 * - 全部实例卸载后断开 MutationObserver 并移除 <link>，避免每个实例各插一个 link
 *
 * SSR 安全：所有 DOM 访问都在 onMounted 内，并显式判断 document 是否存在。
 */
let link: HTMLLinkElement | null = null
let observer: MutationObserver | null = null
let refCount = 0
let currentTheme: 'light' | 'dark' | null = null

const isClient = () => typeof document !== 'undefined' && !!document.head

const applyTheme = (dark: boolean) => {
    if (!link) return
    const theme = dark ? 'dark' : 'light'
    if (currentTheme === theme) return
    currentTheme = theme
    link.href = dark
        ? new URL('highlight.js/styles/github-dark.css', import.meta.url).href
        : new URL('highlight.js/styles/github.css', import.meta.url).href
}

const acquire = () => {
    if (!isClient()) return
    if (!link) {
        link = document.createElement('link')
        link.rel = 'stylesheet'
        link.dataset.tiptapHighlight = 'true'
        document.head.appendChild(link)
        currentTheme = null
    }
    refCount += 1
    applyTheme(document.documentElement.classList.contains('dark'))

    if (!observer) {
        observer = new MutationObserver(() =>
            applyTheme(document.documentElement.classList.contains('dark'))
        )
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
    currentTheme = null
}

export function useHighlighter() {
    onMounted(acquire)
    onUnmounted(release)
}
