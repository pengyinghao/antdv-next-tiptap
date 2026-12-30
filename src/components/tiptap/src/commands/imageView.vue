<script lang="ts" setup>
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { computed, inject, onBeforeUnmount, ref } from 'vue'

import AlignCenterIcon from '@/assets/icons/ri--align-center.svg'
import AlignJustifyIcon from '@/assets/icons/ri--align-justify.svg'
import AlignLeftIcon from '@/assets/icons/ri--align-left.svg'
import AlignRightIcon from '@/assets/icons/ri--align-right.svg'
import DeleteBinLine from '@/assets/icons/ri--delete-bin-line.svg'
import PencilLineIcon from '@/assets/icons/ri--pencil-line.svg'
import { useLocale } from '@/composables/useLocale'

import { editableKey, imagePreviewKey } from '../injectionKeys'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'
import ImageModal, { type ImageFormData } from './imageModal.vue'

type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se' | 'w' | 'e'

const MIN_SIZE = 20

const props = defineProps(nodeViewProps)

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()

const modalOpen = ref(false)
const previewOpen = ref(false)
const imageElRef = ref<HTMLImageElement | null>(null)
const resizing = ref(false)
const previewWidth = ref<number | null>(null)
const previewHeight = ref<number | null>(null)

const editable = inject(editableKey, ref(true))
const imagePreview = inject(imagePreviewKey, ref(true))
const isEditable = computed(() => editable.value && props.editor.isEditable)

const initialValues = computed<Partial<ImageFormData>>(() => ({
    src: props.node.attrs.src ?? '',
    alt: props.node.attrs.alt ?? '',
    width: props.node.attrs.width ?? null,
    height: props.node.attrs.height ?? null
}))

const handleConfirm = (data: ImageFormData) => {
    props.updateAttributes({
        src: data.src,
        alt: data.alt || null,
        width: data.width || null,
        height: data.height || null
    })
}

const displayModes = computed(() => [
    { key: 'block', icon: AlignJustifyIcon, label: t('imageDisplayBlock') },
    { key: 'inline', icon: AlignCenterIcon, label: t('imageDisplayInline') },
    { key: 'left', icon: AlignLeftIcon, label: t('imageDisplayFloatLeft') },
    { key: 'right', icon: AlignRightIcon, label: t('imageDisplayFloatRight') }
])

const viewClass = computed(() => {
    const display = props.node.attrs.display ?? 'inline'
    return ['image-view', `image-view--${display}`]
})

const imageStyle = computed(() => {
    const width = resizing.value ? previewWidth.value : props.node.attrs.width
    const height = resizing.value ? previewHeight.value : props.node.attrs.height
    return {
        ...(width ? { width: `${width}px` } : {}),
        ...(height ? { height: `${height}px` } : {})
    }
})

const resizeHandles: ResizeHandle[] = ['nw', 'ne', 'sw', 'se', 'w', 'e']

let startX = 0
let startY = 0
let startWidth = 0
let startHeight = 0
let aspectRatio = 1
let activeHandle: ResizeHandle | null = null

const onPointerMove = (e: MouseEvent) => {
    if (!activeHandle) return
    const dx = e.clientX - startX
    const dy = e.clientY - startY
    const signX = activeHandle.includes('w') ? -1 : 1
    const signY = activeHandle.includes('n') ? -1 : 1

    let nextWidth = Math.max(MIN_SIZE, Math.round(startWidth + dx * signX))
    let nextHeight: number

    if (e.shiftKey) {
        nextHeight =
            activeHandle === 'w' || activeHandle === 'e'
                ? startHeight
                : Math.max(MIN_SIZE, Math.round(startHeight + dy * signY))
    } else if (activeHandle === 'w' || activeHandle === 'e') {
        nextHeight = Math.max(MIN_SIZE, Math.round(nextWidth / aspectRatio))
    } else {
        const ratioWidth = Math.max(MIN_SIZE, Math.round(startWidth + dx * signX))
        nextWidth = ratioWidth
        nextHeight = Math.max(MIN_SIZE, Math.round(ratioWidth / aspectRatio))
    }

    previewWidth.value = nextWidth
    previewHeight.value = nextHeight
}

