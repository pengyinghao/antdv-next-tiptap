<script setup lang="ts">
/**
 * 视频上传 NodeView 组件
 * 当用户在编辑器中点击视频按钮时，会插入一个上传区域
 * 用户可以通过拖拽或点击选择视频文件进行上传
 * 上传完成后，该节点会被替换为真实的视频节点
 */
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { inject, ref } from 'vue'

import DeleteBinLine from '@/assets/icons/ri--delete-bin-line.svg'
import VideoLineIcon from '@/assets/icons/ri--video-line.svg'
import { useLocale } from '@/composables/useLocale'

import { maxVideoSizeKey, uploadVideoKey } from '../injectionKeys'
import { MAX_VIDEO_SIZE, toMB } from '../uploadLimits'
import { useUpload, type UploadHooks } from './useUpload'

const props = defineProps(nodeViewProps)

const { t } = useLocale()

// 注入上传函数（Ref，运行时替换 prop 即时生效）
const uploadVideo = inject(uploadVideoKey, undefined)
// 体积上限由 maxVideoSize prop 提供（Ref），默认 100MB
const maxVideoSize = inject(maxVideoSizeKey, ref(MAX_VIDEO_SIZE))

// 支持的文件格式
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
const ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.avi', '.mkv']

// 上传状态与流程统一走 useUpload（校验 / 进度 / 失败提示）
const { uploading, progress, validate, perform } = useUpload({
    upload: uploadVideo,
    allowedTypes: ALLOWED_VIDEO_TYPES,
    allowedExtensions: ALLOWED_VIDEO_EXTENSIONS,
    maxSize: maxVideoSize,
    invalidTypeMessage: t('uploadTypeNotAllowed'),
    tooLargeMessage: (max) => `${t('uploadFileTooLarge')}（${toMB(max)}）`,
    unavailableMessage: t('videoUploadUnavailable'),
    failedMessage: t('videoUploadFailed')
})

/** a-upload-dragger 的 before-upload */
const beforeUpload = (file: File) => validate(file)

/**
 * 将上传节点替换为真实的视频节点
 * @param src - 视频地址
 */
const replaceWithVideo = (src: string) => {
    const pos = props.getPos()
    if (typeof pos !== 'number' || !props.editor) return
    // 注意：节点名是 nativeVideo（见 extensions/videoNode.ts），不是 video
    const { state, view } = props.editor
    const videoType = state.schema.nodes['nativeVideo']
    if (!videoType) return
    // 用当前 doc 里的节点长度，而不是 props.node.nodeSize：节点视图可能持有旧快照
    const nodeSize = state.doc.nodeAt(pos)?.nodeSize ?? props.node.nodeSize
    view.dispatch(state.tr.replaceWith(pos, pos + nodeSize, videoType.create({ src })))
}

/** 上传成功后把占位节点替换成视频节点；失败由 useUpload 负责提示 */
const startUpload = async (file: File, hooks: UploadHooks = {}) => {
    const src = await perform(file, hooks)
    if (src) replaceWithVideo(src)
}

/** 供 a-upload-dragger 的 custom-request 使用 */
const handleCustomUpload = (options: any) => {
    void startUpload(options.file as File, {
        onProgress: (pct) => options.onProgress?.({ percent: pct }),
        onSuccess: (src) => options.onSuccess?.(src),
        onError: (error) => options.onError?.(error)
    })
}
</script>

<template>
    <NodeViewWrapper class="video-upload-node" contenteditable="false">
        <div class="upload-wrapper">
            <a-upload-dragger
                :show-upload-list="false"
                accept="video/*"
                :custom-request="handleCustomUpload"
                :before-upload="beforeUpload"
                :disabled="uploading"
                :multiple="false"
            >
                <div class="upload-inner">
                    <div class="upload-icon-wrap">
                        <VideoLineIcon class="file-icon" />
                    </div>
                    <p class="upload-title">{{ t('videoUploadTitle') }}</p>
                    <p v-if="uploading" class="upload-hint">
                        <a-progress :percent="progress" size="small" />
                    </p>
                    <p v-else class="upload-hint">{{ t('videoUploadHint') }}</p>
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
.video-upload-node {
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
