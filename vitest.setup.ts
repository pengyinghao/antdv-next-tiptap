/**
 * 测试环境补齐 jsdom 缺失的浏览器 API。
 * ProseMirror / antdv-next 的部分组件会用到这些能力。
 */

if (typeof globalThis.ResizeObserver === 'undefined') {
    class ResizeObserverMock implements ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    }

    globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver
}

// Placeholder 扩展和拖拽落点计算都用到 elementFromPoint，jsdom 没实现
if (typeof document !== 'undefined' && typeof document.elementFromPoint === 'undefined') {
    document.elementFromPoint = () => null
}

// ProseMirror 选区滚动与 BubbleMenu 定位都会调 getClientRects，jsdom 未实现
if (typeof Range !== 'undefined' && typeof Range.prototype.getClientRects === 'undefined') {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList
    Range.prototype.getBoundingClientRect = () =>
        ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => {} }) as DOMRect
}
if (typeof Element !== 'undefined' && typeof Element.prototype.getClientRects === 'undefined') {
    Element.prototype.getClientRects = () => [] as unknown as DOMRectList
}

if (typeof window !== 'undefined' && typeof window.matchMedia === 'undefined') {
    window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false
    })) as unknown as typeof window.matchMedia
}

// requestAnimationFrame 在 jsdom 里存在，但 @tiptap/vue-3 用它做防抖触发，加快到宏任务里执行
if (typeof globalThis.requestAnimationFrame === 'undefined') {
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) =>
        setTimeout(() => cb(Date.now()), 0)) as unknown as typeof requestAnimationFrame
}