const cleanupResizeListeners = () => {
    document.removeEventListener('mousemove', onPointerMove)
    document.removeEventListener('mouseup', onPointerUp)
}

const onPointerUp = () => {
    cleanupResizeListeners()
    const w = previewWidth.value
    const h = previewHeight.value
    resizing.value = false
    activeHandle = null
    if (w !== null && h !== null) {
        props.updateAttributes({ width: w, height: h })
    }
}

const startResize = (handle: ResizeHandle, e: MouseEvent) => {
    if (!isEditable.value) return
    e.preventDefault()
    e.stopPropagation()
    const rect = imageElRef.value?.getBoundingClientRect()
    startWidth = Number(props.node.attrs.width) || Math.round(rect?.width ?? 0) || 200
    startHeight = Number(props.node.attrs.height) || Math.round(rect?.height ?? 0) || 150
    aspectRatio = startWidth / Math.max(1, startHeight)
    startX = e.clientX
    startY = e.clientY
    previewWidth.value = startWidth
    previewHeight.value = startHeight
    activeHandle = handle
    resizing.value = true
    document.addEventListener('mousemove', onPointerMove)
    document.addEventListener('mouseup', onPointerUp)
}

const handleDblClick = () => {
    if (!imagePreview.value) return
    previewOpen.value = true
}

onBeforeUnmount(cleanupResizeListeners)
</script>

<template>
    <NodeViewWrapper as="span" :class="viewClass">
        <a-popover v-if="isEditable" trigger="click" :arrow="false">
            <template #content>
                <div class="image-toolbar">
                    <a-tooltip
                        :mouse-enter-delay="tooltipDelay"
                        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                        v-for="mode in displayModes"
                        :key="mode.key"
                        :title="mode.label"
                        placement="top"
                    >
                        <button
                            type="button"
                            class="image-toolbar__btn"
                            :class="{
                                'image-toolbar__btn--active':
                                    (node.attrs.display ?? 'inline') === mode.key
                            }"
                            :aria-label="mode.label"
                            :aria-pressed="
                                (node.attrs.display ?? 'inline') === mode.key ? 'true' : 'false'
                            "
                            @click.stop="updateAttributes({ display: mode.key })"
                            @keydown.enter.prevent="updateAttributes({ display: mode.key })"
                            @keydown.space.prevent="updateAttributes({ display: mode.key })"
                        >
                            <component :is="mode.icon"></component>
                        </button>
                    </a-tooltip>

                    <div class="image-toolbar__divider" />
                    <a-tooltip
                        :mouse-enter-delay="tooltipDelay"
                        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                        :title="t('edit')"
                        placement="top"
                    >
                        <button
                            type="button"
                            class="image-toolbar__btn"
                            :aria-label="t('edit')"
                            @click.stop="modalOpen = true"
                            @keydown.enter.prevent="modalOpen = true"
                            @keydown.space.prevent="modalOpen = true"
                        >
                            <PencilLineIcon></PencilLineIcon>
                        </button>
                    </a-tooltip>
                    <div class="image-toolbar__divider" />
                    <a-tooltip
                        :mouse-enter-delay="tooltipDelay"
                        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                        :title="t('delete')"
                        placement="top"
                    >
                        <button
                            type="button"
                            class="image-toolbar__btn image-toolbar__btn--danger"
                            :aria-label="t('delete')"
                            @click.stop="deleteNode()"
                            @keydown.enter.prevent="deleteNode()"
                            @keydown.space.prevent="deleteNode()"
                        >
                            <DeleteBinLine></DeleteBinLine>
                        </button>
                    </a-tooltip>
                </div>
            </template>
            <div class="image-view__body" :class="{ selected, 'is-resizing': resizing }">
                <img
                    ref="imageElRef"
                    :src="node.attrs.src"
                    :alt="node.attrs.alt ?? undefined"
                    :style="imageStyle"
                    :draggable="false"
                    @dblclick.stop="handleDblClick"
                />
                <template v-if="isEditable">
                    <span
                        v-for="handle in resizeHandles"
                        :key="handle"
                        class="image-resize-handle"
                        :class="`image-resize-handle--${handle}`"
                        @mousedown="startResize(handle, $event)"
                    />
                    <span v-if="resizing" class="image-resize-badge">
                        {{ previewWidth }} × {{ previewHeight }}
                    </span>
                </template>
            </div>
        </a-popover>
        <div v-else class="image-view__body image-view__body--readonly">
            <img
                ref="imageElRef"
                :src="node.attrs.src"
                :alt="node.attrs.alt ?? undefined"
                :style="imageStyle"
                :draggable="false"
                @dblclick.stop="handleDblClick"
            />
        </div>
    </NodeViewWrapper>

    <ImageModal
        v-model:open="modalOpen"
        :title="t('editImage')"
        :initial-values="initialValues"
        @confirm="handleConfirm"
    />

    <a-modal
        v-if="imagePreview"
        v-model:open="previewOpen"
        :footer="null"
        centered
        width="auto"
        :title="node.attrs.alt || undefined"
        class="image-preview-modal"
    >
        <img :src="node.attrs.src" :alt="node.attrs.alt ?? undefined" class="image-preview-img" />
    </a-modal>
