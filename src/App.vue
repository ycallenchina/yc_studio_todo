<script setup lang="ts">
import { computed, ref } from 'vue'

import AddNewButton from '@/components/AddNewButton.vue'
import FooterBar from '@/components/FooterBar.vue'
import LabelButton from '@/components/LabelButton.vue'
import ListTitle from '@/components/ListTitle.vue'
import SettingsMenu from '@/components/SettingsMenu.vue'
import TabBar from '@/components/TabBar.vue'
import TodoList from '@/components/TodoList.vue'
import type { TodoStatus } from '@/types/todo'
import { TABS } from '@/constants/todo'
import { useLayoutStore } from '@/stores/layout'
import { useTodoStore } from '@/stores/todo'

/**
 * 页面只负责把组件按从上到下的顺序拼起来，自己不存任务数据。
 *
 * 第一步是静态单页布局；后续要做浮动面板时，直接拿这里的组件去拼装。
 */
const todoStore = useTodoStore()
const layoutStore = useLayoutStore()

const editingId = ref<string | null>(null)

/** 正在被拖拽的任务 id */
const draggingId = ref<string | null>(null)

/** 拖拽时可以放置任务的页签：Completed 只能通过勾选进入 */
const DROPPABLE_TABS: readonly TodoStatus[] = TABS
  .map((tab) => tab.key)
  .filter((key) => key !== 'completed')

const visibleTodos = computed(() => todoStore.todosByStatus(layoutStore.activeTab))

/** 有任务拖到页签上松手：改状态后它会自动出现在目标页签里 */
function dropOnTab(key: TodoStatus): void {
  if (!draggingId.value) return
  todoStore.setStatus(draggingId.value, key)
}

/** 标签按钮是否正被拖拽 */
const labelDragging = ref(false)

/** 标签按钮拖到某条任务上松手：把按钮上的文字作为标签加到任务末尾 */
function addLabel(id: string): void {
  todoStore.addLabel(id, layoutStore.labelText.trim())
}

/** 点击 Add new：在当前列表最前面新建空白任务并进入编辑状态 */
function addNew(): void {
  editingId.value = todoStore.createBlank(layoutStore.activeTab).id
}

/** “Add new todo”按钮是否正被拖拽 */
const adding = ref(false)

/** “Add new todo”按钮拖到列表里松手：在松手的位置新建空白任务并进入编辑状态 */
function insertNew(index: number): void {
  editingId.value = todoStore.createBlank(layoutStore.activeTab, index).id
}

/** 结束编辑：有内容就保存，内容为空则丢弃这条任务 */
function saveTitle(id: string, title: string): void {
  const trimmed = title.trim()
  if (trimmed) {
    todoStore.updateTitle(id, trimmed)
  } else {
    todoStore.remove(id)
  }
  editingId.value = null
}

function cancelEdit(id: string): void {
  // 新建的空白任务没有标题，放弃编辑就等于丢弃
  if (!todoStore.todos.find((todo) => todo.id === id)?.title) {
    todoStore.remove(id)
  }
  editingId.value = null
}
</script>

<template>
  <main class="todo-page">
    <ListTitle title="[GLASS TODO]" />
    <TabBar
      v-model="layoutStore.activeTab"
      :tabs="TABS"
      :dragging="draggingId !== null"
      :droppable="DROPPABLE_TABS"
      @drop="dropOnTab"
    />
    <TodoList
      :todos="visibleTodos"
      :editing-id="editingId"
      @toggle="todoStore.toggleDone"
      @save="saveTitle"
      @cancel="cancelEdit"
      @drag-start="draggingId = $event"
      @drag-end="draggingId = null"
      @reorder="(oldIndex, newIndex) => todoStore.reorder(layoutStore.activeTab, oldIndex, newIndex)"
      :label-dragging="labelDragging"
      :adding="adding"
      @label-drop="addLabel"
      @insert-at="insertNew"
    />
    <FooterBar>
      <AddNewButton
        @add="addNew"
        @drag-start="adding = true"
        @drag-end="adding = false"
      />
      <LabelButton
        v-model:text="layoutStore.labelText"
        @drag-start="labelDragging = true"
        @drag-end="labelDragging = false"
      />
      <SettingsMenu />
    </FooterBar>
  </main>
</template>

<style scoped>
/* 主框体：桌面窗口大小，固定 413 × 917，居中显示在桌面背景上 */
.todo-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 413px;
  height: 917px;
  margin: auto;
  padding: 16px;
  background: var(--c-frame);
}
</style>
