import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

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

afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('高频输入与失焦性能优化（PF-01）', () => {
    it('[PF-01] 未传 wordCount 时输入不执行字符统计', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)
        const characters = vi.spyOn(editor.storage.characterCount, 'characters')
        const words = vi.spyOn(editor.storage.characterCount, 'words')

        editor.commands.insertContent(' world')
        await flush()

        expect(characters).not.toHaveBeenCalled()
        expect(words).not.toHaveBeenCalled()
        wrapper.unmount()
    })

    it('[PF-01] blur 时文档未变更直接复用 lastOutput，不重复调用 getHTML', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)
        // 先触发一次编辑使 lastOutput 已缓存（创建时不预先序列化，见 PERF-04）
        editor.commands.insertContent('!')
        await flush()
        const htmlSpy = vi.spyOn(editor, 'getHTML')

        editor.view.dom.dispatchEvent(new FocusEvent('blur'))
        await flush()

        expect(htmlSpy).not.toHaveBeenCalled()
        expect(wrapper.emitted('blur')?.[0]?.[0]).toContain('!hello')
        wrapper.unmount()
    })

    it('[PF-01] updateDebounce 防抖合并多次 change，blur 时立即 flush', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>a</p>', updateDebounce: 80 }
        })
        await flush()
        const editor = getEditor(wrapper)

        editor.commands.insertContent('b')
        editor.commands.insertContent('c')
        expect(wrapper.emitted('update')).toHaveLength(2)
        expect(wrapper.emitted('change')).toBeUndefined()

        // 失焦立即 flush
        editor.view.dom.dispatchEvent(new FocusEvent('blur'))
        expect(wrapper.emitted('change')).toHaveLength(1)
        expect(wrapper.emitted('change')?.[0]?.[0]).toContain('bc')

        wrapper.unmount()
    })
})
