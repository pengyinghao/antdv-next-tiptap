# antdv-next-tiptap 功能体检报告

- 仓库：`antdv-next-tiptap`（v1.0.5），分支 `pengyinghao/feature-audit`
- 方式：只读审查 + 在 `/tmp` 副本里跑构建/类型检查/lint（未改动仓库代码）
- 已读：`README.md`、`package.json`、`src/components/**`、`src/composables/**`、`src/locales/**`、`vite.lib.config.ts`、`vite.config.ts`、`uno.config.ts`、`*.json`、`.github/workflows/*`
- 注意：仓库里**没有** `AGENTS.md`（也没有 CONTRIBUTING / CHANGELOG / docs 目录）
- 实测结论：`vue-tsc --build` 通过；`oxlint` 通过；`vite build --config vite.lib.config.ts` 通过，产物 `dist/index.mjs` 305.6 kB（gzip 86.35 kB）+ `dist/index.css` 24.67 kB；`pnpm lint` 会在 `lint:eslint` 一步失败（见 C-03）

---

## 一、最值得先做的三条

1. **补上"对外 API 出口"：`defineExpose` + 事件补全**（P0-01 / P1-04）
   `tiptap.vue` 全文没有 `defineExpose`，只 emit `change`/`blur`。使用者只能靠 `v-model` 读写内容，无法 `focus()`、`insertContent()`、`isEmpty()`、`getText()` 做表单校验，也没法拿到 `Editor` 实例接自己的扩展。
   做法：`defineExpose({ editor, getHTML, getJSON, getText, isEmpty, focus, clear })`，并把 `focus / create / update / selectionUpdate / destroy` 事件透出。工作量小，收益最大。

2. **修 props 的响应式边界与"禁用插件后命令缺失"的崩溃**（P0-02 / P0-03）
   `activePlugins / extensions / toolbarItems / wordCountLimit` 以及 `provide(uploadImage|uploadVideo)` 都只在 setup 算一次，运行时改 `disabledPlugins`、`wordCount`、`uploadImage` 全部无效；同时 `linkButton.vue:40-43` 里硬编码 `setUnderline()` + `setColor()`，一旦按 README 示例禁用 `underline` 或 `color`，点链接按钮就会命中不存在的命令。这两条都直接影响"能不能用"，且都在一个文件里能改完。

3. **把安装依赖和文档对齐**（P0-05）
   `package.json` 声明了 **37 个 peerDependencies**（其中 35 个是 tiptap 包），但 `README.md:45,51` 的安装命令只列了 6 个；同时 `README.md:116` 和 `tiptapProps.ts:56` 都写"未提供 `uploadVideo` 时无本地上传入口"，而 `videoButton.vue:41` 始终给出"本地上传"入口、`videoUploadView.vue:88+` 会走 FileReader 把视频转 base64 塞进 `modelValue`。新用户第 10 分钟就会撞上这两处。

---

## 二、P0：影响可用性 / 正确性

