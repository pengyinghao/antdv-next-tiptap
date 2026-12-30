<p align="center">
  <img src="https://img.shields.io/badge/Antdv%20Next-Tiptap-1677ff?style=for-the-badge&logo=antdesign&logoColor=white" alt="Antdv Next Tiptap" />
</p>

<h1 align="center">Antdv Next Tiptap</h1>

<p align="center">
  基于 Vue 3、Tiptap 和 Antdv Next 的富文本编辑器组件。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/antdv-next-tiptap">
    <img src="https://img.shields.io/npm/v/antdv-next-tiptap?color=1677ff&label=npm&logo=npm" alt="npm version" />
  </a>
  <a href="https://www.npmjs.com/package/antdv-next-tiptap">
    <img src="https://img.shields.io/npm/dm/antdv-next-tiptap?color=52c41a&label=downloads" alt="npm downloads" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-13c2c2" alt="MIT license" />
  </a>
  <img src="https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white" alt="Vue 3" />
  <img src="https://img.shields.io/badge/TypeScript-ready-3178c6?logo=typescript&logoColor=white" alt="TypeScript ready" />
</p>

## 简介

`antdv-next-tiptap` 是一个面向 Vue 3 项目的所见即所得富文本编辑器。它将 Tiptap 的可扩展编辑能力和 Antdv Next 的交互组件整合在一起，适合内容管理、后台表单、知识库编辑、公告发布等需要稳定编辑体验的场景。

## 特性

| 能力          | 说明                                                                       |
| ------------- | -------------------------------------------------------------------------- |
| 插件化扩展    | 内置标题、字体、颜色、列表、代码块、表格、图片、视频、全屏、打印等常用能力 |
| Antdv Next UI | 工具栏、弹窗、下拉菜单等交互控件与 Antdv Next 体系保持一致                 |
| 国际化        | 内置中文 / 英文，支持运行时切换，也可传入自定义语言包                      |
| TypeScript    | 暴露 `EditorProps`、`EditorPlugin`、`PluginName`、`OutputFormat` 等类型    |
| 内容格式      | 支持 HTML 字符串和 Tiptap JSON 文档格式输出                                |
| 媒体上传      | 图片支持上传函数或 base64 内嵌；视频支持地址嵌入和自定义上传               |
| 字符计数      | 支持仅展示计数，也支持配置最大字符数                                       |
| 只读模式      | 可通过 `editable` 控制编辑器是否允许输入                                   |

## 安装

```bash
pnpm add antdv-next-tiptap antdv-next vue
```

也可以使用 npm：

```bash
npm install antdv-next-tiptap antdv-next vue
```

本库把用到的全部 `@tiptap/*`（core / pm / vue-3 / extensions / 各 extension-*，版本 `^3.35.2`）
声明为**自己的 dependencies**，安装 `antdv-next-tiptap` 时会被自动装上，不需要使用者逐个安装。
`peerDependencies` 只保留 `vue` 与 `antdv-next` 两个宿主依赖。

> **如果宿主项目自己也直接使用 tiptap**，请让 `@tiptap/*` 的版本区间与本库保持一致（`^3.35.2`），
> 否则包管理器可能装出两份 `@tiptap/core`：两边的 schema / 命令实例不互通，会出现
> `Duplicate extension names` 或命令找不到等问题。

## 快速开始

### 全局注册

```ts
import { createApp } from 'vue'
import AntdvNext from 'antdv-next'
import AntdvNextTiptap from 'antdv-next-tiptap'
import 'antdv-next-tiptap/index.css'
import App from './App.vue'

const app = createApp(App)

app.use(AntdvNext)
app.use(AntdvNextTiptap)

app.mount('#app')
```

注册后可以直接使用：

```vue
<template>
  <AEditor v-model="content" :height="420" />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const content = ref('<h2>欢迎使用 Antdv Next Tiptap</h2><p>开始编辑内容。</p>')
</script>
```

### 子路径导出

除主入口外，语言包、轻量核心壳与单个插件集也可以单独引入，便于按需代码分割与 Tree-shaking：

