<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

import type { Todo } from '@/types/todo'
import TitleText from '@/components/TitleText.vue'
import { playBing } from '@/utils/sounds'

const props = defineProps<{
  todo: Todo
  /** 是否处于编辑标题状态 */
  editing: boolean
  /** 是否有标签按钮正被拖拽（此时任务项才是放置目标） */
  labelDragging: boolean
  /** 这条任务正飞向目标页签（勾选动画的第二段），原位置在此期间收起 */
  leaving: boolean
  /** 标签刚落到这条任务上，驱动“接住”下沉动画和标签弹出动画 */
  labelFlash: { id: string; tag: string; added: boolean; nonce: number } | null
}>()

const emit = defineEmits<{
  /** 勾选框被点击。等钩子的动画播完后才发出，由页面接手后面的飞入动画 */
  toggle: []
  /** 双击任务，请求进入编辑状态 */
  edit: []
  /** 结束编辑并提交标题 */
  save: [title: string]
  /** 结束编辑并放弃修改 */
  cancel: []
  /** 标签按钮拖到这条任务上松手 */
  'label-drop': []
}>()

/* ---------- 勾选框 ---------- */

/** 钩子从左往右画完的时间 */
const CHECK_MS = 500
/** 取消完成时钩子收回的时间，比画出来快一些，避免等待 */
const UNCHECK_MS = 300

/**
 * 勾选框的本地状态。
 *
 * 数据里的状态要等飞入动画结束才改，所以点击后的 0.5 秒里靠这个本地状态撑住勾选框的外观：
 * - checking：刚点了“完成”，钩子正在画出，之后一直保持画好的样子，直到数据状态改变
 * - unchecking：刚点了“取消完成”，钩子正在收回，之后一直保持空的样子，直到数据状态改变
 */
const checkState = ref<'idle' | 'checking' | 'unchecking'>('idle')
const isDone = computed(() => props.todo.status === 'completed')
const checked = computed(() => {
  if (checkState.value === 'checking') return true
  if (checkState.value === 'unchecking') return false
  return isDone.value
})

// 数据状态改变后，勾选框的外观直接由数据决定，本地状态退出
watch(isDone, () => {
  checkState.value = 'idle'
})

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

// 动画等待期间任务可能被删掉（例如导入数据），届时不再通知页面
let alive = true

onBeforeUnmount(() => {
  alive = false
})

async function onCheck(): Promise<void> {
  // 动画进行中忽略再次点击
  if (checkState.value !== 'idle') return
  if (isDone.value) {
    checkState.value = 'unchecking'
    await wait(UNCHECK_MS)
  } else {
    checkState.value = 'checking'
    // 勾选完成的"bing"：不 await，避免音效的异步过程挤占钩子动画的时序
    void playBing()
    await wait(CHECK_MS)
  }
  if (alive) emit('toggle')
}

/* ---------- 编辑标题 ---------- */

/** 双击任务进入编辑状态；正在编辑或正在飞走的任务不响应 */
function onDoubleClick(): void {
  if (props.editing || props.leaving) return
  // 双击会选中一个词，进入编辑前先清掉选区，否则输入框里的文字会被选中状态干扰
  window.getSelection()?.removeAllRanges()
  emit('edit')
}

const draft = ref('')
const inputEl = ref<HTMLTextAreaElement | null>(null)
// 防止回车提交后，输入框失焦又触发一次提交
let finished = false

/**
 * 让编辑框的高度自动等于内容的高度。
 *
 * textarea 不会自己变高，所以每次内容变化都：先把高度重置为 auto（拿到真实的
 * 内容高度 scrollHeight），再按它定高。删字时同样处理，高度才会缩回去。
 */