| 编号 | 问题 | 现状证据 | 建议 | 工作量 |
| --- | --- | --- | --- | --- |
| P0-01 | 没有暴露 Editor 实例或任何命令式 API，无法 focus/insert/clear/取值做校验 | `src/components/tiptap/src/tiptap.vue` 全文无 `defineExpose`（`grep -rn defineExpose src` 无命中）；`README.md:105-134` Props/Events/Slots 也没有相关条目 | `defineExpose({ editor, getHTML, getJSON, getText, isEmpty, focus, clearContent })`；文档补一节 | 小 |
| P0-02 | 所有"配置类"计算只在 setup 求值一次，props 实际不可响应 | `tiptap.vue:53-55`（`provide` 快照）、`:57-59`（`activePlugins` 非 computed）、`:79-87`（`wordCountLimit`/`extensions`/`toolbarItems` 均常量） | 改为 `computed`；`extensions` 变化时用 `editor.setOptions()` 或提示需重挂载；`provide` 改传 `toRef(props,'uploadImage')` | 中 |
| P0-03 | 禁用 `color`/`underline` 插件后，链接按钮会调用不存在的命令 | `linkButton.vue:40-43` 无条件 `.setUnderline().setColor('var(--ant-color-primary)')`；而 `README.md:146-150` 明确允许 `disabledPlugins` | 去掉隐式样式，或先 `editor.can().setColor()` 判空；链接样式应交给 CSS（`tiptap.scss:150-153` 已有 `a { color: primary }`） | 小 |
| P0-04 | 视频"本地上传"实际上是无大小限制的 base64 内嵌，与文档矛盾，会把 `modelValue` 撑到几十 MB | `videoButton.vue:41` 恒有入口；`videoUploadView.vue:88-102` 无 `uploadVideo` 时 FileReader→base64；`README.md:116`、`tiptapProps.ts:56` 声明"无本地上传入口" | 未传 `uploadVideo` 时隐藏入口（或禁用并提示），并加体积上限；文档同步 | 小 |
| P0-05 | 安装文档与 peer 声明不一致，按文档装会缺 29 个 `@tiptap/*` 包 | `package.json:29-67`（37 个 peer，35 个是 tiptap 包）对比 `README.md:45,51`（只 6 个）；`src` 实际 import 了 30 个 tiptap 包 | README 改成 `pnpm add antdv-next-tiptap antdv-next vue @tiptap/core @tiptap/vue-3 @tiptap/pm @tiptap/extensions '@tiptap/extension-*'...`，或把内部扩展改回 `dependencies` 级别说明 | 小 |
| P0-06 | 粘贴/拖拽插图丢失上传进度，上传失败无任何反馈，且不回滚 | `tiptap.vue:104` `props.uploadImage(file, () => {})`（进度被丢弃）、`.then(doInsert)` 无 `.catch`；`:93-110` 整段无 loading/错误态 | 复用 `imageUploadView.vue` 的节点方案（插占位节点 → 上传 → 替换），或至少 `.catch` 后 `a-message.error` | 中 |
| P0-07 | SSR / Nuxt 下会直接崩：setup 阶段访问 `document`，且 `useEditor` 未关 `immediatelyRender` | `useHighlight.ts:7,17`（`document.documentElement` 在 setup 同步执行）；`tiptap.vue:38` 无条件调用；`tiptap.vue:112-158` 未传 `immediatelyRender: false` | `useHighlighter` 里判 `typeof document === 'undefined'` 并挪到 `onMounted`；`useEditor({ immediatelyRender: false })`；README 标 SSR 支持状态 | 小 |

---

## 三、P1：明显体验缺口

