import AEditor from './src/tiptap.vue'
export { AEditor }
export type {
    AEditorExpose,
    BubbleMenuItemName,
    ColorPresetGroup,
    EditorProps,
    FontOption,
    OutlineItem,
    OutputFormat,
    PluginName,
    UploadFn
} from './src/tiptapProps'
export type { EditorPlugin, ToolbarItem, ToolbarButton, ToolbarComponent } from './src/extensions'
// 代码块高亮：lowlight 实例与语言注册（宿主可注册额外语法）
export { lowlight, registerLanguage, defaultLanguages } from './src/extensions/codeBlock'
// i18n
export { zhCN, enUS } from '@/locales'
export type { LocaleMessages, LocaleKey, LocaleOverride } from '@/locales'
