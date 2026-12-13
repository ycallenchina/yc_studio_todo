<script setup lang="ts">
defineProps<{
  title: string
}>()
</script>

<template>
  <h1 class="list-title">{{ title }}</h1>
</template>

<style scoped>
.list-title {
  margin: 0;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--c-section);
  color: var(--text-on-dark);
  font-size: 20px;
  font-weight: 600;
  text-align: center;
}
</style>
