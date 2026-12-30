<script setup lang="ts">
/**
 * 图片上传 NodeView 组件
 * 当用户在编辑器中点击图片按钮时，会插入一个上传区域
 * 用户可以通过拖拽或点击选择图片文件进行上传
 * 上传完成后，该节点会被替换为真实的图片节点
 */
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'

import DeleteBinLine from '@/assets/icons/ri--delete-bin-line.svg'
import ImageLineIcon from '@/assets/icons/ri--image-line.svg'
import { useLocale } from '@/composables/useLocale'

import { maxImageSizeKey, uploadImageKey } from '../injectionKeys'
import { MAX_IMAGE_SIZE, toMB } from '../uploadLimits'
import { removePendingUpload, takePendingUpload } from './pendingUploads'
import { useUpload, type UploadHooks } from './useUpload'

const props = defineProps(nodeViewProps)

const { t } = useLocale()

// 注入上传函数（Ref，运行时替换 prop 即时生效）
const uploadImage = inject(uploadImageKey, undefined)
// 体积上限由 maxImageSize prop 提供（Ref），默认 10MB
const maxImageSize = inject(maxImageSizeKey, ref(MAX_IMAGE_SIZE))

// 支持的图片格式
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp']

// 上传状态与流程统一走 useUpload（校验 / 并发队列 / 进度 / 失败重试 / 取消）
// 文案传 getter 以响应运行时 locale 切换
const { uploading, progress, failed, validate, perform, abort, retry } = useUpload({
    upload: uploadImage,
    allowedTypes: ALLOWED_IMAGE_TYPES,
    allowedExtensions: ALLOWED_IMAGE_EXTENSIONS,
    maxSize: maxImageSize,
    invalidTypeMessage: () => t('uploadTypeNotAllowed'),
    tooLargeMessage: (max) => `${t('uploadFileTooLarge')}（${toMB(max)}）`,
    failedMessage: () => t('imageUploadFailed'),
    allowBase64: true
})

let isUnmounted = false

/** a-upload-dragger 的 before-upload */
const beforeUpload = (file: File) => validate(file)

/**
 * 将上传节点替换为真实的图片节点
 * @param src - 图片地址
 */
const replaceWithImage = (src: string) => {
    if (isUnmounted || !props.editor || props.editor.isDestroyed) return
    const pos = props.getPos()
    if (typeof pos !== 'number') return
    const { state, view } = props.editor
    const current = state.doc.nodeAt(pos)
    // 上传过程中占位节点可能已被删除或替换，避免误替换其他节点
    if (!current || current.type.name !== 'imageUpload') return
    const pendingId = props.node.attrs.pendingId as string | null
    if (pendingId && current.attrs.pendingId !== pendingId) return
    const imageType = state.schema.nodes['image']
    if (!imageType) return
    const image = imageType.create({ src })
    // image 是 inline 节点、占位节点是 block，直接替换会在 doc 顶层留下非法的 inline 节点，
    // 这里用段落包一层（占位节点通常就在顶层）
    const paragraphType = state.schema.nodes['paragraph']
    const replacement = paragraphType ? paragraphType.create(null, image) : image
    view.dispatch(state.tr.replaceWith(pos, pos + current.nodeSize, replacement))
}

/** 上传成功后把占位节点替换成图片节点 */
const startUpload = async (file: File, hooks: UploadHooks = {}) => {
    const src = await perform(file, hooks)
    if (src) replaceWithImage(src)
}

const handleRetry = async () => {
    const src = await retry()
    if (src) replaceWithImage(src)
}

const handleCancel = () => {
    abort()
}

const handleDelete = () => {
    abort()
    const pendingId = props.node.attrs.pendingId as string | null
    if (pendingId) removePendingUpload(pendingId)
    props.deleteNode()
}