</template>

<style lang="scss" scoped>
.image-view {
    @apply leading-0;

    &--inline {
        @apply inline-block my-4px;
    }

    &--block {
        @apply block my-8px;
        text-align: center;
    }

    &--left {
        float: left;
        @apply inline-block my-4px mr-8px;
    }

    &--right {
        float: right;
        @apply inline-block my-4px ml-8px;
    }

    &__body {
        @apply relative inline-block leading-0 cursor-pointer;

        &--readonly {
            @apply cursor-default;
        }

        :deep(img) {
            @apply max-w-full align-bottom box-border;
        }

        &:hover .image-resize-handle,
        &.selected .image-resize-handle,
        &.is-resizing .image-resize-handle {
            opacity: 1;
        }
    }
}

.image-resize-handle {
    position: absolute;
    z-index: 5;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    background: var(--ant-color-primary);
    border: 1px solid #fff;
    opacity: 0;
    transition: opacity 0.15s;

    &--nw {
        top: -5px;
        left: -5px;
        cursor: nwse-resize;
    }
    &--ne {
        top: -5px;
        right: -5px;
        cursor: nesw-resize;
    }
    &--sw {
        bottom: -5px;
        left: -5px;
        cursor: nesw-resize;
    }
    &--se {
        bottom: -5px;
        right: -5px;
        cursor: nwse-resize;
    }
    &--w {
        top: 50%;
        left: -5px;
        transform: translateY(-50%);
        cursor: ew-resize;
    }
    &--e {
        top: 50%;
        right: -5px;
        transform: translateY(-50%);
        cursor: ew-resize;
    }
}

.image-resize-badge {
    position: absolute;
    right: 6px;
    bottom: 6px;
    padding: 2px 6px;
    font-size: 11px;
    line-height: 1.4;
    color: #fff;
    background: rgba(0, 0, 0, 0.65);
    border-radius: 4px;
    pointer-events: none;
}

.image-preview-img {
    display: block;
    max-width: 85vw;
    max-height: 80vh;
    margin: 0 auto;
    object-fit: contain;
}

.image-toolbar {
    @apply flex items-center gap-2px;

    &__btn {
        @apply cursor-pointer w-40px h-40px flex-center rounded-6px transition-base flex-shrink-0;
        @apply bg-transparent p-0 border-none;
        @apply text-text hover:bg-ant-primary-bg hover:text-primary;

        &--active {
            @apply bg-ant-primary-bg text-primary;
        }

        &--danger {
            @apply hover:bg-ant-error-bg hover:text-error;
        }
    }

    &__divider {
        @apply w-1px h-16px bg-ant-border-secondary mx-2px flex-shrink-0;
    }
}
</style>
