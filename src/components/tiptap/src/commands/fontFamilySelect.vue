<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, ref } from 'vue'

import { useLocale } from '@/composables/useLocale'

import { editableKey, fontFamiliesKey } from '../injectionKeys'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()
const editable = inject(editableKey, ref(true))
const customFonts = inject(fontFamiliesKey, ref(undefined))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

/** 可用字体选项 - 支持宿主通过 fontFamilies prop 自定义 */
const FONT_OPTIONS = computed(() => {
    if (customFonts.value?.length) return customFonts.value
    return [
        { label: t('fontMicrosoftYaHei'), value: 'Microsoft YaHei' },
        { label: t('fontSimSun'), value: 'SimSun' },
        { label: t('fontSimHei'), value: 'SimHei' },
        { label: 'Arial', value: 'Arial' },
        { label: 'Georgia', value: 'Georgia' },
        { label: 'Courier New', value: 'Courier New' },
        { label: 'Verdana', value: 'Verdana' }
    ]
})

const currentFont = computed(() =>
    props.editor
        ? ((props.editor.getAttributes('textStyle').fontFamily as string | undefined) ?? undefined)
        : undefined
)

const applyFont = (value: string | undefined) => {
    if (!props.editor) return
    if (!value) {
        props.editor.chain().focus().unsetFontFamily().run()
    } else {
        props.editor.chain().focus().setFontFamily(value).run()
    }
}
</script>

<template>
    <a-select
        size="small"
        :value="currentFont"
        :options="FONT_OPTIONS"
        :placeholder="t('fontFamilyPlaceholder')"
        :aria-label="t('fontFamilyPlaceholder')"
        :disabled="!isEditable"
        style="width: 104px"
        allow-clear
        @change="applyFont"
    />
</template>
