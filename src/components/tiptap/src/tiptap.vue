<script lang="ts" setup>
import type { EditorOptions, FocusPosition, JSONContent } from '@tiptap/core'
import type { EditorView } from '@tiptap/pm/view'

import { CharacterCount } from '@tiptap/extensions/character-count'
import { Placeholder } from '@tiptap/extensions/placeholder'
import { Editor, EditorContent, useEditor } from '@tiptap/vue-3'
import { useFormItemContext, useFormItemInputContext } from 'antdv-next/dist/form/context'
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    provide,
    reactive,
    ref,
    toRef,
    watch
} from 'vue'

import type { LocaleMessages } from '@/locales'

import { useHighlighter } from '@/composables/useHighlight'
import { useThemeMode } from '@/composables/useThemeMode'
import { enUS, localeKey, mergeLocale, zhCN } from '@/locales'

import type { AEditorExpose, EditorProps, OutlineItem } from './tiptapProps'

import AppWrapper from './appWrapper.vue'
import LinkBubbleMenu from './commands/linkBubbleMenu.vue'
import OutlinePanel from './commands/outlinePanel.vue'
import { registerPendingUpload } from './commands/pendingUploads'
import TableToolbar from './commands/tableToolbar.vue'
import TextBubbleMenu from './commands/textBubbleMenu.vue'
import { defaultPlugins } from './extensions'
import {
    colorPresetsKey,
    editableKey,
    fontFamiliesKey,
    fontSizesKey,
    headingLevelsKey,
    imagePreviewKey,
    maxImageSizeKey,
    maxVideoSizeKey,
    uploadImageKey,
    uploadVideoKey
} from './injectionKeys'
import { getToolbarItemKey, normalizeToolbarItems } from './toolbar'
import ToolbarButtonView from './toolbarButton.vue'
import ToolbarItem from './toolbarItem.vue'
import { tooltipDelayKey, TOOLTIP_ENTER_DELAY, TOOLTIP_LEAVE_DELAY } from './tooltip'
import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from './uploadLimits'
import WordCountBar from './wordCountBar.vue'
import './tiptap.scss'

defineOptions({ inheritAttrs: false })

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
    maxVideoSize: MAX_VIDEO_SIZE,
    updateDebounce: 0,
    headingLevels: () => [1, 2, 3, 4, 5],
    imagePreview: true,
    printPreserveColors: false,
    stickyToolbar: false,
    toolbarCollapse: false,
    showOutline: false
})

const rootEl = ref<HTMLElement>()
const toolbarEl = ref<HTMLElement>()
const moreOpen = ref(false)
const { isDark } = useThemeMode(() => props.theme)

// 安全接入 Antdv Form 上下文（在 <a-form-item> 外时返回 undefined / 默认空对象）
const formItemContext = useFormItemContext()
const formItemInputContext = useFormItemInputContext()

const effectiveStatus = computed<'error' | 'warning' | ''>(() => {
    if (props.status === 'error' || props.status === 'warning') return props.status
    const ctxStatus = formItemInputContext?.value?.status
    if (ctxStatus === 'error' || ctxStatus === 'warning') return ctxStatus
    return ''
})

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
const tooltipDelay = toRef(props, 'tooltipDelay')
provide(tooltipDelayKey, tooltipDelay)
provide(maxImageSizeKey, toRef(props, 'maxImageSize'))
provide(maxVideoSizeKey, toRef(props, 'maxVideoSize'))
provide(fontFamiliesKey, toRef(props, 'fontFamilies'))
provide(fontSizesKey, toRef(props, 'fontSizes'))
provide(colorPresetsKey, toRef(props, 'colorPresets'))
provide(headingLevelsKey, toRef(props, 'headingLevels'))
provide(imagePreviewKey, toRef(props, 'imagePreview'))

const LIST_PLUGIN_NAMES = ['bulletList', 'orderedList', 'taskList'] as const

