<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'
import type { PropType, VNode } from 'vue'

import { computed, defineComponent, inject, ref } from 'vue'

import { useLocale } from '@/composables/useLocale'

import type { ToolbarButton, ToolbarComponent } from './extensions/types'

import { editableKey } from './injectionKeys'
import ToolbarButtonView from './toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from './tooltip'

// 稳定组件引用：避免内联箭头函数导致每次父组件重渲染都销毁重建子组件
const RenderToolbarComponent = defineComponent({
    name: 'RenderToolbarComponent',
    props: {
        renderFn: {
            type: Function as PropType<(editor: Editor) => VNode>,
            required: true
        },
        editor: {
            type: Object as PropType<Editor>,
            required: true
        }
    },
    setup(componentProps) {
        return () => componentProps.renderFn(componentProps.editor)
    }
})

const props = defineProps<{
    item: ToolbarButton | ToolbarComponent
    editor?: Editor
}>()

const { t, has } = useLocale()
const tooltipDelay = useTooltipDelay()
const editable = inject(editableKey, ref(true))

const isComponent = (i: typeof props.item): i is ToolbarComponent =>
    'type' in i && i.type === 'component'

const isActive = computed(
    () => !isComponent(props.item) && !!props.editor && !!props.item.isActive?.(props.editor)
)
const isDisabled = computed(() => {
    if (isComponent(props.item) || !props.editor) return false
    if (!editable.value && !props.item.allowInReadonly) return true
    return !!props.item.isDisabled?.(props.editor)
})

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
    <RenderToolbarComponent
        v-if="isComponent(item) && editor"
        :render-fn="componentItem.render"
        :editor="editor"
    />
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
            @click="editor && !isDisabled && buttonItem.action(editor)"
        >
            <component :is="buttonItem.icon"></component>
        </ToolbarButtonView>
    </a-tooltip>
</template>

<style lang="scss" scoped></style>
