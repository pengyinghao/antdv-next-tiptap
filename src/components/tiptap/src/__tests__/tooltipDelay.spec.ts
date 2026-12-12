import { mount } from '@vue/test-utils'
/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import AEditor from '../tiptap.vue'
import { TOOLTIP_ENTER_DELAY, TOOLTIP_LEAVE_DELAY } from '../tooltip'

const root = resolve(process.cwd(), 'src/components/tiptap/src')

const collectVueFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name)
        if (entry.isDirectory()) {
            return entry.name === '__tests__' ? [] : collectVueFiles(full)
        }
        return entry.name.endsWith('.vue') ? [full] : []
    })

const flush = async (times = 5) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const tooltipDelays = (wrapper: ReturnType<typeof mount>) =>
    wrapper
        .findAllComponents({ name: 'ATooltip' })
        .map((tooltip) => tooltip.props('mouseEnterDelay'))
        .filter((delay): delay is number => typeof delay === 'number')

describe('tooltip 延迟（A）', () => {
    it('[A] 所有 <a-tooltip> 都使用共享的进入/离开延迟常量', () => {
        const files = collectVueFiles(root)
        const offenders: string[] = []

        for (const file of files) {
            const source = readFileSync(file, 'utf8')
            const matches = source.match(/<a-tooltip[\s\S]*?>/g) ?? []
            for (const tag of matches) {
                if (!tag.includes(':mouse-enter-delay="tooltipDelay"')) {
                    offenders.push(`${file}: 缺少 mouse-enter-delay`)
                }
                if (!tag.includes(':mouse-leave-delay="TOOLTIP_LEAVE_DELAY"')) {
                    offenders.push(`${file}: 缺少 mouse-leave-delay`)
                }
            }
        }

        expect(offenders).toEqual([])
        expect(TOOLTIP_ENTER_DELAY).toBe(0.5)
        expect(TOOLTIP_LEAVE_DELAY).toBeGreaterThanOrEqual(0.1)
        expect(TOOLTIP_LEAVE_DELAY).toBeLessThanOrEqual(0.2)
    })

    it('[A] tooltipDelay 默认取 TOOLTIP_ENTER_DELAY，宿主可覆盖，传 0 表示立即显示', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()
        expect(tooltipDelays(wrapper)).toContain(TOOLTIP_ENTER_DELAY)
        wrapper.unmount()

        const custom = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', tooltipDelay: 0.8 }
        })
        await flush()
        expect(tooltipDelays(custom)).toContain(0.8)
        custom.unmount()

        const immediate = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', tooltipDelay: 0 }
        })
        await flush()
        // antdv-next 用 `mouseEnterDelay ?? 0.1`，0 会被原样透传
        expect(tooltipDelays(immediate)).toContain(0)
        immediate.unmount()
    })
})
