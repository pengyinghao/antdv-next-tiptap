<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { onMounted, onUnmounted, ref } from 'vue'

import FullscreenExitLineIcon from '@/assets/icons/ri--fullscreen-exit-line.svg'
import FullscreenLineIcon from '@/assets/icons/ri--fullscreen-line.svg'
import { useLocale } from '@/composables/useLocale'

import ToolbarButtonView from '../toolbarButton.vue'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()

const isFullscreen = ref(false)

const toggle = () => {
    const el = props.editor.view.dom.closest('.antdv-tiptap, .editor') as HTMLElement | null
    if (!el) return
    if (!document.fullscreenElement) {
        el.requestFullscreen()
    } else {
        document.exitFullscreen()
    }
}

const onFullscreenChange = () => {
    isFullscreen.value = !!document.fullscreenElement
}

onMounted(() => document.addEventListener('fullscreenchange', onFullscreenChange))
onUnmounted(() => document.removeEventListener('fullscreenchange', onFullscreenChange))
</script>

<template>
    <a-tooltip :title="isFullscreen ? t('exitFullscreen') : t('fullscreen')" placement="bottom">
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

<style lang="scss" scoped>
.toolbar-btn {
    @apply cursor-pointer w-40px h-40px flex-center rounded-6px transition-base flex-shrink-0;
    @apply text-text hover:bg-ant-primary-bg hover:text-primary;
}
</style>
