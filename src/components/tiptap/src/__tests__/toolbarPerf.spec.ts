import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, onMounted, ref } from 'vue'

import type { EditorPlugin } from '../extensions/types'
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
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('ToolbarItem 稳定渲染与 WordCount 隔离（PF-02）', () => {
    it('[PF-02] 重渲染与输入更新字数时自定义工具栏组件不销毁重建且状态保留', async () => {
        const mountedSpy = vi.fn<() => void>()
        const StatefulTool = defineComponent({
            name: 'StatefulTool',
            setup() {
                const count = ref(0)
                onMounted(mountedSpy)
                return () =>
                    h(
                        'button',
                        {
                            type: 'button',
                            class: 'stateful-tool',
                            onClick: () => {
                                count.value += 1
                            }
                        },
                        `cnt:${count.value}`
                    )
            }
        })

        const customPlugin: EditorPlugin = {
            extensions: [],
            toolbar: [
                {
                    key: 'stateful-tool',
                    type: 'component',
                    render: () => h(StatefulTool)
                }
            ]
        }

        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hello</p>', wordCount: true, plugins: [customPlugin] }
        })
        await flush()

        expect(mountedSpy).toHaveBeenCalledTimes(1)
        await wrapper.find('.stateful-tool').trigger('click')
        expect(wrapper.find('.stateful-tool').text()).toBe('cnt:1')

        // 触发编辑器输入与字数变化
        const editor = getEditor(wrapper)
        editor.commands.insertContent(' world')
        await flush()

        expect(wrapper.find('.editor-word-count').text()).toContain('11')
        expect(mountedSpy).toHaveBeenCalledTimes(1)
        expect(wrapper.find('.stateful-tool').text()).toBe('cnt:1')

        // 动态修改无关 prop（locale）也不销毁自定义工具组件
        await wrapper.setProps({ locale: 'en-US' })
        await flush()
        expect(mountedSpy).toHaveBeenCalledTimes(1)
        expect(wrapper.find('.stateful-tool').text()).toBe('cnt:1')

        wrapper.unmount()
    })
})
