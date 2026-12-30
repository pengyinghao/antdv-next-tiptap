<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, ref } from 'vue'

import ImageLineIcon from '@/assets/icons/ri--image-line.svg'
import { useLocale } from '@/composables/useLocale'

import { editableKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'
import ImageModal, { type ImageFormData } from './imageModal.vue'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

const modalOpen = ref(false)
const menuOpen = ref(false)
// 子扩展 imageUpload 被 disabledPlugins 禁用后，不再展示本地上传入口
const canUpload = computed(() => !!props.editor?.commands.insertImageUpload)

const insertUploadArea = () => {
    props.editor?.chain().focus().insertImageUpload().run()
}

const handleConfirm = (data: ImageFormData) => {
    if (!props.editor) return
    // 用 insertContent 而不是 setImage：setImage 的类型只声明了 src/alt/title，
    // 而 image 扩展额外有 width / height / display 属性，弹窗里收集的宽高要一起写进去
    props.editor
        .chain()
        .focus()
        .insertContent({
            type: 'image',
            attrs: {
                src: data.src,
                alt: data.alt || null,
                width: data.width,
                height: data.height,
                display: 'inline'
            }
        })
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
            :label="t('insertImage')"
            has-popup
            :expanded="menuOpen"
            :disabled="!isEditable"
        >
            <ImageLineIcon />
        </ToolbarButtonView>
        <template #popupRender>
            <a-menu>
                <a-menu-item key="url" @click="modalOpen = true">{{
                    t('insertImageUrl')
                }}</a-menu-item>
                <a-menu-item v-if="canUpload" key="local" @click="insertUploadArea">{{
                    t('localUpload')
                }}</a-menu-item>
            </a-menu>
        </template>
    </a-dropdown>

    <ImageModal v-model:open="modalOpen" :title="t('insertImage')" @confirm="handleConfirm" />
</template>

<style lang="scss" scoped></style>
