import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import ColorButton from '../commands/colorButton.vue'
import FontFamilySelect from '../commands/fontFamilySelect.vue'
import FontSizeSelect from '../commands/fontSizeSelect.vue'
import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('字体 / 字号 / 颜色预设自定义与 aria-label（UX-03）', () => {
    it('[UX-03] fontFamily / fontSize 带 aria-label 并支持自定义选项与 colorPresets', async () => {
        const wrapper = mount(AEditor, {
            props: {
                modelValue: '<p>custom</p>',
                fontFamilies: [{ label: 'Inter', value: 'Inter' }],
                fontSizes: ['13px', { label: 'Huge', value: '64px' }],
                colorPresets: ['#123456', '#654321']
            }
        })
        await flush()

        const fontSelect = wrapper
            .findComponent(FontFamilySelect)
            .findComponent({ name: 'ASelect' })
        expect(fontSelect.element.querySelector('[aria-label="字体"]')).not.toBeNull()
        expect(fontSelect.props('options')).toEqual([{ label: 'Inter', value: 'Inter' }])

        const sizeSelect = wrapper.findComponent(FontSizeSelect).findComponent({ name: 'ASelect' })
        expect(sizeSelect.element.querySelector('[aria-label="字号"]')).not.toBeNull()
        expect(sizeSelect.props('options')).toEqual([
            { label: '13', value: '13px' },
            { label: 'Huge', value: '64px' }
        ])

        const colorPicker = wrapper
            .findComponent(ColorButton)
            .findComponent({ name: 'AColorPicker' })
        expect(colorPicker.props('presets')).toEqual([
            { label: '内置颜色', colors: ['#123456', '#654321'] }
        ])

        wrapper.unmount()
    })
})
