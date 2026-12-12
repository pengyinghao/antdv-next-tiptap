import type { ToolbarItem } from './extensions/types'

/**
 * 工具栏去重：
 * - 去掉开头的分隔线（第一个插件往往以 { divider: true } 开头）
 * - 去掉连续分隔线
 * - 去掉结尾的分隔线
 * 禁用某个插件后，它留下的孤立分隔线会在这里被清理掉。
 */
export const normalizeToolbarItems = (items: ToolbarItem[]): ToolbarItem[] => {
    const result: ToolbarItem[] = []

    for (const item of items) {
        const isDivider = 'divider' in item
        if (isDivider) {
            if (!result.length) continue
            if ('divider' in result[result.length - 1]!) continue
            result.push(item)
            continue
        }
        result.push(item)
    }

    while (result.length && 'divider' in result[result.length - 1]!) {
        result.pop()
    }

    return result
}
