<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import type { AppData } from '@/types/appData'
import { buildAppData, applyAppData, saveAppData } from '@/utils/persistence'
import { downloadAppData, parseBackupFile } from '@/utils/backup'

/**
 * 右下角的设置入口：点击齿轮弹出菜单，提供备份的导入和导出。
 */

const rootEl = ref<HTMLElement | null>(null)
const fileEl = ref<HTMLInputElement | null>(null)
const open = ref(false)
/** 操作结果提示，显示几秒后自动消失 */
const notice = ref('')
let noticeTimer: number | undefined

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
  if (event.key === 'Escape' && open.value) close()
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

function onExport(): void {
  const name = downloadAppData(buildAppData())
  showNotice(`Exported ${name}`)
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
    showNotice(err instanceof Error ? err.message : 'Import failed')
    return
  }

  // 导入会覆盖当前全部数据，先让用户确认
  if (!window.confirm('Importing will replace all current tasks. Continue?')) return

  applyAppData(data)
  await saveAppData()
  showNotice(`Imported ${data.todos.length} tasks`)
}
</script>

<template>
  <div ref="rootEl" class="settings">
    <ul v-if="open" class="settings-menu">
      <li>
        <button type="button" class="settings-item" @click="startImport">Import JSON</button>
      </li>
      <li>
        <button type="button" class="settings-item" @click="onExport">Export JSON</button>
      </li>
      <li v-if="notice" class="settings-notice">{{ notice }}</li>
    </ul>
    <button
      type="button"
      class="settings-gear"
      title="Settings"
      aria-label="Settings"
      @click="toggle"
    >⚙️</button>
    <input ref="fileEl" class="settings-file" type="file" accept=".json,application/json" @change="onChangeFile">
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
</style>
