import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('Antdv Form 校验态与属性透传（UX-11）', () => {
    it('[UX-11] status=error/warning 添加对应高亮类并透传标准属性到根容器', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>form</p>', status: 'error' },
            attrs: { id: 'my-editor', 'aria-invalid': 'true', 'data-testid': 'editor-root' }
        })
        await flush()

        const root = wrapper.find('.antdv-tiptap')
        expect(root.classes()).toContain('antdv-tiptap--status-error')
        expect(root.attributes('id')).toBe('my-editor')
        expect(root.attributes('aria-invalid')).toBe('true')
        expect(root.attributes('data-testid')).toBe('editor-root')

        await wrapper.setProps({ status: 'warning' })
        await flush()
        expect(root.classes()).not.toContain('antdv-tiptap--status-error')
        expect(root.classes()).toContain('antdv-tiptap--status-warning')

        wrapper.unmount()
    })
})
