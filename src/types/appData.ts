/**
 * 应用全部数据的结构：导出的 JSON 文件、本地存储里存的都是这一份。
 *
 * 设计约定：
 * - 任务、分组、界面设置合并在一个对象里，整体读、整体写。
 * - version 是数据格式版本。以后字段有变化时，在 normalizeAppData 里按版本号升级旧数据。
 */

import type { Todo, TodoGroup, TodoStatus } from '@/types/todo'

/** 当前数据格式版本 */
export const DATA_VERSION = 1

/** 界面设置 */
export interface LayoutState {
  /** 当前显示的页签 */
  activeTab: TodoStatus
  /** 标签按钮上的文字 */
  labelText: string
}

export interface AppData {
  version: number
  todos: Todo[]
  groups: TodoGroup[]
  layout: LayoutState
}
