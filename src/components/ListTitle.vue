<script setup lang="ts">
defineProps<{
  title: string
  /** 标题的后半段，和前半段分开渲染，各用各的样式（不传就没有后半段） */
  accent?: string
}>()
</script>

<template>
  <!--
    标题栏：标题绝对定位居中；右侧三分之一是放置目标区（例如删除任务的垃圾桶），
    铺满整条高度，悬停时的颜色才能覆盖到边缘。
    标题拆成两段：.title-main 和 .title-accent 各自可以单独设置样式。
  -->
  <header class="list-title">
    <h1 class="title-text">
      <span class="title-main">{{ title }}</span><span v-if="accent" class="title-accent">{{ accent }}</span>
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

/* 右侧三分之一：整个高度都交给插槽里的放置目标 */
.title-side {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  width: 33.333%;
}
</style>
