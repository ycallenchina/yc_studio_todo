<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'

import AddNewButton from '@/components/AddNewButton.vue'
import DeleteBox from '@/components/DeleteBox.vue'
import FlyingTodo from '@/components/FlyingTodo.vue'
import type { FlightVariant, Rect } from '@/components/FlyingTodo.vue'
import FooterBar from '@/components/FooterBar.vue'
import LabelButton from '@/components/LabelButton.vue'
import ListTitle from '@/components/ListTitle.vue'
import SettingsMenu from '@/components/SettingsMenu.vue'
import SleepOverlay from '@/components/SleepOverlay.vue'
import TabBar from '@/components/TabBar.vue'
import TodoList from '@/components/TodoList.vue'
import type { LabelColor, TodoStatus } from '@/types/todo'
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

/** 拖拽时可以放置任务的页签：四个都能放，拖进 Completed 就是完成状态 */
const DROPPABLE_TABS: readonly TodoStatus[] = TABS.map((tab) => tab.key)

const visibleTodos = computed(() => todoStore.todosByStatus(layoutStore.activeTab))

/** 有任务拖到页签上松手：吸进目标页签，落到那个页签对应的状态里 */
function dropOnTab(key: TodoStatus): void {
  const id = draggingId.value
  if (!id) return
  // 拖回当前页签等于没有变化，不播动画也不动数据
  if (key === layoutStore.activeTab) return
  const todo = todoStore.todos.find((item) => item.id === id)
  if (!todo) return
  beginFlight({
    action: { kind: 'status', id, target: key },
    variant: 'todo',
    // 拖进 Completed 就是完成状态，飞行途中勾选框就画好钩子
    checked: key === 'completed',
    title: todo.title,
    from: itemRect(id),
    to: tabRect(key),
  })
}

/** 标签按钮是否正被拖拽 */
const labelDragging = ref(false)

/** 标签落上任务后的短暂标记，驱动“接住”下沉动画和标签弹出动画 */
interface LabelFlash {
  id: string
  /** 落上去的标签文字 */
  tag: string
  /** 这次是否真的新增了标签（任务里已有同样标签时不新增，就不播标签弹出） */
  added: boolean
  /** 递增序号，连续拖放时让动画重新触发 */
  nonce: number
}

const labelFlash = ref<LabelFlash | null>(null)
let labelFlashTimer: ReturnType<typeof setTimeout> | undefined
let labelFlashNonce = 0

/** 标签按钮拖到某条任务上松手：把按钮上的文字写成 #标签# 接到标题末尾；按钮选了颜色时带上颜色标记 */
async function addLabel(id: string): Promise<void> {
  const todo = todoStore.todos.find((item) => item.id === id)
  const before = todo?.title
  todoStore.appendLabel(id, layoutStore.labelText, layoutStore.labelColor ?? undefined)
  // 先清掉再设回，连续拖放到同一条任务时动画才能重新触发
  labelFlash.value = null
  await nextTick()
  labelFlash.value = {
    id,
    tag: layoutStore.labelText,
    added: todo !== undefined && todo.title !== before,
    nonce: ++labelFlashNonce,
  }
  clearTimeout(labelFlashTimer)
  labelFlashTimer = setTimeout(() => {
    labelFlash.value = null
  }, 700)
}

/** 点击 Add new：在当前列表最前面新建空白任务并进入编辑状态 */
function addNew(): void {
  editingId.value = todoStore.createBlank(layoutStore.activeTab).id
}

/** “Add new todo”按钮是否正被拖拽 */
const adding = ref(false)

/** “Add new todo”按钮拖到列表里松手：按钮被吸进列表，在落点位置新增一条空白任务并进入编辑状态 */
function insertNew(index: number): void {
  beginFlight({
    action: { kind: 'insert', index },
    variant: 'add-new',
    title: 'New todo',
    from: addNewRef.value?.getRect() ?? null,
    to: insertTargetRect(index),
  })
}

