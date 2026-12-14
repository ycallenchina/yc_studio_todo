<script setup lang="ts">
defineProps<{
  title: string
}>()
</script>

<template>
  <!--
    标题栏：标题绝对定位居中；右侧三分之一是放置目标区（例如删除任务的垃圾桶），
    铺满整条高度，悬停时的颜色才能覆盖到边缘。
  -->
  <header class="list-title">
    <h1 class="title-text">{{ title }}</h1>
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
  background: var(--c-section);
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
