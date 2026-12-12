# Contributing

感谢参与 `antdv-next-tiptap`。下面是最小但必要的约定。

## 环境

- Node `^20.19.0 || >=22.12.0`，包管理器 `pnpm@10`
- 安装依赖：`pnpm install`（请勿手改 `pnpm-lock.yaml` 的解析结果）

## 开发流程

```bash
pnpm install
pnpm dev          # 本地 demo
pnpm type-check
pnpm lint
pnpm format:check
pnpm test:run
pnpm build:lib
```

提交前请保证以上命令全部通过。`pnpm lint:fix` / `pnpm format` 可以自动修复。

## 代码约定

- 缩进 4 空格、单引号、无分号（`.oxfmtrc.json` 为准，`.editorconfig` 已对齐）
- Vue 组件统一 `<script lang="ts" setup>`；单文件组件内先 import 类型、再 import 值
- 不要引入 iconify，图标放 `src/assets/icons/`（Remix 图标，`currentColor`）
- 新增能力请做成 `EditorPlugin`，在 `extensions/index.tsx` 注册，并同步 `PluginName` 联合类型
- 修改 antdv-next / tiptap 组件样式时优先用 `--tiptap-*` 变量或 antdv token，避免写死颜色

## 测试

- 使用 vitest + jsdom，用例放在 `__tests__/*.spec.ts`
- 每个修复/功能至少一条用例，**用例名带问题编号**，例如 `[P1-11] 工具栏容器有 role="toolbar"`
- 组件类用例优先断言用户可见行为（DOM 属性、命令结果），不要只断言实现细节
- 涉及弹窗/下拉等异步渲染时用 `flush()`（等 setTimeout + rAF）

## Commit / PR

- 一个修复或功能一个 commit
- commit message 用中文：`fix(P1-11): ...` / `feat(P1-03): ...` / `docs(...)` / `test(...)` / `chore(...)` / `ci(...)`
- 正文写清：改了哪些文件、为什么、证据（用例/命令）
- 公开行为变更必须更新 README 与 CHANGELOG 的 Unreleased 段

## 发布（changesets）

1. 改动 PR 里跑一次 `pnpm changeset`，选择 `patch` / `minor` / `major` 并写清变更说明（生成 `.changeset/*.md`）
2. 发版时跑 `pnpm changeset:version`：它会把 changeset 合并进 `CHANGELOG.md` 并更新 `package.json` 的 `version`
3. 提交这次版本变更（`chore: release vX.Y.Z`）
4. 打 tag：`git tag vX.Y.Z && git push origin vX.Y.Z`

> tag 必须与 `package.json` 的 `version` 完全一致（`publish.yml` 会校验，不一致直接失败）。
> `publish.yml` 会在发布前跑 `type-check` / `lint` / `format:check` / `test:run` / `build:lib` / `check:dist`，
> 然后用 `NODE_AUTH_TOKEN` + `--provenance` 发布到 npm。