/**
 * 结束编辑：有内容就保存，内容为空则丢弃这条任务。
 *
 * 只有这条任务还在编辑中才清除编辑状态：从一条任务直接双击到另一条时，
 * 前一条的输入框会失去焦点并触发保存，不能让它把新打开的编辑关掉。
 */
function saveTitle(id: string, title: string): void {
  const trimmed = title.trim()
  if (trimmed) {
    todoStore.updateTitle(id, trimmed)
  } else {
    todoStore.remove(id)
  }
  if (editingId.value === id) editingId.value = null
}

function cancelEdit(id: string): void {
  // 新建的空白任务没有标题，放弃编辑就等于丢弃
  if (!todoStore.todos.find((todo) => todo.id === id)?.title) {
    todoStore.remove(id)
  }
  if (editingId.value === id) editingId.value = null
}

/* ---------- 吸收动画 ---------- */

/**
 * 被吸收的东西落到终点后要做的数据修改，等动画播完才执行。
 * check / status / delete 针对某条任务；insert 在列表里插入一条新任务。
 */
type FlightAction =
  | { kind: 'check'; id: string; target: TodoStatus }
  | { kind: 'status'; id: string; target: TodoStatus }
  | { kind: 'delete'; id: string }
  | { kind: 'insert'; index: number }

interface FlightState {
  /** 被吸收的任务 id；吸收按钮时为空字符串 */
  id: string
  /** 吸收途中显示的文字：任务标题、标签文字或“Add new todo” */
  title: string
  /** 吸收途中勾选框的样子：勾选完成时画好钩子，其余情况空着 */
  checked: boolean
  variant: FlightVariant
  action: FlightAction
  from: Rect
  to: Rect
}

const tabBarRef = ref<InstanceType<typeof TabBar> | null>(null)
const deleteBoxRef = ref<InstanceType<typeof DeleteBox> | null>(null)
const addNewRef = ref<InstanceType<typeof AddNewButton> | null>(null)

/** 正在被吸收的东西，同一时间只会有一个 */
const flight = ref<FlightState | null>(null)

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function pick(rect: DOMRect | null | undefined): Rect | null {
  if (!rect) return null
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
}

/** 某条任务在页面上的位置 */
function itemRect(id: string): Rect | null {
  return pick(document.querySelector<HTMLElement>(`.todo-item[data-id="${id}"]`)?.getBoundingClientRect())
}

/** 某个页签在页面上的位置 */
function tabRect(key: TodoStatus): Rect | null {
  return pick(tabBarRef.value?.getTabRect(key))
}

/** 新任务要插进去的位置：排在某条任务前就飞向那条任务，空列表就飞向列表区域 */
function insertTargetRect(index: number): Rect | null {
  const list = visibleTodos.value
  const anchor = list[Math.min(index, list.length - 1)]
  if (anchor) return itemRect(anchor.id)
  return pick(document.querySelector<HTMLElement>('.todo-list-area')?.getBoundingClientRect())
}

function applyFlightAction(action: FlightAction): void {
  if (action.kind === 'check') todoStore.toggleDone(action.id)
  else if (action.kind === 'status') todoStore.setStatus(action.id, action.target)
  else if (action.kind === 'delete') todoStore.remove(action.id)
  else editingId.value = todoStore.createBlank(layoutStore.activeTab, action.index).id
}

/**
 * 让一个东西从起点被吸进终点，动画结束后执行对应的数据修改。
 *
 * 以下情况直接改数据、不播动画：
 * - 已有东西正在被吸收（同一时间只吸收一个）
 * - 系统设置了“减少动态效果”
 * - 量不到起点或终点的位置
 */
function beginFlight(options: {
  action: FlightAction
  variant: FlightVariant
  title: string
  checked?: boolean
  from: Rect | null
  to: Rect | null
}): void {
  if (flight.value || !options.from || !options.to || prefersReducedMotion()) {
    applyFlightAction(options.action)
    return
  }
  flight.value = {
    id: 'id' in options.action ? options.action.id : '',
    title: options.title,
    checked: options.checked ?? false,
    variant: options.variant,
    action: options.action,
    from: options.from,
    to: options.to,
  }
}

