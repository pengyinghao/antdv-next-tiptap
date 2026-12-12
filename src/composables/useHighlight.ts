import { onMounted, onUnmounted } from 'vue'

/**
 * 按主题注入 highlight.js 样式。
 *
 * SSR 安全：所有 DOM 访问都放在 onMounted 内，并显式判断 document 是否存在，
 * 保证在 Node / Nuxt 服务端渲染阶段执行 setup 时不会因为 `document` 未定义而崩溃。
 */
export function useHighlighter() {
    let link: HTMLLinkElement | null = null
    let observer: MutationObserver | null = null

    const isClient = () => typeof document !== 'undefined' && !!document.documentElement

    const setTheme = (dark: boolean) => {
        if (!isClient()) return
        if (!link) {
            link = document.createElement('link')
            link.rel = 'stylesheet'
            document.head.appendChild(link)
        }
        link.href = dark
            ? new URL('highlight.js/styles/github-dark.css', import.meta.url).href
            : new URL('highlight.js/styles/github.css', import.meta.url).href
    }

    onMounted(() => {
        if (!isClient()) return
        setTheme(document.documentElement.classList.contains('dark'))
        observer = new MutationObserver(() =>
            setTheme(document.documentElement.classList.contains('dark'))
        )
        observer.observe(document.documentElement, { attributeFilter: ['class'] })
    })

    onUnmounted(() => {
        observer?.disconnect()
        observer = null
    })
}
