<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * 休眠遮罩：窗口失去焦点时整个页面变暗，获得焦点后恢复。
 *
 * 原理：window 的 blur / focus 事件对应“窗体未被选中 / 被选中”。
 * 视觉用一层盖住全页面的半透明黑色遮罩淡入淡出，不动任何布局：
 * - pointer-events: none —— 遮罩不拦截鼠标，点一下页面就能让窗口重新聚焦、自动恢复
 * - Teleport 到 body —— 盖住包括吸收动画副本在内的一切内容
 *
 * 状态同时同步到 body 的 is-sleeping 类：标题闪白等其他动画用它判断
 * “窗口未激活就暂停”。
 *
 * 转成 Tauri 后这套 DOM 事件预期直接可用；若个别场景不触发，
 * 再改听 Tauri 的窗口事件（tauri://blur / tauri://focus）切换同一个状态。
 */
const sleeping = ref(false)

function setSleeping(value: boolean): void {
  sleeping.value = value
  document.body.classList.toggle('is-sleeping', value)
}

function onBlur(): void {
  setSleeping(true)
}

function onFocus(): void {
  setSleeping(false)
}

onMounted(() => {
  // 页面可能在后台打开（监听还没挂就已经失焦了），挂载时按当前状态对一次表
  setSleeping(!document.hasFocus())
  window.addEventListener('blur', onBlur)
  window.addEventListener('focus', onFocus)
})

onBeforeUnmount(() => {
  window.removeEventListener('blur', onBlur)
  window.removeEventListener('focus', onFocus)
})
</script>

<template>
  <!-- 不再 Teleport、不再盖整页：作为主框体的子元素，只覆盖框体自身区域 -->
  <div class="sleep-overlay" :class="{ sleeping }" aria-hidden="true" />
</template>

<style scoped>
.sleep-overlay {
  position: absolute;
  inset: 0;
  /* 跟随主框体的圆角，遮罩只罩住框体，框体外的桌面保持原样 */
  border-radius: var(--frame-radius);
  /* 吸收动画的任务副本是 z-index 1000，遮罩要盖在框体内容之上 */
  z-index: 2000;
  background: rgb(0 0 0 / 0%);
  pointer-events: none;
  transition: background-color 1s ease;
}

.sleep-overlay.sleeping {
  background: rgb(0 0 0 / 55%);
}
</style>
