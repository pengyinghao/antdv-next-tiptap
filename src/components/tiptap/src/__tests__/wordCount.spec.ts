import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 3) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

describe('字数统计（P1-05）', () => {
    it('[P1-05] 同时展示 characters() 与 words()，并带 aria-live', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hello world</p>', wordCount: true }
        })
        await flush()

        const counter = wrapper.find('.editor-word-count')
        expect(counter.text()).toContain('11')
        expect(counter.text()).toContain('词数 2')
        expect(counter.attributes('aria-live')).toBe('polite')

        // 编辑后两个计数都跟着更新（插到文末，避免拼在单词中间影响 words 统计）
        const editor = getEditor(wrapper)
        editor.commands.setTextSelection(editor.state.doc.content.size - 1)
        editor.commands.insertContent(' again')
        await nextTick()
        expect(counter.text()).toContain('17')
        expect(counter.text()).toContain('词数 3')

        wrapper.unmount()
    })

    it('[P1-05] wordCount 是硬上限：超出上限的输入被拒绝（不会写入 doc）', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '', wordCount: 5 } })
        await flush()
        const editor = getEditor(wrapper)

        editor.commands.insertContent('abcdefghij')
        await nextTick()

        // CharacterCount 的 filterTransaction 直接拒绝超限事务
        expect(editor.getText()).toBe('')
        expect(wrapper.find('.editor-word-count').text()).toContain('/ 5')

        editor.commands.insertContent('abc')
        await nextTick()
        expect(editor.getText()).toBe('abc')

        wrapper.unmount()
    })

    it('[P1-05] 初始内容超出上限时给出 danger 视觉反馈与 title 提示', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>abcdefghij</p>', wordCount: 5 }
        })
        await flush()

        const counter = wrapper.find('.editor-word-count')
        expect(counter.classes()).toContain('is-over')
        expect(counter.attributes('title')).toBe('已超出字数上限')
        expect(counter.text()).toContain('10')

        wrapper.unmount()
    })

    it('[P1-05] 自定义 word-count 插槽可以拿到 words 与 isOver', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>abcdefghij</p>', wordCount: 5 }
        })
        const custom = mount(AEditor, {
            props: { modelValue: '<p>abcdefghij</p>', wordCount: 5 },
            slots: {
                'word-count': `<template #word-count="{ count, words, isOver }">
                    <span class="custom-counter">{{ count }}-{{ words }}-{{ isOver }}</span>
                </template>`
            }
        })
        await flush()
        await flush()

        expect(custom.find('.custom-counter').text()).toBe('10-1-true')
        custom.unmount()
        wrapper.unmount()
    })
})
