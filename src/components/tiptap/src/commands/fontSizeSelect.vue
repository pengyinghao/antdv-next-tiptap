<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, ref } from 'vue'

import { useLocale } from '@/composables/useLocale'

import { editableKey, fontSizesKey } from '../injectionKeys'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()
const editable = inject(editableKey, ref(true))
const customSizes = inject(fontSizesKey, ref(undefined))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

const DEFAULT_SIZE_OPTIONS = ['12', '14', '16', '18', '20', '24', '28', '32', '36', '48'].map(
    (s) => ({
        label: s,
        value: `${s}px`
    })
)

/** 字号选项 - 支持宿主通过 fontSizes prop 自定义 */
const SIZE_OPTIONS = computed(() => {
    if (!customSizes.value?.length) return DEFAULT_SIZE_OPTIONS
    return customSizes.value.map((item) =>
        typeof item === 'string' ? { label: item.replace(/px$/i, ''), value: item } : item
    )
})

const currentSize = computed(() =>
    props.editor
        ? ((props.editor.getAttributes('textStyle').fontSize as string | undefined) ?? undefined)
        : undefined
)

const applySize = (value: string | undefined) => {
    if (!props.editor) return
    if (!value) {
        props.editor.chain().focus().unsetFontSize().run()
    } else {
        props.editor.chain().focus().setFontSize(value).run()
    }
}
</script>

<template>
    <a-select
        size="small"
        :value="currentSize"
        :options="SIZE_OPTIONS"
        :placeholder="t('fontSizePlaceholder')"
        :aria-label="t('fontSizePlaceholder')"
        :disabled="!isEditable"
        style="width: 72px"
        allow-clear
        @change="applySize"
    />
</template>
