<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import Sortable from 'sortablejs'

import type { Todo } from '@/types/todo'
import TodoItem from '@/components/TodoItem.vue'

const props = defineProps<{
  todos: Todo[]
  /** 正在编辑标题的任务 id，没有则为 null */
  editingId: string | null
  /** 是否有标签按钮正被拖拽 */
  labelDragging: boolean
  /** 是否有“Add new todo”按钮正被拖拽（此时列表显示插入位置） */
  adding: boolean
  /** 正在飞向目标页签的任务 id，它原来的位置在此期间收起 */
  flyingId: string | null
  /** 标签刚落到某条任务上，驱动“接住”下沉动画和标签弹出动画 */
  labelFlash: { id: string; tag: string; added: boolean; nonce: number } | null
}>()

const emit = defineEmits<{
  toggle: [id: string]
  /** 双击某条任务，请求进入编辑状态 */
  edit: [id: string]
  save: [id: string, title: string]
  cancel: [id: string]
  /** 标签按钮拖到某条任务上松手，带上该任务 id */
  'label-drop': [id: string]
  /** “Add new todo”按钮在列表里松手，带上要插入的位置（0 表示最前面） */
  'insert-at': [index: number]
  /** 拖拽开始，带上被拖任务 id，供页签等列表外的放置目标使用 */
  'drag-start': [id: string]
  /** 拖拽结束（无论放在哪里） */
  'drag-end': []
  /** 列表内换位置 */
  reorder: [oldIndex: number, newIndex: number]
}>()

const listEl = ref<HTMLElement | null>(null)
const areaEl = ref<HTMLElement | null>(null)
let sortable: Sortable | null = null

// 设计约定：拖拽过程中 SortableJS 直接操作 DOM，数据只在拖拽结束后通过 reorder 事件修改。
// 坑：filter 匹配到的元素默认会被 preventDefault，会导致输入框无法聚焦，所以必须关掉 preventOnFilter。
const sortableOptions: Sortable.Options = {
  animation: 150,
  ghostClass: 'dragging-ghost',
  // 正在编辑标题的任务不参与拖拽，否则选不中文本；正在飞走的任务也不能被拖
  filter: '.is-editing, .is-leaving',
  preventOnFilter: false,
  onStart: (event) => {
    emit('drag-start', event.item.dataset.id ?? '')
  },
  onEnd: (event) => {
    // 坑：拖拽过程中 SortableJS 已经把 DOM 顺序改了，Vue 并不知道。
    // 列表内容多的时候，带着这份错位的 DOM 让 Vue 打补丁，元素会被挪到错误的位置，
    // 列表顶部就会空出一行。先把被拖的元素放回拖拽前的位置，让 DOM 和数据重新一致，
    // 再发 reorder 让数据变化驱动 Vue 自己去重排，顺序就不会乱。
    const list = listEl.value
    const oldIndex = event.oldIndex ?? -1
    const item = event.item
    if (list && oldIndex >= 0 && oldIndex !== (event.newIndex ?? -1)) {
      const reference = list.children[oldIndex] ?? null
      if (reference && reference !== item) {
        list.insertBefore(item, reference)
      }
    }
    emit('drag-end')
    emit('reorder', oldIndex, event.newIndex ?? -1)
  },
}

// 坑：列表是 v-if 渲染的，没有任务时不存在。所以不能只在 onMounted 里绑定一次，
// 要跟着列表元素的出现和消失来绑定和销毁，否则“空列表里新增第一条”之后无法拖拽排序。
watch(listEl, (list, previous) => {
  if (previous === list) return
  sortable?.destroy()
  sortable = list ? Sortable.create(list, sortableOptions) : null
}, { flush: 'post' })

onBeforeUnmount(() => {
  sortable?.destroy()
  sortable = null
})

/* ---------- “Add new todo”按钮的放置目标 ---------- */

