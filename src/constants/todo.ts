import type { LabelColor, TodoStatus } from '@/types/todo'

export interface TabDef {
  key: TodoStatus
  label: string
}

/** 顶部页签，顺序即显示顺序 */
export const TABS: readonly TabDef[] = [
  { key: 'todo', label: 'To-do' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
]

/** 标签按钮的默认文字 */
export const DEFAULT_LABEL_TEXT = '重要'

/** 勾选后任务飞向目标页签的时长（毫秒），需要和任务项原位置收起的时长保持一致 */
export const FLIGHT_MS = 650

/**
 * 标签可选的五种颜色，顺序即选择面板里的顺序。
 *
 * 颜色完全由标题里的文本标记决定：标签后面跟一个字母标记就算上了色，
 * 例如 `#重要#y#` 表示黄色标签。字母是 key 的首字母（y/g/r/b/p）。
 */
export const LABEL_COLORS: readonly { key: LabelColor; letter: string; label: string; hex: string }[] = [
  { key: 'yellow', letter: 'y', label: '黄', hex: '#f2c94c' },
  { key: 'green', letter: 'g', label: '绿', hex: '#7ee2a8' },
  { key: 'red', letter: 'r', label: '红', hex: '#e56b6f' },
  { key: 'blue', letter: 'b', label: '蓝', hex: '#6aa5e8' },
  { key: 'purple', letter: 'p', label: '紫', hex: '#a17fe0' },
]

/** 按 LabelColor 查它的颜色标记字母 */
export function labelLetter(color: LabelColor): string {
  return LABEL_COLORS.find((item) => item.key === color)?.letter ?? ''
}
