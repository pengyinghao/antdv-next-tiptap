/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (relative: string) => readFileSync(resolve(process.cwd(), relative), 'utf8')
const pkg = JSON.parse(read('package.json')) as {
    scripts: Record<string, string>
    sideEffects?: string[]
    peerDependencies: Record<string, string>
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
}
const ci = read('.github/workflows/ci.yml')

describe('仓库配置兜底（C-05 / C-06 / C-08 / C-12 / P2-12 / P2-13 / P2-14）', () => {
    it('[P2-14] peerDependencies 只保留 vue / antdv-next，@tiptap/* 在 dependencies 里', () => {
        expect(Object.keys(pkg.peerDependencies).sort()).toEqual(['antdv-next', 'vue'])
        expect(Object.keys(pkg.dependencies).some((name) => name.startsWith('@tiptap/'))).toBe(true)
        expect('peerDependenciesMeta' in (pkg as Record<string, unknown>)).toBe(false)
    })

    it('[P2-14] 没有 import 的 4 个 peer 已移除', () => {
        for (const removed of [
            '@tiptap/starter-kit',
            '@tiptap/extension-list',
            '@tiptap/extension-dropcursor',
            '@tiptap/extension-gapcursor'
        ]) {
            expect({ removed, present: removed in pkg.peerDependencies }).toEqual({
                removed,
                present: false
            })
        }
    })

    it('[P2-12] sideEffects 只保留 css，库构建默认不产出 sourcemap', () => {
        expect(pkg.sideEffects).toEqual(['**/*.css'])
        const libConfig = read('vite.lib.config.ts')
        expect(libConfig).toContain("sourcemap: process.env.SOURCEMAP === '1'")
        expect(libConfig).toContain('publicDir: false')
    })

    it('[P2-13] dts 路径拍平规则存在，且 check:dist 会守门', () => {
        const libConfig = read('vite.lib.config.ts')
        expect(libConfig).toContain("replace(/[/\\\\]tiptap[/\\\\]src(?=[/\\\\]|$)/g, '/tiptap')")
        expect(pkg.scripts['check:dist']).toBe('node scripts/check-dist.mjs')
        expect(ci).toContain('pnpm check:dist')
    })

    it('[P2-11] 主入口 + /locales 子入口都声明了 import 与 types', () => {
        const exportsMap = (
            JSON.parse(read('package.json')) as {
                exports: Record<string, string | Record<string, string>>
            }
        ).exports

        for (const [key, value] of Object.entries(exportsMap)) {
            if (typeof value === 'string') continue
            expect({ key, import: typeof value.import }).toEqual({ key, import: 'string' })
            expect({ key, types: typeof value.types }).toEqual({ key, types: 'string' })
        }
        expect(Object.keys(exportsMap)).toContain('./locales')

        // check-dist 要同时校验 import 与 types 指向的文件
        const script = read('scripts/check-dist.mjs')
        expect(script).toContain('exports["${key}"].${kind}')
    })

    it('[C-05] 体积守门脚本存在并设置了 mjs / css 预算', () => {
        const script = read('scripts/check-dist.mjs')
        expect(script).toContain("file: 'dist/index.mjs'")
        expect(script).toContain("file: 'dist/index.css'")
        expect(script).toContain('maxGzip')
        expect(script).toContain('process.exit(1)')
    })

    it('[C-06] changesets 配置与脚本齐全', () => {
        expect(pkg.scripts.changeset).toBe('changeset')
        expect(pkg.scripts['changeset:version']).toBe('changeset version')
        expect('@changesets/cli' in pkg.devDependencies).toBe(true)

        const configPath = resolve(process.cwd(), '.changeset/config.json')
        expect(existsSync(configPath)).toBe(true)
        const config = JSON.parse(readFileSync(configPath, 'utf8')) as {
            access: string
            baseBranch: string
        }
        expect(config.access).toBe('public')
        expect(config.baseBranch).toBe('main')
    })

    it('[C-08] demo 与库构建输出目录分开', () => {
        expect(read('vite.config.ts')).toContain("outDir: 'dist-demo'")
        expect(read('vite.lib.config.ts')).toContain("outDir: 'dist'")
        expect(read('.github/workflows/deploy.yml')).toContain("path: './dist-demo'")
        expect(read('.gitignore')).toContain('dist-demo')
    })

    it('[C-12] tsconfig.node 对齐 es2022，且 .nvmrc 与 CI Node 版本一致', () => {
        const nodeConfig = read('tsconfig.node.json')
        expect(nodeConfig).toContain('"target": "es2022"')
        expect(nodeConfig).toContain('"lib": ["es2022"]')
        expect(nodeConfig).toContain('uno.config.ts')

        const nvmrc = read('.nvmrc').trim()
        expect(ci).toContain(`node-version: '${nvmrc}'`)
    })
})
