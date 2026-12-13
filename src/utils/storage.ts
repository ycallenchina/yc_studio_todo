/**
 * 存储后端的统一入口。
 *
 * 设计约定：
 * - 页面和 store 不直接读写存储，统一经过 StorageBackend 接口：启动时整体读一次，之后整体写。
 * - 接口是异步的。浏览器阶段的 localStorage 其实是同步的，但 Tauri 的文件读写是异步的，
 *   接口先按异步设计，打包 Tauri 时只换实现，页面代码不用改。
 * - 以后打包 Tauri：在 createStorage 里判断是否运行在 Tauri 中，返回一个把 AppData
 *   写成 glass-todo.json 的实现即可（先写临时文件再替换，避免写到一半损坏）。
 *
 * 坑：
 * - localStorage 里的数据可能是旧版本结构或被手动改坏，解析失败时返回 null，由调用方使用默认值，不能让应用白屏。
 */

import type { AppData } from '@/types/appData'

export interface StorageBackend {
  /** 读取全部数据；没有存过或数据损坏时返回 null */
  load(): Promise<AppData | null>
  /** 保存全部数据 */
  save(data: AppData): Promise<void>
}

const PREFIX = 'glass-todo:'
/** 现在的数据整份存在这一个键里 */
const DATA_KEY = `${PREFIX}data`

/** 读出一个键并解析成 JSON；不存在或解析失败时返回 undefined */
function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? undefined : JSON.parse(raw)
  } catch (err) {
    console.warn(`[storage] 读取 ${key} 失败`, err)
    return undefined
  }
}

function createBrowserStorage(): StorageBackend {
  return {
    async load() {
      const data = readJson(DATA_KEY)
      if (data !== undefined) return data as AppData

      // 兼容旧格式：早期版本把任务、分组、界面设置分开存，这里合并成一份
      const todos = readJson(`${PREFIX}todos`)
      const groups = readJson(`${PREFIX}groups`)
      const layout = readJson(`${PREFIX}layout`)
      if (todos === undefined && groups === undefined && layout === undefined) return null
      // 旧格式的数据结构不完整，统一交给 normalizeAppData 校验补全
      return {
        version: 1,
        todos: Array.isArray(todos) ? todos : [],
        groups: Array.isArray(groups) ? groups : [],
        layout: isRecordLike(layout) ? layout : {},
      } as unknown as AppData
    },

    async save(data) {
      try {
        localStorage.setItem(DATA_KEY, JSON.stringify(data))
      } catch (err) {
        // 写入失败（例如存储空间已满）只提示，不影响使用
        console.warn('[storage] 写入失败', err)
      }
    },
  }
}

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function createStorage(): StorageBackend {
  return createBrowserStorage()
}

export const storage: StorageBackend = createStorage()
