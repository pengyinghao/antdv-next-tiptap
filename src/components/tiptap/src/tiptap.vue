<script lang="ts" setup>
import type { EditorOptions, FocusPosition, JSONContent } from '@tiptap/core'
import type { EditorView } from '@tiptap/pm/view'

import { CharacterCount } from '@tiptap/extensions/character-count'
import { Placeholder } from '@tiptap/extensions/placeholder'
import { Editor, EditorContent, useEditor } from '@tiptap/vue-3'
import { computed, nextTick, provide, reactive, ref, toRef, watch } from 'vue'

import type { LocaleMessages } from '@/locales'

import { useHighlighter } from '@/composables/useHighlight'
import { useThemeMode } from '@/composables/useThemeMode'
import { enUS, localeKey, mergeLocale, zhCN } from '@/locales'

import type { AEditorExpose, EditorProps } from './tiptapProps'

import AppWrapper from './appWrapper.vue'
import { registerPendingUpload } from './commands/pendingUploads'
import TableToolbar from './commands/tableToolbar.vue'
import TextBubbleMenu from './commands/textBubbleMenu.vue'
import { defaultPlugins } from './extensions'
import {
    editableKey,
    maxImageSizeKey,
    maxVideoSizeKey,
    uploadImageKey,
    uploadVideoKey
} from './injectionKeys'
import { normalizeToolbarItems } from './toolbar'
import ToolbarItem from './toolbarItem.vue'
import { tooltipDelayKey, TOOLTIP_ENTER_DELAY } from './tooltip'
import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from './uploadLimits'
import './tiptap.scss'

const emit = defineEmits<{
    /** 内容变化：value 为当前输出，editor 为 Tiptap 实例 */
    change: [value: string, editor: Editor]
    /** 失焦：value 为当前输出 */
    blur: [value: string]
    /** 获得焦点 */
    focus: [editor: Editor]
    /** 编辑器创建完成 */
    create: [editor: Editor]
    /** 内容更新（与 change 同时触发，便于只关心"有更新"的场景） */
    update: [editor: Editor]
    /** 选区变化 */
    selectionUpdate: [editor: Editor]
    /** 编辑器销毁（运行时重建扩展也会触发一次） */
    destroy: [editor: Editor]
}>()

defineSlots<{
    'word-count'(props: {
        count: number
        words: number
        limit: true | number | undefined
        isOver: boolean
    }): unknown
}>()

const modelValue = defineModel('modelValue', { type: String })
const props = withDefaults(defineProps<EditorProps>(), {
    height: 300,
    editable: true,
    outputFormat: 'html',
    theme: 'auto',
    // 下面是「可选布尔 / 联合类型」prop：显式给 undefined，避免 Vue 对未传的 Boolean 类型做 false 强转
    // （否则 props.wordCount 会变成 false，导致字数统计一直显示；props.toolbar 变成 false，工具栏直接消失）
    wordCount: undefined,
    toolbar: undefined,
    bubbleMenu: undefined,
    tooltipDelay: TOOLTIP_ENTER_DELAY,
    appWrapper: true,
    maxImageSize: MAX_IMAGE_SIZE,
    maxVideoSize: MAX_VIDEO_SIZE
})

const rootEl = ref<HTMLElement>()
const { isDark } = useThemeMode(() => props.theme)
// highlight.js 主题由 .editor 上的 --tiptap-highlight-theme* 变量驱动
useHighlighter({ target: rootEl, isDark })

// 解析 locale prop → 响应式，locale 切换时子组件自动更新
const resolvedLocale = computed<LocaleMessages>(() => {
    if (!props.locale || props.locale === 'zh-CN') return zhCN as LocaleMessages
    if (props.locale === 'en-US') return enUS as LocaleMessages
    // 对象形式：允许只传部分 key，缺的用中文兜底（深合并）
    return mergeLocale(zhCN as LocaleMessages, props.locale as Record<string, unknown>)
})

// provide 一个响应式代理，子组件 inject 后可感知变化
const reactiveLocale = reactive({}) as LocaleMessages
watch(resolvedLocale, (msgs) => Object.assign(reactiveLocale, msgs), { immediate: true })
provide(localeKey, reactiveLocale)

