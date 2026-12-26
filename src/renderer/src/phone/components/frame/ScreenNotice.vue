<script setup lang="ts">
/** Was gerade geschah oder schiefging, über die ganze Breite; ohne Text nichts. Rechts kann stehen, was sich tun lässt. */
defineProps<{
  text: string | undefined
  /** Es ging etwas schief: sofort vorlesen. */
  alert?: boolean
}>()
const slots = defineSlots<{ default?(): unknown }>()
</script>

<template>
  <div v-if="text" class="notice" :class="{ acts: slots.default }">
    <span :role="alert ? 'alert' : 'status'">{{ text }}</span>
    <slot />
  </div>
</template>

<style scoped>
.notice {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  color: var(--amber);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  background: var(--amber-bg);
  border-bottom: 1px solid var(--amber-line);
}

.notice.acts {
  padding-block: 0;
  padding-right: 6px;
}
</style>
