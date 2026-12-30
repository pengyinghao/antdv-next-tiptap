<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { BubbleMenu } from '@tiptap/vue-3/menus'

type BubbleMenuShouldShow = NonNullable<InstanceType<typeof BubbleMenu>['$props']['shouldShow']>
import { onMounted, onUnmounted } from 'vue'

import ArrowDownLineIcon from '@/assets/icons/ri--arrow-down-line.svg'
import ArrowLeftLineICon from '@/assets/icons/ri--arrow-left-line.svg'
import ArrowRightLineIcon from '@/assets/icons/ri--arrow-right-line.svg'
import ArrowUpLineIcon from '@/assets/icons/ri--arrow-up-line.svg'
import DeleteBinLineIcon from '@/assets/icons/ri--delete-bin-line.svg'
import DragMoveLineIcon from '@/assets/icons/ri--drag-move-line.svg'
import MergeCellsIcon from '@/assets/icons/ri--merge-cells-horizontal.svg'
import SplitCellsIcon from '@/assets/icons/ri--split-cells-horizontal.svg'
import SubtractLineIcon from '@/assets/icons/ri--subtract-line.svg'
import { useLocale } from '@/composables/useLocale'

import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()

const actions = computed(() => [
    {
        icon: ArrowLeftLineICon,
        title: t('addColBefore'),
        action: () => props.editor.chain().focus().addColumnBefore().run(),
        isDisabled: () => !props.editor.can().addColumnBefore()
    },
    {
        icon: ArrowRightLineIcon,
        title: t('addColAfter'),
        action: () => props.editor.chain().focus().addColumnAfter().run(),
        isDisabled: () => !props.editor.can().addColumnAfter()
    },
    {
        icon: SubtractLineIcon,
        title: t('deleteCol'),
        action: () => props.editor.chain().focus().deleteColumn().run(),
        isDisabled: () => !props.editor.can().deleteColumn(),
        danger: true
    },
    { divider: true },
    {
        icon: ArrowUpLineIcon,
        title: t('addRowBefore'),
        action: () => props.editor.chain().focus().addRowBefore().run(),
        isDisabled: () => !props.editor.can().addRowBefore()
    },
    {
        icon: ArrowDownLineIcon,
        title: t('addRowAfter'),
        action: () => props.editor.chain().focus().addRowAfter().run(),
        isDisabled: () => !props.editor.can().addRowAfter()
    },
    {
        icon: SubtractLineIcon,
        title: t('deleteRow'),
        action: () => props.editor.chain().focus().deleteRow().run(),
        isDisabled: () => !props.editor.can().deleteRow(),
        danger: true,
        rotate: 90
    },
    { divider: true },
    {
        icon: MergeCellsIcon,
        title: t('mergeCells'),
        action: () => props.editor.chain().focus().mergeCells().run(),
        isDisabled: () => !props.editor.can().mergeCells()
    },
    {
        icon: SplitCellsIcon,
        title: t('splitCell'),
        action: () => props.editor.chain().focus().splitCell().run(),
        isDisabled: () => !props.editor.can().splitCell()
    },
    { divider: true },
    {
        icon: DeleteBinLineIcon,
        title: t('deleteTable'),
        action: () => props.editor.chain().focus().deleteTable().run(),
        isDisabled: () => !props.editor.can().deleteTable(),
        danger: true
    }
])

// 编辑器内点击表格外且非工具栏区域时才隐藏表格浮层，
// 避免键盘导航进入表格、刚插入表格或点击行高输入框时浮层误关/不弹出
const clickedOutsideTable = ref(false)

const onMousedown = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null
    if (!target) return
    if (target.closest('.table-toolbar') || target.closest('td, th')) {
        clickedOutsideTable.value = false
        return
    }
    if (target.closest('.ProseMirror')) {
        clickedOutsideTable.value = true
    }
}

const onKeydown = () => {
    clickedOutsideTable.value = false
}

onMounted(() => {
    document.addEventListener('mousedown', onMousedown, true)
    document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
    document.removeEventListener('mousedown', onMousedown, true)
    document.removeEventListener('keydown', onKeydown)
})

const shouldShow: BubbleMenuShouldShow = ({ state }) => {
    if (!props.editor.isEditable) return false
    if (clickedOutsideTable.value) return false
    return isInTable(state)
}

const rowHeight = ref<number | null>(null)

const isInTable = (state: Editor['state']) => {
    const { $from } = state.selection
    for (let d = $from.depth; d > 0; d--) {
        if ($from.node(d).type.name === 'table') return true
    }
    return false
}

