import AEditor from './src/tiptap.vue'
export { AEditor }
export type {
    AEditorExpose,
    EditorProps,
    OutputFormat,
    PluginName,
    UploadFn
} from './src/tiptapProps'
export type { EditorPlugin, ToolbarItem, ToolbarButton, ToolbarComponent } from './src/extensions'
// i18n
export { zhCN, enUS } from '@/locales'
export type { LocaleMessages, LocaleKey, LocaleOverride } from '@/locales'
