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
    it('[PERF-01] 隐藏计数时输入不统计，打开后立即显示当前文档的字数和词数', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '', toolbar: false } })
        await flush()
        const editor = getEditor(wrapper)
        const characters = vi.spyOn(editor.storage.characterCount, 'characters')
        const words = vi.spyOn(editor.storage.characterCount, 'words')

        editor.commands.insertContent('hello world')
        await nextTick()
        expect(editor.getText()).toBe('hello world')
        expect(characters).not.toHaveBeenCalled()
        expect(words).not.toHaveBeenCalled()

        await wrapper.setProps({ wordCount: true })
        expect(getEditor(wrapper)).toBe(editor)
        const counter = wrapper.get('.editor-word-count')
        expect(counter.text()).toContain('11')
        expect(counter.text()).toContain('词数 2')
        wrapper.unmount()
    })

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

    it('[C-10][PERF-01] 外部 setContent 后字数与词数立即同步且只统计一次', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', wordCount: true }
        })
        await flush()
        expect(wrapper.find('.editor-word-count').text()).toContain('0')
        const { characterCount } = getEditor(wrapper).storage
        const characters = vi.spyOn(characterCount, 'characters')
        const words = vi.spyOn(characterCount, 'words')

        await wrapper.setProps({ modelValue: '<p>hello world</p>' })
        await flush()

        const text = wrapper.find('.editor-word-count').text()
        expect(text).toContain('11')
        expect(text).toContain('词数 2')
        expect(characters).toHaveBeenCalledTimes(1)
        expect(words).toHaveBeenCalledTimes(1)

        wrapper.unmount()
    })
})
