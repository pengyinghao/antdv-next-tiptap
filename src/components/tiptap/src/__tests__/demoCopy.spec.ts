/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (relative: string) => readFileSync(resolve(process.cwd(), relative), 'utf8')

describe('demo 文案与实现一致（P2-18）', () => {
    it('[P2-18] demo 不再宣称有 Code View，且提案文件里记录了暂不实现的理由', () => {
        const app = read('src/App.vue')
        const proposals = read('docs/PROPOSALS.md')

        expect(app).not.toContain('Code View')
        expect(app).toContain('Fullscreen')
        expect(proposals).toContain('Code View')
    })
})
