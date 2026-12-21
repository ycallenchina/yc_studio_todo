<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { TodoStatus } from '@/types/todo'
import type { TabDef } from '@/constants/todo'

const props = defineProps<{
  tabs: readonly TabDef[]
  /** 当前选中的页签 */
  modelValue: TodoStatus
  /** 是否有任务正在被拖拽 */
  dragging: boolean
  /** 拖拽时允许放入任务的页签 */
  droppable: readonly TodoStatus[]
}>()

const emit = defineEmits<{
  'update:modelValue': [key: TodoStatus]
  /** 有任务拖到某个页签上松手 */
  drop: [key: TodoStatus]
}>()

function select(key: TodoStatus): void {
  if (key === props.modelValue) return
  emit('update:modelValue', key)
}

/* ---------- 滑动框体 ---------- */

const barEl = ref<HTMLElement | null>(null)
/** 框体的横向位置和宽度，单位像素 */
const indicatorX = ref(0)
const indicatorW = ref(0)
/** 首次定位完成前不开过渡，避免框体从第一个页签滑过来 */
const ready = ref(false)

/**
 * 量出当前选中页签的位置，让框体贴在它下面。
 *
 * 按钮本身不画背景，框体是独立元素，切换页签时只改它的位置，由 CSS 过渡完成平移。
 */
async function measureIndicator(): Promise<void> {
  await nextTick()
  const bar = barEl.value
  if (!bar) return
  const index = props.tabs.findIndex((tab) => tab.key === props.modelValue)
  const tab = bar.querySelectorAll<HTMLElement>('.tab')[index]
  if (!tab) return
  indicatorX.value = tab.offsetLeft
  indicatorW.value = tab.offsetWidth
  // 等这一帧画完再开启过渡，首次出现时框体直接到位
  if (!ready.value) requestAnimationFrame(() => { ready.value = true })
}

let observer: ResizeObserver | null = null

onMounted(() => {
  void measureIndicator()
  // 窗口大小或字体加载会改变页签宽度，需要重新量
  if (barEl.value) {
    observer = new ResizeObserver(() => {
      void measureIndicator()
    })
    observer.observe(barEl.value)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})

watch(() => props.modelValue, () => {
  void measureIndicator()
})

/* ---------- 拖拽放置目标 ---------- */

/** 鼠标悬停中的放置目标页签 */
const overKey = ref<TodoStatus | null>(null)

watch(() => props.dragging, (dragging) => {
  if (!dragging) overKey.value = null
})

function accepts(key: TodoStatus): boolean {
  return props.dragging && props.droppable.includes(key)
}

function onDragOver(event: DragEvent, key: TodoStatus): void {
  if (!accepts(key)) return
  // 必须 preventDefault，否则浏览器不允许在该元素上 drop
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  overKey.value = key
}

function onDragLeave(event: DragEvent, key: TodoStatus): void {
  // 在按钮内部的子元素之间移动也会触发 dragleave，这种情况不算离开
  const next = event.relatedTarget
  if (next instanceof Node && (event.currentTarget as HTMLElement).contains(next)) return
  if (overKey.value === key) overKey.value = null
}

function onDrop(key: TodoStatus): void {
  overKey.value = null
  if (!accepts(key)) return
  emit('drop', key)
}

/* ---------- 任务被吸进来时的反馈 ---------- */

/** 刚有任务被吸进来的页签，会短暂亮一下 */
const hitKey = ref<TodoStatus | null>(null)
let hitTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  clearTimeout(hitTimer)
})

/** 量出某个页签在页面上的位置，作为任务吸收动画的终点 */
function getTabRect(key: TodoStatus): DOMRect | null {
  const index = props.tabs.findIndex((tab) => tab.key === key)
  return barEl.value?.querySelectorAll<HTMLElement>('.tab')[index]?.getBoundingClientRect() ?? null
}

/** 页签亮一下再恢复，表示有任务被吸了进来；只改变亮度和光晕，不改变大小 */
function flash(key: TodoStatus): void {
  hitKey.value = null
  // 先清掉再设回去，连续吸入时每次都能重新触发动画
  requestAnimationFrame(() => {
    hitKey.value = key
  })
  clearTimeout(hitTimer)
  hitTimer = setTimeout(() => {
    hitKey.value = null
  }, 600)
}

defineExpose({ getTabRect, flash })
</script>

<template>
  <!--
    页签是列表之外的放置目标。SortableJS 走的是浏览器原生拖拽，
    所以这里直接监听原生 dragover / drop 事件即可，不需要把页签也变成 Sortable 实例。
    滑动框体（.tab-indicator）排在按钮前面，按钮通过层级压在它上面。
  -->
  <nav ref="barEl" class="tab-bar">
    <span
      v-if="indicatorW > 0"
      class="tab-indicator"
      :class="{ ready }"
      aria-hidden="true"
      :style="{ width: `${indicatorW}px`, transform: `translateX(${indicatorX}px)` }"
    />
    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      class="tab"
      :class="{ active: tab.key === modelValue, 'drop-target': overKey === tab.key, 'is-hit': hitKey === tab.key }"
      @click="select(tab.key)"
      @dragover="onDragOver($event, tab.key)"
      @dragleave="onDragLeave($event, tab.key)"
      @drop.prevent="onDrop(tab.key)"
    >
      {{ tab.label }}
    </button>
  </nav>
</template>

<style scoped>
.tab-bar {
  position: relative;
  display: flex;
  gap: 4px;
  padding: 6px;
  border: 1px solid rgb(255 255 255 / 14%);
  border-radius: 10px;
  background: rgb(255 255 255 / 6%);
  font-family: 'Cascadia Mono', Consolas, 'Courier New', monospace;
}

/* 选中的页签才有的框体：切换时只平移，不平移出页签栏 */
.tab-indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  border: 1px solid rgb(255 255 255 / 22%);
  border-radius: 10px;
  background: rgb(0 0 0 / 28%);
  pointer-events: none;
}

.tab-indicator.ready {
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}

.tab {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  padding: 6px 4px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: #cfd8c9;
  font: inherit;
  font-size: 14px;
  font-weight: 600; 
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.25s ease;
}

.tab.active {
  color: #7ee2a8;
}

/* 拖拽时的高亮与框体分开：用描边表示可以放置 */
.tab.drop-target {
  box-shadow: inset 0 0 0 2px var(--c-drop);
}

/* 有任务被吸进来时亮一下再恢复，只有亮度和光晕变化，大小和位置都不动 */
.tab.is-hit {
  animation: tab-hit 0.6s ease-out;
}

@keyframes tab-hit {
  0% {
    color: #ffffff;
    box-shadow: inset 0 0 0 1px rgb(255 255 255 / 45%);
  }

  100% {
    box-shadow: inset 0 0 0 0 rgb(255 255 255 / 0%);
  }
}
</style>
