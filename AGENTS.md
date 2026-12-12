# AGENTS.md

给在本仓库里工作的 agent 的说明。人类贡献者请看 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 这是什么

`antdv-next-tiptap` 是一个 **Vue 3 组件库**：把 Tiptap 3 的可扩展编辑器封装成 antdv-next 风格的 `AEditor` 组件。
不是应用项目，`src/App.vue` 只是本地 demo，构建产物是 `dist/index.mjs` + `dist/index.css` + `dist/types`。

## 常用命令（必须真跑，不要凭印象）

| 命令 | 作用 |
| --- | --- |
| `pnpm install` | 安装依赖（lockfile 必须一致） |
| `pnpm dev` | 起 demo（http://localhost:5173） |
| `pnpm type-check` | `vue-tsc --build` |
| `pnpm lint` / `pnpm lint:fix` | oxlint 只检查 / 自动修复（CI 用 `lint`） |
| `pnpm format` / `pnpm format:check` | oxfmt 写 / 只检查（CI 用 `format:check`） |
| `pnpm test` / `pnpm test:run` | vitest watch / 单次（CI 用 `test:run`） |
| `pnpm build:lib` | 构建库（vite.lib.config.ts） |
| `pnpm build` | 构建 demo |

提交前至少跑：`pnpm type-check && pnpm lint && pnpm format:check && pnpm test:run && pnpm build:lib`。

## 硬性约束

- **不要改依赖版本区间**（`antdv-next`、`@tiptap/*` 等由单独分支升级）。`package.json` 只允许动 `scripts` / `devDependencies`。
- 不要安装 `gh`，不要开 PR；分支留本地。
- 每个修复/功能一个 commit，commit message 用中文并说明「修了哪条 + 证据在哪」。
- 每个修复/功能都要有单测，**用例名带问题编号**（例如 `[P1-11] 工具栏按钮是真实 button`）。
- 改了公开行为（props / 事件 / 插槽 / expose / 样式变量 / 默认行为）必须同步 `README.md`。
- 不许谎报命令结果；跑不通就修或停下说明卡点。

## 目录结构

```
src/
  components/
    index.ts                 # 包入口（导出 AEditor + 类型 + 插件）
    tiptap/
      index.ts               # 组件与类型出口
      src/
        tiptap.vue           # 核心组件：useEditor、provide、defineExpose、事件
        tiptapProps.ts       # EditorProps / PluginName / AEditorExpose / UploadFn
        injectionKeys.ts     # locale / editable / uploadImage / uploadVideo 的 provide key
        toolbarItem.vue      # 工具栏项分发（button / component）
        toolbarButton.vue    # 可访问的工具栏按钮
        extensions/          # 每个能力一个 EditorPlugin（extensions + toolbar）
        commands/            # 工具栏按钮、弹窗、NodeView、上传视图
        tiptap.scss          # 编辑区样式（--tiptap-* 变量集中在 .editor）
  composables/               # useHighlight / useThemeMode / useLocale / useDialogFocus
  locales/                   # zh-CN / en-US
  assets/icons/              # 本地 Remix 图标（不用 iconify）
typings/                     # 自动生成的组件/auto-import 声明 + vite/client
docs/PROPOSALS.md            # 新能力提案（只写提案，不实现）
```

## 关键机制

- **插件化**：默认能力都在 `extensions/index.tsx` 的 `defaultPlugins` 里，每项是 `EditorPlugin { name?, extensions, toolbar? }`；
  `disabledPlugins` 按 `name` 过滤。宿主可以用 `plugins` / `extensions` / `toolbar` 注入或替换。
- **props 响应式**：`activePlugins` / `editorExtensions` / `toolbarItems` 都是 computed；
  扩展集合或 `wordCount` 上限变化时，`tiptap.vue` 会先置空 `editor` 让子组件卸载，再销毁重建实例（内容保留）。
  原因：Tiptap 在创建 ProseMirror 插件时会把 extension options 快照下来。
- **上传**：`uploadImage` / `uploadVideo` 以 `Ref` 形式 provide；粘贴/拖拽图片走占位节点
  （`imageUpload` + `pendingUploads` 内存 Map），由 NodeView 展示进度并在失败时 `message.error`。
- **主题**：`useThemeMode` 优先读 antdv-next `theme.useToken()` 的 `colorBgContainer` 判断深色，
  兼容 `html.dark`，`theme` prop 可强制；`.editor.tiptap-dark` + `--tiptap-*` 变量控制颜色与 highlight.js 主题。
- **BubbleMenu**：根节点会被 tippy 从 DOM 摘走，模板里必须各包一层稳定 `div`，否则 v-if 切换时 Vue insertBefore 会报 NotFoundError。

## 测试约定

- `vitest` + `jsdom`，配置在 `vitest.config.ts`，环境补丁在 `vitest.setup.ts`。
- 用例放在被测代码同级的 `__tests__/*.spec.ts`；需要 Node API（读文件等）时在文件头加 `/// <reference types="node" />`。
- `@tiptap/vue-3` 的 `editor.state` 是双 rAF 防抖的，断言工具栏激活态等要等它刷新（见测试里的 `flush`）。
- 避免 `vi.fn()` 不带类型参数（oxlint 的 `vitest/require-mock-type-parameters` 会报错）。

## 发版（changesets）

1. 改动里加 changeset：`pnpm changeset`（`patch` / `minor` / `major` + 说明）
2. `pnpm changeset:version` 更新 `CHANGELOG.md` 与 `package.json` 版本，提交
3. 打 `vX.Y.Z` tag 推送 → `publish.yml` 校验「tag == package.json version」，跑完整检查后
   用 `NODE_AUTH_TOKEN` + `--provenance` 发布 npm

`main` 分支的 `deploy.yml` 部署 demo（`dist-demo`），`ci.yml` 在 push/PR 上跑检查（含 `check:dist` 体积守门）。