/** 供 a-upload-dragger 的 custom-request 使用 */
const handleCustomUpload = (options: any) => {
    void startUpload(options.file as File, {
        onProgress: (pct) => options.onProgress?.({ percent: pct }),
        onSuccess: (src) => options.onSuccess?.(src),
        onError: (error) => options.onError?.(error)
    })
}

// 粘贴 / 拖拽插入的占位节点带着 pendingId，挂载后自动开始上传
onMounted(() => {
    const pendingId = props.node.attrs.pendingId as string | null
    if (!pendingId) return
    const file = takePendingUpload(pendingId)
    if (file) void startUpload(file)
})

onBeforeUnmount(() => {
    isUnmounted = true
    abort()
    const pendingId = props.node.attrs.pendingId as string | null
    if (pendingId) removePendingUpload(pendingId)
})
</script>

<template>
    <NodeViewWrapper class="image-upload-node" contenteditable="false">
        <div class="upload-wrapper">
            <a-upload-dragger
                :show-upload-list="false"
                accept="image/*"
                :custom-request="handleCustomUpload"
                :before-upload="beforeUpload"
                :disabled="uploading"
                :multiple="false"
            >
                <div class="upload-inner">
                    <div class="upload-icon-wrap">
                        <ImageLineIcon class="file-icon" />
                    </div>
                    <p class="upload-title">{{ t('imageUploadTitle') }}</p>
                    <p v-if="uploading" class="upload-hint">
                        <a-progress :percent="progress" size="small" />
                        <a-button
                            size="small"
                            type="link"
                            class="upload-action-btn"
                            @click.stop="handleCancel"
                        >
                            {{ t('cancelUpload') }}
                        </a-button>
                    </p>
                    <p v-else-if="failed" class="upload-hint">
                        <span class="upload-error">{{ t('imageUploadFailed') }}</span>
                        <a-button
                            size="small"
                            type="link"
                            class="upload-action-btn"
                            @click.stop="handleRetry"
                        >
                            {{ t('retryUpload') }}
                        </a-button>
                    </p>
                    <p v-else class="upload-hint">{{ t('imageUploadHint') }}</p>
                </div>
            </a-upload-dragger>
            <!-- 删除按钮（真实 button + 暗色主题变量适配） -->
            <div class="upload-toolbar">
                <button
                    type="button"
                    class="upload-delete-btn"
                    :aria-label="t('delete')"
                    @click.stop="handleDelete"
                    @keydown.enter.prevent="handleDelete"
                    @keydown.space.prevent="handleDelete"
                >
                    <DeleteBinLine />
                </button>
            </div>
        </div>
    </NodeViewWrapper>
</template>

<style lang="scss" scoped>
.image-upload-node {
    @apply my-8px;

    :deep(.ant-upload.ant-upload-drag) {
        @apply rounded-8px;
    }
}

.upload-wrapper {
    @apply relative;
}

.upload-toolbar {
    @apply absolute top-0 right-0 flex;
    transform: translate(30%, -30%);
}

.upload-delete-btn {
    @apply w-24px h-24px flex-center rounded-full shadow-md cursor-pointer p-0;
    background: var(--ant-color-bg-elevated, var(--tiptap-bg));
    border: 1px solid var(--tiptap-border);
    color: var(--tiptap-text-secondary);

    &:hover {
        color: var(--ant-color-error);
        border-color: var(--ant-color-error);
    }

    svg {
        @apply w-14px h-14px;
    }
}

.upload-action-btn {
    @apply ml-4px px-4px;
}

.upload-error {
    color: var(--ant-color-error);
}

.upload-inner {
    @apply py-24px flex flex-col items-center gap-8px;
}

.upload-icon-wrap {
    @apply w-48px h-48px rounded-full bg-primary flex-center;

    svg {
        @apply w-24px h-24px text-white fill-white;
    }
}

.upload-title {
    @apply m-0 text-14px text-text;
}

.upload-hint {
    @apply m-0 text-12px text-text-secondary min-w-200px;
}
</style>
