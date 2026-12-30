<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, ref } from 'vue'

import VideoLineIcon from '@/assets/icons/ri--video-line.svg'
import { useLocale } from '@/composables/useLocale'

import { editableKey, uploadVideoKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'
import VideoModal, { type VideoFormData } from './videoModal.vue'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

// 未配置 uploadVideo 时不展示「本地上传」入口（README / tiptapProps 的约定）
const uploadVideo = inject(uploadVideoKey, undefined)

const modalOpen = ref(false)
const menuOpen = ref(false)
// 子扩展 videoUpload 被禁用时同样隐藏入口
const canUpload = computed(() => !!uploadVideo?.value && !!props.editor?.commands.insertVideoUpload)

const insertUploadArea = () => {
    props.editor?.chain().focus().insertVideoUpload().run()
}

const handleConfirm = (data: VideoFormData) => {
    if (!props.editor) return
    props.editor
        .chain()
        .focus()
        .setNativeVideo({ ...data })
        .run()
}
</script>

<template>
    <a-dropdown
        :trigger="['click']"
        placement="bottomLeft"
        :disabled="!isEditable"
        @open-change="(v: boolean) => (menuOpen = v)"
    >
        <ToolbarButtonView
            :label="t('insertVideo')"
            has-popup
            :expanded="menuOpen"
            :disabled="!isEditable"
        >
            <VideoLineIcon />
        </ToolbarButtonView>
        <template #popupRender>
            <a-menu>
                <a-menu-item key="url" @click="modalOpen = true">{{
                    t('insertVideoUrl')
                }}</a-menu-item>
                <a-menu-item v-if="canUpload" key="local" @click="insertUploadArea">{{
                    t('localUpload')
                }}</a-menu-item>
            </a-menu>
        </template>
    </a-dropdown>

    <VideoModal v-model:open="modalOpen" :title="t('insertVideo')" @confirm="handleConfirm" />
</template>

<style lang="scss" scoped></style>
