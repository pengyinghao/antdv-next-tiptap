<script lang="ts" setup>
import { nodeViewProps, NodeViewContent, NodeViewWrapper } from '@tiptap/vue-3'
import { computed, inject, onBeforeUnmount, ref } from 'vue'

import { useLocale } from '@/composables/useLocale'

import { lowlight } from '../extensions/codeBlock'
import { editableKey } from '../injectionKeys'

const props = defineProps(nodeViewProps)

const { t } = useLocale()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && props.editor.isEditable)

const languageList = ref<string[]>([])
const refreshLanguages = () => {
    languageList.value = lowlight.listLanguages().slice().sort()
}
refreshLanguages()

const languageOptions = computed(() => [
    { label: t('plainText'), value: 'plaintext' },
    ...languageList.value.map((lang) => ({ label: lang, value: lang }))
])

const currentLanguage = computed(() => (props.node.attrs.language as string) || 'plaintext')

const handleLanguageChange = (val: string) => {
    if (!isEditable.value) return
    props.updateAttributes({ language: val === 'plaintext' ? null : val })
}

const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const handleCopy = async () => {
    const code = props.node.textContent
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(code)
        } else {
            const ta = document.createElement('textarea')
            ta.value = code
            document.body.appendChild(ta)
            ta.select()
            document.execCommand('copy')
            ta.remove()
        }
        copied.value = true
        if (copyTimer !== null) clearTimeout(copyTimer)
        copyTimer = setTimeout(() => {
            copied.value = false
            copyTimer = null
        }, 2000)
    } catch {
        // 剪贴板权限拒绝时静默跳过
    }
}

onBeforeUnmount(() => {
    if (copyTimer !== null) clearTimeout(copyTimer)
})
</script>

<template>
    <NodeViewWrapper class="code-block-view">
        <div class="code-block-view__header" contenteditable="false">
            <a-select
                size="small"
                show-search
                class="code-block-view__lang"
                :value="currentLanguage"
                :options="languageOptions"
                :disabled="!isEditable"
                :aria-label="t('codeBlockLanguage')"
                @dropdown-visible-change="(open: boolean) => open && refreshLanguages()"
                @change="handleLanguageChange"
            />
            <button
                type="button"
                class="code-block-view__copy"
                :aria-label="copied ? t('copied') : t('copyCode')"
                @click="handleCopy"
            >
                {{ copied ? t('copied') : t('copyCode') }}
            </button>
        </div>
        <pre><code><NodeViewContent /></code></pre>
    </NodeViewWrapper>
</template>

<style lang="scss" scoped>
.code-block-view {
    @apply my-8px rounded-6px overflow-hidden;
    background: var(--tiptap-code-bg);
    border: 1px solid var(--tiptap-border);

    &__header {
        @apply flex items-center justify-between px-8px py-4px;
        border-bottom: 1px solid var(--tiptap-border);
    }

    &__lang {
        min-width: 120px;
    }

    &__copy {
        @apply cursor-pointer text-12px px-8px py-2px rounded-4px border-none bg-transparent transition-base;
        color: var(--tiptap-text-secondary);

        &:hover {
            color: var(--tiptap-link);
            background: var(--ant-color-primary-bg);
        }
    }

    pre {
        margin: 0 !important;
        border-radius: 0 !important;
        background: transparent !important;
    }
}
</style>
