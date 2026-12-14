/**
 * 行内标签。
 *
 * 设计约定：标签不是单独的字段，而是写在标题文字里，用一对 # 包住的就是标签，
 * 例如“整理桌面 #重要#”。所以编辑标题就等于编辑标签，不需要单独的新增、删除、改名功能。
 *
 * 识别规则：
 * - 两个 # 之间必须有内容，空的不算标签。
 * - 标签内容不能以空白开头或结尾，也不能包含 #。
 * - 没有成对的 # 就当普通文字显示。
 * - 多个 # 按出现顺序依次配对。
 *
 * 颜色标记：标签的结束 # 后面紧跟“字母 + #”时，这个字母就是标签的颜色，
 * 例如 `#重要#y#` 是黄色标签、`#紧急#r#` 是红色标签。颜色只看文本标记，
 * 手动改文本就能改颜色，样式和数据完全解耦。字母是 LABEL_COLORS 里各颜色
 * 的首字母（y/g/r/b/p），大小写都可以。没有标记的标签用默认色显示。
 */

import type { LabelColor } from '@/types/todo'
import { LABEL_COLORS } from '@/constants/todo'

export interface TitlePart {
  type: 'text' | 'tag'
  value: string
  /** 标签的颜色标记；没有标记时用默认色显示 */
  color?: LabelColor
}

/** 标签颜色标记字母，来自 LABEL_COLORS 的首字母，大小写都可以 */
const TAG_LETTERS = LABEL_COLORS.map((item) => item.letter + item.letter.toUpperCase()).join('')

const TAG_PATTERN = new RegExp(
  `#([^#\\s](?:[^#]*[^#\\s])?)#(?:([${TAG_LETTERS}])#)?`,
  'g',
)

function colorFromLetter(letter?: string): LabelColor | undefined {
  if (!letter) return undefined
  return LABEL_COLORS.find((item) => item.letter === letter.toLowerCase())?.key
}

/** 把标题拆成普通文字和标签两种片段，顺序和原标题一致 */
export function parseTitle(title: string): TitlePart[] {
  const parts: TitlePart[] = []
  let cursor = 0
  for (const match of title.matchAll(TAG_PATTERN)) {
    const start = match.index
    if (start === undefined) continue
    if (start > cursor) {
      parts.push({ type: 'text', value: title.slice(cursor, start) })
    }
    parts.push({
      type: 'tag',
      value: match[1] ?? '',
      color: colorFromLetter(match[2]),
    })
    cursor = start + match[0].length
  }
  if (cursor < title.length) {
    parts.push({ type: 'text', value: title.slice(cursor) })
  }
  return parts
}

/** 取出标题里所有标签的文字 */
export function listTags(title: string): string[] {
  return parseTitle(title)
    .filter((part) => part.type === 'tag')
    .map((part) => part.value)
}

/** 标签文字里的 # 会被识别成标签的边界，所以先去掉 */
function cleanTagName(name: string): string {
  return name.replace(/#/g, '').trim()
}

/** 生成写在标题里的标签：有颜色时带颜色标记，例如“重要”加黄色 -> “#重要#y#” */
export function formatTag(name: string, color?: LabelColor): string {
  const letter = color ? LABEL_COLORS.find((item) => item.key === color)?.letter : undefined
  return `#${cleanTagName(name)}#${letter ? `${letter}#` : ''}`
}

/**
 * 把标签追加到标题末尾。
 *
 * 标签为空，或者标题里已经有同样的标签（不管什么颜色）时不重复添加。
 * 标题末尾没有空白时先补一个空格，避免标签和原来的文字粘在一起。
 */
export function appendTag(title: string, name: string, color?: LabelColor): string {
  const clean = cleanTagName(name)
  if (!clean || listTags(title).includes(clean)) return title
  const separator = title === '' || /\s$/.test(title) ? '' : ' '
  return `${title}${separator}${formatTag(clean, color)}`
}
