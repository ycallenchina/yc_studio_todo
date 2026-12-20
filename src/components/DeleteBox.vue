<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  /** 是否有任务正在被拖拽，此时垃圾桶才接受放置 */
  dragging: boolean
}>()

const emit = defineEmits<{
  /** 有任务拖到垃圾桶上松手，由页面负责删除 */
  drop: []
}>()

/** 任务正悬停在垃圾桶上 */
const over = ref(false)

/** 整块放置区，量位置用 */
const boxEl = ref<HTMLElement | null>(null)

function onDragOver(event: DragEvent): void {
  if (!props.dragging) return
  // 必须 preventDefault，否则浏览器不允许在该元素上 drop
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  over.value = true
}

function onDragLeave(event: DragEvent): void {
  // 在垃圾桶内部的子元素之间移动也会触发 dragleave，这种情况不算离开
  const next = event.relatedTarget
  if (next instanceof Node && (event.currentTarget as HTMLElement).contains(next)) return
  over.value = false
}

function onDrop(event: DragEvent): void {
  over.value = false
  if (!props.dragging) return
  event.preventDefault()
  emit('drop')
}

/** 量出整块放置区在页面上的位置，作为吸收动画的终点 */
function getRect(): DOMRect | null {
  return boxEl.value?.getBoundingClientRect() ?? null
}

defineExpose({ getRect })
</script>

<template>
  <!--
    页签之外的另一个放置目标：任务拖进来松手即删除。
    任务拖拽用的是 SortableJS（浏览器原生拖拽），所以这里监听原生事件即可，
    和 TabBar 的放置做法一致。
    平时完全透明，任务悬停时整块区域显示淡粉色。
  -->
  <div
    ref="boxEl"
    class="delete-box"
    :class="{ over }"
    title="Drag a todo here to delete it"
    data-tauri-drag-region
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <span class="icon" aria-hidden="true">🗑️</span>
  </div>
</template>

<style scoped>
/* 占满标题栏左侧三分之一；背景无边框，任务悬停时才显示淡粉色 */
.delete-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-top-left-radius: 8px;
  border-bottom-left-radius: 8px;
  background: transparent;
  font-size: 16px;
  line-height: 1;
  cursor: default;
  transition: background-color 0.25s ease;
}

.delete-box.over {
  background: var(--c-delete-hover);
}

.icon {
  position: relative;
  pointer-events: none;
}
</style>
