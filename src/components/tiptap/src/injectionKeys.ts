import type { InjectionKey, Ref } from 'vue'

import type { UploadFn } from './tiptapProps'

/**
 * 上传函数以 Ref 注入，宿主运行时替换 `uploadImage` / `uploadVideo` prop 时子组件可感知。
 * 未配置时 Ref 的值为 undefined（此时视频本地入口不展示，图片走 base64）。
 */
export const uploadImageKey: InjectionKey<Ref<UploadFn | undefined>> = Symbol('uploadImage')
export const uploadVideoKey: InjectionKey<Ref<UploadFn | undefined>> = Symbol('uploadVideo')

export const editableKey: InjectionKey<Ref<boolean>> = Symbol('editable')

/** 图片 / 视频单文件体积上限（字节） */
export const maxImageSizeKey: InjectionKey<Ref<number>> = Symbol('maxImageSize')
export const maxVideoSizeKey: InjectionKey<Ref<number>> = Symbol('maxVideoSize')
