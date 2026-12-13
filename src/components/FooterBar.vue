<template>
  <footer class="footer-bar">
    <slot />
  </footer>
</template>

<style scoped>
.footer-bar {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--c-section);
}
</style>
