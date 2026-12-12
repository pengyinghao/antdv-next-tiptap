<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { useLocale } from '@/composables/useLocale'

import type { ToolbarButton, ToolbarComponent } from './extensions/types'

import ToolbarButtonView from './toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from './tooltip'

const props = defineProps<{
    item: ToolbarButton | ToolbarComponent
    editor?: Editor
}>()

const { t, has } = useLocale()
const tooltipDelay = useTooltipDelay()

const isComponent = (i: typeof props.item): i is ToolbarComponent =>
    'type' in i && i.type === 'component'

const isActive = computed(
    () => !isComponent(props.item) && !!props.editor && !!props.item.isActive?.(props.editor)
)
const isDisabled = computed(
    () => !isComponent(props.item) && !!props.editor && !!props.item.isDisabled?.(props.editor)
)

const componentItem = computed(() => {
    return props.item as ToolbarComponent
})

const buttonItem = computed(() => {
    return props.item as ToolbarButton
})

/** 将 title 当作 locale key 查，查不到原样返回 */
const resolvedTitle = computed(() => {
    const raw = buttonItem.value.title
    return has(raw) ? t(raw as any) : raw
})
</script>

<template>
    <component v-if="isComponent(item) && editor" :is="() => componentItem.render(editor!)" />
    <a-tooltip
        :mouse-enter-delay="tooltipDelay"
        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
        v-else-if="!isComponent(item)"
        :title="resolvedTitle"
        placement="bottom"
    >
        <ToolbarButtonView
            :label="resolvedTitle"
            toggle
            :active="isActive"
            :disabled="isDisabled"
            @click="editor && buttonItem.action(editor)"
        >
            <component :is="buttonItem.icon"></component>
        </ToolbarButtonView>
    </a-tooltip>
</template>

<style lang="scss" scoped></style>
