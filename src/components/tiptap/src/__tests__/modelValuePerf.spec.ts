import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

describe('modelValue 回流与字数同步（C-09 / C-10）', () => {
    it('[C-09] modelValue 与最近一次输出相同时不再做完整序列化比较', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)
        const current = editor.getHTML()

        const htmlSpy = vi.spyOn(editor, 'getHTML')
        await wrapper.setProps({ modelValue: current })
        await nextTick()
        await flush()

        expect(htmlSpy).not.toHaveBeenCalled()
        htmlSpy.mockRestore()
        wrapper.unmount()
    })

    it('[C-09] 外部真的改了内容时仍会同步进编辑器', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)

        await wrapper.setProps({ modelValue: '<p>external</p>' })
        await flush()

        expect(editor.getHTML()).toContain('external')
        wrapper.unmount()
    })

    it('[C-10] 外部 setContent 后字数统计立即同步', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', wordCount: true }
        })
        await flush()
        expect(wrapper.find('.editor-word-count').text()).toContain('0')

        await wrapper.setProps({ modelValue: '<p>hello world</p>' })
        await flush()

        const text = wrapper.find('.editor-word-count').text()
        expect(text).toContain('11')
        expect(text).toContain('词数 2')

        wrapper.unmount()
    })
})