```ts
import { zhCN, enUS, mergeLocale } from 'antdv-next-tiptap/locales'
import type { LocaleMessages, LocaleOverride } from 'antdv-next-tiptap/locales'

import { AEditorCore } from 'antdv-next-tiptap/core'
import { boldPlugin, italicPlugin, linkPlugin } from 'antdv-next-tiptap/plugins'
```

`package.json` 里为每个子入口同时声明 `import` 与 `types`，`pnpm check:dist` 会校验它们指向的文件存在。

### 按需引入

```vue
<template>
  <AEditor v-model="content" :height="420" />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { AEditor } from 'antdv-next-tiptap'
import 'antdv-next-tiptap/index.css'

const content = ref('')
</script>
```

## API

### Props

| 参数              | 类型                                    | 默认值      | 说明                                                         |
| ----------------- | --------------------------------------- | ----------- | ------------------------------------------------------------ |
| `modelValue`      | `string`                                | `''`        | 编辑器内容，配合 `v-model` 使用                              |
| `height`          | `number \| 'auto'`                      | `300`       | 内容区高度；数字为固定高度，`'auto'` 为内容撑高（配 minHeight/maxHeight） |
| `minHeight`       | `number`                                | `undefined` | 内容区域最小高度（px）                                       |
| `maxHeight`       | `number`                                | `undefined` | 内容区域最大高度（px），超出后内容区滚动                      |
| `placeholder`     | `string`                                | `undefined` | 空内容占位提示；不传则不启用 Placeholder 扩展                |
| `autofocus`       | `boolean \| FocusPosition`             | `false`     | 挂载后自动聚焦，`true` 聚焦到文末，也可传 `'start'` / `'end'` 等 |
| `bubbleMenu`      | `boolean \| BubbleMenuItemName[]`       | `true`      | 是否显示选区浮动工具栏；传数组可自定义按钮项与顺序           |
| `headingLevels`   | `Array<1 \| 2 \| 3 \| 4 \| 5 \| 6>`     | `[1,2,3,4,5]` | 标题扩展启用的级别                                         |
| `fontFamilies`    | `FontOption[]`                          | `undefined` | 自定义字体下拉选项列表                                       |
| `fontSizes`       | `Array<string \| FontOption>`           | `undefined` | 自定义字号下拉选项列表                                       |
| `colorPresets`    | `string[] \| ColorPresetGroup[]`        | `undefined` | 自定义颜色选择器预设列表                                     |
| `imagePreview`    | `boolean`                               | `true`      | 是否允许双击图片预览大图                                     |
| `printPreserveColors` | `boolean`                           | `false`     | 打印时是否保留文字颜色与背景高亮                             |
| `stickyToolbar`   | `boolean \| number`                     | `false`     | 工具栏是否吸顶（传数字为顶部偏移 px）                        |
| `toolbarCollapse` | `boolean`                               | `false`     | 窄屏下是否自动将溢出工具栏项折叠进「更多」菜单               |
| `status`          | `'' \| 'error' \| 'warning'`            | `undefined` | 表单校验状态样式高亮（支持 Antdv Form 自动注入）             |
| `showOutline`     | `boolean`                               | `false`     | 是否在编辑器右侧展示标题大纲目录                             |
| `appWrapper`      | `boolean`                               | `true`      | 是否用 `a-app` 包一层；宿主已有 `a-app` 时传 `false` 避免嵌套 |
| `tooltipDelay`    | `number`                                | `0.5`       | 工具栏 / 浮层 tooltip 的进入延迟（秒）；传 `0` 表示立即显示（离开延迟固定 0.1s） |
| `theme`           | `'light' \| 'dark' \| 'auto'`          | `'auto'`    | 主题模式；`auto` 跟随 ConfigProvider（`darkAlgorithm`）并兼容 `html.dark` |
| `editable`        | `boolean`                               | `true`      | 是否允许编辑                                                 |
| `outputFormat`    | `'html' \| 'json'`                      | `'html'`    | `modelValue` 的输出格式                                      |
| `locale`          | `'zh-CN' \| 'en-US' \| LocaleOverride` | `'zh-CN'`   | 界面语言；对象形式可以只传部分 key，缺的用中文兜底（深合并） |
| `disabledPlugins` | `PluginName[]`                          | `[]`        | 需要禁用的插件名称列表                                       |
| `uploadImage`     | `UploadFn`                              | `undefined` | 自定义图片上传函数；未提供时图片以 base64 内嵌（上限 10MB）  |
| `uploadVideo`     | `UploadFn`                              | `undefined` | 自定义视频上传函数；未提供时只保留「插入视频地址」，无本地上传入口 |
| `maxImageSize`    | `number`                                | `10485760`（10MB） | 图片单文件体积上限（字节），超限 `a-message.error` 提示 |
| `maxVideoSize`    | `number`                                | `104857600`（100MB） | 视频单文件体积上限（字节），超限 `a-message.error` 提示 |
| `wordCount`       | `true \| number`                        | `undefined` | 字符计数；传入数字时同时限制最大字符数                       |
| `updateDebounce`  | `number`                                | `0`         | `v-model` / `change` 序列化防抖延迟（ms），失焦时自动 flush  |
| `plugins`         | `EditorPlugin[]`                        | `[]`        | 额外注入的插件（扩展 + 工具栏），追加到内置插件之后          |
| `extensions`      | `AnyExtension[]`                        | `[]`        | 额外注入的 Tiptap 扩展，只加能力不加工具栏按钮               |
| `toolbar`         | `ToolbarItem[] \| false`               | `undefined` | 传数组替换内置工具栏，传 `false` 隐藏工具栏                  |