/** 新任务将插入的位置；没有在拖拽时为 null */
const insertIndex = ref<number | null>(null)

watch(() => props.adding, (adding) => {
  if (!adding) insertIndex.value = null
})

/** 按鼠标位置算出新任务插在第几条之前：鼠标在某个任务的上半部分就是它前面，下半部分就是它后面 */
function computeInsertIndex(clientY: number): number {
  const items = Array.from(areaEl.value?.querySelectorAll<HTMLElement>('.todo-item') ?? [])
  for (let i = 0; i < items.length; i++) {
    const rect = items[i]?.getBoundingClientRect()
    if (rect && clientY < rect.top + rect.height / 2) return i
  }
  return items.length
}

function onAddDragOver(event: DragEvent): void {
  if (!props.adding) return
  // 必须 preventDefault，否则浏览器不允许在该元素上 drop
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  insertIndex.value = computeInsertIndex(event.clientY)
}

function onAddDragLeave(event: DragEvent): void {
  if (!props.adding) return
  // 在列表区域内部的子元素之间移动也会触发 dragleave，这种情况不算离开
  const next = event.relatedTarget
  if (next instanceof Node && (event.currentTarget as HTMLElement).contains(next)) return
  insertIndex.value = null
}

function onAddDrop(event: DragEvent): void {
  if (!props.adding) return
  event.preventDefault()
  const index = insertIndex.value ?? computeInsertIndex(event.clientY)
  insertIndex.value = null
  emit('insert-at', index)
}
</script>

<template>
  <!--
    列表区域是“Add new todo”按钮的放置目标：松手的位置由鼠标在哪条任务的上半部分或下半部分决定。
    按钮本身走原生拖拽，与 SortableJS 的任务排序互不影响。
  -->
  <section
    ref="areaEl"
    class="todo-list-area"
    :class="{ 'is-adding': adding }"
    @dragover="onAddDragOver"
    @dragleave="onAddDragLeave"
    @drop="onAddDrop"
  >
    <ul v-if="todos.length > 0" ref="listEl" class="todo-list">
      <TodoItem
        v-for="(todo, index) in todos"
        :key="todo.id"
        :todo="todo"
        :editing="todo.id === editingId"
        :label-dragging="labelDragging"
        :leaving="todo.id === flyingId"
        :label-flash="labelFlash"
        :class="{ 'insert-before': insertIndex === index, 'insert-after': insertIndex === index + 1 }"
        @toggle="emit('toggle', todo.id)"
        @edit="emit('edit', todo.id)"
        @save="(title) => emit('save', todo.id, title)"
        @cancel="emit('cancel', todo.id)"
        @label-drop="emit('label-drop', todo.id)"
      />
    </ul>
    <p v-else class="empty">No tasks</p>
  </section>
</template>

<style scoped>
/* 列表区域：占满主框体中间的剩余高度，任务太多时在区域内滚动 */
.todo-list-area {
  flex: 1;
  min-height: 0;
  padding: 12px;
  overflow-y: auto;
  /* 提前给滚动条预留位置：任务从不满变超高时内容不会左右跳动 */
  scrollbar-gutter: stable;
  border-radius: 8px;
  background: var(--c-list);
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.empty {
  margin: 0;
  color: var(--text-on-dark);
  text-align: center;
}

/* 新任务的插入位置：在对应任务的上边或下边显示一条线 */
.todo-list-area :deep(.todo-item) {
  position: relative;
}

.todo-list-area :deep(.todo-item.insert-before)::before,
.todo-list-area :deep(.todo-item.insert-after)::after {
  content: '';
  position: absolute;
  right: 0;
  left: 0;
  height: 3px;
  border-radius: 2px;
  background: var(--c-drop);
}

.todo-list-area :deep(.todo-item.insert-before)::before {
  top: -6px;
}

.todo-list-area :deep(.todo-item.insert-after)::after {
  bottom: -6px;
}
</style>