// 上传函数以 ref 形式注入：运行时替换 props.uploadImage / props.uploadVideo 子组件立即生效
provide(uploadImageKey, toRef(props, 'uploadImage'))
provide(uploadVideoKey, toRef(props, 'uploadVideo'))
provide(editableKey, toRef(props, 'editable'))
provide(tooltipDelayKey, toRef(props, 'tooltipDelay'))
provide(maxImageSizeKey, toRef(props, 'maxImageSize'))
provide(maxVideoSizeKey, toRef(props, 'maxVideoSize'))

const activePlugins = computed(() =>
    [...defaultPlugins, ...(props.plugins ?? [])].filter(
        (p) => !p.name || !props.disabledPlugins?.includes(p.name)
    )
)
/** table 扩展是否可用 */
const tableEnabled = computed(() => activePlugins.value.some((p) => p.name === 'table'))

const getOutput = (e: Editor) => {
    if (!e) return ''
    return props.outputFormat === 'json' ? JSON.stringify(e.getJSON()) : e.getHTML()
}

const parseInput = (value: string | undefined) => {
    if (!value) return ''
    if (props.outputFormat === 'json') {
        try {
            return JSON.parse(value)
        } catch {
            return value
        }
    }
    return value
}
const wordCountLimit = computed(() =>
    typeof props.wordCount === 'number' ? props.wordCount : null
)

/**
 * 可以用的扩展。CharacterCount 始终安装（limit 为 null 时只统计不限制），
 * 这样运行时把 wordCount 在 true / 数字之间切换都能生效。
 * props.extensions 用于宿主注入纯扩展（不挂工具栏）。
 * 注意：Tiptap 在创建 ProseMirror 插件时就把扩展 options 快照下来了，
 * 所以扩展集合变化必须重建编辑器（见 extensionSignature）。
 */
const editorExtensions = computed(() => {
    // disabledPlugins 也作用于子扩展（imageUpload / videoUpload 等）：
    // 它们内嵌在 image / video 插件里，只过滤顶层插件名是不够的
    const disabled = new Set<string>(props.disabledPlugins ?? [])
    return [
        ...activePlugins.value.flatMap((p) => p.extensions.filter((e) => !disabled.has(e.name))),
        ...(props.extensions ?? []),
        ...(props.placeholder ? [Placeholder.configure({ placeholder: props.placeholder })] : []),
        CharacterCount.configure({ limit: wordCountLimit.value })
    ]
})
/**
 * 工具栏：
 * - props.toolbar === false：隐藏
 * - props.toolbar 是数组：完全替换内置工具栏
 * - 否则用插件自带的工具栏
 */
const toolbarItems = computed(() => {
    if (props.toolbar === false) return []
    if (props.toolbar) return normalizeToolbarItems(props.toolbar)
    return normalizeToolbarItems(activePlugins.value.flatMap((p) => p.toolbar ?? []))
})

/**
 * 粘贴 / 拖拽图片文件时：插入一个 imageUpload 占位节点，并把 File 登记到内存里。
 * 占位节点的 NodeView（imageUploadView）会在挂载后自动上传、展示进度条，
 * 失败时用 a-message.error 提示并保留 console.error（不吞异常），成功后替换成真实图片节点。
 * 这样粘贴 / 拖拽与工具栏「本地上传」共用同一套逻辑。
 */
const insertImagePlaceholder = (view: EditorView, file: File, pos?: number) => {
    const nodeType = view.state.schema.nodes['imageUpload']
    if (!nodeType) return
    const node = nodeType.create({ pendingId: registerPendingUpload(file) })
    const tr =
        pos !== undefined
            ? view.state.tr.insert(pos, node)
            : view.state.tr.replaceSelectionWith(node)
    view.dispatch(tr)
}

/** useEditor 选项：@tiptap/vue-3 v3 的类型里没有 immediatelyRender，这里做一次前向兼容扩展 */
type UseEditorOptions = Partial<EditorOptions> & { immediatelyRender?: boolean }

