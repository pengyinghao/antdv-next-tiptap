import type { FocusPosition, JSONContent } from '@tiptap/core'
import type { AnyExtension, Editor } from '@tiptap/vue-3'

import type { LocaleOverride } from '@/locales'

import type { EditorPlugin, ToolbarItem } from './extensions/types'

export type PluginName =
    | 'undoRedo'
    | 'heading'
    | 'bold'
    | 'italic'
    | 'underline'
    | 'strike'
    | 'superscript'
    | 'subscript'
    | 'code'
    | 'codeBlock'
    | 'blockquote'
    | 'bulletList'
    | 'orderedList'
    | 'taskList'
    | 'list'
    | 'textAlign'
    | 'indent'
    | 'horizontalRule'
    | 'clearFormat'
    | 'color'
    | 'highlight'
    | 'link'
    | 'image'
    | 'imageUpload'
    | 'video'
    | 'videoUpload'
    | 'table'
    | 'fontFamily'
    | 'fontSize'
    | 'searchAndReplace'
    | 'blockHandle'
    | 'print'
    | 'fullscreen'

export type OutputFormat = 'html' | 'json'

/** 上传函数签名，onProgress 回调传入 0-100 的进度百分比，可选 signal 用于取消上传 */
export type UploadFn = (
    file: File,
    onProgress: (percent: number) => void,
    signal?: AbortSignal
) => Promise<string>

/** 字体 / 字号选项 */
export interface FontOption {
    label: string
    value: string
}

/** 颜色选择器预设分组 */
export interface ColorPresetGroup {
    label: string
    colors: string[]
}

/** 选区浮动菜单（BubbleMenu）可配置项名称 */
export type BubbleMenuItemName =
    | 'bold'
    | 'italic'
    | 'underline'
    | 'strike'
    | 'code'
    | 'link'
    | 'color'
    | 'highlight'
    | 'clearFormat'

/** 大纲目录项 */
export interface OutlineItem {
    id: string
    level: number
    text: string
    pos: number
}

/**
 * 组件实例（template ref）上可用的方法与属性。
 *
 * @example
 * ```vue
 * <AEditor ref="editorRef" v-model="content" />
 * <script setup lang="ts">
 * import type { AEditorExpose } from 'antdv-next-tiptap'
 * const editorRef = ref<AEditorExpose>()
 * editorRef.value?.clearContent()
 * const empty = editorRef.value?.isEmpty()
 * </script>
 * ```
 */
export interface AEditorExpose {
    /** Tiptap Editor 实例，挂载完成前为 undefined */
    readonly editor: Editor | undefined
    /** 当前内容（HTML） */
    getHTML: () => string
    /** 当前内容（Tiptap JSON doc），未挂载时为 null */
    getJSON: () => JSONContent | null
    /** 当前内容（纯文本） */
    getText: () => string
    /** 内容是否为空 */
    isEmpty: () => boolean
    /** 聚焦编辑器，可传入位置；默认聚焦到当前选区 */
    focus: (position?: FocusPosition) => void
    /** 清空内容，默认会触发一次 update（同步 v-model） */
    clearContent: (emitUpdate?: boolean) => void
    /** 提取当前文档标题大纲 */
    getOutline: () => OutlineItem[]
}