function resizeEditor(): void {
  const el = inputEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

// 进入编辑状态时填入当前标题并聚焦（输入框是 v-if 渲染的，要等下一帧才能拿到）
watch(() => props.editing, async (editing) => {
  if (!editing) return
  draft.value = props.todo.title
  finished = false
  await nextTick()
  resizeEditor()
  inputEl.value?.focus()
}, { immediate: true })

// 内容一变就调高度；nextTick 等 DOM 更新完才能量到新的 scrollHeight
watch(draft, () => {
  void nextTick(resizeEditor)
})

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

/* ---------- 标签按钮的放置目标 ---------- */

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

/* ---------- 飞走时原位置收起 ---------- */

const itemEl = ref<HTMLElement | null>(null)
const leaveStyle = ref<Record<string, string>>({})

watch(() => props.leaving, async (leaving) => {
  const el = itemEl.value
  if (!leaving || !el) return
  // 先把当前高度固定住，再改成 0，高度才能产生过渡
  leaveStyle.value = { height: `${el.offsetHeight}px` }
  await nextTick()
  // 读一次布局高度，让浏览器先按起始高度排版，接下来的改动才会过渡而不是直接跳变
  void el.offsetHeight
  leaveStyle.value = {
    height: '0px',
    paddingTop: '0px',
    paddingBottom: '0px',
    opacity: '0',
  }
})
</script>

<template>
  <li
    ref="itemEl"
    class="todo-item"
    :class="{
      'is-editing': editing,
      'is-leaving': leaving,
      'is-received': labelFlash?.id === todo.id,
      'drop-target': labelOver,
    }"
    :style="leaveStyle"
    :data-id="todo.id"
    @dblclick="onDoubleClick"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <button
      type="button"
      class="checkbox"
      :class="{ 'is-checked': checked, 'is-unchecking': checkState === 'unchecking' }"
      role="checkbox"
      :aria-checked="checked"
      :aria-label="checked ? 'Mark as not completed' : 'Mark as completed'"
      :disabled="editing || leaving"
      @click.stop="onCheck"
      @dblclick.stop
    >
      <svg class="check" viewBox="0 0 12 10" aria-hidden="true">
        <path class="check-path" d="M1.5 5.2 L4.3 8 L10.5 1.6" pathLength="1" />
      </svg>
    </button>
    <!-- 编辑时显示带 # 的原文，保存后由 TitleText 把 #标签# 显示成标签样式。
         用 textarea 而不是 input：内容长时自动换行，配合 resizeEditor 高度自动跟随 -->
    <textarea
      v-if="editing"
      ref="inputEl"
      v-model="draft"
      class="editor"
      rows="1"
      placeholder="Type a task and press Enter"
      @keydown.enter.prevent="submit"
      @keydown.esc.prevent="cancel"
      @blur="submit"
    ></textarea>
    <TitleText
      v-else
      :title="todo.title"
      :done="checked"
      :pop-tag="labelFlash?.id === todo.id && labelFlash.added ? labelFlash.tag : null"
    />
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
  /* 平时全透明；拖拽时的框体色由全局 .dragging-ghost 提供 */
  background: transparent;
  color: var(--text-on-dark);
  cursor: pointer;
}

.todo-item.drop-target {
  background: var(--c-drop);
}

/* 标签落到这条任务上：往下沉一小段再回弹，像接住了东西 */
.todo-item.is-received {
  animation: item-received 0.4s cubic-bezier(0.3, 0, 0.3, 1);
}

@keyframes item-received {
  0% {
    transform: translateY(0);
  }

  35% {
    transform: translateY(5px);
  }

  100% {
    transform: translateY(0);
  }
}

/* 飞走期间：原位置收起，给飞出去的那一份让位 */
.todo-item.is-leaving {
  min-height: 0;
  overflow: hidden;
  pointer-events: none;
  transition:
    height 0.65s cubic-bezier(0.4, 0, 0.6, 1),
    padding 0.65s cubic-bezier(0.4, 0, 0.6, 1),
    opacity 0.65s ease;
}

/* ---------- 勾选框 ---------- */

.checkbox {
  position: relative;
  flex: none;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid rgb(255 255 255 / 38%);
  border-radius: 4px;
  /* 未完成：半透明玻璃 */
  background: rgb(255 255 255 / 13%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 28%),
    0 1px 3px rgb(0 0 0 / 12%);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  cursor: pointer;
  transition:
    background-color 0.25s ease,
    border-color 0.25s ease,
    box-shadow 0.25s ease,
    transform 0.15s ease;
}

.checkbox:hover {
  background: rgb(255 255 255 / 22%);
  border-color: rgb(255 255 255 / 55%);
}

.checkbox:active {
  transform: scale(0.88);
}

.checkbox:focus-visible {
  outline: 2px solid var(--c-drop);
  outline-offset: 2px;
}

.checkbox:disabled {
  cursor: default;
  opacity: 0.6;
}

/* 已完成：绿色底 */
.checkbox.is-checked {
  border-color: rgb(0 0 0 / 10%);
  background: #8DD19E;
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 28%),
    0 1px 4px rgb(0 0 0 / 18%);
}

.checkbox.is-checked:active {
  background: #36a8671a;
}

.check {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

/* 灰色钩子：用虚线长度控制，偏移量为 1 时完全隐藏，为 0 时完整画出 */
.check-path {
  transform-origin: center;
  transform: scale(0.8);
  fill: none;
  stroke: #2d2d2db8;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 0.5s cubic-bezier(0.45, 0, 0.3, 1);
}

.checkbox.is-checked .check-path {
  stroke-dashoffset: 0;
}

/* 取消完成时钩子收回得快一些 */
.checkbox.is-unchecking .check-path {
  transition-duration: 0.3s;
}

/* ---------- 编辑与内容 ---------- */

.editor {
  flex: 1;
  min-width: 120px;
  display: block;
  padding: 4px 8px;
  font: inherit;
  /* 高度由 resizeEditor 按内容自动调整，这里禁止手动拉伸、隐藏滚动条 */
  resize: none;
  overflow: hidden;
  /* 编辑框体：和页签栏一致的半透明玻璃 */
  color: var(--text-on-dark);
  background: rgb(255 255 255 / 10%);
  border: 1px solid rgb(255 255 255 / 22%);
  border-radius: 4px;
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  cursor: text;
}

.editor::placeholder {
  color: rgb(255 255 255 / 45%);
}
</style>
