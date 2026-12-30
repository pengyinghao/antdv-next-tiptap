import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { message } from 'antdv-next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ImageModal, { type ImageFormData } from '../commands/imageModal.vue'
import LinkButton from '../commands/linkButton.vue'
import VideoModal, { type VideoFormData } from '../commands/videoModal.vue'
import { LinkExtension } from '../extensions/link'
import { isSafeImageUrl, isSafeLinkUrl, isSafeVideoUrl } from '../urlSafety'

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('URL 协议安全校验与链接表单异常处理（B0-04）', () => {
    it('[B0-04] urlSafety 正确放行安全协议并拦截危险协议与控制字符混淆', () => {
        expect(isSafeLinkUrl('https://example.com')).toBe(true)
        expect(isSafeLinkUrl('http://example.com/a?b=1')).toBe(true)
        expect(isSafeLinkUrl('mailto:user@example.com')).toBe(true)
        expect(isSafeLinkUrl('tel:+8613800138000')).toBe(true)
        expect(isSafeLinkUrl('/relative/path')).toBe(true)
        expect(isSafeLinkUrl('./page')).toBe(true)
        expect(isSafeLinkUrl('#anchor')).toBe(true)

        expect(isSafeLinkUrl('javascript:alert(1)')).toBe(false)
        expect(isSafeLinkUrl('JaVaScRiPt:alert(1)')).toBe(false)
        expect(isSafeLinkUrl('\tjavascript:alert(1)')).toBe(false)
        expect(isSafeLinkUrl('java\nscript:alert(1)')).toBe(false)
        expect(isSafeLinkUrl('vbscript:msgbox(1)')).toBe(false)
        expect(isSafeLinkUrl('data:text/html,<script>alert(1)</script>')).toBe(false)

        expect(isSafeImageUrl('https://cdn.example.com/a.png')).toBe(true)
        expect(isSafeImageUrl('data:image/png;base64,AAAA')).toBe(true)
        expect(isSafeImageUrl('blob:https://example.com/123')).toBe(true)
        expect(isSafeImageUrl('/img/a.webp')).toBe(true)
        expect(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
        expect(isSafeImageUrl('javascript:alert(1)')).toBe(false)

        expect(isSafeVideoUrl('https://cdn.example.com/v.mp4')).toBe(true)
        expect(isSafeVideoUrl('blob:https://example.com/v')).toBe(true)
        expect(isSafeVideoUrl('/videos/v.mp4')).toBe(true)
        expect(isSafeVideoUrl('javascript:alert(1)')).toBe(false)
        expect(isSafeVideoUrl('data:text/html,x')).toBe(false)
    })

    it('[B0-04] linkButton 空提交与危险协议提交不抛未捕获异常且不写入文档', async () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, LinkExtension],
            content: '<p>hello</p>'
        })
        editors.push(editor)
        editor.commands.selectAll()

        const wrapper = mount(LinkButton, { props: { editor } })
        const state = (
            wrapper.vm.$ as unknown as {
                setupState: {
                    formData: { href: string; openInNewTab: boolean }
                    handleConfirm: () => Promise<void>
                    formRef: { validate: () => Promise<void> }
                }
            }
        ).setupState

        // 模拟表单校验拒绝（空提交）
        state.formRef = {
            validate: () => Promise.reject(new Error('validation failed'))
        }
        await expect(state.handleConfirm()).resolves.toBeUndefined()
        expect(editor.getHTML()).not.toContain('<a ')

        // 危险协议提交
        state.formRef = { validate: () => Promise.resolve() }
        state.formData.href = 'javascript:alert(1)'
        await expect(state.handleConfirm()).resolves.toBeUndefined()
        expect(editor.getHTML()).not.toContain('javascript:')
        expect(errorSpy).toHaveBeenCalled()

        wrapper.unmount()
    })

    it('[B0-04] LinkExtension Mod+Click 遇到危险协议不调用 window.open', () => {
        const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, LinkExtension],
            content: '<p>hello</p>'
        })
        editors.push(editor)
        // 手动构造带危险 href 的 link mark 验证 handleClick 兜底
        const tr = editor.state.tr.addMark(
            1,
            6,
            editor.state.schema.marks.link!.create({ href: 'javascript:alert(1)' })
        )
        editor.view.dispatch(tr)

        const event = new MouseEvent('click', { ctrlKey: true, cancelable: true, bubbles: true })
        const handled = editor.view.someProp('handleClick', (handler) =>
            handler(editor.view, 2, event)
        )

        expect(handled).toBeFalsy()
        expect(openSpy).not.toHaveBeenCalled()
    })

    it('[B0-04] imageModal / videoModal 拦截危险协议 URL 并提示错误', () => {
        const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => ({}) as never)

        const imgWrapper = mount(ImageModal, { props: { title: '插入图片', open: true } })
        const imgState = (
            imgWrapper.vm.$ as unknown as {
                setupState: { form: ImageFormData; handleConfirm: () => void }
            }
        ).setupState
        imgState.form.src = 'javascript:alert(1)'
        imgState.handleConfirm()
        expect(imgWrapper.emitted('confirm')).toBeUndefined()
        expect(errorSpy).toHaveBeenCalledTimes(1)
        imgWrapper.unmount()

        const videoWrapper = mount(VideoModal, { props: { title: '插入视频', open: true } })
        const videoState = (
            videoWrapper.vm.$ as unknown as {
                setupState: { form: VideoFormData; handleConfirm: () => void }
            }
        ).setupState
        videoState.form.src = 'vbscript:msgbox(1)'
        videoState.handleConfirm()
        expect(videoWrapper.emitted('confirm')).toBeUndefined()
        expect(errorSpy).toHaveBeenCalledTimes(2)
        videoWrapper.unmount()
    })
})
