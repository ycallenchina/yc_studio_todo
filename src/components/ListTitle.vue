<script setup lang="ts">
import { computed } from 'vue'
import WindowControls from '@/components/WindowControls.vue'

const props = defineProps<{
  title: string
  /** 标题的后半段，和前半段分开渲染，各用各的样式（不传就没有后半段） */
  accent?: string
}>()

/* ---------- 标题逐字闪白 ---------- */

/** 一轮扫过的总时长（毫秒） */
const CYCLE_MS = 2000

/** 把两段标题各自拆成单字数组，逐字包 span 接上递增延迟 */
const mainChars = computed(() => [...props.title])
const accentChars = computed(() => [...(props.accent ?? '')])
const totalChars = computed(() => mainChars.value.length + accentChars.value.length)

/** 第 globalIndex 个字的闪白延迟：把一轮时长平分给每个字 */
function delayFor(globalIndex: number): string {
  return `${Math.round((globalIndex * CYCLE_MS) / Math.max(totalChars.value, 1))}ms`
}
</script>

<template>
  <!--
    标题栏：标题绝对定位居中；右侧三分之一是放置目标区（例如删除任务的垃圾桶），
    铺满整条高度，悬停时的颜色才能覆盖到边缘。
    标题拆成两段：.title-main 和 .title-accent 各自可以单独设置样式。
    data-tauri-drag-region：桌面应用（无边框窗口）里按住标题栏空白处可拖动整个窗口；
    该属性只对元素本身生效，垃圾桶等子元素不受影响。
  -->
  <header class="list-title" data-tauri-drag-region>
    <WindowControls />
    <h1 class="title-text">
      <span class="title-main"><span v-for="(ch, i) in mainChars" :key="`m${i}`" class="glow-char" :style="{ animationDelay: delayFor(i) }">{{ ch }}</span></span><span v-if="accent" class="title-accent"><span v-for="(ch, i) in accentChars" :key="`a${i}`" class="glow-char" :style="{ animationDelay: delayFor(mainChars.length + i) }">{{ ch }}</span></span>
    </h1>
    <div class="title-side">
      <slot />
    </div>
  </header>
</template>

<style scoped>
.list-title {
  position: relative;
  min-height: 44px;
  padding: 6px 12px;
  border-radius: 8px;
  background: var(--c-title-frame);
}

.title-text {
  position: absolute;
  top: 50%;
  right: 0;
  left: 0;
  margin: 0;
  color: var(--text-on-dark);
  font-size: 20px;
  font-weight: 600;
  text-align: center;
  transform: translateY(-50%);
  pointer-events: none;
}

/* 两段标题的公共样式；想单独定制就写在 .title-main / .title-accent 里 */
.title-main {
  color: #E3CD98;
  /* color: inherit; */
}

.title-accent {
  /* 占位：先用黄色提醒你这两段是分开的，改成你要的样子即可 */
  color: var(--c-tag);
}

/* ---------- 标题逐字闪白 ---------- */

/*
 * 每个字一份相同动画，靠 animationDelay 错开成“逐个扫过”的效果。
 * 用 filter 提亮 + 去色来“闪白”，不改动文字本身的颜色，两段各自的底色不受影响。
 * 窗口失焦（body.is-sleeping，见 SleepOverlay）时动画整个停掉，恢复焦点自动从头扫起。
 */
.glow-char {
  display: inline-block;
  white-space: pre;
  animation: char-flash 2s linear infinite;
}

@keyframes char-flash {
  0% {
    filter: brightness(2.4) saturate(0);
    text-shadow: 0 0 6px rgb(255 255 255 / 65%);
  }

  15%, 100% {
    filter: brightness(1);
    text-shadow: none;
  }
}

/* 系统开了“减少动态效果”就不闪 */
@media (prefers-reduced-motion: reduce) {
  .glow-char {
    animation: none;
  }
}

/* 窗口失焦（休眠，body.is-sleeping 由 SleepOverlay 维护）：动画整个停掉，
   文字回到各自底色；恢复焦点后动画重新从头扫起 */
body.is-sleeping .glow-char {
  animation: none;
}

/* 左侧三分之一：整个高度都交给插槽里的放置目标（垃圾桶在左，窗口按钮在右） */
.title-side {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  display: flex;
  width: 33.333%;
}
</style>
