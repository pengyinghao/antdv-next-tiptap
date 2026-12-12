<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { isTextSelection } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/vue-3/menus'

type BubbleMenuShouldShow = NonNullable<InstanceType<typeof BubbleMenu>['$props']['shouldShow']>

import BoldIcon from '@/assets/icons/ri--bold.svg'
import FontColorIcon from '@/assets/icons/ri--font-color.svg'
import ItalicIcon from '@/assets/icons/ri--italic.svg'
import PaintFillIcon from '@/assets/icons/ri--paint-fill.svg'
import StrikethroughIcon from '@/assets/icons/ri--strikethrough.svg'
import UnderlineIcon from '@/assets/icons/ri--underline.svg'
import { useLocale } from '@/composables/useLocale'

import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'
import ColorButton from './colorButton.vue'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()

const hasExt = (name: string) =>
    props.editor.extensionManager.extensions.some((e) => e.name === name)

const showColor = computed(() => hasExt('color'))
const showHighlight = computed(() => hasExt('highlight'))

const buttons = computed(() => [
    {
        icon: BoldIcon,
        title: t('bold'),
        action: () => props.editor.chain().focus().toggleBold().run(),
        isActive: () => props.editor.isActive('bold'),
        ext: 'bold'
    },
    {
        icon: ItalicIcon,
        title: t('italic'),
        action: () => props.editor.chain().focus().toggleItalic().run(),
        isActive: () => props.editor.isActive('italic'),
        ext: 'italic'
    },
    {
        icon: UnderlineIcon,
        title: t('underline'),
        action: () => props.editor.chain().focus().toggleUnderline().run(),
        isActive: () => props.editor.isActive('underline'),
        ext: 'underline'
    },
    {
        icon: StrikethroughIcon,
        title: t('strike'),
        action: () => props.editor.chain().focus().toggleStrike().run(),
        isActive: () => props.editor.isActive('strike'),
        ext: 'strike'
    }
])

const visibleButtons = computed(() => buttons.value.filter((b) => hasExt(b.ext)))

const showDivider = computed(
    () => visibleButtons.value.length > 0 && (showColor.value || showHighlight.value)
)

const applyColor = (color: string) =>
    color
        ? props.editor.chain().focus().setColor(color).run()
        : props.editor.chain().focus().unsetColor().run()

const applyHighlight = (color: string) =>
    color
        ? props.editor.chain().focus().setHighlight({ color }).run()
        : props.editor.chain().focus().unsetHighlight().run()

const shouldShow: BubbleMenuShouldShow = ({ state, view }) => {
    const { selection } = state
    if (!view.hasFocus() || selection.empty) return false
    if (!isTextSelection(selection)) return false
    if (props.editor.isActive('codeBlock')) return false
    return true
}

const getColor = (type: 'textStyle' | 'highlight', defaultColor: string = '#000') => {
    return props.editor.getAttributes(type).color ?? defaultColor
}
</script>

<template>
    <BubbleMenu
        :editor="editor"
        :should-show="shouldShow"
        :tippy-options="{ duration: 100, placement: 'top' }"
    >
        <div class="text-bubble-menu">
            <template v-for="btn in visibleButtons" :key="btn.icon">
                <a-tooltip
                    :mouse-enter-delay="tooltipDelay"
                    :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                    :title="btn.title"
                    placement="top"
                >
                    <button
                        type="button"
                        class="bubble-btn"
                        :class="{ 'bubble-btn--active': btn.isActive() }"
                        :aria-label="btn.title"
                        :aria-pressed="btn.isActive() ? 'true' : 'false'"
                        @click="btn.action()"
                        @keydown.enter.prevent="btn.action()"
                        @keydown.space.prevent="btn.action()"
                    >
                        <component :is="btn.icon"></component>
                    </button>
                </a-tooltip>
            </template>
            <div v-if="showDivider" class="bubble-divider" />
            <ColorButton
                v-if="showColor"
                :editor="editor"
                :icon="FontColorIcon"
                :title="t('fontColor')"
                :get-color="() => getColor('textStyle')"
                :apply="applyColor"
            />
            <ColorButton
                v-if="showHighlight"
                :editor="editor"
                :icon="PaintFillIcon"
                :title="t('bgColor')"
                :get-color="() => getColor('highlight', '#fff')"
                :apply="applyHighlight"
            />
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
