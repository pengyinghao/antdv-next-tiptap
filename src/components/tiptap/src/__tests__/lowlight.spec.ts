import python from 'highlight.js/lib/languages/python'
import { describe, expect, it } from 'vitest'

import { defaultLanguages, lowlight, registerLanguage } from '../extensions/codeBlock'

const highlightHtml = (language: string, code: string) =>
    lowlight.highlight(language, code).children.length

describe('代码块高亮语言集合（C / P2-11）', () => {
    it('[C] 默认只注册常用语言集合，不再是 lowlight/common 全量', () => {
        const registered = lowlight.listLanguages()

        for (const name of ['javascript', 'typescript', 'css', 'json', 'bash', 'markdown', 'xml']) {
            expect({ name, registered: registered.includes(name) }).toEqual({
                name,
                registered: true
            })
        }
        // 全量 common 里的冷门语言不应再被打进来
        expect(registered.includes('python')).toBe(false)
        expect(registered.includes('lua')).toBe(false)
        expect(Object.keys(defaultLanguages).length).toBeLessThan(12)
    })

    it('[C] 默认语言集合都能真正产出高亮节点（含 html 走 xml 别名）', () => {
        expect(highlightHtml('javascript', 'const a = 1')).toBeGreaterThan(0)
        expect(highlightHtml('typescript', 'const a: number = 1')).toBeGreaterThan(0)
        expect(highlightHtml('html', '<p class="a">x</p>')).toBeGreaterThan(0)
        expect(highlightHtml('css', '.a { color: red }')).toBeGreaterThan(0)
        expect(highlightHtml('json', '{ "a": 1 }')).toBeGreaterThan(0)
        expect(highlightHtml('bash', 'echo hi')).toBeGreaterThan(0)
        expect(highlightHtml('markdown', '# title')).toBeGreaterThan(0)
    })

    it('[C] registerLanguage 可以按需补充语言', () => {
        expect(lowlight.listLanguages().includes('python')).toBe(false)

        registerLanguage('python', python)

        expect(lowlight.listLanguages().includes('python')).toBe(true)
        expect(highlightHtml('python', 'def f():\n    return 1')).toBeGreaterThan(0)
    })

    it('[C] lowlight / registerLanguage 从包入口导出', { timeout: 20000 }, async () => {
        const entry = await import('../../index')

        expect(typeof entry.registerLanguage).toBe('function')
        expect(entry.lowlight).toBe(lowlight)
        expect(entry.defaultLanguages).toBe(defaultLanguages)
    })
})
