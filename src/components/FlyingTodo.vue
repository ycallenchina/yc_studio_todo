<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { FLIGHT_MS } from '@/constants/todo'

/** 页面上的一块矩形区域，取自 getBoundingClientRect 的四个关键值 */
export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

const props = defineProps<{
  title: string
  labels: string[]
  /** 飞行途中勾选框的样子：完成时画好钩子，取消完成时空着 */
  checked: boolean
  /** 起点是任务项在页面上的位置 */
  from: Rect
  /** 终点是目标页签在页面上的位置 */
  to: Rect
}>()

const emit = defineEmits<{
  /** 飞行结束 */
  done: []
}>()

const el = ref<HTMLElement | null>(null)

onMounted(() => {
  const node = el.value
  if (!node) return
  const { from, to } = props
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  // 先向上越过目标，再落进去，形成一条抛物线
  const peakY = Math.min(0, dy) - 70

  const animation = node.animate(
    [
      {
        transform: 'translate(0, 0) scale(1) rotate(0deg)',
        opacity: 1,
        offset: 0,
        easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)',
      },
      {
        transform: `translate(${dx * 0.55}px, ${peakY}px) scale(0.8) rotate(-8deg)`,
        opacity: 1,
        offset: 0.5,
        easing: 'cubic-bezier(0.45, 0, 0.8, 0.6)',
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(0.42) rotate(6deg)`,
        opacity: 0.85,
        offset: 0.85,
        easing: 'ease-in',
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(0.3) rotate(8deg)`,
        opacity: 0,
        offset: 1,
      },
    ],
    { duration: FLIGHT_MS, fill: 'forwards' },
  )

  // 动画被取消（例如页面关闭）时也算结束，避免页面一直等着
  animation.onfinish = () => emit('done')
  animation.oncancel = () => emit('done')
  pending = animation
})

let pending: Animation | null = null

onBeforeUnmount(() => {
  pending?.cancel()
  pending = null
})
</script>

<template>
  <div
    ref="el"
    class="flying-todo"
    :style="{
      left: `${from.left}px`,
      top: `${from.top}px`,
      width: `${from.width}px`,
      height: `${from.height}px`,
    }"
  >
    <span class="checkbox" :class="{ 'is-checked': checked }">
      <svg class="check" viewBox="0 0 12 10" aria-hidden="true">
        <path class="check-path" d="M1.5 5.2 L4.3 8 L10.5 1.6" pathLength="1" />
      </svg>
    </span>
    <span class="title" :class="{ done: checked }">{{ title }}</span>
    <span v-for="label in labels" :key="label" class="tag">{{ label }}</span>
  </div>
</template>

<style scoped>
/* 直接贴在页面上，不受主框体的布局影响 */
.flying-todo {
  position: fixed;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--c-item);
  box-shadow: 0 10px 24px rgb(0 0 0 / 28%);
  color: var(--text-on-light);
  white-space: nowrap;
  pointer-events: none;
  will-change: transform, opacity;
}

.checkbox {
  flex: none;
  width: 20px;
  height: 20px;
  border: 1px solid rgb(0 0 0 / 10%);
  border-radius: 6px;
  background: rgb(255 255 255 / 13%);
}

.checkbox.is-checked {
  background: #3dba73;
}

.check {
  display: block;
  width: 100%;
  height: 100%;
}

.check-path {
  fill: none;
  stroke: #cfd6d2;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}

.checkbox.is-checked .check-path {
  stroke-dashoffset: 0;
}

.title.done {
  color: #6b7686;
  text-decoration: line-through;
}

.tag {
  padding: 1px 8px;
  border-radius: 10px;
  background: var(--c-tag);
  color: var(--text-on-light);
  font-size: 12px;
}
</style>