const activePlugins = computed(() => {
    const disabled = new Set<string>(props.disabledPlugins ?? [])
    const allListsDisabled = LIST_PLUGIN_NAMES.every((name) => disabled.has(name))
    return [...defaultPlugins, ...(props.plugins ?? [])].filter((p) => {
        if (p.name && disabled.has(p.name)) return false
        if (p.name === 'list' && allListsDisabled) return false
        return true
    })
})
/** table 扩展是否可用 */
const tableEnabled = computed(() => activePlugins.value.some((p) => p.name === 'table'))
const linkEnabled = computed(() => activePlugins.value.some((p) => p.name === 'link'))
const codeBlockEnabled = computed(() => activePlugins.value.some((p) => p.name === 'codeBlock'))
// highlight.js 主题由 .editor 上的 --tiptap-highlight-theme* 变量驱动（仅在 codeBlock 启用时激活）
useHighlighter({ target: rootEl, isDark, enabled: codeBlockEnabled })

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
    // CharacterCount 始终安装（WordCountBar 按需挂载，未显示时不统计），
    // 以保证 wordCount 在 undefined <-> true 之间切换不重建编辑器（PERF-01）
    const raw = [
        ...activePlugins.value.flatMap((p) => p.extensions.filter((e) => !disabled.has(e.name))),
        ...(props.extensions ?? []),
        ...(props.placeholder ? [Placeholder.configure({ placeholder: props.placeholder })] : []),
        CharacterCount.configure({ limit: wordCountLimit.value })
    ]
    // 去重同名扩展（例如 bulletList 与 orderedList 都携带 ListItem）
    const seen = new Set<string>()
    return raw.filter((ext) => {
        if (seen.has(ext.name)) return false
        seen.add(ext.name)
        return true
    })
})
/**
 * 工具栏：
 * - props.toolbar === false：隐藏
 * - props.toolbar 是数组：完全替换内置工具栏
 * - 否则用插件自带的工具栏
 */
const toolbarItemsWithKeys = computed(() => {
    const items =
        props.toolbar === false
            ? []
            : props.toolbar
              ? normalizeToolbarItems(props.toolbar)
              : normalizeToolbarItems(activePlugins.value.flatMap((p) => p.toolbar ?? []))
    let prevKey = 'start'
    return items.map((item) => {
        const key = getToolbarItemKey(item, prevKey)
        if (!('divider' in item)) prevKey = key
        return { item, key }
    })
})
const toolbarItems = computed(() => toolbarItemsWithKeys.value.map((entry) => entry.item))

// 窄屏自适应折叠：容器宽度 <= 0（如 jsdom 默认态）时全部展开不折叠
const visibleCount = ref<number>(Infinity)
let toolbarResizeObserver: ResizeObserver | null = null

const recomputeCollapsedItems = () => {
    if (!props.toolbarCollapse || !toolbarEl.value) {
        visibleCount.value = Infinity
        return
    }
    const containerWidth = toolbarEl.value.clientWidth
    if (containerWidth <= 0) {
        visibleCount.value = Infinity
        return
    }
    const MORE_BTN_RESERVE = 48
    const available = Math.max(0, containerWidth - MORE_BTN_RESERVE)
    const children = Array.from(toolbarEl.value.children).filter(
        (el): el is HTMLElement =>
            el instanceof HTMLElement && !el.classList.contains('antdv-tiptap-toolbar__more')
    )
    const measuredWidths = children.map((el) => el.offsetWidth || 40)
    const totalNeeded =
        measuredWidths.reduce((sum, w) => sum + w, 0) +
        Math.max(0, toolbarItemsWithKeys.value.length - measuredWidths.length) * 40
    if (totalNeeded <= containerWidth) {
        visibleCount.value = Infinity
        return
    }
    let used = 0
    let count = 0
    for (const w of measuredWidths) {
        if (used + w > available) break
        used += w
        count += 1
    }
    visibleCount.value = count >= toolbarItemsWithKeys.value.length ? Infinity : Math.max(0, count)
}

const visibleToolbarEntries = computed(() =>
    !props.toolbarCollapse || !Number.isFinite(visibleCount.value)
        ? toolbarItemsWithKeys.value
        : toolbarItemsWithKeys.value.slice(0, visibleCount.value)
)

const overflowToolbarEntries = computed(() => {
    if (!props.toolbarCollapse || !Number.isFinite(visibleCount.value)) return []
    const sliced = toolbarItemsWithKeys.value.slice(visibleCount.value)
    const cleaned = normalizeToolbarItems(sliced.map((e) => e.item))
    let prevKey = 'overflow'
    return cleaned.map((item) => {
        const key = getToolbarItemKey(item, prevKey)
        if (!('divider' in item)) prevKey = key
        return { item, key }
    })
})

const stickyToolbarStyle = computed(() => {
    if (!props.stickyToolbar) return undefined
    const top = typeof props.stickyToolbar === 'number' ? props.stickyToolbar : 0
    return { '--tiptap-sticky-top': `${top}px` }
})