```ts
type UploadFn = (
    file: File,
    onProgress: (percent: number) => void,
    signal?: AbortSignal
) => Promise<string>
```

以上 props 都支持运行时修改，无需重新挂载：

- `editable`、`uploadImage` / `uploadVideo`：直接生效（子组件通过 ref 读取）
- `disabledPlugins`、`wordCount`（数字上限）：会重建编辑器实例，内容不丢失
- `height`、`locale`、`outputFormat`：响应式更新

### Events

| 事件              | 回调参数                            | 说明                                                     |
| ----------------- | ----------------------------------- | -------------------------------------------------------- |
| `change`          | `(value: string, editor: Editor)`   | 内容更新时触发，第二参是 Tiptap 实例                     |
| `update`          | `(editor: Editor) => void`          | 内容更新时触发（与 `change` 同时，只是不序列化内容）     |
| `blur`            | `(value: string) => void`           | 编辑器失去焦点时触发                                     |
| `focus`           | `(editor: Editor) => void`          | 编辑器获得焦点时触发                                     |
| `create`          | `(editor: Editor) => void`          | 编辑器实例创建完成时触发                                 |
| `selectionUpdate` | `(editor: Editor) => void`          | 选区变化时触发                                           |
| `destroy`         | `(editor: Editor) => void`          | 编辑器销毁时触发（运行时改 `disabledPlugins` / `wordCount` 重建编辑器也会触发一次） |

```vue
<AEditor
  v-model="content"
  @create="onCreate"
  @change="(value, editor) => onChange(value, editor)"
  @selection-update="onSelectionUpdate"
  @destroy="onDestroy"
/>
```

### Slots

| 插槽         | 参数                                       | 说明               |
| ------------ | ------------------------------------------ | ------------------ |
| `word-count` | `{ count: number; words: number; limit: true \| number \| undefined; isOver: boolean }` | 自定义字符计数区域 |

```vue
<AEditor :word-count="500">
  <template #word-count="{ count, words, limit, isOver }">
    <span :class="{ danger: isOver }">{{ count }} / {{ limit }} · 词数 {{ words }}</span>
  </template>
</AEditor>
```

字数统计同时展示 `characters()` 与 `words()`，超限时计数区变红并在 `title` 里给出提示（容器带 `aria-live="polite"`）。

`wordCount` 传数字时是**硬上限**（不是允许超限后提示）：

- 单次输入超过上限的事务会被 Tiptap CharacterCount 直接拒绝（超出的字不会写进文档）
- 粘贴超长内容会被截断到上限内
- 初始 `modelValue` 超过上限时原样载入，计数区立即标红提示；之后的编辑仍受上限约束

### 实例方法

通过 `ref` 可以拿到组件实例、取值做表单校验，或者直接使用 Tiptap 的 Editor 实例：

