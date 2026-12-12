import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

describe('内容高度（P2-08）', () => {
    it('[P2-08] 默认高度仍是固定 300px', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()

        const style = (wrapper.find('.editor-content').element as HTMLElement).style
        expect(style.height).toBe('300px')

        wrapper.unmount()
    })

    it('[P2-08] height="auto" 时不写死高度，用 minHeight 兜底', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', height: 'auto' }
        })
        await flush()

        const style = (wrapper.find('.editor-content').element as HTMLElement).style
        expect(style.height).toBe('')
        expect(style.minHeight).toBe('120px')

        wrapper.unmount()
    })

    it('[P2-08] auto + maxHeight 时内容可以撑高但超出滚动', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', height: 'auto', minHeight: 80, maxHeight: 240 }
        })
        await flush()

        const style = (wrapper.find('.editor-content').element as HTMLElement).style
        expect(style.height).toBe('')
        expect(style.minHeight).toBe('80px')
        expect(style.maxHeight).toBe('240px')
        expect(style.overflowY).toBe('auto')

        wrapper.unmount()
    })
})