| 编号 | 问题 | 现状证据 | 建议 | 工作量 |
| --- | --- | --- | --- | --- |
| P1-01 | 没有查找替换 | 全仓库无 `search`/`replace`/`find` 相关实现（`grep -rin "search\|replace" src` 仅命中字符串 replace）；`README.md:152-181` 插件表无此项 | 加 `@tiptap/extension-search-and-replace`，工具栏 + `Ctrl+F` | 中 |
| P1-02 | 无法注入自定义扩展 / 自定义工具栏 | `tiptap/index.ts:4` 导出了 `EditorPlugin`、`ToolbarItem` 类型，但 `tiptapProps.ts:38-80` 的 `EditorProps` 里**没有** `plugins`/`extensions`/`toolbar` 字段 → 类型是悬空的 | 加 `plugins?: EditorPlugin[]`、`toolbar?: ToolbarItem[] \| false`、`extensions?: AnyExtension[]`，与 `disabledPlugins` 合并 | 中 |
| P1-03 | 缺常用 props：`placeholder`、`autofocus`、`maxHeight/autoHeight`、`enterKey`、`bubbleMenu` 开关、`characterCount` 细节 | `tiptapProps.ts:38-80` 只有 8 个 prop；`tiptap.vue:190` 只有固定 `height` | 至少补 `placeholder`、`autofocus`、`minHeight/maxHeight`、`bubbleMenu?: boolean` | 中 |
| P1-04 | 事件 API 只有 2 个 | `tiptap.vue:22-25`（仅 `change`、`blur`），`README.md:123-128` 同样只有两条 | 补 `focus`、`create/ready`、`update`、`selectionUpdate`、`destroy`；`change` 补第二参 `editor` | 小 |
| P1-05 | 字数统计只有 characters，无 words、无超限反馈 | `tiptap.vue:84,144-153` 只读 `storage.characterCount.characters()`；超限由扩展静默截断，`tiptap.vue:192-201` 无超限样式 | 显示 `words()` 与 `characters()`；超限加 `danger` 色 + `tip` | 小 |
| P1-06 | "插入图片 URL"路径丢掉宽高（弹窗收集了但没用） | `imageModal.vue:33-42` 收集 `width/height`；`imageButton.vue:21-28` 只 `setImage({ src, alt })` | 把 width/height 一起写入 `attrs` | 小 |
| P1-07 | 表格"合并/拆分单元格"用了全屏图标 | `tableToolbar.vue:65-74`（`FullScreenExitLineIcon`/`FullScreenLineIcon` 用作 merge/split） | 换 `ri--merge-cells-*` 图标；顺手删掉重复文件 `src/assets/icons/ri--fullscreen-exit-line copy.svg` | 小 |
| P1-08 | 表格多选遮罩完全不透明，选中时单元格内容被盖住 | `tiptap.scss:215-217`（`.selectedCell::after` 用 `bg-ant-primary`，无透明度）；构建产物里为 `background-color:var(--ant-color-primary)` | 改 `color-mix(in srgb, var(--ant-color-primary) 12%, transparent)` 之类 | 小 |
| P1-09 | 暗色主题只认 `html.dark` 类，与 antdv-next 的 `ConfigProvider` 暗色算法不对齐；代码高亮主题写死两套 | `tiptap.scss:1-4`、`useHighlight.ts:6-15`（只 `github`/`github-dark`）、`App.vue:72-74`（demo 手动切 class） | 抽 `--tiptap-*` 变量，支持 `theme?: 'light'\|'dark'\|'auto'` 或读 `ConfigProvider`；高亮主题可配 | 中 |
| P1-10 | 每个编辑器实例都往 `<head>` 插一个 `<link>` 且卸载不清理 | `useHighlight.ts:3-24`（`link` 是闭包变量，`onUnmounted` 只 `observer.disconnect()`） | 模块级单例 + 引用计数；或把主题 CSS 收进 `index.css` | 小 |
| P1-11 | 无障碍基本为零：工具栏全是 `div@click`，无 `role/aria/tabindex`，键盘不可达 | `toolbarItem.vue:43-48`、`linkButton.vue:60`、`tableButton.vue:67`、`imageView.vue:70-96`、`videoView.vue:67-72`、`colorButton.vue:99-107`；`grep -rn "aria-" src/components` 无命中 | 换 `a-button`/`<button type="button">`，加 `aria-label`/`aria-pressed`、`role="toolbar"`、`Tab` 焦点环 | 大 |
| P1-12 | 移动端：视频编辑面板用 `hover` 触发，触摸设备无法编辑；点击热区 32px | `videoView.vue:63` `a-popover trigger="hover"`；各 `toolbar-btn` 32px（`toolbarItem.vue:53`） | 改 `trigger="click"`；热区 ≥40px；补一次移动端手测 | 小 |
| P1-13 | 零测试：`@vue/test-utils`+`jsdom` 装了但没有任何用例，也没有 `test` script | `package.json:11-22` 无 `test`；`find . -name "*.spec.*" -o -name "*.test.*"` 为空；`node_modules` 里有 `@vue/test-utils`、`jsdom` | 引 `vitest` + `happy-dom`，先覆盖 `tiptap.vue` 的 v-model/事件/`disabledPlugins`、`linkButton`、`imageModal` | 中 |
| P1-14 | `pnpm lint` 必然失败：`lint:eslint` 有脚本，但既没装 eslint 也没 eslint 配置 | `package.json:19`；`pnpm-lock.yaml`/`node_modules` 无 eslint；仓库根无 `eslint.config.*`；`.vscode/extensions.json` 还在推荐 eslint 插件 | 删掉 `lint:eslint`（oxlint 够用）或补齐 `eslint` + flat config | 小 |
| P1-15 | 没有 PR 级 CI：只有 tag 发布和 main 部署，改动无人守门 | `.github/workflows/` 只有 `publish.yml`（on: tags）、`deploy.yml`（on: main） | 加 `ci.yml`：`type-check` + `oxlint` + `format --check` + `build:lib` + vitest | 小 |
| P1-16 | 没有 `AGENTS.md`/`CONTRIBUTING`/`CHANGELOG`/文档站；demo 是单页 `App.vue`，README 无截图/在线示例分节 | `find . -maxdepth 2 -name "AGENTS.md\|CONTRIBUTING*\|CHANGELOG*"` 空；`src/App.vue` 一个文件承载所有演示；`README.md` 无图片 | 拆 docs（`/docs` 或 vitepress），每个插件一页示例；加 `AGENTS.md` 约束 | 大 |

