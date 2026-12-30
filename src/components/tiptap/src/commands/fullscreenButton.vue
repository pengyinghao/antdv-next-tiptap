<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import FullscreenExitLineIcon from '@/assets/icons/ri--fullscreen-exit-line.svg'
import FullscreenLineIcon from '@/assets/icons/ri--fullscreen-line.svg'
import { useLocale } from '@/composables/useLocale'

import ToolbarButtonView from '../toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'

const FULLSCREEN_FALLBACK_CLASS = 'antdv-tiptap--fullscreen'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()

const isNativeFullscreen = ref(false)
const isFallbackFullscreen = ref(false)
const isFullscreen = computed(() => isNativeFullscreen.value || isFallbackFullscreen.value)

let fallbackEl: HTMLElement | null = null

const getRootEl = () => {
    if (!props.editor || props.editor.isDestroyed) return null
    try {
        return props.editor.view.dom.closest('.antdv-tiptap, .editor') as HTMLElement | null
    } catch {
        return null
    }
}

const exitFallback = () => {
    fallbackEl?.classList.remove(FULLSCREEN_FALLBACK_CLASS)
    fallbackEl = null
    isFallbackFullscreen.value = false
}

const enterFallback = (el: HTMLElement) => {
    fallbackEl = el
    el.classList.add(FULLSCREEN_FALLBACK_CLASS)
    isFallbackFullscreen.value = true
}

const onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isFallbackFullscreen.value) {
        e.preventDefault()
        exitFallback()
    }
}

watch(isFallbackFullscreen, (active) => {
    if (typeof document === 'undefined') return
    if (active) {
        document.addEventListener('keydown', onKeydown)
    } else {
        document.removeEventListener('keydown', onKeydown)
    }
})

const toggle = async () => {
    const el = getRootEl()
    if (!el) return

    if (isFallbackFullscreen.value) {
        exitFallback()
        return
    }

    if (document.fullscreenElement === el) {
        try {
            if (typeof document.exitFullscreen === 'function') {
                await document.exitFullscreen()
            }
        } catch {
            // 忽略浏览器拒绝退出全屏的异常
        }
        return
    }

    const canNative =
        typeof el.requestFullscreen === 'function' && document.fullscreenEnabled !== false
    if (!canNative) {
        enterFallback(el)
        return
    }

    try {
        await el.requestFullscreen()
    } catch {
        // iOS Safari 等环境或权限拒绝时降级为 CSS position: fixed 全屏
        enterFallback(el)
    }
}

const onFullscreenChange = () => {
    const el = getRootEl()
    isNativeFullscreen.value = !!el && document.fullscreenElement === el
}

onMounted(() => document.addEventListener('fullscreenchange', onFullscreenChange))
onUnmounted(() => {
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    document.removeEventListener('keydown', onKeydown)
    exitFallback()
})
</script>

<template>
    <a-tooltip
        :mouse-enter-delay="tooltipDelay"
        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
        :title="isFullscreen ? t('exitFullscreen') : t('fullscreen')"
        placement="bottom"
    >
        <ToolbarButtonView
            :label="isFullscreen ? t('exitFullscreen') : t('fullscreen')"
            toggle
            :active="isFullscreen"
            @click="toggle"
        >
            <FullscreenExitLineIcon v-if="isFullscreen"></FullscreenExitLineIcon>
            <FullscreenLineIcon v-else></FullscreenLineIcon>
        </ToolbarButtonView>
    </a-tooltip>
</template>

<style lang="scss" scoped></style>
