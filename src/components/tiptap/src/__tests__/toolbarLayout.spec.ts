import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('工具栏吸顶与窄屏自适应折叠（UX-10）', () => {
    it('[UX-10] stickyToolbar=true/数字时设置吸顶类与 --tiptap-sticky-top 变量', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>sticky</p>', stickyToolbar: 64 }
        })
        await flush()

        const toolbar = wrapper.find('.editor-toolbar')
        expect(toolbar.classes()).toContain('antdv-tiptap-toolbar--sticky')
        expect((toolbar.element as HTMLElement).style.getPropertyValue('--tiptap-sticky-top')).toBe(
            '64px'
        )

        await wrapper.setProps({ stickyToolbar: true })
        await nextTick()
        expect((toolbar.element as HTMLElement).style.getPropertyValue('--tiptap-sticky-top')).toBe(
            '0px'
        )

        wrapper.unmount()
    })

    it('[UX-10] toolbarCollapse=true 在窄宽度下将溢出按钮折叠进「更多」按钮', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>collapse</p>', toolbarCollapse: true }
        })
        await flush()

        const toolbar = wrapper.find('.editor-toolbar').element as HTMLElement
        Object.defineProperty(toolbar, 'clientWidth', { configurable: true, value: 180 })
        Array.from(toolbar.children).forEach((el) => {
            Object.defineProperty(el, 'offsetWidth', { configurable: true, value: 44 })
        })

        const state = (
            wrapper.vm.$ as unknown as {
                setupState: {
                    recomputeCollapsedItems: () => void
                    overflowToolbarEntries: unknown[]
                }
            }
        ).setupState
        state.recomputeCollapsedItems()
        await nextTick()

        expect(state.overflowToolbarEntries.length).toBeGreaterThan(0)
        expect(wrapper.find('button[aria-label="更多工具"]').exists()).toBe(true)

        // 宽屏下恢复全部展开
        Object.defineProperty(toolbar, 'clientWidth', { configurable: true, value: 4000 })
        state.recomputeCollapsedItems()
        await nextTick()
        expect(state.overflowToolbarEntries).toHaveLength(0)

        wrapper.unmount()
    })
})
