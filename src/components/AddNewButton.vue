<script setup lang="ts">
/**
 * “Add new todo” 按钮。
 *
 * 两种用法：
 * - 点击：在当前列表最前面新增一条。
 * - 拖动：拖到任务列表里松手，在松手的位置新增一条。
 *
 * 拖动的做法：按钮走浏览器原生拖拽，任务列表区域负责显示插入位置并接收松手。
 * 它和任务排序用的 SortableJS 是两套互不相干的机制。
 */
import { ref } from 'vue'

const emit = defineEmits<{
  /** 点击按钮 */
  add: []
  /** 按钮开始被拖拽 */
  'drag-start': []
  /** 按钮拖拽结束（无论放在哪里） */
  'drag-end': []
}>()

const buttonEl = ref<HTMLButtonElement | null>(null)

function onDragStart(event: DragEvent): void {
  // Firefox 要求必须写入数据才允许开始拖拽
  event.dataTransfer?.setData('text/plain', 'new-todo')
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
  emit('drag-start')
}

/** 量出按钮在页面上的位置，作为吸收动画的起点 */
function getRect(): DOMRect | null {
  return buttonEl.value?.getBoundingClientRect() ?? null
}

defineExpose({ getRect })
</script>

<template>
  <!-- 点击 = 加在最前面；按住拖动 = 加到指定位置 -->
  <button
    ref="buttonEl"
    type="button"
    class="add-button"
    draggable="true"
    title="Click to add at the top, or drag into the list to add at that spot"
    @click="emit('add')"
    @dragstart="onDragStart"
    @dragend="emit('drag-end')"
  >Add new todo</button>
</template>

<style scoped>
.add-button {
  flex: none;
  padding: 6px 14px;
  border: none;
  border-radius: 6px;
  background: var(--c-button);
  color: var(--text-on-light);
  font: inherit;
  cursor: grab;
}
</style>
