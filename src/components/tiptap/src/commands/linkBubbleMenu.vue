<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { BubbleMenu } from '@tiptap/vue-3/menus'
import { message } from 'antdv-next'
import { computed, inject, ref } from 'vue'

type BubbleMenuShouldShow = NonNullable<InstanceType<typeof BubbleMenu>['$props']['shouldShow']>

import DeleteBinLine from '@/assets/icons/ri--delete-bin-line.svg'
import LinkIcon from '@/assets/icons/ri--link.svg'
import PencilLineIcon from '@/assets/icons/ri--pencil-line.svg'
import { useLocale } from '@/composables/useLocale'

import { editableKey } from '../injectionKeys'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'
import { isSafeLinkUrl } from '../urlSafety'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && props.editor.isEditable)

const currentHref = computed(() => (props.editor.getAttributes('link').href as string) ?? '')
const currentTarget = computed(
    () => (props.editor.getAttributes('link').target as string) || '_blank'
)
const displayUrl = computed(() => {
    const url = currentHref.value
    return url.length > 40 ? `${url.slice(0, 37)}...` : url
})

const shouldShow: BubbleMenuShouldShow = ({ state }) => {
    if (!state.selection.empty) return false
    if (!props.editor.isActive('link')) return false
    const href = props.editor.getAttributes('link').href as string | undefined
    return !!href && isSafeLinkUrl(href)
}

const handleOpen = () => {
    const href = currentHref.value
    if (!href || !isSafeLinkUrl(href)) return
    window.open(href, currentTarget.value, 'noopener,noreferrer')
}

const handleCopy = async () => {
    const href = currentHref.value
    if (!href) return
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(href)
        } else {
            const ta = document.createElement('textarea')
            ta.value = href
            document.body.appendChild(ta)
            ta.select()
            document.execCommand('copy')
            ta.remove()
        }
        message.success(t('linkCopied'))
    } catch {
        // 剪贴板权限拒绝时静默跳过
    }
}

const handleEdit = () => {
    if (!isEditable.value) return
    props.editor.emit('link:edit', undefined)
}

const handleRemove = () => {
    if (!isEditable.value) return
    props.editor.chain().focus().extendMarkRange('link').unsetLink().run()
}
</script>

<template>
    <BubbleMenu
        plugin-key="linkBubbleMenu"
        :editor="editor"
        :should-show="shouldShow"
        :tippy-options="{ duration: 100, placement: 'bottom' }"
    >
        <div class="link-bubble-menu">
            <span class="link-bubble-menu__url" :title="currentHref">{{ displayUrl }}</span>
            <div class="link-bubble-menu__divider" />
            <a-tooltip
                :mouse-enter-delay="tooltipDelay"
                :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                :title="t('openLink')"
                placement="top"
            >
                <button
                    type="button"
                    class="link-bubble-menu__btn"
                    :aria-label="t('openLink')"
                    @click="handleOpen"
                >
                    <LinkIcon />
                </button>
            </a-tooltip>
            <a-tooltip
                :mouse-enter-delay="tooltipDelay"
                :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                :title="t('copyLink')"
                placement="top"
            >
                <button
                    type="button"
                    class="link-bubble-menu__btn link-bubble-menu__btn--text"
                    :aria-label="t('copyLink')"
                    @click="handleCopy"
                >
                    {{ t('copyLink') }}
                </button>
            </a-tooltip>
            <template v-if="isEditable">
                <a-tooltip
                    :mouse-enter-delay="tooltipDelay"
                    :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                    :title="t('edit')"
                    placement="top"
                >
                    <button
                        type="button"
                        class="link-bubble-menu__btn"
                        :aria-label="t('edit')"
                        @click="handleEdit"
                    >
                        <PencilLineIcon />
                    </button>
                </a-tooltip>
                <a-tooltip
                    :mouse-enter-delay="tooltipDelay"
                    :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                    :title="t('removeLink')"
                    placement="top"
                >
                    <button
                        type="button"
                        class="link-bubble-menu__btn link-bubble-menu__btn--danger"
                        :aria-label="t('removeLink')"
                        @click="handleRemove"
                    >
                        <DeleteBinLine />
                    </button>
                </a-tooltip>
            </template>
        </div>
    </BubbleMenu>
</template>

<style lang="scss" scoped>
.link-bubble-menu {
    @apply flex items-center gap-4px px-8px py-4px rounded-8px shadow-md bg-ant-elevated;
    border: 1px solid var(--ant-color-border-secondary);

    &__url {
        @apply text-12px max-w-220px truncate;
        color: var(--tiptap-link);
    }

    &__divider {
        @apply w-1px h-16px mx-2px bg-ant-border-secondary flex-shrink-0;
    }

    &__btn {
        @apply cursor-pointer w-28px h-28px flex-center rounded-4px border-none bg-transparent p-0 transition-base;
        color: var(--ant-color-text);

        &:hover {
            background: var(--ant-color-primary-bg);
            color: var(--ant-color-primary);
        }

        &--text {
            @apply w-auto px-6px text-12px;
        }

        &--danger:hover {
            background: var(--ant-color-error-bg);
            color: var(--ant-color-error);
        }
    }
}
</style>
