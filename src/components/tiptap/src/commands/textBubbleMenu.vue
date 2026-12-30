<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { isTextSelection } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/vue-3/menus'
import { computed } from 'vue'

type BubbleMenuShouldShow = NonNullable<InstanceType<typeof BubbleMenu>['$props']['shouldShow']>

import BoldIcon from '@/assets/icons/ri--bold.svg'
import CodeIcon from '@/assets/icons/ri--code-line.svg'
import EraserLineIcon from '@/assets/icons/ri--eraser-line.svg'
import FontColorIcon from '@/assets/icons/ri--font-color.svg'
import ItalicIcon from '@/assets/icons/ri--italic.svg'
import LinkIcon from '@/assets/icons/ri--link.svg'
import PaintFillIcon from '@/assets/icons/ri--paint-fill.svg'
import StrikethroughIcon from '@/assets/icons/ri--strikethrough.svg'
import UnderlineIcon from '@/assets/icons/ri--underline.svg'
import { useLocale } from '@/composables/useLocale'

import type { BubbleMenuItemName } from '../tiptapProps'

import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'
import ColorButton from './colorButton.vue'

const DEFAULT_ITEMS: BubbleMenuItemName[] = [
    'bold',
    'italic',
    'underline',
    'strike',
    'code',
    'link',
    'color',
    'highlight',
    'clearFormat'
]

const props = defineProps<{ editor: Editor; items?: BubbleMenuItemName[] }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()

const extNameSet = computed(
    () => new Set(props.editor.extensionManager.extensions.map((e) => e.name))
)
const hasExt = (name: string) => extNameSet.value.has(name)

const orderedItemNames = computed<BubbleMenuItemName[]>(() =>
    props.items?.length ? props.items : DEFAULT_ITEMS
)

const applyColor = (color: string) =>
    color
        ? props.editor.chain().focus().setColor(color).run()
        : props.editor.chain().focus().unsetColor().run()

const applyHighlight = (color: string) =>
    color
        ? props.editor.chain().focus().setHighlight({ color }).run()
        : props.editor.chain().focus().unsetHighlight().run()

const getColor = (type: 'textStyle' | 'highlight', defaultColor: string = '#000') => {
    return props.editor.getAttributes(type).color ?? defaultColor
}

const renderedItems = computed(() => {
    const result: Array<
        | {
              kind: 'button'
              name: BubbleMenuItemName
              icon: unknown
              title: string
              action: () => void
              active: boolean
          }
        | {
              kind: 'color'
              name: 'color' | 'highlight'
              icon: unknown
              title: string
              getColor: () => string
              apply: (color: string) => void
          }
    > = []

    for (const name of orderedItemNames.value) {
        if (name === 'bold' && hasExt('bold')) {
            result.push({
                kind: 'button',
                name,
                icon: BoldIcon,
                title: t('bold'),
                action: () => props.editor.chain().focus().toggleBold().run(),
                active: props.editor.isActive('bold')
            })
        } else if (name === 'italic' && hasExt('italic')) {
            result.push({
                kind: 'button',
                name,
                icon: ItalicIcon,
                title: t('italic'),
                action: () => props.editor.chain().focus().toggleItalic().run(),
                active: props.editor.isActive('italic')
            })
        } else if (name === 'underline' && hasExt('underline')) {
            result.push({
                kind: 'button',
                name,
                icon: UnderlineIcon,
                title: t('underline'),
                action: () => props.editor.chain().focus().toggleUnderline().run(),
                active: props.editor.isActive('underline')
            })
        } else if (name === 'strike' && hasExt('strike')) {
            result.push({
                kind: 'button',
                name,
                icon: StrikethroughIcon,
                title: t('strike'),
                action: () => props.editor.chain().focus().toggleStrike().run(),
                active: props.editor.isActive('strike')
            })
        } else if (name === 'code' && hasExt('code')) {
            result.push({
                kind: 'button',
                name,
                icon: CodeIcon,
                title: t('code'),
                action: () => props.editor.chain().focus().toggleCode().run(),
                active: props.editor.isActive('code')
            })
        } else if (name === 'link' && hasExt('link')) {
            result.push({
                kind: 'button',
                name,
                icon: LinkIcon,
                title: t('link'),
                action: () => props.editor.emit('link:edit', undefined),
                active: props.editor.isActive('link')
            })
        } else if (name === 'clearFormat') {
            result.push({
                kind: 'button',
                name,
                icon: EraserLineIcon,
                title: t('clearFormat'),
                action: () => props.editor.chain().focus().unsetAllMarks().run(),
                active: false
            })
        } else if (name === 'color' && hasExt('color')) {
            result.push({
                kind: 'color',
                name,
                icon: FontColorIcon,
                title: t('fontColor'),
                getColor: () => getColor('textStyle'),
                apply: applyColor
            })
        } else if (name === 'highlight' && hasExt('highlight')) {
            result.push({
                kind: 'color',
                name,
                icon: PaintFillIcon,
                title: t('bgColor'),
                getColor: () => getColor('highlight', '#fff'),
                apply: applyHighlight
            })
        }
    }

    return result
})

// 兼容原有测试通过 visibleButtons 访问按钮列表
const visibleButtons = computed(() => renderedItems.value.filter((item) => item.kind === 'button'))

const shouldShow: BubbleMenuShouldShow = ({ state, view }) => {
    const { selection } = state
    if (!view.hasFocus() || selection.empty) return false
    if (!isTextSelection(selection)) return false
    if (props.editor.isActive('codeBlock')) return false
    return renderedItems.value.length > 0
}
</script>

<template>
    <BubbleMenu
        :editor="editor"
        :should-show="shouldShow"
        :tippy-options="{ duration: 100, placement: 'top' }"
    >
        <div class="text-bubble-menu">
            <template v-for="item in renderedItems" :key="item.name">
                <a-tooltip
                    v-if="item.kind === 'button'"
                    :mouse-enter-delay="tooltipDelay"
                    :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                    :title="item.title"
                    placement="top"
                >
                    <button
                        type="button"
                        class="bubble-btn"
                        :class="{ 'bubble-btn--active': item.active }"
                        :aria-label="item.title"
                        :aria-pressed="item.active ? 'true' : 'false'"
                        @click="item.action()"
                        @keydown.enter.prevent="item.action()"
                        @keydown.space.prevent="item.action()"
                    >
                        <component :is="item.icon" />
                    </button>
                </a-tooltip>
                <ColorButton
                    v-else
                    :editor="editor"
                    :icon="item.icon"
                    :title="item.title"
                    :get-color="item.getColor"
                    :apply="item.apply"
                />
            </template>
        </div>
    </BubbleMenu>
</template>

<style lang="scss" scoped>
.text-bubble-menu {
    @apply flex items-center gap-2px px-6px py-4px rounded-8px shadow-md bg-ant-elevated;
    border: 1px solid var(--ant-color-border-secondary);
}

.bubble-btn {
    @apply cursor-pointer w-40px h-40px flex-center rounded-6px transition-base flex-shrink-0;
    @apply bg-transparent p-0 border-none;
    @apply text-text hover:bg-ant-primary-bg hover:text-primary;

    &--active {
        @apply bg-ant-primary-bg text-primary;
    }
}

.bubble-divider {
    @apply w-1px h-16px mx-2px self-center bg-ant-border-secondary flex-shrink-0;
}
</style>
