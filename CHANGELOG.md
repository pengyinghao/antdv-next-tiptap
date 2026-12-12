# Changelog

1.0.x 部分按 commit 历史整理；之后的版本由 [changesets](https://github.com/changesets/changesets)
（`pnpm changeset` → `pnpm changeset:version`）生成，版本号对应 npm 上的 `antdv-next-tiptap`。

> 发布说明：打 tag 前先跑 `pnpm changeset:version`（会更新本文件与 `package.json` 的 `version`），
> 再打 `vX.Y.Z` 并推送。**tag 必须与 `package.json` 的 `version` 完全一致**，否则 `publish.yml` 会直接失败。
## 1.1.0

### 必读：四个破坏性 / 行为变更

1. **antdv-next peer 从 `^1.3.3` 升到 `^1.8.5`**：下游项目必须跟着升级 antdv-next，
   否则主题 token、组件 API 与新样式变量可能对不上（tiptap 全家桶同步到 `^3.35.2`）。
2. **全局类名收进 `.antdv-tiptap` 命名空间**：根节点与主要区域现在使用
   `.antdv-tiptap` / `.antdv-tiptap-toolbar` / `-content` / `-word-count`，
   旧的 `.editor` / `.editor-*` 保留为兼容别名；自定义样式请逐步迁移到新类名。
3. **`wordCount` 传数字是硬上限**：超出上限的输入会被拒绝、粘贴会被截断，
   初始内容超过上限会原样载入并在计数区标红提示；不再只是"允许超限后提示"。
4. **`change` 事件新增第二个参数 `editor`**：`(value: string, editor: Editor)`，
   原有只监听第一个参数的代码不受影响。

> 另外：本版起所有 `@tiptap/*` 从 `peerDependencies` 移到 **`dependencies`**（peer 只剩 `vue` 与 `antdv-next`），
> 安装 `antdv-next-tiptap` 时会自动装上，不需要逐个安装 tiptap。若宿主自己也直接用 tiptap，
> 请把 `@tiptap/*` 区间对齐 `^3.35.2`，否则可能装出两份 `@tiptap/core`。

### Added

- **对外 API**：`AEditor` 暴露 `editor` / `getHTML` / `getJSON` / `getText` / `isEmpty` / `focus` / `clearContent`，
  类型 `AEditorExpose`、`UploadFn` 从包入口导出
- **事件**：新增 `create` / `update` / `selectionUpdate` / `focus` / `destroy`；`change` 增加第二个参数 `editor`
- **Props**：`placeholder`、`autofocus`、`minHeight`、`maxHeight`、`bubbleMenu`、`theme`、
  `plugins`、`extensions`、`toolbar`
- **查找替换**：内置 `searchAndReplace` 插件，工具栏面板 + `Ctrl/Cmd+F`，支持上一个/下一个/替换/全部替换，可禁用
- **字数统计**：同时展示 `characters()` 与 `words()`，超限变红 + `title` 提示 + `aria-live`；
  `word-count` 插槽参数扩展为 `{ count, words, limit, isOver }`
- **主题**：`theme` prop（`light` / `dark` / `auto`），`--tiptap-*` CSS 变量（背景、文字、边框、代码块、滚动条、highlight 主题）
- **打印**：`editor.commands.print()`，基于隐藏打印容器 + `@media print`，打印后自动清理
- **无障碍**：工具栏 `role="toolbar"` + `aria-label`，按钮改为真实 `<button>` 并带
  `aria-label` / `aria-pressed` / `aria-disabled` / `aria-haspopup` / `aria-expanded`，
  Tab / Enter / Space 可用；弹窗打开聚焦首个输入框、Esc 关闭、关闭归还焦点
- **工程**：vitest 测试基建（jsdom + setup）、PR 级 `ci.yml`、`format:check`、
  `tsconfig` 排除测试目录、`AGENTS.md` / `CONTRIBUTING.md` / `docs/PROPOSALS.md`
- **上传上限可配置**：`maxImageSize` / `maxVideoSize`（字节，默认 10MB / 100MB），超限统一 `a-message.error`
- **高度自适应**：`height` 支持 `'auto'`，与 `minHeight` / `maxHeight` 滚动共存
- **可访问外壳**：`appWrapper`（默认 true），宿主已有 `a-app` 时传 false 避免嵌套
- **国际化**：`locale` 类型放宽为 `LocaleOverride`，对象形式可只覆盖部分 key（与中文深合并）

### Changed

- 上传逻辑收敛到 `useUpload`（校验/进度/失败提示一份实现）；图片 / 视频上传体积上限走 props
- `disabledPlugins` 现在可以真正禁用 `imageUpload` / `videoUpload` 子扩展
- 撤销 / 重做按钮补禁用态；工具栏自动清理孤立 / 连续分隔线；`Ctrl/Cmd+单击` 打开链接、链接弹窗可关闭
- 打印、`modelValue` 回流比较、外部 `setContent` 后的字数同步等性能/正确性问题
- 构建：demo 输出 `dist-demo`、库输出 `dist`；`dist/types` 拍平 `tiptap/src`；
  默认不发布 sourcemap（`SOURCEMAP=1` 可开）；`package.json` 加 `sideEffects: ["**/*.css"]`
- 构建产物体积守门（`pnpm check:dist`，进 CI）；引入 changesets 管理版本与 CHANGELOG
- 根节点类名收进 `.antdv-tiptap` 命名空间（`.antdv-tiptap-toolbar` / `-content` / `-word-count` 等），
  `.editor` / `.editor-*` 保留一层兼容别名；旧样式无需改，新样式建议用 `.antdv-tiptap`
- `disabledPlugins`、`wordCount`（数字上限）、`uploadImage` / `uploadVideo`、`editable`、`locale` 等 props 支持运行时修改
  （扩展或上限变化会重建编辑器，内容保留）
- 视频未传 `uploadVideo` 时不再展示「本地上传」入口，也不再回退到 base64；本地上传单文件上限 100MB
- 图片：URL 插入时写入 `width` / `height`；粘贴/拖拽改为占位节点 + 上传进度，失败有 `a-message.error` 提示；
  未传 `uploadImage` 时 base64 内嵌上限 10MB
- 表格：合并/拆分单元格换专用图标；多选单元格遮罩改为半透明
- 视频编辑面板由 hover 改为 click；工具栏点击热区统一 40px
- 链接插入不再隐式调用 `setUnderline` / `setColor`，样式交给 CSS
- 默认主题跟随 antdv-next `ConfigProvider`（`darkAlgorithm`），保留 `html.dark` 兼容
- `pnpm lint` 改为只检查（`lint:fix` 自动修复），移除不可用的 eslint 分支

### Fixed

- SSR：`useHighlight` 的 `document` 访问移入 `onMounted`，`useEditor` 显式 `immediatelyRender: false`
- 视频本地上传后不替换节点（`schema.nodes['video']` → `nativeVideo`）
- 运行时修改 `wordCount` / `toolbar` 时被 Vue Boolean 强制转换，导致字数统计常驻、工具栏消失
- 每个编辑器实例各插一个 highlight `<link>` 且不清理（改为单例 + 引用计数）
- 粘贴/拖拽插图丢失进度、失败无提示且吞异常
- 打印实现重写：去掉 `document.write`、全站样式抓取、固定 500/800ms 延时与固定 iframe id，
  改为「隐藏打印容器 + `@media print`」并在 `afterprint` 后清理

## 1.0.5

- 修复打包问题（lib 构建产物与类型输出）

## 1.0.4

- 新增图片 / 视频上传（点击 + 拖拽）
- 组件重命名为 `AEditor`，补齐类型导出
- 图标从 iconify 换成本地 Remix SVG
- 升级 antdv-next / tiptap 依赖

## 1.0.3

- 修复字号扩展导入（改用 `@tiptap/extension-text-style`）

## 1.0.2

- 重构打印功能
- 更新 README

## 1.0.1

- 修复 CSS 导出错误