| 名称           | 类型                                  | 说明                                          |
| -------------- | ------------------------------------- | --------------------------------------------- |
| `editor`       | `Editor \| undefined`                 | Tiptap Editor 实例，挂载完成前为 `undefined`  |
| `getHTML`      | `() => string`                        | 当前内容（HTML）                              |
| `getJSON`      | `() => JSONContent \| null`           | 当前内容（Tiptap JSON doc）                   |
| `getText`      | `() => string`                        | 当前内容（纯文本）                            |
| `isEmpty`      | `() => boolean`                       | 内容是否为空                                  |
| `focus`        | `(position?: FocusPosition) => void`  | 聚焦编辑器，可传入位置                       |
| `clearContent` | `(emitUpdate?: boolean) => void`      | 清空内容，默认触发一次 update（同步 v-model） |
| `getOutline`   | `() => OutlineItem[]`                 | 提取当前文档标题大纲（层级、文本、位置）      |

```vue
<template>
  <AEditor ref="editorRef" v-model="content" />
  <a-button :disabled="isEmpty" @click="handleSubmit">提交</a-button>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { AEditor, type AEditorExpose } from 'antdv-next-tiptap'

const content = ref('')
const editorRef = ref<AEditorExpose>()
const isEmpty = computed(() => editorRef.value?.isEmpty() ?? true)

const handleSubmit = async () => {
  await api.save(editorRef.value?.getJSON())
  editorRef.value?.clearContent()
}
</script>
```

`AEditorExpose`、`UploadFn` 等类型均从包入口导出。

## 插件配置

默认会启用全部内置插件。可以通过 `disabledPlugins` 禁用不需要的功能：

```vue
<AEditor :disabled-plugins="['image', 'video', 'table']" />
```

> 链接的颜色与下划线由内置样式表控制（`a { color: var(--ant-color-primary) }`），
> 不依赖 `underline` / `color` 扩展。禁用这两个插件后插入链接不会报错，也不会自动改写文字样式。
> 编辑器内 **Ctrl/Cmd + 单击** 链接会用新标签页打开（`noopener,noreferrer`），普通单击仍然只是放光标 / 选词。

可用插件名：

| 插件名           | 说明                 |
| ---------------- | -------------------- |
| `undoRedo`       | 撤销 / 重做          |
| `heading`        | 标题级别             |
| `bold`           | 加粗                 |
| `italic`         | 斜体                 |
| `underline`      | 下划线               |
| `strike`         | 删除线               |
| `superscript`    | 上标                 |
| `subscript`      | 下标                 |
| `code`           | 行内代码             |
| `codeBlock`      | 代码块，支持语法高亮 |
| `blockquote`     | 引用块               |
| `bulletList`     | 无序列表             |
| `orderedList`    | 有序列表             |
| `taskList`       | 任务清单             |
| `list`           | 列表工具入口         |
| `textAlign`      | 文本对齐             |
| `indent`         | 缩进 / 减少缩进      |
| `horizontalRule` | 分割线               |
| `clearFormat`    | 清除格式             |
| `color`          | 文字颜色             |
| `highlight`      | 文字高亮             |
| `link`           | 超链接               |
| `image`          | 图片插入与上传       |
| `imageUpload`    | 图片上传占位节点（`image` 的子扩展；单独禁用后本地上传与粘贴/拖拽插图入口消失） |
| `video`          | 视频嵌入与上传       |
| `videoUpload`    | 视频上传占位节点（`video` 的子扩展；单独禁用后本地上传入口消失） |
| `table`          | 表格                 |
| `fontFamily`     | 字体                 |
| `fontSize`       | 字号                 |
| `searchAndReplace` | 查找替换（`Ctrl/Cmd+F` 打开面板，支持上一个/下一个/替换/全部替换） |
| `blockHandle`    | 块级拖动把手（重排顶层块） |
| `print`          | 打印（复用宿主样式 + `@media print`，打印结束后自动清理临时节点） |
| `fullscreen`     | 全屏模式             |

## 主题与样式定制

`theme` 默认 `'auto'`：优先跟随 antdv-next `ConfigProvider` 的 theme（`darkAlgorithm` 判定为深色），
同时兼容旧的 `<html class="dark">`；也可以传 `'light'` / `'dark'` 强制。

```vue
<AEditor v-model="content" theme="auto" />
```

