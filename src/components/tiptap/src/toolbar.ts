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

const itemIds = new WeakMap<object, number>()
let nextItemId = 0

const getObjectId = (obj: object): number => {
    let id = itemIds.get(obj)
    if (id === undefined) {
        id = ++nextItemId
        itemIds.set(obj, id)
    }
    return id
}

/** 为工具栏项分配稳定 key，避免动态切换插件时按数组下标复用导致状态错位 */
export const getToolbarItemKey = (item: ToolbarItem, prevKey = 'start'): string => {
    if ('key' in item && item.key) return item.key
    if ('divider' in item) return `divider:${prevKey}`
    if ('type' in item) return `comp:${getObjectId(item)}`
    return `btn:${item.title}:${getObjectId(item)}`
}