---

## 四、P2：加分项 / 缺失能力

| 编号 | 问题 | 现状证据 | 建议 | 工作量 |
| --- | --- | --- | --- | --- |
| P2-01 | 缺"块级拖动把手"（BlockHandle）、目录/大纲、协同（Yjs）、历史版本、批注、AI、mention、Typograhy、上下标、缩进、RTL | `grep -rin "collaborat\|yjs\|history\|outline\|mention\|typography\|superscript\|subscript\|indent" src` 无命中；`extensions/index.tsx:47-107` 的 24 个插件即全部能力 | 按需求排期；块拖动和目录最常被要 | 大 |
| P2-02 | 图片默认 `allowBase64: true` 且无大小/像素上限，`modelValue` 可能被 base64 撑爆 | `image.tsx:53`；`tiptap.vue:106` 直接 `readAsDataURL` | 加 `maxFileSize`、压缩、或默认关闭 base64 并在文档提示 | 中 |
| P2-03 | `disabledPlugins` 里 `imageUpload`/`videoUpload` 两个名字实际无效 | `tiptapProps.ts:24,26` 声明了这两个名字；`tiptap.vue:57-59` 只过滤 `defaultPlugins` 顶层项，而这两个是 `image.tsx:53`/`video.tsx:9` 内嵌的子扩展 | 删掉这两个名字，或改成过滤子扩展 | 小 |
| P2-04 | 文档插件表比类型少 2 项 | `README.md:152-181` 无 `imageUpload`/`videoUpload`，`tiptapProps.ts:24,26` 有 | 同步 | 小 |
| P2-05 | 禁用某插件后工具栏会留孤立的竖分隔线 | 多条插件 toolbar 以 `{ divider: true }` 开头（`image.tsx:55`、`undoRedo.ts:16`、`color.tsx:18`、`blockquote.ts:14`、`clearFormat.ts:14`、`print.ts:539`），`tiptap.vue:182-185` 直接渲染不去重 | 渲染前做 divider 合并/去首尾 | 小 |
| P2-06 | 撤销/重做按钮没有禁用态 | `undoRedo.ts:16-26` 无 `isDisabled`（对比 `tableToolbar.vue:27` 有 `can()`） | 补 `isDisabled: (e) => !e.can().undo()` | 小 |
| P2-07 | 链接在编辑器内不可点开，编辑弹窗 `closable=false` | `link.tsx:13` `openOnClick: false` 且无 `Mod+Click` 处理；`linkButton.vue:69` | 加 `Mod+Click` 打开；弹窗允许关闭 | 小 |
| P2-08 | 内容区高度固定 px，无自适应 | `tiptap.vue:190` `height` 直接写死；无 `minHeight/maxHeight/autoHeight` | 支持 `height: number \| 'auto'` 与 `maxHeight` | 中 |
| P2-09 | 强制包一层 `<a-app>`，宿主已有 `a-app` 时会嵌套 | `tiptap.vue:179` | 改成可选（`ConfigProvider` 兜底）或文档说明 | 小 |
| P2-10 | 全局样式类名过于通用，易与宿主冲突 | `tiptap.scss:6` `.editor`、`:33` `.tiptap`、`:187` `.tiptap table` 均为全局类 | 收进 `.antdv-tiptap` 命名空间 | 中 |
| P2-11 | 包体积：单入口全量打包，`lowlight` 全语言 + 两套 highlight 主题 CSS 以 data URI 内联进 JS | `codeBlock.ts:2` `createLowlight(common)`；构建产物 `dist/index.mjs` 305.6 kB 内含 `new URL("data:text/css;base64,…")` 两条；`vite.lib.config.ts:94-98` 单一 entry | 按需子路径导出（`/plugins/code-block`），lowlight 语言按需 `register` | 大 |
| P2-12 | 产物只给 ESM，无 `sideEffects`/`default` 条件，sourcemap 随包发布 | `package.json:7-16`、`vite.lib.config.ts:109` `sourcemap: true` + `files: ["dist"]` | 加 `"sideEffects": ["**/*.css"]`，考虑不发布 map | 小 |
| P2-13 | dts 产物路径泄漏内部结构 | 构建后为 `dist/types/tiptap/src/tiptapProps.d.ts`、`dist/types/tiptap/src/commands/*`（`vite.lib.config.ts:20-25` 的 `transformPath` 只剥了 `/src/components`） | 把 `tiptap` 下的 `src/` 也拍平 | 小 |
| P2-14 | 4 个 peer 依赖其实没被 import（starter-kit / extension-list / extension-dropcursor / extension-gapcursor） | `package.json:41,43,51,65`；`grep -rh "from '@tiptap/" src` 结果里没有这 4 个 | 删掉，减小使用者安装负担 | 小 |
| P2-15 | `UploadFn` 有类型但没从入口导出 | `tiptapProps.ts:36` 定义，`tiptap/index.ts:3` 只导 `EditorProps/OutputFormat/PluginName`；`dist/types/tiptap/index.d.ts` 同样缺 | `export type { UploadFn }` | 小 |
| P2-16 | 打印实现很重（547 行）：`document.write` + 抓全站 `<style>/<link>` + 固定 500/800ms 计时 + 固定 iframe id | `print.ts:19-28`（`getStyleTags` 抓全站样式）、`:204-215`（500ms 兜底）、`:237-247`、`:527-531` | 改成 `@media print` 样式表 + `window.print()`；或暴露 `print()` 方法 | 中 |
| P2-17 | i18n 只有 2 种语言，无 RTL；自定义语言包必须全量 85 个 key | `locales/zh-CN.ts`（85 个 key）、`locales/index.ts:12` `Record<LocaleKey, string>` | 改 `Partial<LocaleMessages>` 深合并，加 `locale: 'ja-JP'` 等 | 中 |
| P2-18 | demo 文案宣称有 "Code View"，实现里没有 | `App.vue:47-50` | 要么删文案，要么实现 code view | 小 |

