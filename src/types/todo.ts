/**
 * 任务相关的类型定义。
 *
 * 设计约定：
 * - 数据模型一步到位，界面按步骤逐步补齐。
 *   第一步只用 title / status，groupId / order 留给后续的分组与拖拽排序，避免以后迁移数据。
 * - status 的四个取值与顶部页签一一对应。
 */

/** 任务状态，与页签一一对应 */
export type TodoStatus = 'todo' | 'pending' | 'completed' | 'cancelled'

/** 单条任务 */
export interface Todo {
  id: string
  title: string
  status: TodoStatus
  /** 所属分组 id，第一步界面不使用 */
  groupId: string
  /** 同一状态下的排序值，越小越靠前，第一步不使用 */
  order: number
  /** 任务末尾的标签文字 */
  labels: string[]
  createdAt: string
}

/** 任务分组，第一步界面不使用 */
export interface TodoGroup {
  id: string
  name: string
  /** 分组排序值，越小越靠前 */
  order: number
  /** 是否折叠 */
  collapsed: boolean
}
