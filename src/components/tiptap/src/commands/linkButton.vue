<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'
import type { FormInstance, InputRef } from 'antdv-next'
import type { Rule } from 'antdv-next/dist/form/types'

import { computed, nextTick, reactive, ref } from 'vue'

import LinkIcon from '@/assets/icons/ri--link.svg'
import { useDialogFocus } from '@/composables/useDialogFocus'
import { useLocale } from '@/composables/useLocale'

import ToolbarButtonView from '../toolbarButton.vue'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()

const visible = ref(false)
const formRef = ref<FormInstance>()
const hrefInputRef = ref<InputRef>()
const formData = reactive({ href: '', openInNewTab: false })

const rules = computed<Record<string, Rule[]>>(() => ({
    href: [{ required: true, message: t('linkUrlRequired'), trigger: ['blur', 'change'] }]
}))

const isActive = computed(() => !!props.editor?.isActive('link'))

const triggerRef = ref<{ $el?: HTMLElement }>()
// 打开后聚焦 URL 输入框，关闭（Esc / 取消 / 确定）后焦点回到链接按钮
useDialogFocus({
    open: visible,
    firstField: hrefInputRef,
    trigger: computed(() => triggerRef.value?.$el)
})

const openModal = () => {
    if (!props.editor) return
    const attrs = props.editor.getAttributes('link')
    formData.href = (attrs.href as string) ?? ''
    formData.openInNewTab = attrs.target === '_blank'
    visible.value = true
}

const handleConfirm = async () => {
    if (!props.editor) return
    await formRef.value?.validate()
    // 链接样式（颜色、下划线）统一交给 CSS（tiptap.scss 里的 `a { color: primary }`），
    // 不在这里隐式调用 setUnderline / setColor：使用者按 README 禁用 underline 或 color 插件后，
    // 这两个命令并不存在，链式调用会直接抛错。
    props.editor
        .chain()
        .focus()
        .setLink({ href: formData.href.trim(), target: formData.openInNewTab ? '_blank' : null })
        .run()
    handleCancel()
}

const handleRemoveLink = () => {
    if (!props.editor) return
    props.editor.chain().focus().unsetLink().run()
    visible.value = false
}

const handleCancel = () => {
    formRef.value?.resetFields()
    visible.value = false
}
</script>

<template>
    <a-tooltip :title="t('link')" placement="bottom">
        <ToolbarButtonView
            ref="triggerRef"
            :label="t('link')"
            toggle
            :active="isActive"
            @click="openModal"
        >
            <LinkIcon></LinkIcon>
        </ToolbarButtonView>
    </a-tooltip>
    <a-modal
        v-model:open="visible"
        :title="t('insertLink')"
        width="420px"
        :closable="false"
        @cancel="handleCancel"
    >
        <a-form ref="formRef" :model="formData" :rules="rules" layout="vertical" class="link-form">
            <a-form-item :label="t('linkUrl')" name="href">
                <a-input
                    ref="hrefInputRef"
                    v-model:value="formData.href"
                    placeholder="https://..."
                    :aria-label="t('linkUrl')"
                    allow-clear
                />
            </a-form-item>
            <a-form-item name="openInNewTab">
                <a-checkbox v-model:checked="formData.openInNewTab">{{
                    t('openInNewTab')
                }}</a-checkbox>
            </a-form-item>
            <a-form-item v-if="isActive">
                <a-button danger @click="handleRemoveLink">{{ t('removeLink') }}</a-button>
            </a-form-item>
        </a-form>
        <template #footer>
            <a-button @click="handleCancel">{{ t('cancel') }}</a-button>
            <a-button type="primary" @click="handleConfirm">{{ t('confirm') }}</a-button>
        </template>
    </a-modal>
</template>

<style lang="scss" scoped>
.toolbar-btn {
    @apply cursor-pointer w-40px h-40px flex-center rounded-6px transition-base flex-shrink-0;
    @apply hover:bg-ant-primary-bg hover:c-ant-primary;

    &.active {
        @apply bg-ant-primary-bg text-primary-text;
    }
}

.link-form {
    @apply pt-16px;
}
</style>
