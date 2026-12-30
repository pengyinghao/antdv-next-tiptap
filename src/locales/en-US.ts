export default {
    // tiptap.vue
    wordCount: 'Characters: ',

    // headingSelect.vue
    heading: 'Heading',
    paragraph: 'Paragraph',
    heading1: 'Heading 1',
    heading2: 'Heading 2',
    heading3: 'Heading 3',
    heading4: 'Heading 4',
    heading5: 'Heading 5',
    heading6: 'Heading 6',

    // textBubbleMenu.vue / toolbar extensions
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    fontColor: 'Font color',
    bgColor: 'Background color',

    // toolbar extensions
    code: 'Inline code',
    codeBlock: 'Code block',
    blockquote: 'Blockquote',
    horizontalRule: 'Horizontal rule',
    clearFormat: 'Clear formatting',
    undo: 'Undo',
    redo: 'Redo',
    print: 'Print',
    alignLeft: 'Align left',
    alignCenter: 'Align center',
    alignRight: 'Align right',
    alignJustify: 'Justify',

    // tableToolbar.vue
    addColBefore: 'Insert column before',
    addColAfter: 'Insert column after',
    deleteCol: 'Delete column',
    addRowBefore: 'Insert row before',
    addRowAfter: 'Insert row after',
    deleteRow: 'Delete row',
    mergeCells: 'Merge cells',
    splitCell: 'Split cell',
    deleteTable: 'Delete table',
    rowHeight: 'Set row height',
    rowHeightPlaceholder: 'Height',

    // tableButton.vue
    insertTable: 'Insert table',

    // listSelect.vue
    list: 'List',
    listBullet: 'Bulleted list',
    listOrdered: 'Numbered list',
    listTask: 'Task list',

    // colorButton.vue
    colorClear: 'Clear',
    presetColors: 'Preset colors',

    // imageView.vue
    imageDisplayBlock: 'Block',
    imageDisplayInline: 'Inline',
    imageDisplayFloatLeft: 'Float left',
    imageDisplayFloatRight: 'Float right',
    edit: 'Edit',
    delete: 'Delete',
    editImage: 'Edit image',

    // videoView.vue
    editVideo: 'Edit video',

    // fontFamilySelect.vue
    fontFamilyPlaceholder: 'Font',
    fontMicrosoftYaHei: 'Microsoft YaHei',
    fontSimSun: 'SimSun',
    fontSimHei: 'SimHei',

    // fontSizeSelect.vue
    fontSizePlaceholder: 'Size',

    // imageButton.vue
    insertImageUrl: 'Insert image URL',
    localUpload: 'Upload from device',

    // imageModal.vue
    insertImage: 'Insert image',
    imageUrl: 'Image URL',
    imageAlt: 'Alt text',
    imageAltPlaceholder: 'Enter image description',
    width: 'Width',
    height: 'Height',
    widthPlaceholder: 'Auto',
    heightPlaceholder: 'Auto',
    cancel: 'Cancel',
    confirm: 'OK',

    // videoButton.vue
    insertVideoUrl: 'Insert video URL',

    // videoModal.vue
    insertVideo: 'Insert video',
    videoUrl: 'Video URL',
    videoUrlPlaceholder: 'Enter direct video link (MP4, WebM, etc.)',
    controls: 'Show controls',
    autoplay: 'Autoplay',
    autoplayTip: 'Autoplay requires muted to be enabled',
    muted: 'Muted',
    loop: 'Loop',

    // searchAndReplace / searchButton.vue
    searchReplace: 'Find and replace',
    searchPlaceholder: 'Find',
    replacementPlaceholder: 'Replace with',
    previousMatch: 'Previous',
    nextMatch: 'Next',
    replaceOne: 'Replace',
    replaceAll: 'Replace all',
    noMatch: 'No results',
    matchCase: 'Match case',
    matchWholeWord: 'Match whole word',

    // linkButton.vue
    link: 'Link',
    insertLink: 'Insert link',
    linkText: 'Link text',
    linkTextPlaceholder: 'Optional, defaults to the URL',
    linkUrl: 'URL',
    linkUrlRequired: 'Please enter a URL',
    invalidUrl: 'Please enter a valid safe URL',
    openInNewTab: 'Open in new tab',
    removeLink: 'Remove link',
    openLink: 'Open link',
    copyLink: 'Copy link',
    linkCopied: 'Link copied',

    // fullscreenButton.vue
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',

    // imageUploadView.vue
    imageUploadTitle: 'Click or drag a file here to upload',
    imageUploadHint: 'PNG, JPG, GIF, WEBP supported',

    editorToolbar: 'Editor toolbar',
    wordCountWords: 'Words',
    wordCountOverLimit: 'Exceeds the character limit',

    // 上传通用提示
    uploadTypeNotAllowed: 'Unsupported file type',
    uploadFileTooLarge: 'File exceeds the size limit',
    videoUploadFailed: 'Video upload failed',
    videoUploadUnavailable: 'No video upload handler configured',
    imageUploadFailed: 'Image upload failed',
    retryUpload: 'Retry',
    cancelUpload: 'Cancel',

    // codeBlockView.vue
    codeBlockLanguage: 'Language',
    plainText: 'Plain text',
    copyCode: 'Copy code',
    copied: 'Copied',

    // toolbar layout / outline / blockHandle / superSub / indent
    moreTools: 'More tools',
    dragBlock: 'Drag to reorder block',
    outline: 'Outline',
    outlineEmpty: 'No headings yet',
    superscript: 'Superscript',
    subscript: 'Subscript',
    indent: 'Increase indent',
    outdent: 'Decrease indent',

    // videoUploadView.vue
    videoUploadTitle: 'Click or drag a file here to upload',
    videoUploadHint: 'MP4, WEBM, MOV, AVI, MKV supported'
} as const
