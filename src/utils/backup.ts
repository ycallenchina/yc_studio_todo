/**
 * 备份文件的导出与导入。
 *
 * 设计约定：导出的文件就是 AppData 的 JSON，导入时经过 normalizeAppData 校验和补全。
 * 浏览器不能直接写本地文件，所以导出走“下载文件”，导入走“选择文件”。
 */

import type { AppData } from '@/types/appData'
import { normalizeAppData } from '@/utils/data'

/** 把数据导出成 JSON 文件（浏览器会弹出下载） */
export function downloadAppData(data: AppData): string {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const date = new Date().toISOString().slice(0, 10)
  link.href = url
  link.download = `glass-todo-${date}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return link.download
}

/** 解析用户选择的备份文件；不是有效备份时抛出错误 */
export async function parseBackupFile(file: File): Promise<AppData> {
  const text = await file.text()
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('不是有效的 JSON 文件')
  }
  return normalizeAppData(raw)
}
