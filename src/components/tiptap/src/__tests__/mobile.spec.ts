import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import VideoView from '../commands/videoView.vue'
import { VideoNode } from '../extensions/videoNode'

const readSource = (relative: string) =>
    readFileSync(resolve(process.cwd(), 'src/components/tiptap/src', relative), 'utf8')

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('移动端可用性（P1-12）', () => {
    it('[P1-12] 视频编辑面板由 hover 改为 click 触发', () => {
        const source = readSource('commands/videoView.vue')
        expect(source).toContain('trigger="click"')
        expect(source).not.toContain('trigger="hover"')
    })

    it('[P1-12] 工具栏按钮热区 ≥ 40px，且没有遗留 32px 热区', () => {
        // C-01 之后热区样式集中在 toolbarButton.scss 的共享 mixin 里
        const shared = readSource('toolbarButton.scss')
        expect(shared).toContain('w-40px h-40px')

        const files = [
            'toolbarButton.vue',
            'toolbarItem.vue',
            'commands/linkButton.vue',
            'commands/colorButton.vue',
            'commands/imageButton.vue',
            'commands/videoButton.vue',
            'commands/tableButton.vue',
            'commands/fullscreenButton.vue',
            'commands/imageView.vue',
            'commands/videoView.vue',
            'commands/searchButton.vue',
            'commands/textBubbleMenu.vue'
        ]

        for (const file of files) {
            const source = readSource(file)
            expect({ file, legacy: source.includes('w-32px h-32px') }).toEqual({
                file,
                legacy: false
            })
        }
    })

    it('[P1-12] VideoView 的编辑弹层通过 click 打开', async () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, VideoNode],
            content: '<p></p>'
        })
        editors.push(editor)
        editor.commands.setNativeVideo({ src: 'https://cdn.example.com/a.mp4' })

        let nodePos = 0
        let videoNode: unknown
        editor.state.doc.descendants((node, pos) => {
            if (node.type.name === 'nativeVideo') {
                nodePos = pos
                videoNode = node
            }
        })

        const wrapper = mount(VideoView, {
            props: {
                node: videoNode,
                editor,
                getPos: () => nodePos,
                deleteNode: () => {},
                updateAttributes: () => {},
                selected: false
            } as never
        })

        const popover = wrapper.findComponent({ name: 'APopover' })
        expect(popover.exists()).toBe(true)
        expect(popover.props('trigger')).toBe('click')

        wrapper.unmount()
    })
})
