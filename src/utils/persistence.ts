/**
 * 数据读写入口：把 store 里的数据和存储后端对接起来。
 *
 * 设计约定：
 * - store 只保存内存里的数据，不负责存盘；存盘统一在这里做。
 * - 启动时 loadAppData 读一次，之后数据一变就延时存盘。
 * - 导入时用 applyAppData 覆盖 store 的数据，再立即存盘。
 */

import type { Pinia } from 'pinia'

import { DATA_VERSION, type AppData } from '@/types/appData'
import { normalizeAppData } from '@/utils/data'
import { storage } from '@/utils/storage'
import { useLayoutStore } from '@/stores/layout'
import { useTodoStore } from '@/stores/todo'

/** 把两个 store 的当前数据合成一份完整数据 */
export function buildAppData(): AppData {
  const todoStore = useTodoStore()
  const layoutStore = useLayoutStore()
  return {
    version: DATA_VERSION,
    todos: todoStore.todos,
    groups: todoStore.groups,
    layout: {
      activeTab: layoutStore.activeTab,
      labelText: layoutStore.labelText,
      labelColor: layoutStore.labelColor,
    },
  }
}

/** 用一份完整数据覆盖两个 store */
export function applyAppData(data: AppData): void {
  useTodoStore().loadData(data.todos, data.groups)
  useLayoutStore().loadData(data.layout)
}

/** 启动时读取存过的数据；没存过或数据损坏时保留示例数据 */
export async function loadAppData(): Promise<void> {
  const saved = await storage.load()
  if (!saved) return
  try {
    applyAppData(normalizeAppData(saved))
  } catch (err) {
    console.warn('[persistence] 存过的数据无法使用，已使用默认数据', err)
  }
}

/** 立即存盘 */
export async function saveAppData(): Promise<void> {
  await storage.save(buildAppData())
}

/**
 * 监听数据变化并延时存盘。
 *
 * 延时的原因：拖拽排序时数据会连续变化很多次，每次都写文件太浪费，等停下来再写。
 */
export function watchAppData(pinia: Pinia, delayMs = 300): void {
  let timer: number | undefined
  const schedule = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      void saveAppData()
    }, delayMs)
  }
  useTodoStore(pinia).$subscribe(schedule)
  useLayoutStore(pinia).$subscribe(schedule)
}
