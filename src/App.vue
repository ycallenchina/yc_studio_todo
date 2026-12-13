<script setup lang="ts">
import { computed, ref } from 'vue'

import AddNewButton from '@/components/AddNewButton.vue'
import FlyingTodo from '@/components/FlyingTodo.vue'
import type { Rect } from '@/components/FlyingTodo.vue'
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

/* ---------- 勾选后的飞入动画 ---------- */

interface FlightState {
  id: string
  title: string
  labels: string[]
  checked: boolean
  from: Rect
  to: Rect
}

const tabBarRef = ref<InstanceType<typeof TabBar> | null>(null)

/** 正在飞向目标页签的任务，同一时间只会有一个 */
const flight = ref<FlightState | null>(null)

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 勾选框的钩子动画播完后由任务项调用。
 *
 * 做法是复制一份任务项，让它沿抛物线飞向目标页签；原位置同时收起。
 * 等飞行结束才真正修改数据，所以页面不会出现突然消失、突然出现的跳变。
 */
function toggleTodo(id: string): void {
  const todo = todoStore.todos.find((item) => item.id === id)
  if (!todo) return
  const wasDone = todo.status === 'completed'
  const target: TodoStatus = wasDone ? 'todo' : 'completed'

  const targetRect = tabBarRef.value?.getTabRect(target)
  const sourceRect = document
    .querySelector<HTMLElement>(`.todo-item[data-id="${id}"]`)
    ?.getBoundingClientRect()
  // 以下情况直接改数据、不播飞行动画：
  // - 已有一条任务正在飞（同一时间只飞一条）
  // - 系统设置了“减少动态效果”
  // - 量不到起点或终点的位置
  if (flight.value || !targetRect || !sourceRect || prefersReducedMotion()) {
    todoStore.toggleDone(id)
    return
  }

  const pick = (rect: DOMRect): Rect => ({
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  })

  flight.value = {
    id,
    title: todo.title,
    labels: [...todo.labels],
    checked: !wasDone,
    from: pick(sourceRect),
    to: pick(targetRect),
  }
}

/** 飞行结束：真正修改数据，目标页签弹一下 */
function finishFlight(): void {
  const current = flight.value
  if (!current) return
  const wasDone = todoStore.todos.find((item) => item.id === current.id)?.status === 'completed'
  flight.value = null
  todoStore.toggleDone(current.id)
  tabBarRef.value?.bounce(wasDone ? 'todo' : 'completed')
}
</script>

<template>
  <main class="todo-page">
    <ListTitle title="[GLASS TODO]" />
    <TabBar
      ref="tabBarRef"
      v-model="layoutStore.activeTab"
      :tabs="TABS"
      :dragging="draggingId !== null"
      :droppable="DROPPABLE_TABS"
      @drop="dropOnTab"
    />
    <TodoList
      :todos="visibleTodos"
      :editing-id="editingId"
      @toggle="toggleTodo"
      @save="saveTitle"
      @cancel="cancelEdit"
      @drag-start="draggingId = $event"
      @drag-end="draggingId = null"
      @reorder="(oldIndex, newIndex) => todoStore.reorder(layoutStore.activeTab, oldIndex, newIndex)"
      :label-dragging="labelDragging"
      :adding="adding"
      :flying-id="flight ? flight.id : null"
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
    <!-- 飞行中的那一份任务直接贴在页面上，不参与主框体的布局 -->
    <Teleport to="body">
      <FlyingTodo
        v-if="flight"
        :key="flight.id"
        :title="flight.title"
        :labels="flight.labels"
        :checked="flight.checked"
        :from="flight.from"
        :to="flight.to"
        @done="finishFlight"
      />
    </Teleport>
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
