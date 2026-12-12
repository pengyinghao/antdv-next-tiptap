import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const labelOf = (wrapper: VueWrapper, label: string) =>
    wrapper.find(`button[aria-label="${label}"]`).exists()

describe('国际化部分覆盖（P2-17）', () => {
    it('[P2-17] 只传部分 key 时与中文深合并，未传的走中文兜底', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', locale: { bold: 'B', italic: 'I' } }
        })
        await flush()

        expect(labelOf(wrapper, 'B')).toBe(true)
        expect(labelOf(wrapper, 'I')).toBe(true)
        // 没覆盖的仍是中文
        expect(labelOf(wrapper, '下划线')).toBe(true)
        expect(labelOf(wrapper, '删除线')).toBe(true)

        wrapper.unmount()
    })

    it('[P2-17] 内置 en-US 仍然可用', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '', locale: 'en-US' } })
        await flush()

        expect(labelOf(wrapper, 'Bold')).toBe(true)
        expect(labelOf(wrapper, 'Italic')).toBe(true)
        expect(labelOf(wrapper, 'Underline')).toBe(true)

        wrapper.unmount()
    })

    it('[P2-17] 运行时在对象覆盖与内置语言之间切换会立即生效', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', locale: { bold: '粗' } }
        })
        await flush()
        expect(labelOf(wrapper, '粗')).toBe(true)

        await wrapper.setProps({ locale: 'en-US' })
        await flush()
        expect(labelOf(wrapper, 'Bold')).toBe(true)

        await wrapper.setProps({ locale: 'zh-CN' })
        await flush()
        expect(labelOf(wrapper, '加粗')).toBe(true)

        wrapper.unmount()
    })
})
