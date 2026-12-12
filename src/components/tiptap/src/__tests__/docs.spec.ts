/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { TOOLTIP_ENTER_DELAY } from '../tooltip'

const root = process.cwd()
const read = (relative: string) => readFileSync(resolve(root, relative), 'utf8')

const readme = read('README.md')
const propsSource = read('src/components/tiptap/src/tiptapProps.ts')
const tiptapSource = read('src/components/tiptap/src/tiptap.vue')

/** 从 PluginName 联合里取出插件名 */
const pluginBlock = propsSource.slice(
    propsSource.indexOf('export type PluginName'),
    propsSource.indexOf('export type OutputFormat')
)
const pluginNames = [...pluginBlock.matchAll(/\|\s*'([a-zA-Z]+)'/g)].map((match) => match[1]!)

/** 从 EditorProps 里取出 props 名（4 空格缩进的 `name?:`） */
const propsSourceBlock = propsSource.slice(propsSource.indexOf('export interface EditorProps'))
const propNames = [...propsSourceBlock.matchAll(/^ {4}([a-zA-Z]+)\?:/gm)].map((m) => m[1]!)

/** 从 defineEmits 里取出事件名 */
const emitsBlock = tiptapSource.slice(tiptapSource.indexOf('defineEmits'))
const eventNames = [...emitsBlock.matchAll(/^ {4}([a-zA-Z]+): \[/gm)].map((m) => m[1]!)

/** 从 AEditorExpose 里取出成员名 */
const exposeBlock = propsSource.slice(propsSource.indexOf('export interface AEditorExpose'))
const exposeNames = [...exposeBlock.matchAll(/^ {4}(?:readonly )?([a-zA-Z]+)[:(]/gm)].map(
    (m) => m[1]!
)

describe('文档与源码一致（P1-16）', () => {
    it('[P1-16] README Props 表覆盖全部 props（含 modelValue）', () => {
        const missing = propNames.filter((name) => !readme.includes(`| \`${name}\``))
        expect({ missing }).toEqual({ missing: [] })
        expect(readme).toContain('| `modelValue`')
    })

    it('[P1-16] README 事件表覆盖全部 emits', () => {
        const missing = eventNames.filter((name) => !readme.includes(`| \`${name}\``))
        expect({ missing }).toEqual({ missing: [] })
    })

    it('[P1-16] README 实例方法表覆盖 AEditorExpose 的全部成员', () => {
        const missing = exposeNames.filter((name) => !readme.includes(`| \`${name}\``))
        expect({ missing }).toEqual({ missing: [] })
    })

    it('[P1-16] README 插件配置表覆盖 PluginName 的全部取值', () => {
        const missing = pluginNames.filter((name) => !readme.includes(`\`${name}\``))
        expect({ missing }).toEqual({ missing: [] })
    })

    it('[P1-16] README 插槽表包含 word-count 及其参数', () => {
        expect(readme).toContain('| `word-count`')
        for (const key of ['count', 'words', 'limit', 'isOver']) {
            expect(readme).toContain(key)
        }
    })

    it('[P1-16] 安装命令只要求宿主依赖，@tiptap/* 由本库 dependencies 自带', () => {
        const pkg = JSON.parse(read('package.json')) as {
            peerDependencies: Record<string, string>
            dependencies: Record<string, string>
        }

        expect(Object.keys(pkg.peerDependencies).sort()).toEqual(['antdv-next', 'vue'])
        const tiptapDeps = Object.keys(pkg.dependencies).filter((name) =>
            name.startsWith('@tiptap/')
        )
        expect(tiptapDeps.length).toBeGreaterThan(0)
        expect(readme).toContain('pnpm add antdv-next-tiptap antdv-next vue')
        expect(readme).not.toContain('pnpm add antdv-next-tiptap antdv-next vue \\')
        expect(readme).toContain('^3.35.2')
    })

    it('[P2-11] README 记录语言按需注册与 /locales 子路径', () => {
        expect(readme).toContain('registerLanguage')
        expect(readme).toContain('antdv-next-tiptap/locales')
        expect(readme).toContain('lowlight')
    })

    it('[P1-16] README 记录 tooltipDelay 默认值，且与常量一致（不写死数字）', () => {
        expect(readme).toContain('`tooltipDelay`')
        expect(readme).toContain(String(TOOLTIP_ENTER_DELAY))
    })

    it('[P1-16] AGENTS / CONTRIBUTING / CHANGELOG / 提案文件都存在', () => {
        for (const file of ['AGENTS.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'docs/PROPOSALS.md']) {
            expect({ file, exists: existsSync(resolve(root, file)) }).toEqual({
                file,
                exists: true
            })
        }
    })

    it('[P1-16] 提案文件覆盖 owner 列出的全部新能力', () => {
        const proposals = read('docs/PROPOSALS.md')
        const features = [
            '块拖动',
            '目录',
            '协同',
            'AI',
            'mention',
            '上下标',
            '缩进',
            'RTL',
            'Markdown',
            '粘贴多图'
        ]
        const missing = features.filter((feature) => !proposals.includes(feature))
        expect({ missing }).toEqual({ missing: [] })
    })
})