const setupToolbarObserver = () => {
    toolbarResizeObserver?.disconnect()
    toolbarResizeObserver = null
    if (!props.toolbarCollapse || !toolbarEl.value || typeof ResizeObserver === 'undefined') {
        visibleCount.value = Infinity
        return
    }
    toolbarResizeObserver = new ResizeObserver(() => recomputeCollapsedItems())
    toolbarResizeObserver.observe(toolbarEl.value)
    recomputeCollapsedItems()
}

onMounted(() => {
    setupToolbarObserver()
})

watch(
    () => props.toolbarCollapse,
    () => nextTick(setupToolbarObserver)
)
watch(toolbarItemsWithKeys, () => nextTick(recomputeCollapsedItems))

/**
 * 粘贴 / 拖拽图片文件时：插入一个 imageUpload 占位节点，并把 File 登记到内存里。
 * 占位节点的 NodeView（imageUploadView）会在挂载后自动上传、展示进度条，
 * 失败时用 a-message.error 提示并保留 console.error（不吞异常），成功后替换成真实图片节点。
 * 这样粘贴 / 拖拽与工具栏「本地上传」共用同一套逻辑。
 */
const insertImagePlaceholders = (view: EditorView, files: File[], pos?: number) => {
    const nodeType = view.state.schema.nodes['imageUpload']
    if (!nodeType || !files.length) return
    const nodes = files.map((file) => nodeType.create({ pendingId: registerPendingUpload(file) }))
    const tr =
        pos !== undefined
            ? view.state.tr.insert(pos, nodes)
            : view.state.tr.replaceSelectionWith(nodes[0]!)
    if (pos === undefined && nodes.length > 1) {
        let insertAt = tr.selection.to
        for (let i = 1; i < nodes.length; i++) {
            const node = nodes[i]!
            tr.insert(insertAt, node)
            insertAt += node.nodeSize
        }
    }
    view.dispatch(tr)
}

/** useEditor 选项：@tiptap/vue-3 v3 的类型里没有 immediatelyRender，这里做一次前向兼容扩展 */
type UseEditorOptions = Partial<EditorOptions> & { immediatelyRender?: boolean }

/** 创建编辑器选项；运行时重建编辑器（扩展变化）时复用同一份配置 */
const createEditorOptions = (content: string | JSONContent): UseEditorOptions => {
    let createdInstance: Editor | undefined

    return {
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
            // 粘贴时拦截图片文件（支持多图并发队列上传）
            handlePaste(view, event) {
                if (!view.editable) return false
                const files = Array.from(event.clipboardData?.items ?? [])
                    .filter((i) => i.type.startsWith('image/'))
                    .map((i) => i.getAsFile())
                    .filter((f): f is File => !!f)
                if (!files.length) return false
                event.preventDefault()
                insertImagePlaceholders(view, files)
                return true
            },
            // 拖拽外部图片文件到编辑器时插入到落点位置（支持多图）；moved=true 表示编辑器内部拖拽，跳过
            handleDrop(view, event, _slice, moved) {
                if (moved || !view.editable) return false
                const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
                    f.type.startsWith('image/')
                )
                if (!files.length) return false
                event.preventDefault()
                const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
                insertImagePlaceholders(view, files, pos)
                return true
            }
        },
        onCreate: ({ editor: instance }) => {
            createdInstance = instance as Editor
            isOutputDirty = false
            emit('create', instance as Editor)
        },
        onUpdate: (e) => {
            const instance = e.editor as Editor
            emit('update', instance)
            const delay = props.updateDebounce ?? 0
            if (delay > 0) {
                isOutputDirty = true
                clearDebounceTimer()
                debounceTimer = setTimeout(() => flushOutput(instance), delay)
            } else {
                flushOutput(instance)
            }
        },
        onSelectionUpdate: (e) => {
            emit('selectionUpdate', e.editor as Editor)
        },
        onFocus: (e) => {
            formItemContext?.triggerFocus?.()
            emit('focus', e.editor as Editor)
        },
        onBlur: (e) => {
            const instance = e.editor as Editor
            if (isOutputDirty) {
                flushOutput(instance)
            } else if (lastOutput === undefined) {
                lastOutput = getOutput(instance)
            }
            formItemContext?.triggerBlur?.()
            emit('blur', lastOutput ?? '')
        },
        // 闭包保存当前实例引用，确保重建时先置空 editor.value 后调用 destroy() 仍能触发 destroy 事件
        onDestroy: () => {
            const target = createdInstance ?? editor.value
            if (target) emit('destroy', target)
        }
    }
}

const editor = useEditor(createEditorOptions(parseInput(modelValue.value)))

