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
}>(), {
  done: false,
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
        :style="{ background: tagColor(part.color) }"
      >{{ part.value }}</span>
      <template v-else>{{ part.value }}</template>
    </template>
  </span>
</template>

<style scoped>
.title.done {
  color: #6b7686;
  text-decoration: line-through;
}

.tag {
  padding: 1px 8px;
  border-radius: 10px;
  background: var(--c-tag);
  color: var(--text-on-light);
  font-size: 12px;
}
</style>
