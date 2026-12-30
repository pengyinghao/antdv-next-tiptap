<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import SearchIcon from '@/assets/icons/ri--search-line.svg'
import { useLocale } from '@/composables/useLocale'

import type { SearchState } from '../extensions/searchAndReplace'

import { searchAndReplaceKey } from '../extensions/searchAndReplace'
import { editableKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'

const SEARCH_DEBOUNCE_MS = 150

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

const open = ref(false)
const term = ref('')
const replacement = ref('')
const caseSensitive = ref(false)
const wholeWord = ref(false)
const searchInputRef = ref<{ focus?: () => void }>()
const triggerRef = ref<{ $el?: HTMLElement }>()

let debounceTimer: ReturnType<typeof setTimeout> | null = null

const clearDebounce = () => {
    if (debounceTimer !== null) {
        clearTimeout(debounceTimer)
        debounceTimer = null
    }
}

const state = ref<SearchState>({
    term: '',
    matches: [],
    index: -1,
    options: { caseSensitive: false, wholeWord: false },
    decorations: undefined as never
})

const total = computed(() => state.value.matches.length)
const current = computed(() => (total.value ? state.value.index + 1 : 0))
const hasMatch = computed(() => total.value > 0)

const syncState = () => {
    if (!props.editor) return
    const next = searchAndReplaceKey.getState(props.editor.state)
    if (next) state.value = next
}

const flushSearch = () => {
    clearDebounce()
    props.editor?.commands.setSearchTerm(term.value)
    syncState()
}

const openPanel = async () => {
    open.value = true
    if (props.editor) {
        const { from, to, empty } = props.editor.state.selection
        if (!empty) {
            const selected = props.editor.state.doc.textBetween(from, to, ' ').trim()
            if (selected && selected.length <= 200 && !selected.includes('\n')) {
                term.value = selected
            }
        }
        // 重新打开面板时若 term 非空则立即重搜，确保高亮与计数同步
        if (term.value) {
            flushSearch()
        } else {
            syncState()
        }
    }
    await nextTick()
    searchInputRef.value?.focus?.()
}

const closePanel = (restoreFocus = false) => {
    clearDebounce()
    open.value = false
    props.editor?.commands.clearSearchTerm()
    if (restoreFocus) {
        if (props.editor) {
            props.editor.commands.focus()
        } else {
            triggerRef.value?.$el?.focus()
        }
    }
}

watch(term, () => {
    if (!open.value) return
    clearDebounce()
    debounceTimer = setTimeout(flushSearch, SEARCH_DEBOUNCE_MS)
})

const toggleCaseSensitive = () => {
    caseSensitive.value = !caseSensitive.value
    props.editor?.commands.setSearchOptions({ caseSensitive: caseSensitive.value })
    syncState()
}

const toggleWholeWord = () => {
    wholeWord.value = !wholeWord.value
    props.editor?.commands.setSearchOptions({ wholeWord: wholeWord.value })
    syncState()
}

const handleInputKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
        e.preventDefault()
        if (debounceTimer !== null) flushSearch()
        if (e.shiftKey) {
            handlePrev()
        } else {
            handleNext()
        }
    } else if (e.key === 'Escape') {
        e.preventDefault()
        closePanel(true)
    }
}

const handlePanelKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
        e.preventDefault()
        closePanel(true)
    }
}

const handlePrev = () => {
    if (debounceTimer !== null) flushSearch()
    props.editor?.commands.prevSearchResult()
    syncState()
}

const handleNext = () => {
    if (debounceTimer !== null) flushSearch()
    props.editor?.commands.nextSearchResult()
    syncState()
}

const handleReplace = () => {
    if (debounceTimer !== null) flushSearch()
    props.editor?.commands.replaceSearchResult(replacement.value)
    syncState()
}

const handleReplaceAll = () => {
    if (debounceTimer !== null) flushSearch()
    props.editor?.commands.replaceAllSearchResults(replacement.value)
    syncState()
}

