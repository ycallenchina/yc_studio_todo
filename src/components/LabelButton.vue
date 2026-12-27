<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

import type { LabelColor } from '@/types/todo'
import { LABEL_COLORS } from '@/constants/todo'

const props = defineProps<{
  /** 按钮上显示的文字，也就是拖到任务上后添加的标签内容 */
  text: string
  /** 按钮当前的颜色；拖拽时它决定写入标题的颜色标记，没选过为 null（保持原橙色） */
  color: LabelColor | null
}>()

const emit = defineEmits<{
  'update:text': [text: string]
  /** 在颜色面板里选了颜色 */
  'update:color': [color: LabelColor]
  /** 标签按钮开始被拖拽 */
  'drag-start': []
  /** 标签按钮拖拽结束（无论放在哪里） */
  'drag-end': []
}>()

const editing = ref(false)
const draft = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

function hexOf(color?: LabelColor | null): string {
  return LABEL_COLORS.find((item) => item.key === color)?.hex ?? 'var(--c-button)'
}

const swatchHex = computed(() => hexOf(props.color))
const pillHex = computed(() => hexOf(props.color))

/* ---------- 颜色选择面板 ---------- */

const showPalette = ref(false)
const swatchEl = ref<HTMLElement | null>(null)

function togglePalette(): void {
  showPalette.value = !showPalette.value
  syncDocListener()
}

function pickColor(color: LabelColor): void {
  showPalette.value = false
  syncDocListener()
  emit('update:color', color)
}

// 点击面板外的其他地方关闭面板
function onDocClick(event: MouseEvent): void {
  if (showPalette.value && swatchEl.value && !swatchEl.value.contains(event.target as Node)) {
    showPalette.value = false
    syncDocListener()
  }
}

function syncDocListener(): void {
  if (showPalette.value) {
    document.addEventListener('click', onDocClick)
  } else {
    document.removeEventListener('click', onDocClick)
  }
}

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
})

/* ---------- 改名 ---------- */

/** 进入改名状态：把输入框显示出来并聚焦 */
async function startEdit(): Promise<void> {
  if (editing.value) return
  draft.value = props.text
  showPalette.value = false
  editing.value = true
  // 输入框是 v-if 渲染的，要等下一帧才能拿到
  await nextTick()
  inputEl.value?.focus()
  inputEl.value?.select()
}

function commit(): void {
  if (!editing.value) return
  editing.value = false
  showPalette.value = false
  syncDocListener()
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
    改名时最左边是颜色块：点开有五种颜色可选，选完按钮和任务上的标签都变成这个颜色。
    改名时关闭拖拽，否则在输入框里选文字会误触发拖拽。
  -->
  <div class="label-button">
    <div v-if="editing" class="label-editor-row">
      <div ref="swatchEl" class="swatch-area">
        <!-- mousedown.prevent：点击色块时不让输入框失焦，否则会直接结束编辑 -->
        <button
          type="button"
          class="swatch"
          :style="{ background: swatchHex }"
          title="Pick label color"
          @click.stop="togglePalette"
          @mousedown.prevent
        />
        <div v-if="showPalette" class="palette">
          <button
            v-for="item in LABEL_COLORS"
            :key="item.key"
            type="button"
            class="palette-dot"
            :style="{ background: item.hex }"
            :title="item.label"
            @click.stop="pickColor(item.key)"
            @mousedown.prevent
          />
        </div>
      </div>
      <input
        ref="inputEl"
        v-model="draft"
        class="label-editor"
        type="text"
        placeholder="Label name"
        @keydown.enter.prevent="commit"
        @keydown.esc.prevent="commit"
        @blur="commit"
      >
    </div>
    <button
      v-else
      type="button"
      class="label-handle"
      :style="{ background: pillHex }"
      draggable="true"
      title="Click to rename, drag onto a task to add this label"
      @click="startEdit"
      @dragstart="onDragStart"
      @dragend="emit('drag-end')"
    >
    <svg class="label-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M2 2h5.586a1 1 0 0 1 .707.293l6.414 6.414a1 1 0 0 1 0 1.414l-5.586 5.586a1 1 0 0 1-1.414 0L2.293 9.293A1 1 0 0 1 2 8.586V3a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <circle cx="5" cy="5" r="1.5" fill="currentColor" />
    </svg>
      <span class="label-text">{{ text }}</span>
    </button>
  </div>
</template>

<style scoped>
.label-button {
  flex: none;
  /* 按钮和改名输入框共用同一个固定宽度，不随内容伸缩；想调宽窄改这一个值 */
  --label-width: 108px;
}

/* 改名行：色块在输入框左边 */
.label-editor-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.swatch-area {
  position: relative;
  flex: none;
}

.swatch {
  width: 18px;
  height: 18px;
  padding: 0;
  border: 1px solid rgb(0 0 0 / 20%);
  border-radius: 50%;
  cursor: pointer;
}

.swatch:hover {
  box-shadow: 0 0 0 2px rgb(255 255 255 / 35%);
}

.palette {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  z-index: 10;
  display: flex;
  gap: 6px;
  padding: 6px 8px;
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 8px;
  background: var(--c-menu);
  box-shadow: 0 4px 12px rgb(0 0 0 / 18%);
  transform: translateX(-50%);
}

.palette-dot {
  width: 16px;
  height: 16px;
  padding: 0;
  border: 1px solid rgb(0 0 0 / 20%);
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.15s ease;
}

.palette-dot:hover {
  transform: scale(1.2);
}

.label-handle,
.label-editor {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: var(--label-width);
  padding: 6px 12px;
  border: none;
  border-radius: 6px;
  color: var(--text-on-dark);
  font: inherit;
}

.label-handle {
  cursor: grab;
  color: var(--c-frame);
  font-weight: 600;
  justify-content: center;
  overflow: hidden;
}

.label-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.label-editor {
  background: #ffffff00;
  cursor: text;
}
</style>