编辑区颜色与代码高亮主题都抽成了 `--tiptap-*` 变量（定义在 `.editor` 上，可在宿主更高层覆盖）：

| 变量 | 说明 |
| --- | --- |
| `--tiptap-bg` / `--tiptap-text` / `--tiptap-text-secondary` | 编辑区背景、正文、次要文字 |
| `--tiptap-border` | 工具栏 / 表格 / 引用块等边框 |
| `--tiptap-code-bg` | 代码块背景 |
| `--tiptap-link` / `--tiptap-error` | 链接、超限文字颜色 |
| `--tiptap-sb-thumb` / `--tiptap-sb-thumb-active` | 滚动条滑块 / hover 颜色 |
| `--tiptap-highlight-theme` / `--tiptap-highlight-theme-dark` | 代码高亮主题（见下） |

```css
/* 在宿主里覆盖：可以挂在 .antdv-tiptap 上，也可以挂在更外层的容器上 */
.antdv-tiptap-wrapper {
  --tiptap-bg: #fafafa;
  --tiptap-border: #e5e5e5;
  --tiptap-link: #0958d9;
}
```

代码高亮主题默认用随包内置的 `github` / `github-dark`（不会额外增大体积），
其它主题直接给完整 CSS URL 即可（由宿主自己加载）：

```css
.antdv-tiptap {
  --tiptap-highlight-theme: github;
  --tiptap-highlight-theme-dark: https://cdn.example.com/highlight/monokai.css;
}
```

> 根节点同时保留 `.editor` 类名作为兼容别名（旧代码里针对 `.editor` 的样式仍然生效），
> 新代码请使用 `.antdv-tiptap`。

同一个页面只会插入一个 highlight.js `<link>`，所有编辑器实例共享，最后一个实例卸载时清理。

## 查找替换

内置 `searchAndReplace` 插件（默认启用）：

- 工具栏放大镜按钮，或 `Ctrl / Cmd + F` 打开查找面板
- 输入关键词即时高亮，不区分大小写；`上一个` / `下一个` 循环跳转（也会同步选中匹配文本）
- 支持`替换`当前匹配与`全部替换`
- 匹配高亮样式：`.search-match`（普通）/ `.search-match-current`（当前），可用 CSS 覆盖

不需要时按插件名禁用：

```vue
<AEditor v-model="content" :disabled-plugins="['searchAndReplace']" />
```

## 自定义扩展与工具栏

`plugins` 用于「扩展 + 工具栏」一起注入，`extensions` 只加能力不加按钮，`toolbar` 可以整块替换或隐藏内置工具栏。

```vue
<template>
  <AEditor v-model="content" :plugins="[mentionPlugin]" :extensions="[Placeholder.configure({ placeholder: '说点什么…' })]" />
</template>

<script setup lang="ts">
import Mention from '@tiptap/extension-mention'
import Placeholder from '@tiptap/extension-placeholder'
import { h } from 'vue'
import { AEditor, type EditorPlugin } from 'antdv-next-tiptap'
import MentionSuggestion from './MentionSuggestion.vue'

const mentionPlugin: EditorPlugin = {
  extensions: [Mention.configure({ suggestion: { items: () => ['Ada', 'Linus'] } })],
  toolbar: [
    { divider: true },
    {
      type: 'component',
      render: (editor) => h('button', { onClick: () => editor.chain().focus().insertContent('@').run() }, '@')
    }
  ]
}
</script>
```

只保留自定义工具条：

```vue
<AEditor v-model="content" :toolbar="[{ type: 'component', render: (editor) => h(MyToolbar, { editor }) }]" />
```

隐藏工具栏：

```vue
<AEditor v-model="content" :toolbar="false" />
```

> `plugins` 里的插件也会受 `disabledPlugins` 约束（按 `EditorPlugin.name` 过滤）。

## 国际化

编辑器内置中文（`zh-CN`）和英文（`en-US`）两套语言，通过 `locale` prop 控制。

### 静态语言

```vue
<!-- 英文界面 -->
<AEditor v-model="content" locale="en-US" />
```

### 运行时切换

将 `locale` 绑定到响应式变量，切换时编辑器界面即刻更新，无需重新挂载：

