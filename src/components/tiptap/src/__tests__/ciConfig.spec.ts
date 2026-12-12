/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (relative: string) => readFileSync(resolve(process.cwd(), relative), 'utf8')

const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
const ci = read('.github/workflows/ci.yml')

describe('CI 与 lint 检查（P1-14）', () => {
    it('[P1-14] lint / format:check 是只检查，自动修复另有 lint:fix / format', () => {
        expect(pkg.scripts.lint).toBe('oxlint .')
        expect(pkg.scripts['format:check']).toContain('oxfmt --check src/')
        // main 手工把 smoke 也纳入格式检查，这里锁住不丢
        expect(pkg.scripts['format:check']).toContain('smoke/')
        expect(pkg.scripts['lint:fix']).toContain('--fix')
        expect(pkg.scripts.format).not.toContain('--check')
    })

    it('[P1-14] CI 跑的是检查命令，不带 --fix', () => {
        expect(ci).toContain('pnpm type-check')
        expect(ci).toContain('pnpm lint')
        expect(ci).toContain('pnpm format:check')
        expect(ci).toContain('pnpm build:lib')
        expect(ci).toContain('pnpm test:run')
        expect(ci).not.toContain('--fix')
        expect(ci).not.toContain('lint:fix')
    })
})