---

## 五、代码 / 工程层可优化点

| 编号 | 问题 | 证据 | 建议 | 工作量 |
| --- | --- | --- | --- | --- |
| C-01 | 重复的工具栏按钮样式：`toolbar-btn` 的 scss 在 8 个文件里各写一遍 | `toolbarItem.vue:53`、`linkButton.vue:98`、`colorButton.vue:111`、`imageButton.vue:52`、`videoButton.vue:52`、`tableButton.vue:74`、`fullscreenButton.vue:44`、`imageView.vue:153`、`videoView.vue` 同款 | 抽 `useToolbarButton` / 全局 `.tiptap-toolbar-btn` 类 | 小 |
| C-02 | 上传视图与上传逻辑两套实现（节点版 vs 编辑器级 paste/drop 版） | `imageUploadView.vue:65-103` vs `tiptap.vue:93-140`，后者丢进度、无 catch、无类型校验（前者有 `ALLOWED_IMAGE_TYPES`） | 收敛到一份 `useUpload` composable | 中 |
| C-03 | `pnpm lint` 不可运行 | `package.json:19` + 无 eslint 依赖/配置（见 P1-14）；`lint:oxlint` 还带 `--fix`，不适合 CI | 拆 `lint`（检查）/`lint:fix`；删掉 eslint 分支 | 小 |
| C-04 | 格式化配置互相矛盾 | `.editorconfig:3` `indent_size = 2` vs `.oxfmtrc.json:4` `tabWidth: 4`；没有 `format:check` 脚本 | 统一 4 或 2，加 `format:check` 进 CI | 小 |
| C-05 | 构建产物没有体积守门 | `package.json` 无 `size`/`bundlesize` 脚本；`dist/index.mjs` 305 kB 无基线 | 加 `rollup-plugin-visualizer` + CI 体积阈值 | 小 |
| C-06 | 发布流程纯手工：改版本号 → 打 tag → 等 CI，无 changeset/changelog | `.github/workflows/publish.yml:3-6`（on push tag）、`:28-35`（校验版本号）；无 CHANGELOG、无 changesets | 引 changesets，tag 前自动生成 CHANGELOG | 中 |
| C-07 | 发布 workflow 里有调试步骤 | `publish.yml:43-51`（写 `~/.npmrc` 后又 `npm whoami || true`） | 删掉调试步骤，改用 `NODE_AUTH_TOKEN` 直连 | 小 |
| C-08 | `deploy.yml` 与 `publish.yml` 共用同一个 `dist`，demo 构建和库构建产物会互相覆盖 | `deploy.yml:44` `pnpm build`（demo）→ `dist`；`publish.yml:41` `pnpm build:lib` → 同一 `dist` | 用 `dist-demo` / `dist` 分开 | 小 |
| C-09 | 每次 `modelValue` 变化都做一次完整 HTML 序列化比较 | `tiptap.vue:164-168` `getOutput(editor.value) === value`（大文档有性能成本） | 用 `editor.state.doc.eq()`+版本号规避 | 小 |
| C-10 | `charCount` 只在 `onUpdate` 更新，`setContent`/粘贴外部内容时可能滞后；`editor.storage.characterCount` 用了可选链静默兜底 | `tiptap.vue:142-154` | 用 `editor.storage.characterCount.characters()` 的响应式封装 | 小 |
| C-11 | `@tiptap/vue-3/menus` 的 `BubbleMenu` 参数里 `state/view` 用 `any`，`shouldShow` 未做类型收敛 | `textBubbleMenu.vue:74-80`、`tableToolbar.vue:97-104` | 用 `BubbleMenuProps['shouldShow']` 类型 | 小 |
| C-12 | `tsconfig` 有 3 份 + `tsconfig.node.json` 未被引用；`@tsconfig/node24` 与 `engines` 不完全对齐 | `tsconfig.json`（references 只有 app）、`tsconfig.node.json`、`package.json:121-122`、CI node 24 | 清理并统一 Node 版本（+`.nvmrc`） | 小 |

