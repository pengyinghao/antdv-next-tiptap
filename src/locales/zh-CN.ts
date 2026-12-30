export default {
    // tiptap.vue
    wordCount: '输入字符数：',

    // headingSelect.vue
    heading: '标题',
    paragraph: '正文',
    heading1: '标题 1',
    heading2: '标题 2',
    heading3: '标题 3',
    heading4: '标题 4',
    heading5: '标题 5',
    heading6: '标题 6',

    // textBubbleMenu.vue / toolbar extensions
    bold: '加粗',
    italic: '斜体',
    underline: '下划线',
    strike: '删除线',
    fontColor: '文字颜色',
    bgColor: '背景颜色',

    // toolbar extensions
    code: '行内代码',
    codeBlock: '代码块',
    blockquote: '引用',
    horizontalRule: '分割线',
    clearFormat: '清除格式',
    undo: '撤销',
    redo: '重做',
    print: '打印',
    alignLeft: '左对齐',
    alignCenter: '居中对齐',
    alignRight: '右对齐',
    alignJustify: '两端对齐',

    // tableToolbar.vue
    addColBefore: '向前插入列',
    addColAfter: '向后插入列',
    deleteCol: '删除列',
    addRowBefore: '向前插入行',
    addRowAfter: '向后插入行',
    deleteRow: '删除行',
    mergeCells: '合并单元格',
    splitCell: '拆分单元格',
    deleteTable: '删除表格',
    rowHeight: '设置行高',
    rowHeightPlaceholder: '行高',

    // tableButton.vue
    insertTable: '插入表格',

    // listSelect.vue
    list: '列表',
    listBullet: '无序列表',
    listOrdered: '有序列表',
    listTask: '任务列表',

    // colorButton.vue
    colorClear: '清除',
    presetColors: '内置颜色',

    // imageView.vue
    imageDisplayBlock: '独行',
    imageDisplayInline: '行内',
    imageDisplayFloatLeft: '左浮动',
    imageDisplayFloatRight: '右浮动',
    edit: '编辑',
    delete: '删除',
    editImage: '编辑图片',

    // videoView.vue
    editVideo: '编辑视频',

    // fontFamilySelect.vue
    fontFamilyPlaceholder: '字体',
    fontMicrosoftYaHei: '微软雅黑',
    fontSimSun: '宋体',
    fontSimHei: '黑体',

    // fontSizeSelect.vue
    fontSizePlaceholder: '字号',

    // imageButton.vue
    insertImageUrl: '插入图片地址',
    localUpload: '本地上传',

    // imageModal.vue
    insertImage: '插入图片',
    imageUrl: '图片地址',
    imageAlt: '图片描述',
    imageAltPlaceholder: '请输入图片描述',
    width: '宽度',
    height: '高度',
    widthPlaceholder: '自动',
    heightPlaceholder: '自动',
    cancel: '取消',
    confirm: '确定',

    // videoButton.vue
    insertVideoUrl: '插入视频地址',

    // videoModal.vue
    insertVideo: '插入视频',
    videoUrl: '视频地址',
    videoUrlPlaceholder: '请输入视频文件直链（MP4、WebM 等）',
    controls: '播放控件',
    autoplay: '自动播放',
    autoplayTip: '自动播放需同时开启静音',
    muted: '静音播放',
    loop: '循环播放',

    // searchAndReplace / searchButton.vue
    searchReplace: '查找替换',
    searchPlaceholder: '查找内容',
    replacementPlaceholder: '替换为',
    previousMatch: '上一个',
    nextMatch: '下一个',
    replaceOne: '替换',
    replaceAll: '全部替换',
    noMatch: '无匹配',
    matchCase: '区分大小写',
    matchWholeWord: '全词匹配',

    // linkButton.vue
    link: '链接',
    insertLink: '插入链接',
    linkText: '链接文本',
    linkTextPlaceholder: '可选，默认使用链接地址',
    linkUrl: '链接地址',
    linkUrlRequired: '请输入链接地址',
    invalidUrl: '请输入合法的安全链接地址',
    openInNewTab: '在新标签页中打开',
    removeLink: '移除链接',
    openLink: '打开链接',
    copyLink: '复制链接',
    linkCopied: '链接已复制',

    // fullscreenButton.vue
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',

    // imageUploadView.vue
    imageUploadTitle: '点击或拖动文件到此区域上传',
    imageUploadHint: '支持 PNG, JPG, GIF, WEBP',

    editorToolbar: '编辑器工具栏',
    wordCountWords: '词数',
    wordCountOverLimit: '已超出字数上限',

    // 上传通用提示
    uploadTypeNotAllowed: '不支持的文件类型',
    uploadFileTooLarge: '文件超出大小限制',
    videoUploadFailed: '视频上传失败',
    videoUploadUnavailable: '未配置视频上传函数',
    imageUploadFailed: '图片上传失败',
    retryUpload: '重试',
    cancelUpload: '取消',

    // codeBlockView.vue
    codeBlockLanguage: '代码语言',
    plainText: '纯文本',
    copyCode: '复制代码',
    copied: '已复制',

    // toolbar layout / outline / blockHandle / superSub / indent
    moreTools: '更多工具',
    dragBlock: '拖动调整块顺序',
    outline: '大纲',
    outlineEmpty: '暂无标题',
    superscript: '上标',
    subscript: '下标',
    indent: '增加缩进',
    outdent: '减少缩进',

    // videoUploadView.vue
    videoUploadTitle: '点击或拖动文件到此区域上传',
    videoUploadHint: '支持 MP4, WEBM, MOV, AVI, MKV'
} as const