onMounted(() => {
    if (!props.editor) return
    // Ctrl/Cmd+F 由扩展的快捷键派发
    props.editor.on('search-replace:open', openPanel)
    props.editor.on('update', syncState)
})

onBeforeUnmount(() => {
    clearDebounce()
    props.editor?.off('search-replace:open', openPanel)
    props.editor?.off('update', syncState)
})
</script>

<template>
    <a-popover
        v-model:open="open"
        trigger="click"
        placement="bottomLeft"
        :arrow="false"
        @open-change="(visible: boolean) => (visible ? openPanel() : closePanel(false))"
    >
        <ToolbarButtonView
            ref="triggerRef"
            :label="t('searchReplace')"
            toggle
            :active="open"
            has-popup
            :expanded="open"
        >
            <SearchIcon />
        </ToolbarButtonView>
        <template #content>
            <div class="search-panel" @keydown="handlePanelKeydown">
                <div class="search-panel__row">
                    <a-input
                        ref="searchInputRef"
                        v-model:value="term"
                        class="search-panel__input"
                        size="small"
                        :placeholder="t('searchPlaceholder')"
                        allow-clear
                        @keydown="handleInputKeydown"
                    />
                    <a-tooltip
                        :mouse-enter-delay="tooltipDelay"
                        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                        :title="t('matchCase')"
                    >
                        <button
                            type="button"
                            class="search-panel__toggle"
                            :class="{ active: caseSensitive }"
                            :aria-label="t('matchCase')"
                            :aria-pressed="caseSensitive ? 'true' : 'false'"
                            @click="toggleCaseSensitive"
                        >
                            Aa
                        </button>
                    </a-tooltip>
                    <a-tooltip
                        :mouse-enter-delay="tooltipDelay"
                        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                        :title="t('matchWholeWord')"
                    >
                        <button
                            type="button"
                            class="search-panel__toggle"
                            :class="{ active: wholeWord }"
                            :aria-label="t('matchWholeWord')"
                            :aria-pressed="wholeWord ? 'true' : 'false'"
                            @click="toggleWholeWord"
                        >
                            W
                        </button>
                    </a-tooltip>
                    <span class="search-panel__count">
                        {{
                            hasMatch
                                ? `${current}/${total}${state.truncated ? '+' : ''}`
                                : t('noMatch')
                        }}
                    </span>
                    <a-button size="small" :disabled="!hasMatch" @click="handlePrev">
                        {{ t('previousMatch') }}
                    </a-button>
                    <a-button size="small" :disabled="!hasMatch" @click="handleNext">
                        {{ t('nextMatch') }}
                    </a-button>
                </div>
                <div class="search-panel__row">
                    <a-input
                        v-model:value="replacement"
                        class="search-panel__input"
                        size="small"
                        :placeholder="t('replacementPlaceholder')"
                        :disabled="!isEditable"
                        allow-clear
                    />
                    <a-button
                        size="small"
                        :disabled="!hasMatch || !isEditable"
                        @click="handleReplace"
                    >
                        {{ t('replaceOne') }}
                    </a-button>
                    <a-button
                        size="small"
                        type="primary"
                        :disabled="!hasMatch || !isEditable"
                        @click="handleReplaceAll"
                    >
                        {{ t('replaceAll') }}
                    </a-button>
                </div>
            </div>
        </template>
    </a-popover>
</template>

<style lang="scss" scoped>
.search-panel {
    @apply flex flex-col gap-8px pt-4px;

    &__row {
        @apply flex items-center gap-8px;
    }

    &__input {
        @apply w-160px;
    }

    &__count {
        @apply text-12px text-text-secondary min-w-48px text-center;
    }

    &__toggle {
        @apply w-24px h-24px flex-center rounded-4px text-12px font-medium cursor-pointer;
        background: transparent;
        color: var(--ant-color-text-secondary);
        border: 1px solid var(--ant-color-border-secondary);

        &.active {
            background: var(--ant-color-primary-bg);
            color: var(--ant-color-primary);
            border-color: var(--ant-color-primary);
        }
    }
}
</style>
