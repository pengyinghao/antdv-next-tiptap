---
'antdv-next-tiptap': minor
---

体检修复与 API 补齐：新增 `defineExpose` 命令式 API、`focus` / `create` / `update` / `selectionUpdate` / `destroy` 事件、
`plugins` / `extensions` / `toolbar` / `placeholder` / `autofocus` / `minHeight` / `maxHeight` / `bubbleMenu` / `theme` props，
内置查找替换（`Ctrl/Cmd+F`），字数统计增加 `words()` 与超限反馈，主题改用 `--tiptap-*` 变量并跟随 antdv-next
`ConfigProvider`，工具栏与弹窗补齐无障碍语义与键盘操作。同时修复 SSR、props 响应式、粘贴插图上传、链接样式、
视频本地上传等 P0 问题。
