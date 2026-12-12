import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 5) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

const extensionNames = (wrapper: VueWrapper) =>
    getEditor(wrapper).extensionManager.extensions.map((e) => e.name)

describe('子扩展可单独禁用（P2-03）', () => {
    it('[P2-03] disabledPlugins 里的 imageUpload 真的会移除该子扩展，image 仍在', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', disabledPlugins: ['imageUpload'] }
        })
        await flush()

        expect(extensionNames(wrapper)).not.toContain('imageUpload')
        expect(extensionNames(wrapper)).toContain('image')
        expect(getEditor(wrapper).commands.insertImageUpload).toBeUndefined()

        wrapper.unmount()
    })

    it('[P2-03] 禁用 imageUpload 后图片菜单不展示本地上传入口', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', disabledPlugins: ['imageUpload'] }
        })
        await flush()

        await wrapper.find('button[aria-label="插入图片"]').trigger('click')
        await flush()

        expect(document.body.textContent).toContain('插入图片地址')
        expect(document.body.textContent).not.toContain('本地上传')

        wrapper.unmount()
    })

    it('[P2-03] disabledPlugins 里的 videoUpload 也会被移除', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', disabledPlugins: ['videoUpload'] }
        })
        await flush()

        expect(extensionNames(wrapper)).not.toContain('videoUpload')
        expect(extensionNames(wrapper)).toContain('nativeVideo')
        expect(getEditor(wrapper).commands.insertVideoUpload).toBeUndefined()

        wrapper.unmount()
    })
})
