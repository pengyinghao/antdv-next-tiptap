import type { InjectionKey } from 'vue'

import enUS from './en-US'
import zhCN from './zh-CN'

export { zhCN, enUS }

/** 所有翻译 key 的联合类型 */
export type LocaleKey = keyof typeof zhCN

/** 语言包类型：key 固定，值统一为 string */
export type LocaleMessages = Record<LocaleKey, string>

/** 自定义语言包：可以只传部分 key，缺的用内置中文兜底 */
export type LocaleOverride = { [K in LocaleKey]?: string }

export { mergeLocale } from './merge'

export type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K]
}

/** Vue provide/inject key */
export const localeKey: InjectionKey<LocaleMessages> = Symbol('tiptap-locale')
