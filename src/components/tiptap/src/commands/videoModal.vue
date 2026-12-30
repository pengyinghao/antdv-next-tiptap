<script lang="ts" setup>
import type { ComponentPublicInstance } from 'vue'

import { message } from 'antdv-next'
import { reactive, ref, watch } from 'vue'

import { useDialogFocus } from '@/composables/useDialogFocus'
import { useLocale } from '@/composables/useLocale'

import type { VideoAttrs } from '../extensions/videoNode'

import { isSafeVideoUrl } from '../urlSafety'

export type VideoFormData = Omit<VideoAttrs, 'src'> & { src: string }

const props = defineProps<{
    title: string
    initialValues?: Partial<VideoFormData>
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ confirm: [data: VideoFormData] }>()

const { t } = useLocale()

const form = reactive<VideoFormData>({
    src: '',
    width: null,
    height: null,
    controls: true,
    autoplay: false,
    muted: false,
    loop: false
})

watch(open, (val) => {
    if (!val) return
    form.src = props.initialValues?.src ?? ''
    form.width = props.initialValues?.width ?? null
    form.height = props.initialValues?.height ?? null
    form.controls = props.initialValues?.controls ?? true
    form.autoplay = props.initialValues?.autoplay ?? false
    form.muted = props.initialValues?.muted ?? false
    form.loop = props.initialValues?.loop ?? false
})

const firstFieldRef = ref<ComponentPublicInstance>()
// 打开时聚焦视频地址输入框，关闭后把焦点还给触发元素
useDialogFocus({ open, firstField: firstFieldRef })

const handleConfirm = () => {
    const src = form.src.trim()
    if (!src) return
    if (!isSafeVideoUrl(src)) {
        message.error(t('invalidUrl'))
        return
    }
    emit('confirm', { ...form, src })
    open.value = false
}

const handleAutoPlayChange = (value: boolean) => {
    if (value) {
        form.muted = true
    }
}
</script>

<template>
    <a-modal
        v-model:open="open"
        :title="title"
        width="480px"
        :z-index="9999"
        :focus-after-show="false"
        @cancel="open = false"
    >
        <a-form :label-col="{ span: 5 }" :wrapper-col="{ span: 19 }" class="form">
            <a-form-item :label="t('videoUrl')">
                <a-input
                    ref="firstFieldRef"
                    v-model:value="form.src"
                    :placeholder="t('videoUrlPlaceholder')"
                    :aria-label="t('videoUrl')"
                    allow-clear
                    @press-enter="handleConfirm"
                />
            </a-form-item>
            <a-form-item :label="t('width')">
                <a-input
                    v-model:value="form.width"
                    :placeholder="t('widthPlaceholder')"
                    allow-clear
                />
            </a-form-item>
            <a-form-item :label="t('height')">
                <a-input
                    v-model:value="form.height"
                    :placeholder="t('heightPlaceholder')"
                    allow-clear
                />
            </a-form-item>
            <a-form-item :label="t('controls')">
                <a-switch v-model:checked="form.controls" />
            </a-form-item>
            <a-form-item :label="t('autoplay')">
                <a-switch v-model:checked="form.autoplay" @change="handleAutoPlayChange" />
                <span v-if="form.autoplay" class="tip">{{ t('autoplayTip') }}</span>
            </a-form-item>
            <a-form-item :label="t('muted')">
                <a-switch v-model:checked="form.muted" />
            </a-form-item>
            <a-form-item :label="t('loop')">
                <a-switch v-model:checked="form.loop" />
            </a-form-item>
        </a-form>
        <template #footer>
            <a-button @click="open = false">{{ t('cancel') }}</a-button>
            <a-button type="primary" @click="handleConfirm">{{ t('confirm') }}</a-button>
        </template>
    </a-modal>
</template>

<style lang="scss" scoped>
.form {
    @apply pt-16px pb-8px;
}

.tip {
    @apply ml-8px text-12px text-warning;
}
</style>