// 单次渲染内预计算禁用态快照（非表格选区直接跳过 can() 模拟事务，避免模板 3x 重复求值）
const renderedActions = computed(() => {
    const inTable = isInTable(props.editor.state)
    return actions.value.map((item) => {
        if ('divider' in item && item.divider) {
            return { divider: true as const }
        }
        const actionItem = item as Exclude<(typeof actions.value)[number], { divider: boolean }>
        return {
            icon: actionItem.icon,
            title: actionItem.title,
            action: actionItem.action,
            danger: actionItem.danger,
            rotate: actionItem.rotate,
            disabled: inTable ? actionItem.isDisabled() : true
        }
    })
})

// 光标移动时同步当前行的行高值
watch(
    () => props.editor.state.selection,
    () => {
        const { $from } = props.editor.state.selection
        for (let d = $from.depth; d > 0; d--) {
            const node = $from.node(d)
            if (node.type.name === 'tableRow') {
                const h = node.attrs.height
                rowHeight.value = h ? parseInt(h) : null
                return
            }
        }
        rowHeight.value = null
    }
)

const applyRowHeight = (val: number | null) => {
    const { state, view } = props.editor
    const { $from } = state.selection
    // 找到当前 tableRow 节点的位置
    for (let d = $from.depth; d > 0; d--) {
        const node = $from.node(d)
        if (node.type.name === 'tableRow') {
            const pos = $from.before(d)
            const tr = state.tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                height: val ? `${val}px` : null
            })
            view.dispatch(tr)
            return
        }
    }
}
</script>

<template>
    <BubbleMenu
        v-if="editor"
        :editor="editor"
        :should-show="shouldShow"
        :update-delay="0"
        :tippy-options="{ duration: 0, placement: 'bottom' }"
    >
        <div class="table-toolbar">
            <template v-for="(item, i) in renderedActions" :key="i">
                <div v-if="'divider' in item" class="table-toolbar-divider" />
                <a-tooltip
                    :mouse-enter-delay="tooltipDelay"
                    :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                    v-else
                    :title="item.title"
                >
                    <span class="table-toolbar-btn-wrap">
                        <button
                            type="button"
                            :class="[
                                'table-toolbar-btn',
                                { danger: item.danger, disabled: item.disabled }
                            ]"
                            :aria-label="item.title"
                            :aria-disabled="item.disabled ? 'true' : undefined"
                            :disabled="item.disabled"
                            @click="item.action"
                            @keydown.enter.prevent="item.action"
                            @keydown.space.prevent="item.action"
                        >
                            <component
                                :is="item.icon"
                                :style="item.rotate ? `transform: rotate(${item.rotate}deg)` : ''"
                            ></component>
                        </button>
                    </span>
                </a-tooltip>
            </template>
            <div class="table-toolbar-divider" />
            <a-tooltip
                :mouse-enter-delay="tooltipDelay"
                :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                :title="t('rowHeight')"
            >
                <div class="table-toolbar-row-height">
                    <DragMoveLineIcon class="row-height-icon"></DragMoveLineIcon>
                    <a-input-number
                        :aria-label="t('rowHeight')"
                        :value="rowHeight"
                        :min="20"
                        :max="600"
                        :controls="false"
                        :placeholder="t('rowHeightPlaceholder')"
                        size="small"
                        @change="applyRowHeight"
                    />
                </div>
            </a-tooltip>
        </div>
    </BubbleMenu>
</template>

<style lang="scss" scoped>
.table-toolbar {
    @apply flex items-center gap-2px px-6px py-4px rounded-8px shadow-md bg-ant-elevated;
    // @apply border-1p
    border: 1px solid var(--ant-color-border-secondary);

    &-divider {
        @apply w-1px h-16px mx-2px self-center bg-ant-border-secondary;
    }

    &-row-height {
        @apply flex items-center gap-4px px-4px;
        color: var(--ant-color-text-secondary);

        .row-height-icon {
            @apply flex-shrink-0;
        }

        :deep(.ant-input-number) {
            width: 52px;
            height: 22px;
            font-size: 12px;

            .ant-input-number-input {
                height: 22px;
                padding: 0 4px;
                text-align: center;
            }
        }
    }

    &-btn-wrap {
        @apply inline-flex;
    }

    &-btn {
        @apply w-26px h-26px flex-center rounded-4px transition-base cursor-pointer border-none outline-none;
        background: transparent;
        color: var(--ant-color-text);

        &:hover:not(.disabled) {
            background: var(--ant-color-primary-bg);
            color: var(--ant-color-primary);
        }

        &.danger:hover:not(.disabled) {
            background: var(--ant-color-error-bg);
            color: var(--ant-color-error);
        }

        &.disabled {
            @apply opacity-30 cursor-not-allowed;
        }
    }
}
</style>
