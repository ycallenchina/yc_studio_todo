<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

import type { Todo } from '@/types/todo'

const props = defineProps<{
  todo: Todo
  /** 是否处于编辑标题状态 */
  editing: boolean
  /** 是否有标签按钮正被拖拽（此时任务项才是放置目标） */
  labelDragging: boolean
}>()

const emit = defineEmits<{
  toggle: []
  /** 结束编辑并提交标题 */
  save: [title: string]
  /** 结束编辑并放弃修改 */
  cancel: []
  /** 标签按钮拖到这条任务上松手 */
  'label-drop': []
}>()

const draft = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
// 防止回车提交后，输入框失焦又触发一次提交
let finished = false

// 进入编辑状态时填入当前标题并聚焦（输入框是 v-if 渲染的，要等下一帧才能拿到）
watch(() => props.editing, async (editing) => {
  if (!editing) return
  draft.value = props.todo.title
  finished = false
  await nextTick()
  inputEl.value?.focus()
}, { immediate: true })

function submit(): void {
  if (finished) return
  finished = true
  emit('save', draft.value)
}

function cancel(): void {
  if (finished) return
  finished = true
  emit('cancel')
}

/** 标签是否正悬停在这条任务上 */
const labelOver = ref(false)

function onDragOver(event: DragEvent): void {
  if (!props.labelDragging) return
  // 必须 preventDefault，否则浏览器不允许在该元素上 drop
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  labelOver.value = true
}

function onDragLeave(event: DragEvent): void {
  // 在任务项内部的子元素之间移动也会触发 dragleave，这种情况不算离开
  const next = event.relatedTarget
  if (next instanceof Node && (event.currentTarget as HTMLElement).contains(next)) return
  labelOver.value = false
}

function onDrop(event: DragEvent): void {
  if (!props.labelDragging) return
  event.preventDefault()
  labelOver.value = false
  emit('label-drop')
}
</script>

<template>
  <li
    class="todo-item"
    :class="{ 'is-editing': editing, 'drop-target': labelOver }"
    :data-id="todo.id"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <input
      type="checkbox"
      class="checkbox"
      :checked="todo.status === 'completed'"
      :disabled="editing"
      @change="emit('toggle')"
    >
    <input
      v-if="editing"
      ref="inputEl"
      v-model="draft"
      class="editor"
      type="text"
      placeholder="Type a task and press Enter"
      @keydown.enter.prevent="submit"
      @keydown.esc.prevent="cancel"
      @blur="submit"
    >
    <template v-else>
      <span class="title" :class="{ done: todo.status === 'completed' }">{{ todo.title }}</span>
      <span v-for="label in todo.labels" :key="label" class="tag">{{ label }}</span>
    </template>
  </li>
</template>

<style scoped>
.todo-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--c-item);
  cursor: pointer;
}

.todo-item.drop-target {
  background: var(--c-drop);
}

.editor {
  flex: 1;
  min-width: 120px;
  padding: 4px 8px;
  font: inherit;
  color: inherit;
  background: #ffffff;
  border: 1px solid #888;
  border-radius: 4px;
  cursor: text;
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