/** 创建编辑器选项；运行时重建编辑器（扩展变化）时复用同一份配置 */
const createEditorOptions = (content: string | JSONContent): UseEditorOptions => ({
    /**
     * SSR 安全：显式关闭"立即渲染"。
     * @tiptap/vue-3 的 useEditor 本身在 onMounted 才 new Editor（构造期会访问 document），
     * 这里再声明一次与 @tiptap/react 的 SSR 约定保持一致，也避免未来版本改成 setup 阶段同步创建时炸掉。
     */
    immediatelyRender: false,
    content,
    extensions: editorExtensions.value,
    editable: props.editable,
    autofocus: props.autofocus ?? false,
    editorProps: {
        // 粘贴时拦截图片文件，优先走自定义上传逻辑
        handlePaste(view, event) {
            const imageItem = Array.from(event.clipboardData?.items ?? []).find((i) =>
                i.type.startsWith('image/')
            )
            if (!imageItem) return false
            const file = imageItem.getAsFile()
            if (!file) return false
            event.preventDefault()
            insertImagePlaceholder(view, file)
            return true
        },
        // 拖拽外部图片文件到编辑器时插入到落点位置；moved=true 表示编辑器内部拖拽，跳过
        handleDrop(view, event, _slice, moved) {
            if (moved) return false
            const imageFile = Array.from(event.dataTransfer?.files ?? []).find((f) =>
                f.type.startsWith('image/')
            )
            if (!imageFile) return false
            event.preventDefault()
            const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
            insertImagePlaceholder(view, imageFile, pos)
            return true
        }
    },
    onCreate: ({ editor: instance }) => {
        syncCharCount()
        lastOutput.value = getOutput(instance as Editor)
        emit('create', instance as Editor)
    },
    onUpdate: (e) => {
        const output = getOutput(e.editor as Editor)
        lastOutput.value = output
        modelValue.value = output
        emit('change', output, e.editor as Editor)
        emit('update', e.editor as Editor)
        syncCharCount()
    },
    onSelectionUpdate: (e) => {
        emit('selectionUpdate', e.editor as Editor)
    },
    onFocus: (e) => {
        emit('focus', e.editor as Editor)
    },
    onBlur: (e) => {
        emit('blur', getOutput(e.editor as Editor))
    },
    // 注意：onDestroy 在 @tiptap/core 的类型里没有参数，实例从编辑器 ref 里取
    onDestroy: () => {
        if (editor.value) emit('destroy', editor.value)
    }
})

const editor = useEditor(createEditorOptions(parseInput(modelValue.value)))

const charCount = ref(0)
/** 词数（CharacterCount.words()） */
const wordCount = ref(0)
/** 最近一次从编辑器输出的内容，用于 modelValue 回流时快速短路 */
const lastOutput = ref('')

// setContent 可能同时触发 onUpdate 和下方 watch 的兜底同步，同一份不可变文档只统计一次。
let countedDoc: Editor['state']['doc'] | undefined
const syncCharCount = () => {
    const current = editor.value
    if (props.wordCount === undefined || !current) {
        countedDoc = undefined
        return
    }
    const { doc } = current.state
    if (doc === countedDoc) return
    const { characterCount } = current.storage
    charCount.value = characterCount.characters()
    wordCount.value = characterCount.words()
    countedDoc = doc
}

/** 是否超出 wordCount 上限（只在 wordCount 传数字时有效） */
const isOverLimit = computed(
    () => typeof props.wordCount === 'number' && charCount.value > props.wordCount
)

/**
 * 扩展集合的签名：disabledPlugins 运行时变化导致扩展增删时，用这个签名触发编辑器重建。
 * Tiptap 不支持热替换扩展，只能销毁后用同一份配置重新创建。
 */
const extensionSignature = computed(() =>
    [
        ...editorExtensions.value.map((e) => e.name),
        `charLimit:${wordCountLimit.value}`,
        `placeholder:${props.placeholder ?? ''}`,
        `autofocus:${String(props.autofocus ?? false)}`
    ].join('|')
)

/**
 * 内容区尺寸：
 * - height 为数字：固定高度
 * - height 为 'auto'：内容撑高（给一个默认 minHeight，避免空编辑器塌成 0）
 * - minHeight / maxHeight 补充上下限，maxHeight 时溢出滚动
 */
const contentStyle = computed(() => {
    const style: Record<string, string> = {}
    if (props.height === 'auto') {
        style.minHeight = `${props.minHeight ?? 120}px`
    } else {
        style.height = `${props.height}px`
        if (props.minHeight !== undefined) style.minHeight = `${props.minHeight}px`
    }
    if (props.maxHeight !== undefined) {
        style.maxHeight = `${props.maxHeight}px`
        style.overflowY = 'auto'
    }
    return style
})

