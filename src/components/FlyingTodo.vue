<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { FLIGHT_MS } from '@/constants/todo'
import TitleText from '@/components/TitleText.vue'

/** 页面上的一块矩形区域，取自 getBoundingClientRect 的四个关键值 */
export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** 被吸收的东西长什么样：任务项或新增按钮 */
export type FlightVariant = 'todo' | 'add-new'

const props = withDefaults(defineProps<{
  /** 任务项时显示的标题，里面的 #标签# 会显示成标签样式 */
  title: string
  /** 任务项时勾选框的样子：完成时画好钩子，其余情况空着 */
  checked?: boolean
  variant?: FlightVariant
  /** 起点是任务项或按钮在页面上的位置 */
  from: Rect
  /** 终点是目标在页面上的位置 */
  to: Rect
}>(), {
  checked: false,
  variant: 'todo',
})

const emit = defineEmits<{
  /** 吸收结束 */
  done: []
}>()

/**
 * 两种走法：
 * - todo：被吸进目标，仿 macOS 把窗口“吸”进程序坞——朝目标平滑滑动，
 *   靠近目标的一端逐渐收窄成梯形，前半段保持大小、后半段迅速缩小，最后淡出。
 * - add-new：像从按钮里“发”出来的一条空白任务——从小长到正常大小，
 *   滑到落点后由真正的任务接替，不收窄、不淡出。
 *
 * 外层和内层各管一件事，才能各自使用不同的缓动：
 * - 外层：位移和淡出
 * - 内层：缩放和收窄
 */
const emitting = computed(() => props.variant === 'add-new')

/**
 * 外层盒子的位置和大小。
 *
 * 被吸收时和起点一样大；被“发”出来时是一条正常大小的任务，
 * 盒子按终点的大小摆，中心对在起点上，再从小长大。
 */
const boxStyle = computed(() => {
  if (emitting.value) {
    return {
      left: `${props.from.left + props.from.width / 2 - props.to.width / 2}px`,
      top: `${props.from.top + props.from.height / 2 - props.to.height / 2}px`,
      width: `${props.to.width}px`,
      height: `${props.to.height}px`,
    }
  }
  return {
    left: `${props.from.left}px`,
    top: `${props.from.top}px`,
    width: `${props.from.width}px`,
    height: `${props.from.height}px`,
  }
})
const outerEl = ref<HTMLElement | null>(null)
const innerEl = ref<HTMLElement | null>(null)

type Side = 'top' | 'bottom' | 'left' | 'right'

/**
 * 收窄到给定程度时四个角的位置。四个角的顺序固定，浏览器才能在两组值之间过渡。
 * leading 指靠近目标的那条边，只有它会收窄。
 */
function corners(leading: Side, progress: number): string[] {
  // 收窄后，靠近目标那条边剩下的宽度比例：从 100% 收到 6%
  const width = 1 - 0.94 * progress
  const near = `${50 - (width / 2) * 100}%`
  const far = `${50 + (width / 2) * 100}%`
  switch (leading) {
    case 'top': return ['0% 0%', '100% 0%', `${far} 100%`, `${near} 100%`]
    case 'bottom': return [`${near} 0%`, `${far} 0%`, '100% 100%', '0% 100%']
    case 'left': return [`0% ${near}`, '100% 0%', '100% 100%', `0% ${far}`]
    default: return ['0% 0%', `100% ${near}`, `100% ${far}`, '0% 100%']
  }
}

function polygon(leading: Side, progress: number): string {
  return `polygon(${corners(leading, progress).join(', ')})`
}

onMounted(() => {
  const outer = outerEl.value
  const inner = innerEl.value
  if (!outer || !inner) return
  const { from, to } = props
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)

  // 位移：先快后慢，稳稳滑到终点
  const move = outer.animate(
    [{ transform: 'translate(0, 0)' }, { transform: `translate(${dx}px, ${dy}px)` }],
    { duration: FLIGHT_MS, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' },
  )

  if (emitting.value) {
    // 新增任务：从小长到正常大小，前段长得快、落点前放缓
    inner.animate(
      [{ transform: 'scale(0.4)' }, { transform: 'scale(1)' }],
      { duration: FLIGHT_MS, easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)', fill: 'forwards' },
    )
  } else {
    // 被吸收：目标主要在哪个方向，就收窄那条边
    let leading: Side
    if (Math.abs(dx) > Math.abs(dy)) {
      leading = dx > 0 ? 'right' : 'left'
    } else {
      leading = dy > 0 ? 'bottom' : 'top'
    }

    // 缩放：前半段保持大小，后半段迅速缩小
    inner.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(0.12)' }],
      { duration: FLIGHT_MS, easing: 'cubic-bezier(0.6, 0, 0.85, 0.5)', fill: 'forwards' },
    )
    // 收窄：全程逐渐进行
    inner.animate(
      [{ clipPath: polygon(leading, 0) }, { clipPath: polygon(leading, 1) }],
      { duration: FLIGHT_MS, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' },
    )
    // 淡出：只在最后一段
    outer.animate(
      [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.7 },
        { opacity: 0, offset: 1 },
      ],
      { duration: FLIGHT_MS, easing: 'linear', fill: 'forwards' },
    )
  }

  // 动画被取消（例如页面关闭）时也算结束，避免页面一直等着
  move.onfinish = () => emit('done')
  move.oncancel = () => emit('done')
  pending = move
})

let pending: Animation | null = null

onBeforeUnmount(() => {
  pending?.cancel()
  pending = null
})
</script>

<template>
  <div
    ref="outerEl"
    class="flying-todo"
    :style="boxStyle"
  >
    <div ref="innerEl" class="flying-todo-body">
      <span class="checkbox" :class="{ 'is-checked': props.checked }">
        <svg v-if="props.variant === 'todo'" class="check" viewBox="0 0 12 10" aria-hidden="true">
          <path class="check-path" d="M1.5 5.2 L4.3 8 L10.5 1.6" pathLength="1" />
        </svg>
      </span>
      <TitleText v-if="props.variant === 'todo'" :title="props.title" :done="props.checked" />
      <!-- 被发出来的空白任务：灰色的占位文字 -->
      <span v-else class="placeholder">{{ props.title }}</span>
    </div>
  </div>
</template>

<style scoped>
/* 直接贴在页面上，不受主框体的布局影响 */
.flying-todo {
  position: fixed;
  z-index: 1000;
  color: var(--text-on-light);
  pointer-events: none;
  will-change: transform, opacity;
}

.flying-todo-body {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--c-item);
  white-space: nowrap;
  transform-origin: center;
  will-change: transform, clip-path;
}

/* 被发出来的空白任务：灰色的占位文字 */
.placeholder {
  color: #6b7686;
}

.checkbox {
  flex: none;
  width: 20px;
  height: 20px;
  border: 1px solid rgb(0 0 0 / 10%);
  border-radius: 6px;
  background: rgb(255 255 255 / 13%);
}

.checkbox.is-checked {
  background: #3dba73;
}

.check {
  display: block;
  width: 100%;
  height: 100%;
}

.check-path {
  fill: none;
  stroke: #cfd6d2;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}

.checkbox.is-checked .check-path {
  stroke-dashoffset: 0;
}
</style>
