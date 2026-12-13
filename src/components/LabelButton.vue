<script setup lang="ts">
import { nextTick, ref } from 'vue'

const props = defineProps<{
  /** 按钮上显示的文字，也就是拖到任务上后添加的标签内容 */
  text: string
}>()

const emit = defineEmits<{
  'update:text': [text: string]
  /** 标签按钮开始被拖拽 */
  'drag-start': []
  /** 标签按钮拖拽结束（无论放在哪里） */
  'drag-end': []
}>()

const editing = ref(false)
const draft = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

/** 进入改名状态：把输入框显示出来并聚焦 */
async function startEdit(): Promise<void> {
  if (editing.value) return
  draft.value = props.text
  editing.value = true
  // 输入框是 v-if 渲染的，要等下一帧才能拿到
  await nextTick()
  inputEl.value?.focus()
  inputEl.value?.select()
}

function commit(): void {
  if (!editing.value) return
  editing.value = false
  emit('update:text', draft.value.trim())
}

function onDragStart(event: DragEvent): void {
  // Firefox 要求必须写入数据才允许开始拖拽
  event.dataTransfer?.setData('text/plain', props.text)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
  emit('drag-start')
}
</script>

<template>
  <!--
    点击按钮 = 改名；按住拖动 = 把标签拖给任务。
    改名时关闭拖拽，否则在输入框里选文字会误触发拖拽。
  -->
  <div class="label-button">
    <input
      v-if="editing"
      ref="inputEl"
      v-model="draft"
      class="label-editor"
      type="text"
      placeholder="Label name"
      @keydown.enter.prevent="commit"
      @keydown.esc.prevent="commit"
      @blur="commit"
    >
    <button
      v-else
      type="button"
      class="label-handle"
      draggable="true"
      title="Click to rename, drag onto a task to add this label"
      @click="startEdit"
      @dragstart="onDragStart"
      @dragend="emit('drag-end')"
    >
      <svg class="label-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path
          d="M11.3 1.7a1.2 1.2 0 0 1 1.7 0l1.3 1.3a1.2 1.2 0 0 1 0 1.7l-8.6 8.6-3.2.9.9-3.2 8.6-8.6Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.3"
          stroke-linejoin="round"
        />
      </svg>
      <span class="label-text">{{ text }}</span>
    </button>
  </div>
</template>

<style scoped>
.label-handle,
.label-editor {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: none;
  border-radius: 6px;
  background: var(--c-button);
  color: var(--text-on-light);
  font: inherit;
}

.label-handle {
  cursor: grab;
}

.label-editor {
  width: 140px;
  background: #ffffff;
  cursor: text;
}
</style>