```vue
<template>
  <a-segmented
    v-model:value="locale"
    :options="[
      { label: '中文', value: 'zh-CN' },
      { label: 'English', value: 'en-US' }
    ]"
  />
  <AEditor v-model="content" :locale="locale" />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const content = ref('')
const locale = ref<'zh-CN' | 'en-US'>('zh-CN')
</script>
```

### 自定义语言包

传入对象时只需要写要覆盖的 key，其余用内置中文兜底（深合并，不用再手动 `...zhCN`）：

```vue
<template>
  <AEditor v-model="content" :locale="myLocale" />
</template>

<script setup lang="ts">
import type { LocaleOverride } from 'antdv-next-tiptap'

// 只覆盖需要的文案，其它走中文默认值
const myLocale: LocaleOverride = {
  bold: '粗体',
  italic: '斜体'
}
</script>
```

类型 `LocaleOverride` / `LocaleMessages`（完整语言包）都从包入口导出。
需要完全替换时传完整的 `LocaleMessages` 对象即可。

## 常用示例

### 占位提示与自动聚焦

```vue
<AEditor v-model="content" placeholder="请输入内容…" :autofocus="true" />
```

### 高度控制

```vue
<!-- 固定 420px，最大 600px（超出滚动），最小 200px -->
<AEditor v-model="content" :height="420" :min-height="200" :max-height="600" />

<!-- 内容撑高：不再写死高度，超过 600px 后滚动 -->
<AEditor v-model="content" height="auto" :min-height="120" :max-height="600" />
```

### 提示气泡延迟

工具栏按钮的 tooltip 默认延迟 0.5s 出现（离开 0.1s），宿主可以统一调整：

```vue
<!-- 更跟手：0.2s -->
<AEditor v-model="content" :tooltip-delay="0.2" />

<!-- 立即显示（antdv-next 的 mouseEnterDelay=0 语义） -->
<AEditor v-model="content" :tooltip-delay="0" />
```

### 隐藏浮动工具栏

```vue
<AEditor v-model="content" :bubble-menu="false" />
```

### 代码块语法高亮

代码块默认只注册常用语言（`javascript` / `typescript` / `html`（xml 别名）/ `css` / `json` / `bash` /
`markdown` / `shell`），而不是 lowlight 的全量 `common`，避免把用不到的语言打进包里。
需要额外语言时用入口导出的 `registerLanguage` 注册：

```ts
import python from 'highlight.js/lib/languages/python'
import { registerLanguage } from 'antdv-next-tiptap'

// 只需注册一次（全局生效），之后代码块里写 ```python 即可高亮
registerLanguage('python', python)
```

`lowlight` 实例本身也从入口导出，可用于自定义渲染或查询已注册语言。

### JSON 输出

```vue
<AEditor v-model="content" output-format="json" />
```

### 只读模式

```vue
<AEditor v-model="content" :editable="false" />
```

### 图片上传

未传入 `uploadImage` 时，本地图片会转成 base64 直接内嵌（单个文件上限 10MB）；
传入后走自定义上传。

工具栏「插入图片地址」弹窗里填写的宽 / 高会写进 `image` 节点的 `width` / `height` 属性，导出 HTML 时保留。

粘贴或拖拽图片文件进编辑器时，和工具栏本地上传一样先插入一个上传占位节点，再在上传过程里显示进度条，
成功后替换成真实图片；失败会弹出 `a-message.error` 提示，占位节点保留可重试（错误同时打印到 console，不会静默吞掉）。

```vue
<template>
  <AEditor v-model="content" :upload-image="uploadImage" />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const content = ref('')

const uploadImage = async (file: File, onProgress: (percent: number) => void) => {
  onProgress(20)
  const url = await uploadToOSS(file)
  onProgress(100)
  return url
}
</script>
```

### 视频上传

传入 `uploadVideo` 后，视频菜单才会出现「本地上传」入口；单个文件上限 100MB。未传入时菜单里只有「插入视频地址」。

```vue
<template>
  <AEditor v-model="content" :upload-video="uploadVideo" />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const content = ref('')

