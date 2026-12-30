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

    it.each(['html', 'json'] as const)(
        '[PERF-04][C-09] %s 创建时不预先序列化，输入并回传 modelValue 只序列化一次',
        async (outputFormat) => {
            const onModel = vi.fn<(value?: string) => void>()
            const wrapper = mount(AEditor, {
                props: { modelValue: '', outputFormat, 'onUpdate:modelValue': onModel }
            })
            const editor = getEditor(wrapper)
            const serialize = vi.spyOn(editor, outputFormat === 'html' ? 'getHTML' : 'getJSON')
            await flush()
            expect(wrapper.emitted('create')).toHaveLength(1)
            expect(serialize).not.toHaveBeenCalled()

            editor.commands.insertContent('hello')
            expect(onModel).toHaveBeenCalledOnce()
            const output = onModel.mock.calls[0]![0]
            expect(output).toContain('hello')
            await wrapper.setProps({ modelValue: output })
            await flush()
            expect(serialize).toHaveBeenCalledTimes(1)
            expect(wrapper.emitted('change')).toHaveLength(1)
            wrapper.unmount()
        }
    )

    it('[PERF-04] 同一轮更新中的 modelValue 回流不会撤销静默清空', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '' } })
        await flush()
        const editor = getEditor(wrapper)
        editor.commands.insertContent('hello')
        editor.commands.clearContent(false)
        await nextTick()
        expect(editor.isEmpty).toBe(true)
        expect(wrapper.emitted('change')).toHaveLength(1)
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
