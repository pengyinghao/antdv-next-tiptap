<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, onBeforeUnmount, ref, watch } from 'vue'

import { useLocale } from '@/composables/useLocale'

const props = defineProps<{
    editor?: Editor
    limit: true | number
}>()

defineSlots<{
    default(props: {
        count: number
        words: number
        limit: true | number | undefined
        isOver: boolean
    }): unknown
}>()

const { t } = useLocale()

const charCount = ref(0)
const wordCount = ref(0)

const sync = () => {
    charCount.value = props.editor?.storage.characterCount?.characters() ?? 0
    wordCount.value = props.editor?.storage.characterCount?.words() ?? 0
}

const onTransaction = ({ transaction }: { transaction: { docChanged: boolean } }) => {
    if (transaction.docChanged) sync()
}

watch(
    () => props.editor,
    (next, prev) => {
        prev?.off('transaction', onTransaction)
        next?.on('transaction', onTransaction)
        sync()
    },
    { immediate: true }
)

watch(() => props.limit, sync)

const isOverLimit = computed(() => typeof props.limit === 'number' && charCount.value > props.limit)

onBeforeUnmount(() => {
    props.editor?.off('transaction', onTransaction)
})
</script>

<template>
    <slot :count="charCount" :words="wordCount" :limit="limit" :is-over="isOverLimit">
        <div
            class="editor-word-count antdv-tiptap-word-count"
            :class="{ 'is-over': isOverLimit }"
            :title="isOverLimit ? t('wordCountOverLimit') : undefined"
            aria-live="polite"
        >
            <span>{{ t('wordCount') }}</span>

            {{ charCount }}
            {{ typeof limit === 'number' ? ` / ${limit}` : '' }}
            <span class="editor-word-count__words">
                · {{ t('wordCountWords') }} {{ wordCount }}
            </span>
        </div>
    </slot>
</template>
