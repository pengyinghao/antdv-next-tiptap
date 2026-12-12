<script setup lang="ts">
/**
 * 图片上传 NodeView 组件
 * 当用户在编辑器中点击图片按钮时，会插入一个上传区域
 * 用户可以通过拖拽或点击选择图片文件进行上传
 * 上传完成后，该节点会被替换为真实的图片节点
 */
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { message } from 'antdv-next'
import { inject, onMounted, ref } from 'vue'

import DeleteBinLine from '@/assets/icons/ri--delete-bin-line.svg'
import ImageLineIcon from '@/assets/icons/ri--image-line.svg'
import { useLocale } from '@/composables/useLocale'

import { maxImageSizeKey, uploadImageKey } from '../injectionKeys'
import { MAX_IMAGE_SIZE, toMB } from '../uploadLimits'
import { takePendingUpload } from './pendingUploads'

const props = defineProps(nodeViewProps)

const { t } = useLocale()

// 支持的图片格式
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp']

/**
 * 图片格式 / 体积校验：未配置 uploadImage 时会转成 base64 内嵌，所以限制 10MB
 * 校验失败直接给用户提示，返回 false
 */
const beforeUpload = (file: File) => {
    const isImage = ALLOWED_IMAGE_TYPES.includes(file.type)
    const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
    const isExtAllowed = ALLOWED_IMAGE_EXTENSIONS.includes(ext)

    if (!isImage && !isExtAllowed) {
        message.error(t('uploadTypeNotAllowed'))
        return false
    }
    if (file.size > maxImageSize.value) {
        message.error(`${t('uploadFileTooLarge')}（${toMB(maxImageSize.value)}）`)
        return false
    }
    return true
}

/** 读取为 base64；顺带把 FileReader 的进度透出给进度条 */
const readAsDataURL = (file: File, onProgress?: (percent: number) => void) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'))
        reader.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0) {
                onProgress?.(Math.round((event.loaded / event.total) * 100))
            }
        }
        reader.readAsDataURL(file)
    })

// 注入上传函数（Ref，运行时替换 prop 即时生效）
const uploadImage = inject(uploadImageKey, undefined)
// 体积上限由 maxImageSize prop 提供（Ref），默认 10MB
const maxImageSize = inject(maxImageSizeKey, ref(MAX_IMAGE_SIZE))

// 上传状态
const uploading = ref(false)
const progress = ref(0)

/**
 * 将上传节点替换为真实的图片节点
 * @param src - 图片地址
 */
const replaceWithImage = (src: string) => {
    const pos = props.getPos()
    if (typeof pos !== 'number' || !props.editor) return
    const { state, view } = props.editor
    const imageType = state.schema.nodes['image']
    if (!imageType) return
    // 用当前 doc 里的节点长度，而不是 props.node.nodeSize：节点视图可能持有旧快照
    const nodeSize = state.doc.nodeAt(pos)?.nodeSize ?? props.node.nodeSize
    const image = imageType.create({ src })
    // image 是 inline 节点、占位节点是 block，直接替换会在 doc 顶层留下非法的 inline 节点，
    // 这里用段落包一层（占位节点通常就在顶层）
    const paragraphType = state.schema.nodes['paragraph']
    const replacement = paragraphType ? paragraphType.create(null, image) : image
    view.dispatch(state.tr.replaceWith(pos, pos + nodeSize, replacement))
}

interface UploadHooks {
    onProgress?: (percent: number) => void
    onSuccess?: (src: string) => void
    onError?: (error: unknown) => void
}

/**
 * 真正的上传流程：配置了 uploadImage 走自定义上传，否则转 base64。
 * 失败时保留 console.error 并给用户 a-message 提示，不吞异常。
 */
const startUpload = async (file: File, hooks: UploadHooks = {}) => {
    if (!beforeUpload(file)) return

    uploading.value = true
    progress.value = 0
    const report = (pct: number) => {
        progress.value = pct
        hooks.onProgress?.(pct)
    }

    try {
        const src = uploadImage?.value
            ? await uploadImage.value(file, report)
            : await readAsDataURL(file, report)
        replaceWithImage(src)
        hooks.onSuccess?.(src)
    } catch (error) {
        console.error('[antdv-next-tiptap] 图片上传失败', error)
        message.error(t('imageUploadFailed'))
        hooks.onError?.(error)
    } finally {
        uploading.value = false
    }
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
                    </p>
                    <p v-else class="upload-hint">{{ t('imageUploadHint') }}</p>
                </div>
            </a-upload-dragger>
            <!-- 删除按钮 -->
            <div class="upload-toolbar">
                <div class="toolbar-btn" @click.stop="deleteNode()">
                    <DeleteBinLine />
                </div>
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

    .toolbar-btn {
        @apply w-24px h-24px flex-center rounded-full bg-white shadow-md cursor-pointer;

        svg {
            @apply w-14px h-14px text-gray hover:c-red;
        }
    }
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