const uploadVideo = async (file: File, onProgress: (percent: number) => void) => {
  onProgress(20)
  const url = await uploadToOSS(file)
  onProgress(100)
  return url
}
</script>
```

## 无障碍

- 工具栏容器：`role="toolbar"` + `aria-label`（文案来自 locale 的 `editorToolbar`）
- 工具栏按钮：真实 `<button type="button">`，带 `aria-label`；开关型按钮带 `aria-pressed`，
  不可用时同时有 `aria-disabled` 与原生 `disabled`
- 下拉 / 弹层：`aria-haspopup="menu"` + `aria-expanded` 跟随展开状态
- 键盘：所有按钮 Tab 可达，`Enter` / `Space` 触发；图片/视频浮层与表格工具栏按钮同样支持
- 弹窗：打开后焦点移到第一个输入框，`Esc` 关闭，关闭后焦点回到触发按钮
- 字数统计容器带 `aria-live="polite"`，超限会播报；正文对比度按 WCAG AA 调整（次要文字用 `--ant-color-text-secondary`）

## 移动端

- 工具栏按钮点击热区统一为 40px，方便触摸操作
- 图片 / 视频的编辑、删除面板都用 `click` 触发（不再依赖 hover）
- 全屏仍依赖 `element.requestFullscreen()`，iOS Safari 不支持元素全屏，属于平台限制

## SSR / Nuxt

组件已做 SSR 安全处理，服务端渲染不会因为 `document` 未定义而报错：

- `useHighlighter` 的所有 DOM 访问都移到了 `onMounted`，并显式判断 `typeof document`
- `useEditor` 传入 `immediatelyRender: false`，编辑器实例在客户端挂载后才创建
- 服务端只输出编辑器容器，客户端 hydrate 后正常渲染内容

编辑器本身依赖 DOM，在 Nuxt 里建议放进客户端组件：

```vue
<template>
  <ClientOnly>
    <AEditor v-model="content" />
  </ClientOnly>
</template>
```

## 本地开发

```bash
pnpm install
pnpm dev
```

构建组件库：

```bash
pnpm build:lib
```

构建演示站点（GitHub Pages 用的就是这条）：

```bash
pnpm build
```

类型检查 / 静态检查 / 格式化：

```bash
pnpm type-check   # vue-tsc --build
pnpm lint         # oxlint .（只检查；自动修复用 pnpm lint:fix）
pnpm format       # oxfmt src/ smoke/ smoke.html
pnpm format:check # 只检查格式（CI 用）
```

依赖安全审计：

```bash
pnpm audit        # 传递依赖的安全修复通过 pnpm-workspace.yaml 的 overrides 固定
```

### 环境要求

| 要求       | 说明                                                                                                        |
| ---------- | ----------------------------------------------------------------------------------------------------------- |
| Node       | 开发 / 测试建议 Node >= 24.15.0（jsdom 31 的 engines 是 `^22.22.2 || ^24.15.0 || >=26`；`engines` 字段面向使用者，未跟着抬） |
| pnpm       | 10.12.1（见 `packageManager`），overrides 等设置写在 `pnpm-workspace.yaml`                                  |
| TypeScript | 6.x：`vue-tsc` / Volar 目前只能用 TS 6 的编译器 API，TS 7 没有提供该 API，所以 devDependency 暂不升 7       |

### 浏览器冒烟测试

`smoke/run.mjs` 用真实浏览器逐项验证编辑器核心功能（工具栏、下拉、弹窗、颜色选择器、
图片/视频上传、表格、只读、暗色、i18n 等 28 项），默认使用本机已安装的 Google Chrome：

```bash
pnpm dev --port 5173
# 另开一个目录装 playwright-core（不写进本仓库依赖）
mkdir -p /tmp/smoke-deps && cd /tmp/smoke-deps && npm i playwright-core
SMOKE_BASE=http://localhost:5173/antdv-next-tiptap/smoke.html \
  node <repo>/smoke/run.mjs
```

## 相关链接

| 名称       | 地址                                                    |
| ---------- | ------------------------------------------------------- |
| Tiptap     | https://github.com/ueberdosis/tiptap                    |
| Antdv Next | https://github.com/antdv-next/antdv-next                |
| Issues     | https://github.com/pengyinghao/antdv-next-tiptap/issues |

## 致谢

本项目受 [element-tiptap](https://github.com/Leecason/element-tiptap) 启发，感谢 Tiptap、Antdv Next 以及相关开源生态。

## License

[MIT](./LICENSE)
