import type { TodoStatus } from '@/types/todo'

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
