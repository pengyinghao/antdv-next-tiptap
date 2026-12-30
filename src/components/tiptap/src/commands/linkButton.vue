<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'
import type { FormInstance, InputRef } from 'antdv-next'
import type { Rule } from 'antdv-next/dist/form/types'

import { message } from 'antdv-next'
import { computed, inject, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

import LinkIcon from '@/assets/icons/ri--link.svg'
import { useDialogFocus } from '@/composables/useDialogFocus'
import { useLocale } from '@/composables/useLocale'

import { editableKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'
import { isSafeLinkUrl } from '../urlSafety'

const props = defineProps<{ editor?: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && (props.editor?.isEditable ?? true))

const visible = ref(false)
const formRef = ref<FormInstance>()
const hrefInputRef = ref<InputRef>()
const formData = reactive({ text: '', href: '', openInNewTab: false })
const showTextInput = ref(false)

const rules = computed<Record<string, Rule[]>>(() => ({
    href: [
        { required: true, message: t('linkUrlRequired'), trigger: ['blur', 'change'] },
        {
            validator: (_rule: Rule, value: string) => {
                if (!value || isSafeLinkUrl(value)) return Promise.resolve()
                return Promise.reject(new Error(t('invalidUrl')))
            },
            trigger: ['blur', 'change']
        }
    ]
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
    if (!props.editor || !isEditable.value) return
    const attrs = props.editor.getAttributes('link')
    const inLink = props.editor.isActive('link')
    const hasSelection = !props.editor.state.selection.empty
    showTextInput.value = !hasSelection && !inLink
    formData.text = ''
    formData.href = (attrs.href as string) ?? ''
    formData.openInNewTab = attrs.target === '_blank'
    visible.value = true
}

const handleConfirm = async () => {
    if (!props.editor) return
    try {
        await formRef.value?.validate()
    } catch {
        return
    }
    const href = formData.href.trim()
    if (!isSafeLinkUrl(href)) {
        message.error(t('invalidUrl'))
        return
    }
    const target = formData.openInNewTab ? '_blank' : null
    const inLink = props.editor.isActive('link')
    const hasSelection = !props.editor.state.selection.empty

    if (!hasSelection && !inLink) {
        const text = formData.text.trim() || href
        props.editor
            .chain()
            .focus()
            .insertContent({
                type: 'text',
                text,
                marks: [{ type: 'link', attrs: { href, target } }]
            })
            .run()
    } else {
        // 链接样式（颜色、下划线）统一交给 CSS（tiptap.scss 里的 `a { color: primary }`），
        // 不在这里隐式调用 setUnderline / setColor：使用者按 README 禁用 underline 或 color 插件后，
        // 这两个命令并不存在，链式调用会直接抛错。
        props.editor.chain().focus().extendMarkRange('link').setLink({ href, target }).run()
    }
    handleCancel()
}

onMounted(() => {
    props.editor?.on('link:edit', openModal)
})

onBeforeUnmount(() => {
    props.editor?.off('link:edit', openModal)
})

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
    <a-tooltip
        :mouse-enter-delay="tooltipDelay"
        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
        :title="t('link')"
        placement="bottom"
    >
        <ToolbarButtonView
            ref="triggerRef"
            :label="t('link')"
            toggle
            :active="isActive"
            :disabled="!isEditable"
            @click="openModal"
        >
            <LinkIcon></LinkIcon>
        </ToolbarButtonView>
    </a-tooltip>
    <a-modal v-model:open="visible" :title="t('insertLink')" width="420px" @cancel="handleCancel">
        <a-form ref="formRef" :model="formData" :rules="rules" layout="vertical" class="link-form">
            <a-form-item v-if="showTextInput" :label="t('linkText')" name="text">
                <a-input
                    v-model:value="formData.text"
                    :placeholder="t('linkTextPlaceholder')"
                    :aria-label="t('linkText')"
                    allow-clear
                    @press-enter="handleConfirm"
                />
            </a-form-item>
            <a-form-item :label="t('linkUrl')" name="href">
                <a-input
                    ref="hrefInputRef"
                    v-model:value="formData.href"
                    placeholder="https://..."
                    :aria-label="t('linkUrl')"
                    allow-clear
                    @press-enter="handleConfirm"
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
.link-form {
    @apply pt-16px;
}
</style>