/** 勾选框的钩子动画播完后由任务项调用：勾选完成或取消完成 */
function toggleTodo(id: string): void {
  const todo = todoStore.todos.find((item) => item.id === id)
  if (!todo) return
  const wasDone = todo.status === 'completed'
  const target: TodoStatus = wasDone ? 'todo' : 'completed'
  beginFlight({
    action: { kind: 'check', id, target },
    checked: !wasDone,
    variant: 'todo',
    title: todo.title,
    from: itemRect(id),
    to: tabRect(target),
  })
}

/** 有任务拖到垃圾桶上松手：吸进垃圾桶后删除 */
function deleteDragged(): void {
  const id = draggingId.value
  if (!id) return
  const todo = todoStore.todos.find((item) => item.id === id)
  if (!todo) return
  beginFlight({
    action: { kind: 'delete', id },
    variant: 'todo',
    title: todo.title,
    from: itemRect(id),
    to: pick(deleteBoxRef.value?.getRect()),
  })
}

/** 吸收动画结束：真正修改数据，目标页签亮一下 */
function finishFlight(): void {
  const current = flight.value
  if (!current) return
  flight.value = null
  applyFlightAction(current.action)
  if (current.action.kind === 'check' || current.action.kind === 'status') {
    tabBarRef.value?.flash(current.action.target)
  }
}
</script>

<template>
  <main class="todo-page" data-tauri-drag-region>
    <ListTitle title="[YC Studio" accent=" TODO]">
      <DeleteBox
        ref="deleteBoxRef"
        :dragging="draggingId !== null"
        @drop="deleteDragged"
      />
    </ListTitle>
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
      @edit="editingId = $event"
      @drag-start="draggingId = $event"
      @drag-end="draggingId = null"
      @reorder="(oldIndex, newIndex) => todoStore.reorder(layoutStore.activeTab, oldIndex, newIndex)"
      :label-dragging="labelDragging"
      :adding="adding"
      :flying-id="flight ? flight.id : null"
      :label-flash="labelFlash"
      @label-drop="addLabel"
      @insert-at="insertNew"
    />
    <FooterBar>
      <AddNewButton
        ref="addNewRef"
        @add="addNew"
        @drag-start="adding = true"
        @drag-end="adding = false"
      />
      <LabelButton
        v-model:text="layoutStore.labelText"
        v-model:color="layoutStore.labelColor"
        @drag-start="labelDragging = true"
        @drag-end="labelDragging = false"
      />
      <SettingsMenu />
    </FooterBar>
    <!-- 飞行中的那一份任务直接贴在页面上，不参与主框体的布局 -->
    <Teleport to="body">
      <FlyingTodo
        v-if="flight"
        :key="`${flight.variant}-${flight.id}-${flight.from.left}`"
        :variant="flight.variant"
        :title="flight.title"
        :checked="flight.checked"
        :from="flight.from"
        :to="flight.to"
        @done="finishFlight"
      />
    </Teleport>
    <!-- 窗口失焦时整页变暗的休眠遮罩 -->
    <SleepOverlay />
  </main>
</template>

<style scoped>
/* 主框体：桌面窗口大小，固定 413 × 917，居中显示在桌面背景上 */
.todo-page {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  /* 尺寸与圆角集中在 main.css 的 :root 变量里（--frame-width / --frame-height / --frame-radius），
     这是浏览器阶段的固定预览尺寸 */
  width: var(--frame-width);
  height: var(--frame-height);
  margin: auto;
  padding: 16px;
  background: var(--c-frame);
  border-radius: var(--frame-radius);
}

/*
 * 桌面应用（Tauri）里窗口就是框体本身：框体跟随窗口的真实大小（弹性），
 * 不管 DPI 缩放把配置尺寸解释成什么，框体始终和视口严丝合缝、不出现滚动条。
 * 下限（320×600）由窗口配置的 minWidth / minHeight 锁定。
 */
body.is-tauri .todo-page {
  width: 100vw;
  height: 100dvh;
}
</style>