---

## 六、待确认

1. `linkButton` 在缺少 `color` 扩展时点击会抛错——具体是 tiptap 抛 `There is no command named "setColor"` 还是 `TypeError: undefined is not a function`，需实跑一次确认（`linkButton.vue:40-43`）。
2. 视频/图片 `a-popover`、`a-dropdown` 的 `hover` 触发器在 iOS/Android 上的实际表现（`videoView.vue:63`、`headingSelect.vue:37`、`listSelect.vue:42`）——按 Ant Design Vue 行为推断点击会粘住，需真机验证。
3. 全屏依赖 `element.requestFullscreen()`（`fullscreenButton.vue:16-24`），iOS Safari 不支持元素全屏，需确认是否为已知限制。
4. `tiptap.scss` 用 UnoCSS 的 `@apply` 引用 `presetAntdTailwind4` 的 token（如 `bg-ant-primary-bg`），当宿主 antdv-next 版本 < 1.3.3 时这些 CSS 变量是否存在，需确认。
5. `wordCount` 为数字时 `CharacterCount` 的超限行为（静默截断 vs 允许超限）需实跑确认（`tiptap.vue:84`）。

---

## 附：本次验证命令与结果

```bash
# 在 /tmp 副本（符号链接 node_modules）中执行，未改仓库
npx vite build --config vite.lib.config.ts   # 通过；index.mjs 305.60 kB / gzip 86.35 kB；index.css 24.67 kB
npx vue-tsc --build                          # 通过，无报错
npx oxlint .                                 # 通过，无告警
npx eslint .                                 # 失败：仓库无 eslint 依赖与配置（lint:eslint 脚本不可用）
pnpm install --frozen-lockfile --lockfile-only --offline  # 通过，lockfile 与 package.json 一致（autoInstallPeers 把 peer 记在 dependencies，不算过期）
```
