import { theme } from 'antdv-next'
import { computed, onMounted, onUnmounted, ref } from 'vue'

/** 编辑器主题模式：light / dark 强制，auto 跟随宿主 */
export type TiptapThemeMode = 'light' | 'dark' | 'auto'

// 模块级单例监听 html.dark，避免多编辑器页面重复挂载 MutationObserver
const sharedHtmlDark = ref(false)
let themeObserver: MutationObserver | null = null
let themeObserverRefCount = 0

const subscribeHtmlDark = () => {
    if (typeof document === 'undefined') return
    if (themeObserverRefCount === 0) {
        sharedHtmlDark.value = document.documentElement.classList.contains('dark')
        themeObserver = new MutationObserver(() => {
            sharedHtmlDark.value = document.documentElement.classList.contains('dark')
        })
        themeObserver.observe(document.documentElement, { attributeFilter: ['class'] })
    }
    themeObserverRefCount += 1
}

const unsubscribeHtmlDark = () => {
    themeObserverRefCount = Math.max(0, themeObserverRefCount - 1)
    if (themeObserverRefCount === 0) {
        themeObserver?.disconnect()
        themeObserver = null
    }
}

const parseColor = (color: string): [number, number, number] | null => {
    const value = color.trim().toLowerCase()
    if (!value) return null

    const hex = value.match(/^#([0-9a-f]{3,8})$/)
    if (hex) {
        const raw = hex[1]!
        if (raw.length === 3 || raw.length === 4) {
            return [
                parseInt(raw[0]! + raw[0]!, 16),
                parseInt(raw[1]! + raw[1]!, 16),
                parseInt(raw[2]! + raw[2]!, 16)
            ]
        }
        if (raw.length === 6 || raw.length === 8) {
            return [
                parseInt(raw.slice(0, 2), 16),
                parseInt(raw.slice(2, 4), 16),
                parseInt(raw.slice(4, 6), 16)
            ]
        }
    }

    const rgb = value.match(/^rgba?\(([^)]+)\)$/)
    if (rgb) {
        const parts = rgb[1]!.split(/[\s,/]+/).filter(Boolean)
        if (parts.length >= 3) {
            return [Number(parts[0]), Number(parts[1]), Number(parts[2])]
        }
    }

    return null
}

/** WCAG 相对亮度 */
const relativeLuminance = ([r, g, b]: [number, number, number]) => {
    const channel = (value: number) => {
        const c = value / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/**
 * 判断当前是否深色：
 * 1. `theme` prop 显式指定 light / dark 时直接返回
 * 2. auto 时优先跟随 antdv-next ConfigProvider 的 theme（darkAlgorithm 会把 colorBgContainer 变深）
 * 3. 同时兼容老用法：`<html class="dark">`
 */
export function useThemeMode(mode: () => TiptapThemeMode = () => 'auto') {
    const tokenResult = theme.useToken()
    const backgroundColor = computed(() => tokenResult?.token?.value?.colorBgContainer ?? '')

    const configProviderDark = computed(() => {
        const rgb = parseColor(backgroundColor.value)
        return rgb ? relativeLuminance(rgb) < 0.5 : false
    })

    onMounted(subscribeHtmlDark)
    onUnmounted(unsubscribeHtmlDark)

    const isDark = computed(() => {
        const current = mode()
        if (current === 'dark') return true
        if (current === 'light') return false
        return configProviderDark.value || sharedHtmlDark.value
    })

    return { isDark, configProviderDark, htmlDark: sharedHtmlDark }
}
