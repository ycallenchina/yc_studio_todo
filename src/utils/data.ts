/**
 * 数据校验与补全：把任意来源的数据（本地存储、导入的 JSON 文件）整理成完整的 AppData。
 *
 * 设计约定：
 * - 所有读进来的数据都必须先经过 normalizeAppData，界面只认它输出的完整结构。
 * - 单个字段不对就补默认值；整体结构不对（例如根本不是备份文件）才报错。
 *
 * 坑：
 * - 旧版数据把标签单独存在 labels 字段；现在标签写在标题里（#标签#），
 *   读取时要自动转换，否则旧任务的标签会丢。
 * - 导入的文件里可能缺少 id 或 id 重复，不处理会导致列表渲染错乱。
 */

import { DEFAULT_LABEL_TEXT, LABEL_COLORS, TABS } from '@/constants/todo'
import type { AppData, LayoutState } from '@/types/appData'
import { DATA_VERSION } from '@/types/appData'
import type { LabelColor, Todo, TodoGroup, TodoStatus } from '@/types/todo'
import { appendTag } from '@/utils/titleTags'
export function createId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStatus(value: unknown): value is TodoStatus {
  return TABS.some((tab) => tab.key === value)
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** 旧版数据的标签单独存在 labels 字段，把它们接到标题末尾，写成 #标签# */
function migrateTitle(title: string, rawLabels: unknown): string {
  if (!Array.isArray(rawLabels)) return title
  return rawLabels.reduce<string>((result, label) => (
    typeof label === 'string' ? appendTag(result, label) : result
  ), title)
}

function normalizeTodos(list: unknown[]): Todo[] {
  const usedIds = new Set<string>()
  return list.filter(isRecord).map((item, index): Todo => {
    let id = text(item.id)
    if (!id || usedIds.has(id)) id = createId()
    usedIds.add(id)
    return {
      id,
      title: migrateTitle(text(item.title), item.labels),
      status: isStatus(item.status) ? item.status : 'todo',
      groupId: text(item.groupId),
      order: number(item.order, index),
      createdAt: text(item.createdAt),
    }
  })
}

function normalizeGroups(list: unknown[]): TodoGroup[] {
  const usedIds = new Set<string>()
  return list.filter(isRecord).map((item, index): TodoGroup => {
    let id = text(item.id)
    if (!id || usedIds.has(id)) id = createId()
    usedIds.add(id)
    return {
      id,
      name: text(item.name, '未命名分组'),
      order: number(item.order, index),
      collapsed: item.collapsed === true,
    }
  })
}

function normalizeLayout(value: unknown): LayoutState {
  const source = isRecord(value) ? value : {}
  const colorKeys = LABEL_COLORS.map((item) => item.key)
  return {
    activeTab: isStatus(source.activeTab) ? source.activeTab : 'todo',
    labelText: text(source.labelText, DEFAULT_LABEL_TEXT),
    // 旧数据没有这个字段时，按用户定的默认值为绿色
    labelColor: colorKeys.includes(source.labelColor as LabelColor)
      ? (source.labelColor as LabelColor)
      : 'green',
  }
}

/**
 * 校验并补全数据。结构不是备份数据时抛出错误，调用方负责提示用户。
 */
export function normalizeAppData(raw: unknown): AppData {
  if (!isRecord(raw) || !Array.isArray(raw.todos) || !Array.isArray(raw.groups)) {
    throw new Error('不是有效的备份文件')
  }
  return {
    version: DATA_VERSION,
    todos: normalizeTodos(raw.todos),
    groups: normalizeGroups(raw.groups),
    layout: normalizeLayout(raw.layout),
  }
}
