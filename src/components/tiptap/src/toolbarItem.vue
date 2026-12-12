<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { useLocale } from '@/composables/useLocale'

import type { ToolbarButton, ToolbarComponent } from './extensions/types'

import ToolbarButtonView from './toolbarButton.vue'

const props = defineProps<{
    item: ToolbarButton | ToolbarComponent
    editor?: Editor
}>()

const { t, has } = useLocale()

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
    <a-tooltip v-else-if="!isComponent(item)" :title="resolvedTitle" placement="bottom">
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

<style lang="scss" scoped>
.toolbar-btn {
    @apply cursor-pointer w-40px h-40px flex-center rounded-6px transition-base flex-shrink-0;
    @apply text-text hover:bg-ant-primary-bg hover:text-primary;

    &.active {
        @apply bg-ant-primary-bg text-primary-text;
    }

    &.disabled {
        @apply opacity-30 cursor-not-allowed pointer-events-none;
    }
}
</style>