const recreateEditor = async () => {
    const current = editor.value
    if (!current) return
    const content = getOutput(current)

    // 先把 editor 置空，让 TableToolbar / TextBubbleMenu 等依赖 editor 的子组件先正常卸载，
    // 再销毁旧实例，否则 ProseMirror 已经移除的 DOM 会被 Vue 二次 removeChild 而抛 NotFoundError。
    editor.value = undefined
    await nextTick()
    current.destroy()
    editor.value = new Editor(createEditorOptions(parseInput(content)))
}

watch(extensionSignature, () => {
    if (!editor.value) return
    void recreateEditor()
})

// undefined 和 true 之间切换不会重建编辑器，开启时需立即读取当前文档的计数。
watch(
    () => props.wordCount,
    () => syncCharCount()
)

watch(modelValue, (value) => {
    if (!editor.value) return
    // 自己 onUpdate 写出去的 modelValue 会回流一次：先比最近一次输出（O(1)），
    // 避免每次都做一次完整 HTML 序列化
    if (value === lastOutput.value) return
    if (getOutput(editor.value) === value) return
    editor.value.commands.setContent(parseInput(value))
    // 外部 setContent 后同步字数（CharacterCount 的 storage 不是响应式的）
    syncCharCount()
})

watch(
    () => props.editable,
    (value) => {
        editor.value?.setEditable(value)
    }
)

/* ------------------------------ 对外 API ------------------------------ */

const getHTML = () => editor.value?.getHTML() ?? ''
const getJSON = () => editor.value?.getJSON() ?? null
const getText = () => editor.value?.getText() ?? ''
const isEmpty = () => editor.value?.isEmpty ?? true
const focus = (position?: FocusPosition) => {
    editor.value?.commands.focus(position)
}
const clearContent = (emitUpdate = true) => {
    editor.value?.commands.clearContent(emitUpdate)
}

// 用 getter 暴露 editor：编辑器因 props 变化重建后，template ref 上仍能拿到最新实例
defineExpose<AEditorExpose>({
    get editor() {
        return editor.value
    },
    getHTML,
    getJSON,
    getText,
    isEmpty,
    focus,
    clearContent
})
</script>

<template>
    <AppWrapper :enabled="props.appWrapper">
        <div ref="rootEl" class="editor antdv-tiptap" :class="{ 'tiptap-dark': isDark }">
            <div
                v-if="props.toolbar !== false"
                class="editor-toolbar antdv-tiptap-toolbar"
                role="toolbar"
                :aria-label="reactiveLocale.editorToolbar"
            >
                <template v-for="(item, i) in toolbarItems" :key="i">
                    <a-divider v-if="'divider' in item" orientation="vertical" />
                    <ToolbarItem v-else-if="editor" :item="item" :editor="editor" />
                </template>
            </div>
            <EditorContent
                key="editor-content"
                :editor="editor"
                class="editor-content antdv-tiptap-content"
                :style="contentStyle"
            />
            <template v-if="props.wordCount !== undefined" key="word-count">
                <slot
                    name="word-count"
                    :count="charCount"
                    :words="wordCount"
                    :limit="props.wordCount"
                    :is-over="isOverLimit"
                >
                    <div
                        class="editor-word-count antdv-tiptap-word-count"
                        :class="{ 'is-over': isOverLimit }"
                        :title="isOverLimit ? reactiveLocale.wordCountOverLimit : undefined"
                        aria-live="polite"
                    >
                        <span>{{ reactiveLocale.wordCount }}</span>

                        {{ charCount }}
                        {{ typeof props.wordCount === 'number' ? ` / ${props.wordCount}` : '' }}
                        <span class="editor-word-count__words">
                            · {{ reactiveLocale.wordCountWords }} {{ wordCount }}
                        </span>
                    </div>
                </slot>
            </template>
            <!--
                BubbleMenu 的根节点在 onMounted 里会被 tippy 从 DOM 里摘走（el.remove()），
                不能作为兄弟节点的插入锚点，否则 Vue 的 insertBefore 会命中游离节点报 NotFoundError。
                这里各包一层稳定的 div，让 .editor 的子节点结构固定。
            -->
            <div v-if="tableEnabled" class="editor-overlay antdv-tiptap-overlay">
                <TableToolbar v-if="editor" :editor="editor" />
            </div>
            <div
                v-if="props.editable && props.bubbleMenu !== false"
                class="editor-overlay antdv-tiptap-overlay"
            >
                <TextBubbleMenu v-if="editor" :editor="editor" />
            </div>
        </div>
    </AppWrapper>
</template>
