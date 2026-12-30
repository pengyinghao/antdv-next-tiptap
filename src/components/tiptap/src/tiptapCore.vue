<script lang="ts" setup>
import type { EditorOptions, FocusPosition, JSONContent } from '@tiptap/core'

import { CharacterCount } from '@tiptap/extensions/character-count'
import { Placeholder } from '@tiptap/extensions/placeholder'
import { Editor, EditorContent, useEditor } from '@tiptap/vue-3'
import { computed, nextTick, onBeforeUnmount, provide, reactive, ref, toRef, watch } from 'vue'

import type { LocaleMessages } from '@/locales'

import { useThemeMode } from '@/composables/useThemeMode'
import { enUS, localeKey, mergeLocale, zhCN } from '@/locales'

import type { AEditorExpose, EditorProps, OutlineItem } from './tiptapProps'

import AppWrapper from './appWrapper.vue'
import { basePlugin } from './extensions/base'
import {
    editableKey,
    maxImageSizeKey,
    maxVideoSizeKey,
    uploadImageKey,
    uploadVideoKey
} from './injectionKeys'
import { getToolbarItemKey, normalizeToolbarItems } from './toolbar'
import ToolbarItem from './toolbarItem.vue'
import { tooltipDelayKey, TOOLTIP_ENTER_DELAY } from './tooltip'
import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from './uploadLimits'
import WordCountBar from './wordCountBar.vue'
import './tiptap.scss'

/**
 * 轻量编辑器壳组件（不含内置重型插件与 lowlight）。
 * 宿主可从 `antdv-next-tiptap/plugins` 按需引入所需插件传入 `plugins` prop。
 */
defineOptions({ name: 'AEditorCore' })

const emit = defineEmits<{
    change: [value: string, editor: Editor]
    blur: [value: string]
    focus: [editor: Editor]
    create: [editor: Editor]
    update: [editor: Editor]
    selectionUpdate: [editor: Editor]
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
    wordCount: undefined,
    toolbar: undefined,
    tooltipDelay: TOOLTIP_ENTER_DELAY,
    appWrapper: true,
    maxImageSize: MAX_IMAGE_SIZE,
    maxVideoSize: MAX_VIDEO_SIZE,
    updateDebounce: 0
})

const rootEl = ref<HTMLElement>()
const { isDark } = useThemeMode(() => props.theme)

const resolvedLocale = computed<LocaleMessages>(() => {
    if (!props.locale || props.locale === 'zh-CN') return zhCN as LocaleMessages
    if (props.locale === 'en-US') return enUS as LocaleMessages
    return mergeLocale(zhCN as LocaleMessages, props.locale as Record<string, unknown>)
})

const reactiveLocale = reactive({}) as LocaleMessages
watch(resolvedLocale, (msgs) => Object.assign(reactiveLocale, msgs), { immediate: true })
provide(localeKey, reactiveLocale)
provide(uploadImageKey, toRef(props, 'uploadImage'))
provide(uploadVideoKey, toRef(props, 'uploadVideo'))
provide(editableKey, toRef(props, 'editable'))
provide(tooltipDelayKey, toRef(props, 'tooltipDelay'))
provide(maxImageSizeKey, toRef(props, 'maxImageSize'))
provide(maxVideoSizeKey, toRef(props, 'maxVideoSize'))

const activePlugins = computed(() => {
    const disabled = new Set<string>(props.disabledPlugins ?? [])
    return [basePlugin, ...(props.plugins ?? [])].filter((p) => !p.name || !disabled.has(p.name))
})

const wordCountLimit = computed(() =>
    typeof props.wordCount === 'number' ? props.wordCount : null
)

const editorExtensions = computed(() => {
    const disabled = new Set<string>(props.disabledPlugins ?? [])
    const raw = [
        ...activePlugins.value.flatMap((p) => p.extensions.filter((e) => !disabled.has(e.name))),
        ...(props.extensions ?? []),
        ...(props.placeholder ? [Placeholder.configure({ placeholder: props.placeholder })] : []),
        ...(props.wordCount !== undefined
            ? [CharacterCount.configure({ limit: wordCountLimit.value })]
            : [])
    ]
    const seen = new Set<string>()
    return raw.filter((ext) => {
        if (seen.has(ext.name)) return false
        seen.add(ext.name)
        return true
    })
})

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

const getOutput = (e: Editor) =>
    props.outputFormat === 'json' ? JSON.stringify(e.getJSON()) : e.getHTML()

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

