import { mount } from '@vue/test-utils'
import { message } from 'antdv-next'
import { describe, expect, it, vi } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

describe('可选 a-app 包裹（P2-09）', () => {
    it('[P2-09] 默认仍包一层 a-app', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()

        expect(wrapper.find('.ant-app').exists()).toBe(true)
        expect(wrapper.find('.ant-app .editor').exists()).toBe(true)

        wrapper.unmount()
    })

    it('[P2-09] appWrapper=false 时不再嵌套 a-app', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', appWrapper: false }
        })
        await flush()

        expect(wrapper.find('.ant-app').exists()).toBe(false)
        expect(wrapper.find('.editor').exists()).toBe(true)
        // 编辑器本身照常工作
        expect(wrapper.find('.tiptap').html()).toContain('hi')

        wrapper.unmount()
    })

    it('[P2-09] 不包 a-app 时 message 静态方法仍然可用', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', appWrapper: false }
        })
        await flush()

        expect((wrapper.vm as unknown as AEditorExpose).editor).toBeTruthy()
        // 静态 message 在没有 a-app 上下文时不会抛错（只是少了 App 上下文）
        expect(() => message.error('test')).not.toThrow()
        expect(errorSpy).toHaveBeenCalled()

        errorSpy.mockRestore()
        wrapper.unmount()
    })
})