/** 只记录实际发出的内容，避免创建编辑器时为比较 modelValue 先序列化全文（PERF-04） */
let lastOutput: string | undefined
let isOutputDirty = false
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const clearDebounceTimer = () => {
    if (debounceTimer !== null) {
        clearTimeout(debounceTimer)
        debounceTimer = null
    }
}

const flushOutput = (instance?: Editor) => {
    clearDebounceTimer()
    const target = instance ?? editor.value
    if (!target) return
    const output = getOutput(target)
    lastOutput = output
    isOutputDirty = false
    modelValue.value = output
    formItemContext?.triggerChange?.()
    emit('change', output, target)
}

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

let isUnmounted = false
let recreateRunning = false
let pendingRecreate = false
let savedJson: JSONContent | null = null
let savedHtml = ''

// @tiptap/vue-3 的 useEditor 会在组件卸载时先调用 editor.destroy()，如果重建过程先把
// editor.value 置空，卸载时拿到的是 undefined，就需要这里显式销毁旧实例；
// 同时也确保在 await nextTick() 期间卸载时仍能安全收尾。
onBeforeUnmount(() => {
    isUnmounted = true
    clearDebounceTimer()
    toolbarResizeObserver?.disconnect()
    toolbarResizeObserver = null
})

/** 检查 JSON 中引用的节点/mark 类型是否仍被目标扩展集支持；不匹配时降级 HTML 以免 Tiptap 吞错丢内容 */
const isDocCompatibleWithExtensions = (
    doc: JSONContent,
    extensions: typeof editorExtensions.value
) => {
    const extSet = new Set(extensions.map((e) => e.name))
    const checkNode = (node: JSONContent): boolean => {
        if (node.type && node.type !== 'doc' && node.type !== 'text') {
            const isTableSubNode =
                node.type === 'tableRow' || node.type === 'tableCell' || node.type === 'tableHeader'
            if (isTableSubNode) {
                if (!extSet.has('table')) return false
            } else if (!extSet.has(node.type)) {
                return false
            }
        }
        for (const mark of node.marks ?? []) {
            if (mark.type && !extSet.has(mark.type)) return false
        }
        return (node.content ?? []).every(checkNode)
    }
    return checkNode(doc)
}

const recreateEditor = async () => {
    if (isUnmounted) return
    if (recreateRunning) {
        pendingRecreate = true
        return
    }

    recreateRunning = true
    try {
        while (!isUnmounted) {
            pendingRecreate = false
            const current = editor.value
            if (current) {
                clearDebounceTimer()
                isOutputDirty = false
                // 优先用 JSON 保留文档结构，HTML 仅作扩展被禁用导致 schema 不匹配时的降级
                savedJson = current.getJSON()
                savedHtml = current.getHTML()
                // 先把 editor 置空，让 TableToolbar / TextBubbleMenu 等依赖 editor 的子组件先正常卸载，
                // 再销毁旧实例，否则 ProseMirror 已经移除的 DOM 会被 Vue 二次 removeChild 而抛 NotFoundError。
                editor.value = undefined
                lastOutput = undefined
                await nextTick()
                if (!current.isDestroyed) current.destroy()
            } else {
                await nextTick()
            }

            if (isUnmounted) return
            if (pendingRecreate) continue

            const content =
                savedJson && isDocCompatibleWithExtensions(savedJson, editorExtensions.value)
                    ? savedJson
                    : savedHtml
            const next = new Editor(createEditorOptions(content))

            if (isUnmounted) {
                next.destroy()
                return
            }
            editor.value = next

            if (!pendingRecreate) break
        }
    } finally {
        recreateRunning = false
    }
}

watch(extensionSignature, () => {
    if (!editor.value && !recreateRunning) return
    void recreateEditor()
})

watch(modelValue, (value) => {
    const current = editor.value
    if (!current) return
    // 跳过自身输出的回流，避免重复序列化或覆盖同一轮更新中的静默编辑（PERF-04）
    if (lastOutput !== undefined && value === lastOutput) return
    if (getOutput(current) === value) return
    current.commands.setContent(parseInput(value))
    lastOutput = undefined
    isOutputDirty = false
})

watch(
    () => props.editable,
    (value) => {
        editor.value?.setEditable(value)
    }
)

watch(
    [editor, () => props.printPreserveColors],
    ([instance, preserve]) => {
        if (!instance) return
        const storage = (instance.storage as { print?: { preserveColors?: boolean } }).print
        if (storage) storage.preserveColors = !!preserve
    },
    { immediate: true }
)