export interface EditorProps {
    /**
     * 内容区域高度
     * - number：固定高度（px），内容超出滚动
     * - `'auto'`：内容撑高，配合 minHeight / maxHeight 使用（maxHeight 时溢出滚动）
     * @default 300
     */
    height?: number | 'auto'
    /** 是否可编辑 */
    editable?: boolean
    /**
     * 禁用的插件名称列表，对应 EditorPlugin.name
     * @example ['image', 'video', 'table']
     */
    disabledPlugins?: PluginName[]
    /**
     * 自定义图片上传函数，返回图片 URL；onProgress 传入 0-100 的上传进度
     * 不提供时使用 base64 内嵌（单文件上限 10MB）
     * @example async (file) => { const url = await uploadToOSS(file); return url }
     */
    uploadImage?: UploadFn
    /**
     * 自定义视频上传函数，返回视频 URL；onProgress 传入 0-100 的上传进度
     * 不提供时视频菜单只保留「插入视频地址」，不展示本地上传入口；
     * 提供后本地上传单文件上限 100MB
     * @example async (file, onProgress) => { const url = await uploadToOSS(file, onProgress); return url }
     */
    uploadVideo?: UploadFn
    /**
     * 图片单文件体积上限（字节），默认 10MB；与 uploadVideo 的上限口径一致，超限会 message.error 提示
     * @example 5 * 1024 * 1024
     */
    maxImageSize?: number
    /**
     * 视频单文件体积上限（字节），默认 100MB；超限会 message.error 提示
     * @example 50 * 1024 * 1024
     */
    maxVideoSize?: number
    /**
     * 空内容占位提示，透传给 Tiptap Placeholder 扩展；不传则不启用
     * @example '请输入内容…'
     */
    placeholder?: string
    /**
     * 挂载后是否自动聚焦：true 聚焦到文末，也可传 Tiptap 的 FocusPosition
     * @example true
     * @example 'start'
     */
    autofocus?: boolean | FocusPosition
    /** 内容区最小高度（px），与 height 一起生效 */
    minHeight?: number
    /** 内容区最大高度（px），超出后内容区滚动 */
    maxHeight?: number
    /**
     * 工具栏 / 浮层 tooltip 的进入延迟（秒），默认 0.5。
     * 传 0 表示立即显示（antdv-next Tooltip 的 mouseEnterDelay 语义）。
     */
    tooltipDelay?: number
    /** 是否显示选区浮动工具栏（BubbleMenu）；传数组可自定义按钮项与顺序，默认 true */
    bubbleMenu?: boolean | BubbleMenuItemName[]
    /** 标题扩展启用的级别，默认 [1, 2, 3, 4, 5] */
    headingLevels?: Array<1 | 2 | 3 | 4 | 5 | 6>
    /** 自定义字体选项列表 */
    fontFamilies?: FontOption[]
    /** 自定义字号选项列表（字符串如 '16px' 或 { label, value }） */
    fontSizes?: Array<string | FontOption>
    /** 自定义颜色选择器预设（颜色字符串数组或分组数组） */
    colorPresets?: string[] | ColorPresetGroup[]
    /** 是否允许双击图片预览大图，默认 true */
    imagePreview?: boolean
    /** 打印时是否保留文字颜色与高亮背景，默认 false */
    printPreserveColors?: boolean
    /** 工具栏是否吸顶；传数字指定距离视口顶部的偏移（px） */
    stickyToolbar?: boolean | number
    /** 窄屏下是否自动将溢出工具栏项折叠进「更多」菜单，默认 false */
    toolbarCollapse?: boolean
    /** 表单校验状态样式高亮（支持 Antdv Form 自动注入或手动传入） */
    status?: '' | 'error' | 'warning'
    /** 是否在编辑器右侧展示标题大纲目录（TOC），默认 false */
    showOutline?: boolean
    /**
     * 是否用 antdv-next 的 `a-app` 包一层，默认 true。
     * 宿主已经有 `a-app` 时传 false 避免嵌套（message/notification 静态方法仍可用）。
     */
    appWrapper?: boolean
    /**
     * 主题模式
     * - `'auto'`（默认）：跟随 antdv-next ConfigProvider 的 theme（darkAlgorithm 视为深色），
     *   并兼容旧的 `<html class="dark">`
     * - `'light'` / `'dark'`：强制
     */
    theme?: 'light' | 'dark' | 'auto'
    /**
     * 内容更新时防抖同步 v-model / change 的延迟（毫秒），默认 0（每次输入立即同步）。
     * 超长文档或含大图 base64 时可设为如 100~300 以降低主线程序列化开销；失焦时会自动 flush。
     * @default 0
     */
    updateDebounce?: number
    /**
     * 字符计数。true 仅展示计数，number 同时限制最大字符数
     * @example true
     * @example 500
     */
    wordCount?: true | number
    /**
     * 额外注入的插件（扩展 + 工具栏），会追加到内置插件之后，同样受 disabledPlugins 约束
     * @example [{ name: 'mention', extensions: [Mention], toolbar: [{ type: 'component', render: (editor) => h(MentionButton, { editor }) }] }]
     */
    plugins?: EditorPlugin[]
    /**
     * 额外注入的 Tiptap 扩展（只加能力，不额外插入工具栏按钮）
     * @example [Placeholder.configure({ placeholder: '请输入' })]
     */
    extensions?: AnyExtension[]
    /**
     * 自定义工具栏
     * - 传 `ToolbarItem[]`：完全替换内置工具栏
     * - 传 `false`：隐藏工具栏
     * - 不传：使用内置插件自带的工具栏
     */
    toolbar?: ToolbarItem[] | false
    /**
     * 输出格式，默认 'html'
     * - 'html'：modelValue 为 HTML 字符串
     * - 'json'：modelValue 为 JSON 字符串（Tiptap doc 格式）
     */
    outputFormat?: OutputFormat
    /**
     * 国际化语言包。可传入内置语言标识或**部分**消息对象（缺的 key 用中文兜底）。
     * 内置：'zh-CN'（默认）| 'en-US'
     * @example 'en-US'
     * @example { bold: '粗体', italic: '斜体' }
     */
    locale?: 'zh-CN' | 'en-US' | LocaleOverride
}
