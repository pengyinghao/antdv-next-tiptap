/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// vitest 里 css 被 stub 掉了，这里直接读源码校验样式规则
const scss = readFileSync(resolve(process.cwd(), 'src/components/tiptap/src/tiptap.scss'), 'utf8')

describe('表格多选遮罩（P1-08）', () => {
    it('[P1-08] selectedCell 遮罩不再是 100% 不透明的主色', () => {
        const block = scss.slice(scss.indexOf('.selectedCell::after'))

        expect(block).toContain('color-mix(')
        expect(block).toContain('12%')
        // 不要退回直接铺满主色
        expect(block.slice(0, block.indexOf('}'))).not.toContain('bg-ant-primary;')
    })
})
