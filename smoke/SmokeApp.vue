<script lang="ts" setup>
import { theme } from 'antdv-next'
import { computed, ref, watchEffect } from 'vue'

import { AEditor } from '@/components'

/**
 * 冒烟测试页：用于依赖升级时在真实浏览器里逐项验证编辑器功能。
 * 访问 http://localhost:5173/antdv-next-tiptap/smoke.html
 */
const isDark = ref(false)
const locale = ref<'zh-CN' | 'en-US'>('zh-CN')
const editable = ref(true)

const value = ref('<p>hello smoke</p>')
const readonlyValue = ref('<h3>只读标题</h3><p>只读内容 readonly content</p>')

const themeConfig = computed(() => ({
    algorithm: isDark.value ? theme.darkAlgorithm : theme.defaultAlgorithm
}))

watchEffect(() => {
    document.documentElement.classList.toggle('dark', isDark.value)
})

/** 模拟上传：返回 object URL，便于验证上传视图 → 图片/视频节点 */
const mockUpload = (file: File, onProgress: (p: number) => void): Promise<string> =>
    new Promise((resolve) => {
        let p = 0
        const timer = setInterval(() => {
            p = Math.min(p + 20, 100)
            onProgress(p)
            if (p >= 100) {
                clearInterval(timer)
                resolve(URL.createObjectURL(file))
            }
        }, 50)
    })
</script>

<template>
    <a-config-provider :theme="themeConfig">
        <a-app>
            <div class="mx-auto w-900px pb-40px">
                <div class="flex items-center gap-12px py-8px">
                    <a-segmented
                        v-model:value="locale"
                        data-testid="locale-switch"
                        :options="[
                            { label: '中文', value: 'zh-CN' },
                            { label: 'English', value: 'en-US' }
                        ]"
                    />
                    <a-switch v-model:checked="isDark" data-testid="dark-switch" />
                    <span>dark</span>
                    <a-switch v-model:checked="editable" data-testid="editable-switch" />
                    <span>editable</span>
                </div>

                <div data-testid="editor-wrap">
                    <a-editor
                        v-model="value"
                        :height="400"
                        :editable="editable"
                        :word-count="2000"
                        :locale="locale"
                        :upload-image="mockUpload"
                        :upload-video="mockUpload"
                    />
                </div>

                <pre data-testid="out" class="whitespace-pre-wrap break-all">{{ value }}</pre>

                <div data-testid="readonly-wrap" class="mt-24px">
                    <a-editor
                        v-model="readonlyValue"
                        :height="150"
                        :editable="false"
                        :locale="locale"
                    />
                </div>

                <pre data-testid="readonly-out" class="whitespace-pre-wrap break-all">{{
                    readonlyValue
                }}</pre>
            </div>
        </a-app>
    </a-config-provider>
</template>