watch(
    () => props.outputFormat,
    () => {
        if (!editor.value) return
        const output = getOutput(editor.value)
        lastOutput = output
        isOutputDirty = false
        modelValue.value = output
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

const getOutline = (): OutlineItem[] => {
    const doc = editor.value?.state.doc
    if (!doc) return []
    const items: OutlineItem[] = []
    let idx = 0
    doc.descendants((node, pos) => {
        if (node.type.name !== 'heading') return
        items.push({
            id: `heading-${idx++}`,
            level: Number(node.attrs.level ?? 1),
            text: node.textContent,
            pos
        })
    })
    return items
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
    clearContent,
    getOutline
})
</script>

<template>
    <AppWrapper :enabled="props.appWrapper">
        <div
            ref="rootEl"
            v-bind="$attrs"
            :id="($attrs.id as string | undefined) ?? formItemContext?.fieldId.value"
            class="editor antdv-tiptap"
            :class="{
                'tiptap-dark': isDark,
                'antdv-tiptap--status-error': effectiveStatus === 'error',
                'antdv-tiptap--status-warning': effectiveStatus === 'warning'
            }"
        >
            <div
                v-if="props.toolbar !== false"
                ref="toolbarEl"
                class="editor-toolbar antdv-tiptap-toolbar"
                :class="{
                    'antdv-tiptap-toolbar--sticky': !!props.stickyToolbar,
                    'antdv-tiptap-toolbar--collapse': props.toolbarCollapse
                }"
                :style="stickyToolbarStyle"
                role="toolbar"
                :aria-label="reactiveLocale.editorToolbar"
            >
                <template v-for="entry in visibleToolbarEntries" :key="entry.key">
                    <a-divider v-if="'divider' in entry.item" orientation="vertical" />
                    <ToolbarItem v-else-if="editor" :item="entry.item" :editor="editor" />
                </template>
                <a-popover
                    v-if="overflowToolbarEntries.length > 0"
                    v-model:open="moreOpen"
                    trigger="click"
                    placement="bottomRight"
                    :arrow="false"
                >
                    <a-tooltip
                        :mouse-enter-delay="tooltipDelay"
                        :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
                        :title="reactiveLocale.moreTools"
                        placement="bottom"
                    >
                        <ToolbarButtonView
                            class="antdv-tiptap-toolbar__more"
                            :label="reactiveLocale.moreTools"
                            has-popup
                            :expanded="moreOpen"
                        >
                            ···
                        </ToolbarButtonView>
                    </a-tooltip>
                    <template #content>
                        <div class="antdv-tiptap-toolbar-overflow">
                            <template v-for="entry in overflowToolbarEntries" :key="entry.key">
                                <a-divider v-if="'divider' in entry.item" orientation="vertical" />
                                <ToolbarItem
                                    v-else-if="editor"
                                    :item="entry.item"
                                    :editor="editor"
                                />
                            </template>
                        </div>
                    </template>
                </a-popover>
            </div>
            <div class="antdv-tiptap-body">
                <EditorContent
                    key="editor-content"
                    :editor="editor"
                    class="editor-content antdv-tiptap-content"
                    :style="contentStyle"
                />
                <OutlinePanel v-if="props.showOutline && editor" :editor="editor" />
            </div>
            <WordCountBar
                v-if="props.wordCount !== undefined"
                :editor="editor"
                :limit="props.wordCount"
            >
                <template #default="slotProps">
                    <slot name="word-count" v-bind="slotProps" />
                </template>
            </WordCountBar>
            <!--
                BubbleMenu 的根节点在 onMounted 里会被 tippy 从 DOM 里摘走（el.remove()），
                不能作为兄弟节点的插入锚点，否则 Vue 的 insertBefore 会命中游离节点报 NotFoundError。
                这里各包一层稳定的 div，让 .editor 的子节点结构固定。
            -->
            <div v-if="tableEnabled && props.editable" class="editor-overlay antdv-tiptap-overlay">
                <TableToolbar v-if="editor" :editor="editor" />
            </div>
            <div v-if="linkEnabled" class="editor-overlay antdv-tiptap-overlay">
                <LinkBubbleMenu v-if="editor" :editor="editor" />
            </div>
            <div
                v-if="props.editable && props.bubbleMenu !== false"
                class="editor-overlay antdv-tiptap-overlay"
            >
                <TextBubbleMenu
                    v-if="editor"
                    :editor="editor"
                    :items="Array.isArray(props.bubbleMenu) ? props.bubbleMenu : undefined"
                />
            </div>
        </div>
    </AppWrapper>
</template>
