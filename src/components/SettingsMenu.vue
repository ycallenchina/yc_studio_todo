<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import type { AppData } from '@/types/appData'
import { downloadDir, join } from '@tauri-apps/api/path'
import { buildAppData, applyAppData, saveAppData } from '@/utils/persistence'
import { downloadAppData, parseBackupFile } from '@/utils/backup'

/**
 * 右下角的设置入口：点击齿轮弹出菜单，提供备份的导入和导出。
 *
 * 坑：不要用 window.confirm / alert——Tauri 里它们是系统级置顶弹窗，
 * 尺寸不受主窗口约束。所有确认和提示都用页内弹层（.import-dialog）。
 */

const isTauri = '__TAURI_INTERNALS__' in window

const rootEl = ref<HTMLElement | null>(null)
const fileEl = ref<HTMLInputElement | null>(null)
const open = ref(false)
/** 操作结果提示，显示几秒后自动消失 */
const notice = ref('')
let noticeTimer: number | undefined

/** 待确认的导入数据：有值时显示确认弹层，确认后才真正覆盖数据 */
const pendingImport = ref<{ data: AppData } | null>(null)

/** 居中提示弹层：导出结果等，用户点确定关闭 */
const infoDialog = ref<{ message: string; path?: string } | null>(null)

function clearNotice(): void {
  window.clearTimeout(noticeTimer)
  notice.value = ''
}

function showNotice(text: string): void {
  window.clearTimeout(noticeTimer)
  notice.value = text
  noticeTimer = window.setTimeout(clearNotice, 3000)
}

function toggle(): void {
  open.value = !open.value
  clearNotice()
}

function close(): void {
  open.value = false
  clearNotice()
}

function onDocumentClick(event: MouseEvent): void {
  if (open.value && rootEl.value && !rootEl.value.contains(event.target as Node)) close()
}

function onDocumentKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  // 弹层优先：Esc 依次关提示弹层、确认弹层，最后才关菜单
  if (infoDialog.value) {
    infoDialog.value = null
    return
  }
  if (pendingImport.value) {
    cancelImport()
    return
  }
  if (open.value) close()
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
  window.clearTimeout(noticeTimer)
})

async function onExport(): Promise<void> {
  try {
    const name = downloadAppData(buildAppData())
    // 桌面端能拿到真实路径（WebView2 下载到系统“下载”文件夹），浏览器里给通用描述
    let location = '浏览器默认下载目录'
    if (isTauri) {
      const dir = await downloadDir()
      location = await join(dir, name)
    }
    infoDialog.value = {
      message: 'JSON 数据已导出',
      path: isTauri ? location : `${location}：${name}`,
    }
  } catch (err) {
    infoDialog.value = { message: `导出失败：${err instanceof Error ? err.message : '未知错误'}` }
  }
}

/** 打开文件选择框；选了文件后由 onChangeFile 处理 */
function startImport(): void {
  fileEl.value?.click()
}

async function onChangeFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // 清空选择，这样下次选同一个文件也会触发 change
  input.value = ''
  if (!file) return

  let data: AppData
  try {
    data = await parseBackupFile(file)
  } catch (err) {
    showNotice(err instanceof Error ? err.message : '导入失败')
    return
  }

  // 导入会覆盖当前全部数据，先弹页内确认层
  close()
  pendingImport.value = { data }
}

function cancelImport(): void {
  pendingImport.value = null
}

async function confirmImport(): Promise<void> {
  const data = pendingImport.value?.data
  if (!data) return
  pendingImport.value = null
  applyAppData(data)
  await saveAppData()
  showNotice(`导入成功：${data.todos.length} 条任务`)
}
</script>

<template>
  <div ref="rootEl" class="settings">
    <ul v-if="open" class="settings-menu">
      <li>
        <button type="button" class="settings-item" @click="startImport">导入 JSON</button>
      </li>
      <li>
        <button type="button" class="settings-item" @click="onExport">导出 JSON</button>
      </li>
      <li v-if="notice" class="settings-notice">{{ notice }}</li>
    </ul>
    <button
      type="button"
      class="settings-gear"
      title="设置"
      aria-label="设置"
      @click="toggle"
    >⚙️</button>
    <input ref="fileEl" class="settings-file" type="file" accept=".json,application/json" @change="onChangeFile">

    <!-- 导入确认弹层：居中主框体，页内玻璃卡片，Esc 取消 -->
    <div v-if="pendingImport" class="import-dialog">
      <div class="import-card">
        <p class="import-text">导入将覆盖当前全部任务和设置，确定继续吗？</p>
        <div class="import-actions">
          <button type="button" class="import-btn" @click="cancelImport">取消</button>
          <button type="button" class="import-btn import-yes" @click="confirmImport">导入</button>
        </div>
      </div>
    </div>

    <!-- 导出结果弹层：显示保存位置，点确定关闭 -->
    <div v-if="infoDialog" class="import-dialog">
      <div class="import-card">
        <p class="import-text">{{ infoDialog.message }}</p>
        <p v-if="infoDialog.path" class="import-path">{{ infoDialog.path }}</p>
        <div class="import-actions">
          <button type="button" class="import-btn" @click="infoDialog = null">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 齿轮固定在底部栏的最右侧，菜单从齿轮上方弹出 */
.settings {
  position: relative;
  flex: none;
  margin-left: auto;
}

.settings-gear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: var(--c-button);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.settings-menu {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  min-width: 180px;
  margin: 0;
  padding: 4px;
  list-style: none;
  background: var(--c-menu);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgb(0 0 0 / 20%);
}

.settings-item {
  width: 100%;
  padding: 6px 10px;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.settings-item:hover {
  background: var(--c-drop);
}

.settings-notice {
  padding: 6px 10px;
  color: #666;
  font-size: 13px;
}

/* 隐藏的文件选择框，只由“导入”按钮触发 */
.settings-file {
  display: none;
}

/* ---------- 导入确认弹层 ---------- */

/* 盖住整个窗口并居中：Tauri 里窗口就是主框体，等于居中主框体 */
.import-dialog {
  position: fixed;
  inset: 0;
  /* 关闭确认弹层是 3000，这里同级 */
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(0 0 0 / 40%);
}

.import-card {
  min-width: 240px;
  max-width: 320px;
  padding: 16px 18px;
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 10px;
  background: var(--c-frame);
  box-shadow: 0 12px 32px rgb(0 0 0 / 40%);
}

.import-text {
  margin: 0 0 14px;
  color: var(--text-on-dark);
  font-size: 14px;
  text-align: center;
}

/* 导出文件路径：等宽字体、允许折行 */
.import-path {
  margin: -6px 0 14px;
  color: var(--text-on-dark);
  font-family: Consolas, 'Courier New', monospace;
  font-size: 12px;
  text-align: center;
  word-break: break-all;
}

.import-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.import-btn {
  min-width: 72px;
  padding: 5px 12px;
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 6px;
  background: rgb(255 255 255 / 10%);
  color: var(--text-on-dark);
  font: inherit;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.import-btn:hover {
  background: rgb(255 255 255 / 22%);
}

.import-yes:hover {
  background: rgb(126 226 168 / 45%);
}
</style>
