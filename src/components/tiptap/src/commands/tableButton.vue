<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, ref, watch } from 'vue'

import LayoutGridLine from '@/assets/icons/ri--layout-grid-line.svg'
import { useLocale } from '@/composables/useLocale'

import { editableKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

const GRID_SIZE = 10

const open = ref(false)
const selRows = ref(0)
const selCols = ref(0)
const customRows = ref(3)
const customCols = ref(3)
const gridRef = ref<HTMLElement>()

const onHover = (row: number, col: number) => {
    selRows.value = row
    selCols.value = col
    customRows.value = row
    customCols.value = col
}

const onLeave = () => {
    selRows.value = 0
    selCols.value = 0
}

const closeGrid = () => {
    open.value = false
    selRows.value = 0
    selCols.value = 0
}

const insertTable = (rows: number, cols: number) => {
    if (!props.editor || !isEditable.value || rows < 1 || cols < 1) return
    props.editor.commands.insertTable({
        rows,
        cols,
        withHeaderRow: true
    })
    closeGrid()
}

const onCreate = () => {
    insertTable(selRows.value, selCols.value)
}

const onCreateCustom = () => {
    insertTable(Number(customRows.value) || 0, Number(customCols.value) || 0)
}

const clamp = (n: number) => Math.max(1, Math.min(GRID_SIZE, n))

const onGridKeydown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
        e.preventDefault()
        selRows.value = selRows.value || 1
        selCols.value = clamp((selCols.value || 0) + 1)
    } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        selRows.value = selRows.value || 1
        selCols.value = clamp((selCols.value || 2) - 1)
    } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        selCols.value = selCols.value || 1
        selRows.value = clamp((selRows.value || 0) + 1)
    } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        selCols.value = selCols.value || 1
        selRows.value = clamp((selRows.value || 2) - 1)
    } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (selRows.value && selCols.value) onCreate()
    } else if (e.key === 'Escape') {
        e.preventDefault()
        closeGrid()
    }
}

watch(open, async (visible) => {
    if (!visible) return
    await Promise.resolve()
    gridRef.value?.focus()
})
</script>

<template>
    <a-popover
        v-model:open="open"
        placement="bottom"
        trigger="click"
        :arrow="false"
        :open-class-name="undefined"
        @open-change="(v: boolean) => (!v || !isEditable) && closeGrid()"
    >
        <template #content>
            <div
                ref="gridRef"
                class="table-grid-selector"
                role="grid"
                tabindex="0"
                :aria-label="t('insertTable')"
                @mouseleave="onLeave"
                @keydown="onGridKeydown"
            >
                <div v-for="row in GRID_SIZE" :key="row" class="grid-row" role="row">
                    <div
                        v-for="col in GRID_SIZE"
                        :key="col"
                        role="gridcell"
                        class="grid-cell"
                        :class="{ selected: row <= selRows && col <= selCols }"
                        @mouseover="onHover(row, col)"
                        @click="onCreate"
                    />
                </div>
                <div class="grid-label">{{ selRows || '-' }} × {{ selCols || '-' }}</div>
                <div class="grid-manual">
                    <a-input-number
                        v-model:value="customRows"
                        size="small"
                        :min="1"
                        :max="GRID_SIZE"
                        class="grid-manual__input"
                        :aria-label="t('insertTable') + ' rows'"
                    />
                    <span class="grid-manual__sep">×</span>
                    <a-input-number
                        v-model:value="customCols"
                        size="small"
                        :min="1"
                        :max="GRID_SIZE"
                        class="grid-manual__input"
                        :aria-label="t('insertTable') + ' cols'"
                    />
                    <a-button size="small" type="primary" @click="onCreateCustom">
                        {{ t('confirm') }}
                    </a-button>
                </div>
            </div>
        </template>
        <ToolbarButtonView
            :label="t('insertTable')"
            has-popup
            :expanded="open"
            :disabled="!isEditable"
        >
            <LayoutGridLine></LayoutGridLine>
        </ToolbarButtonView>
    </a-popover>
</template>

<style lang="scss" scoped>
.table-grid-selector {
    @apply p-8px select-none outline-none;

    .grid-row {
        @apply flex gap-2px mb-2px;
    }

    .grid-cell {
        @apply w-16px h-16px rounded-2px cursor-pointer transition-base;
        background: var(--ant-color-bg-container);
        border: 1px solid var(--ant-color-border-secondary);

        &.selected {
            @apply bg-ant-primary-bg border-ant-primary;
        }
    }

    .grid-label {
        @apply text-center text-12px text-text-secondary mt-6px;
    }

    .grid-manual {
        @apply flex items-center justify-center gap-4px mt-6px;

        &__input {
            width: 48px;
        }

        &__sep {
            @apply text-12px text-text-secondary;
        }
    }
}
</style>
