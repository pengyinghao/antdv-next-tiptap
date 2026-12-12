// @vitest-environment node
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'

import AEditor from '@/components/tiptap/src/tiptap.vue'

import { useHighlighter } from '../useHighlight'

/** 模拟一个使用 useHighlighter 的最小组件 */
const HighlighterHost = defineComponent({
    setup() {
        const isDark = ref(false)
        useHighlighter({ isDark })
        return () => h('div', 'highlighter-host')
    }
})

describe('SSR 安全（P0-07）', () => {
    it('[P0-07] node 环境下不存在 document', () => {
        expect(typeof document).toBe('undefined')
    })

    it('[P0-07] useHighlighter 在服务端 setup 阶段不访问 document', async () => {
        const app = createSSRApp(HighlighterHost)
        await expect(renderToString(app)).resolves.toContain('highlighter-host')
    })

    it('[P0-07] AEditor 可以在服务端渲染而不抛出 document is not defined', async () => {
        const app = createSSRApp({
            render: () => h(AEditor, { modelValue: '<p>hello</p>' })
        })
        const html = await renderToString(app)
        expect(html).toContain('editor')
    })
})
