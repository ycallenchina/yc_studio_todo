<script setup lang="ts">
import { ref } from 'vue'
import { getCurrentWindow } from '@tauri-apps/api/window'

/**
 * 窗口控制按钮：最小化、关闭（带页内确认）。
 *
 * 无边框窗口没有系统标题栏，这两个按钮就是唯一的窗口控制入口（Alt+F4 仍可强关）。
 * 按钮只在实际的桌面应用（Tauri）里显示；浏览器里隐藏。
 */
const isTauri = '__TAURI_INTERNALS__' in window

/** 关闭确认弹层是否显示 */
const confirming = ref(false)

async function minimize(): Promise<void> {
  if (!isTauri) return
  await getCurrentWindow().minimize()
}

function askClose(): void {
  confirming.value = true
}

function cancelClose(): void {
  confirming.value = false
}

async function confirmClose(): Promise<void> {
  confirming.value = false
  if (!isTauri) return
  await getCurrentWindow().destroy()
}
</script>

<template>
  <div v-if="isTauri" class="window-controls">
    <button type="button" class="control-btn" title="最小化" @click="minimize">
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
        <path d="M1 5 H9" stroke="currentColor" stroke-width="1.2" />
      </svg>
    </button>
    <button type="button" class="control-btn control-close" title="关闭" @click="askClose">
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
        <path d="M1.5 1.5 L8.5 8.5 M8.5 1.5 L1.5 8.5" stroke="currentColor" stroke-width="1.2" />
      </svg>
    </button>

    <!-- 关闭确认：玻璃卡片，盖在窗口最上层 -->
    <Teleport to="body">
      <div v-if="confirming" class="confirm-layer">
        <div class="confirm-card">
          <p class="confirm-text">确定退出 YC Studio TODO 吗？</p>
          <div class="confirm-actions">
            <button type="button" class="confirm-btn" @click="cancelClose">取消</button>
            <button type="button" class="confirm-btn confirm-yes" @click="confirmClose">退出</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* 桌面上吸在标题栏右缘（垃圾桶在左，窗口按钮在右，符合 Windows 习惯） */
.window-controls {
  position: absolute;
  top: 50%;
  right: 6px;
  display: flex;
  gap: 4px;
  transform: translateY(-50%);
  z-index: 2;
}

.control-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: rgb(255 255 255 / 10%);
  color: var(--text-on-dark);
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.control-btn:hover {
  background: rgb(255 255 255 / 25%);
}

/* 关闭按钮悬停偏红，暗示危险 */
.control-close:hover {
  background: rgb(229 107 111 / 70%);
  color: #ffffff;
}

.confirm-layer {
  position: fixed;
  inset: 0;
  /* 吸收动画副本是 1000、休眠遮罩是 2000，确认层在最上 */
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(0 0 0 / 40%);
}

.confirm-card {
  min-width: 220px;
  padding: 16px 18px;
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 10px;
  background: var(--c-frame);
  box-shadow: 0 12px 32px rgb(0 0 0 / 40%);
}

.confirm-text {
  margin: 0 0 14px;
  color: var(--text-on-dark);
  font-size: 14px;
  text-align: center;
}

.confirm-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.confirm-btn {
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

.confirm-btn:hover {
  background: rgb(255 255 255 / 22%);
}

.confirm-yes:hover {
  background: rgb(229 107 111 / 70%);
}
</style>
