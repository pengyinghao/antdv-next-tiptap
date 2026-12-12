import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, type Ref } from 'vue'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 3) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

/** 用 render 函数搭一个 v-model 宿主，避免测试环境需要运行时模板编译 */
const mountWithModel = (initial: string) => {
    const value: Ref<string> = ref(initial)
    const Host = defineComponent({
        setup() {
            return () =>
                h(AEditor, {
                    modelValue: value.value,
                    'onUpdate:modelValue': (next?: string) => {
                        value.value = next ?? ''
                    }
                })
        }
    })
    const wrapper = mount(Host, { attachTo: document.body })
    return { wrapper, value }
}

const getApi = (wrapper: ReturnType<typeof mountWithModel>['wrapper']) =>
    wrapper.findComponent(AEditor).vm as unknown as AEditorExpose

describe('AEditor（P0-01 对外 API / v-model）', () => {
    it('[P0-01] 挂载后渲染初始内容，工具栏与编辑器容器都在', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()

        expect(wrapper.find('.editor').exists()).toBe(true)
        expect(wrapper.find('.editor-toolbar').exists()).toBe(true)
        expect(wrapper.find('.tiptap').html()).toContain('hello')

        wrapper.unmount()
    })

    it('[P0-01] v-model 双向：编辑器内更新会写回，外部修改会同步进编辑器', async () => {
        const { wrapper, value } = mountWithModel('<p>hello</p>')
        await flush()

        const api = getApi(wrapper)
        const editor = api.editor
        if (!editor) throw new Error('编辑器未创建')

        // 编辑器 → 外部
        editor.commands.insertContent(' world')
        await nextTick()
        expect(value.value).toContain('world')

        // 外部 → 编辑器
        value.value = '<p>external</p>'
        await nextTick()
        await flush()
        expect(editor.getHTML()).toContain('external')

        wrapper.unmount()
    })

    it('[P0-01] expose：getHTML / getJSON / getText / isEmpty 返回当前内容', async () => {
        const { wrapper } = mountWithModel('<p>hello <strong>world</strong></p>')
        await flush()

        const api = getApi(wrapper)
        expect(api.getHTML()).toContain('<strong>world</strong>')
        expect(api.getText()).toBe('hello world')
        expect(api.isEmpty()).toBe(false)
        expect(api.getJSON()).toMatchObject({ type: 'doc' })

        wrapper.unmount()
    })

    it('[P0-01] expose：clearContent 清空内容并同步 v-model', async () => {
        const { wrapper, value } = mountWithModel('<p>hello</p>')
        await flush()

        const api = getApi(wrapper)
        api.clearContent()
        await nextTick()
        await flush()

        expect(api.isEmpty()).toBe(true)
        expect(value.value).not.toContain('hello')

        wrapper.unmount()
    })

    it('[P0-01] expose：focus 不抛错并且能把光标放进编辑器', async () => {
        const { wrapper } = mountWithModel('<p>hello</p>')
        await flush()

        const api = getApi(wrapper)
        expect(() => api.focus()).not.toThrow()
        expect(() => api.focus('end')).not.toThrow()
        // jsdom 不实现真实焦点，这里只确认命令链路走通、光标被移到文末
        expect(api.editor?.state.selection.from).toBeGreaterThan(1)

        wrapper.unmount()
    })
})
