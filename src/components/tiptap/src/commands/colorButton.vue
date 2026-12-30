<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'
import type { Color, ColorValueType } from 'antdv-next'

import { computed, inject, ref, shallowRef, watch } from 'vue'

import { useLocale } from '@/composables/useLocale'

import { colorPresetsKey, editableKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'

type PickerColor = Extract<ColorValueType, string | { cleared: any }>

const props = defineProps<{
    editor?: Editor
    /** 图标 */
    icon: any
    /** 标题 */
    title: string
    /** 应用颜色的回调 */
    apply: (color: string) => void
    /** 获取当前颜色 */
    getColor?: () => string
}>()

const { t, has } = useLocale()
const tooltipDelay = useTooltipDelay()
const editable = inject(editableKey, ref(true))
const customPresets = inject(colorPresetsKey, ref(undefined))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

/** title 支持 locale key 或直接文字 */
const resolvedTitle = computed(() => (has(props.title) ? t(props.title as any) : props.title))

const DEFAULT_COLORS = [
    '#91caff',
    '#69b1ff',
    '#4096ff',
    '#1677ff',
    '#0958d9',
    '#ff7875',
    '#ffbb96',
    '#ffc069',
    '#ffe58f',
    '#d3f261',
    '#95de64',
    '#5cdbd3'
]

const PRESET_COLORS = computed(() => {
    const custom = customPresets.value
    if (custom?.length) {
        if (typeof custom[0] === 'string') {
            return [{ label: t('presetColors'), colors: custom as string[] }]
        }
        return custom as Array<{ label: string; colors: string[] }>
    }
    return [{ label: t('presetColors'), colors: DEFAULT_COLORS }]
})

const open = ref(false)
const color = shallowRef<PickerColor>(props.getColor?.() ?? '#000000')
const currColor = ref('')

const displayColor = computed(() => {
    if (typeof color.value === 'string') return color.value
    return (color.value as any)?.toHexString?.() ?? '#000000'
})

watch(
    () => props.getColor?.(),
    (newColor) => {
        if (newColor !== undefined) {
            color.value = newColor as PickerColor
            currColor.value = ''
        }
    },
    { immediate: true }
)

watch(open, (visible) => {
    if (!visible) return
    color.value = (props.getColor?.() ?? '#000000') as PickerColor
    currColor.value = ''
})

const handleColorChange = (val: Color) => {
    currColor.value = val.toHexString()
}

const handleClear = () => {
    currColor.value = ''
    props.apply('')
    open.value = false
}

const handleConfirm = () => {
    const target = currColor.value || displayColor.value
    currColor.value = ''
    open.value = false
    props.apply(target)
}
</script>

<template>
    <a-color-picker
        v-model:value="color"
        v-model:open="open"
        :presets="PRESET_COLORS"
        :arrow="false"
        :disabled="!isEditable"
        format="hex"
        @change="handleColorChange"
    >
        <template #panelRender="{ panel }">
            <component :is="panel" />
            <div class="color-footer">
                <a-button size="small" @click="handleClear">{{ t('colorClear') }}</a-button>
                <a-button size="small" type="primary" @click="handleConfirm">{{
                    t('confirm')
                }}</a-button>
            </div>
        </template>
        <a-tooltip
            :mouse-enter-delay="tooltipDelay"
            :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
            :title="resolvedTitle"
        >
            <ToolbarButtonView
                :label="resolvedTitle"
                has-popup
                :expanded="open"
                :disabled="!isEditable"
            >
                <div class="flex flex-col items-center gap-1px">
                    <component :is="icon"></component>
                    <span class="color-swatch" :style="{ background: displayColor }" />
                </div>
            </ToolbarButtonView>
        </a-tooltip>
    </a-color-picker>
</template>

<style lang="scss" scoped>
.color-swatch {
    @apply w-14px h-2px rounded-full block;
}

.color-footer {
    @apply gap-8px flex justify-end items-center px-8px py-6px;
}
</style>
