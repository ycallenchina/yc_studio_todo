<script setup lang="ts">
import { computed } from 'vue'

import { LABEL_COLORS } from '@/constants/todo'
import { parseTitle } from '@/utils/titleTags'

/**
 * 任务标题的显示：把标题里成对的 #标签# 显示成标签样式，其余文字原样显示。
 *
 * 标签的颜色只看文本标记：`#内容#y#` 是黄色、`#内容#r#` 是红色，
 * 没有标记的用默认色。任务项和飞行中的任务副本都用它，保证两处显示一致。
 */
const props = withDefaults(defineProps<{
  title: string
  /** 是否显示成已完成（变灰并加删除线） */
  done?: boolean
  /** 刚落到这条任务上的标签文字，对应的标签块播放弹出动画 */
  popTag?: string | null
}>(), {
  done: false,
  popTag: null,
})

const parts = computed(() => parseTitle(props.title))

function tagColor(color?: string): string {
  return LABEL_COLORS.find((item) => item.key === color)?.hex ?? 'var(--c-tag)'
}
</script>

<template>
  <span class="title" :class="{ done }">
    <template v-for="(part, index) in parts" :key="index">
      <span
        v-if="part.type === 'tag'"
        class="tag"
        :class="{ 'tag-pop': props.popTag === part.value }"
        :style="{ background: tagColor(part.color) }"
      >{{ part.value }}</span>
      <template v-else>{{ part.value }}</template>
    </template>
  </span>
</template>

<style scoped>
.title {
  /* 坑：任务项是 flex-wrap 容器，这里不设 flex: 1 的话，标题按“整段文字的最宽宽度”参与换行计算，
     内容一长整个标题就会被排到下一行，第一行只剩勾选框。flex: 1 1 0% 让它从 0 开始参与分配，
     永远和勾选框同处一行，文字长了在原地换行。min-width: 0 允许它压到比文字最宽处更窄。 */
  flex: 1 1 0%;
  min-width: 0;
}

.title.done {
  /* 已完成的文字保持白色，只用删除线区分 */
  text-decoration: line-through;
  color: var(--text-on-gray);
}

.tag {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--c-tag);
  color: var(--c-frame);
  font-size: 13px;
  font-weight: 600;
}

/* 标签刚落上来：从缩小淡入弹到正常大小，和任务项的下沉动画同时开始 */
.tag-pop {
  animation: tag-pop 0.4s cubic-bezier(0.3, 0, 0.3, 1);
}

@keyframes tag-pop {
  0% {
    transform: scale(0.4);
    opacity: 0;
  }

  100% {
    transform: scale(1);
    opacity: 1;
  }
}
</style>
