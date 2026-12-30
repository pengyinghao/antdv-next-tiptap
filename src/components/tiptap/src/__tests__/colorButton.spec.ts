import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'

import ColorButton from '../commands/colorButton.vue'

interface ColorButtonSetupState {
    open: boolean
    color: unknown
    currColor: string
    handleColorChange: (val: { toHexString: () => string }) => void
    handleClear: () => void
    handleConfirm: () => void
}

describe('ColorButton 状态同步修复（B1-01）', () => {
    it('[B1-01] 选过颜色后切换或清除再打开直接确定，应用当前颜色而非旧 currColor', async () => {
        const currentColor = ref('#ff0000')
        const apply = vi.fn<(color: string) => void>()
        const wrapper = mount(ColorButton, {
            props: {
                icon: () => h('span', 'C'),
                title: 'fontColor',
                getColor: () => currentColor.value,
                apply
            }
        })
        const state = (wrapper.vm.$ as unknown as { setupState: ColorButtonSetupState }).setupState

        state.open = true
        state.handleColorChange({ toHexString: () => '#112233' })
        state.handleConfirm()
        expect(apply).toHaveBeenLastCalledWith('#112233')

        // 模拟光标移到另一颜色文本并重开弹窗直接点确定
        currentColor.value = '#00aa00'
        state.open = true
        await wrapper.vm.$nextTick()
        state.handleConfirm()
        expect(apply).toHaveBeenLastCalledWith('#00aa00')

        // 清除后再打开直接点确定也不应用旧颜色
        state.handleColorChange({ toHexString: () => '#999999' })
        state.handleClear()
        currentColor.value = '#000000'
        state.open = true
        await wrapper.vm.$nextTick()
        state.handleConfirm()
        expect(apply).toHaveBeenLastCalledWith('#000000')

        wrapper.unmount()
    })

    it('[B1-01] color 为对象时兜底走 displayColor.toHexString 而非 [object Object]', () => {
        const apply = vi.fn<(color: string) => void>()
        const wrapper = mount(ColorButton, {
            props: {
                icon: () => h('span', 'C'),
                title: 'fontColor',
                getColor: () => '#000000',
                apply
            }
        })
        const state = (wrapper.vm.$ as unknown as { setupState: ColorButtonSetupState }).setupState
        state.color = { toHexString: () => '#abcdef' }
        state.currColor = ''
        state.handleConfirm()
        expect(apply).toHaveBeenCalledWith('#abcdef')

        wrapper.unmount()
    })
})
