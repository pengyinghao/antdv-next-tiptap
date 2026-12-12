<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import SearchIcon from '@/assets/icons/ri--search-line.svg'
import { useLocale } from '@/composables/useLocale'

import type { SearchState } from '../extensions/searchAndReplace'

import { searchAndReplaceKey } from '../extensions/searchAndReplace'
import ToolbarButtonView from '../toolbarButton.vue'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()

const open = ref(false)
const term = ref('')
const replacement = ref('')

const state = ref<SearchState>({ term: '', matches: [], index: -1 })

const total = computed(() => state.value.matches.length)
const current = computed(() => (total.value ? state.value.index + 1 : 0))
const hasMatch = computed(() => total.value > 0)

const syncState = () => {
    if (!props.editor) return
    const next = searchAndReplaceKey.getState(props.editor.state)
    if (next) state.value = next
}

const openPanel = () => {
    open.value = true
    syncState()
}

const closePanel = () => {
    open.value = false
    props.editor?.commands.clearSearchTerm()
}

watch(term, (value) => {
    props.editor?.commands.setSearchTerm(value)
    syncState()
})

const handlePrev = () => {
    props.editor?.commands.prevSearchResult()
    syncState()
}

const handleNext = () => {
    props.editor?.commands.nextSearchResult()
    syncState()
}

const handleReplace = () => {
    props.editor?.commands.replaceSearchResult(replacement.value)
    syncState()
}

const handleReplaceAll = () => {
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
        @open-change="(visible: boolean) => (visible ? openPanel() : closePanel())"
    >
        <ToolbarButtonView
            :label="t('searchReplace')"
            toggle
            :active="open"
            has-popup
            :expanded="open"
        >
            <SearchIcon />
        </ToolbarButtonView>
        <template #content>
            <div class="search-panel">
                <div class="search-panel__row">
                    <a-input
                        v-model:value="term"
                        class="search-panel__input"
                        size="small"
                        :placeholder="t('searchPlaceholder')"
                        allow-clear
                        @press-enter="handleNext"
                    />
                    <span class="search-panel__count">
                        {{ hasMatch ? `${current}/${total}` : t('noMatch') }}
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
                        allow-clear
                    />
                    <a-button size="small" :disabled="!hasMatch" @click="handleReplace">
                        {{ t('replaceOne') }}
                    </a-button>
                    <a-button
                        size="small"
                        type="primary"
                        :disabled="!hasMatch"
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
.toolbar-btn {
    @apply cursor-pointer w-40px h-40px flex-center rounded-6px transition-base flex-shrink-0;
    @apply hover:bg-ant-primary-bg hover:c-ant-primary;

    &.active {
        @apply bg-ant-primary-bg text-primary-text;
    }
}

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
}
</style>