const lastOutput = ref('')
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
    lastOutput.value = output
    isOutputDirty = false
    modelValue.value = output
    emit('change', output, target)
}

type UseEditorOptions = Partial<EditorOptions> & { immediatelyRender?: boolean }

const createEditorOptions = (content: string | JSONContent): UseEditorOptions => {
    let createdInstance: Editor | undefined
    return {
        immediatelyRender: false,
        content,
        extensions: editorExtensions.value,
        editable: props.editable,
        autofocus: props.autofocus ?? false,
        onCreate: ({ editor: instance }) => {
            createdInstance = instance as Editor
            lastOutput.value = getOutput(createdInstance)
            isOutputDirty = false
            emit('create', createdInstance)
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
        onSelectionUpdate: (e) => emit('selectionUpdate', e.editor as Editor),
        onFocus: (e) => emit('focus', e.editor as Editor),
        onBlur: (e) => {
            if (isOutputDirty) flushOutput(e.editor as Editor)
            emit('blur', lastOutput.value)
        },
        onDestroy: () => {
            const target = createdInstance ?? editor.value
            if (target) emit('destroy', target)
        }
    }
}

const editor = useEditor(createEditorOptions(parseInput(modelValue.value)))

const extensionSignature = computed(() =>
    [
        ...editorExtensions.value.map((e) => e.name),
        `hasWordCount:${props.wordCount !== undefined}`,
        `charLimit:${wordCountLimit.value}`,
        `placeholder:${props.placeholder ?? ''}`,
        `autofocus:${String(props.autofocus ?? false)}`
    ].join('|')
)

let isUnmounted = false
let recreateRunning = false
let pendingRecreate = false
let savedJson: JSONContent | null = null
let savedHtml = ''

onBeforeUnmount(() => {
    isUnmounted = true
    clearDebounceTimer()
})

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
                savedJson = current.getJSON()
                savedHtml = current.getHTML()
                editor.value = undefined
                await nextTick()
                if (!current.isDestroyed) current.destroy()
            } else {
                await nextTick()
            }
            if (isUnmounted) return
            if (pendingRecreate) continue
            const next = new Editor(createEditorOptions(savedJson ?? savedHtml))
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
    if (!editor.value || value === lastOutput.value) return
    if (getOutput(editor.value) === value) return
    editor.value.commands.setContent(parseInput(value))
    lastOutput.value = getOutput(editor.value)
    isOutputDirty = false
})

watch(
    () => props.editable,
    (value) => editor.value?.setEditable(value)
)

watch(
    () => props.outputFormat,
    () => {
        if (!editor.value) return
        const output = getOutput(editor.value)
        lastOutput.value = output
        isOutputDirty = false
        modelValue.value = output
    }
)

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

defineExpose<AEditorExpose>({
    get editor() {
        return editor.value
    },
    getHTML: () => editor.value?.getHTML() ?? '',
    getJSON: () => editor.value?.getJSON() ?? null,
    getText: () => editor.value?.getText() ?? '',
    isEmpty: () => editor.value?.isEmpty ?? true,
    focus: (position?: FocusPosition) => editor.value?.commands.focus(position),
    clearContent: (emitUpdate = true) => editor.value?.commands.clearContent(emitUpdate),
    getOutline
})
</script>

<template>
    <AppWrapper :enabled="props.appWrapper">
        <div ref="rootEl" class="editor antdv-tiptap" :class="{ 'tiptap-dark': isDark }">
            <div
                v-if="props.toolbar !== false && toolbarItemsWithKeys.length > 0"
                class="editor-toolbar antdv-tiptap-toolbar"
                role="toolbar"
                :aria-label="reactiveLocale.editorToolbar"
            >
                <template v-for="entry in toolbarItemsWithKeys" :key="entry.key">
                    <a-divider v-if="'divider' in entry.item" orientation="vertical" />
                    <ToolbarItem v-else-if="editor" :item="entry.item" :editor="editor" />
                </template>
            </div>
            <EditorContent
                key="editor-content"
                :editor="editor"
                class="editor-content antdv-tiptap-content"
                :style="contentStyle"
            />
            <WordCountBar
                v-if="props.wordCount !== undefined"
                :editor="editor"
                :limit="props.wordCount"
            >
                <template #default="slotProps">
                    <slot name="word-count" v-bind="slotProps" />
                </template>
            </WordCountBar>
        </div>
    </AppWrapper>
</template>
