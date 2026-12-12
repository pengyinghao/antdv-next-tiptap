import type { LocaleMessages, LocaleOverride } from './index'

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const deepMerge = <T extends Record<string, unknown>>(
    base: T,
    override: Record<string, unknown>
): T => {
    const result: Record<string, unknown> = { ...base }
    for (const [key, value] of Object.entries(override)) {
        if (value === undefined) continue
        const current = result[key]
        result[key] =
            isPlainObject(value) && isPlainObject(current) ? deepMerge(current, value) : value
    }
    return result as T
}

/**
 * 把宿主传入的部分语言包与内置语言深合并（当前语言包是扁平的，深合并为将来嵌套结构预留）。
 */
export const mergeLocale = (
    base: LocaleMessages,
    override?: LocaleOverride | Record<string, unknown>
): LocaleMessages => {
    if (!override) return base
    return deepMerge(base as unknown as Record<string, unknown>, override) as LocaleMessages
}
