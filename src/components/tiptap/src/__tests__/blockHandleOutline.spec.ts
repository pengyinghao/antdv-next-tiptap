import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import OutlinePanel from '../commands/outlinePanel.vue'
import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getApi = (wrapper: VueWrapper) => wrapper.vm as unknown as AEditorExpose

afterEach(() => {
    document.body.innerHTML = ''
})

describe('块级拖动把手与大纲目录（UX-12）', () => {
    it('[UX-12] moveBlock 正确重排顶层块，disabledPlugins 可禁用 blockHandle', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>first</p><p>second</p><p>third</p>' }
        })
        await flush()
        const editor = getApi(wrapper).editor!

        expect(editor.extensionManager.extensions.map((e) => e.name)).toContain('blockHandle')
        // 将第一块（pos 0）移到文末
        expect(editor.commands.moveBlock(0, editor.state.doc.content.size)).toBe(true)
        const texts: string[] = []
        editor.state.doc.forEach((n) => texts.push(n.textContent))
        expect(texts).toEqual(['second', 'third', 'first'])

        wrapper.unmount()

        const disabled = mount(AEditor, {
            props: { modelValue: '<p>a</p>', disabledPlugins: ['blockHandle'] }
        })
        await flush()
        expect(
            getApi(disabled).editor!.extensionManager.extensions.map((e) => e.name)
        ).not.toContain('blockHandle')
        disabled.unmount()
    })

    it('[UX-12] getOutline 返回标题层级与文本，showOutline 渲染目录并支持点击跳转', async () => {
        const wrapper = mount(AEditor, {
            props: {
                modelValue: '<h1>Title</h1><p>body</p><h2>Sub</h2>',
                showOutline: true
            }
        })
        await flush()

        const outline = getApi(wrapper).getOutline()
        expect(outline).toHaveLength(2)
        expect(outline[0]).toMatchObject({ level: 1, text: 'Title' })
        expect(outline[1]).toMatchObject({ level: 2, text: 'Sub' })

        const panel = wrapper.findComponent(OutlinePanel)
        expect(panel.exists()).toBe(true)
        const links = panel.findAll('.antdv-tiptap-outline__link')
        expect(links).toHaveLength(2)

        await links[1]!.trigger('click')
        expect(getApi(wrapper).editor!.state.selection.from).toBe(outline[1]!.pos + 1)

        wrapper.unmount()
    })
})
