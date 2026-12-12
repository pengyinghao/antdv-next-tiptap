import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import TextBubbleMenu from '../commands/textBubbleMenu.vue'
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

describe('编辑器选项 props（P1-03）', () => {
    it('[P1-03] placeholder 会启用 Placeholder 扩展并渲染 data-placeholder', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', placeholder: '请输入内容…' }
        })
        await flush()

        const paragraph = wrapper.find('.tiptap p')
        expect(paragraph.attributes('data-placeholder')).toBe('请输入内容…')
        expect(paragraph.classes()).toContain('is-editor-empty')

        wrapper.unmount()
    })

    it('[P1-03] 不传 placeholder 时不安装 Placeholder 扩展', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '' } })
        await flush()

        expect(getEditor(wrapper).extensionManager.extensions.map((e) => e.name)).not.toContain(
            'placeholder'
        )
        expect(wrapper.find('.tiptap p').attributes('data-placeholder')).toBeUndefined()

        wrapper.unmount()
    })

    it('[P1-03] autofocus 传给编辑器', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '', autofocus: true } })
        await flush()

        expect(getEditor(wrapper).options.autofocus).toBe(true)

        wrapper.unmount()
    })

    it('[P1-03] minHeight / maxHeight 写到内容区样式，maxHeight 时溢出滚动', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', minHeight: 120, maxHeight: 240 }
        })
        await flush()

        const style = (wrapper.find('.editor-content').element as HTMLElement).style
        expect(style.minHeight).toBe('120px')
        expect(style.maxHeight).toBe('240px')
        expect(style.overflowY).toBe('auto')

        wrapper.unmount()
    })

    it('[P1-03] bubbleMenu 默认显示，传 false 时隐藏浮动工具栏', async () => {
        const withBubble = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()
        expect(withBubble.findComponent(TextBubbleMenu).exists()).toBe(true)
        withBubble.unmount()

        const withoutBubble = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', bubbleMenu: false }
        })
        await flush()
        expect(withoutBubble.findComponent(TextBubbleMenu).exists()).toBe(false)
        withoutBubble.unmount()
    })
})
