<script setup lang="ts">
defineProps<{ title: string; add: string; disabled?: boolean; action: string }>()
defineEmits<{ create: [] }>()
</script>
<template>
  <div class="tab-heading">
    <h2>{{ title }}</h2>
    <slot /><button type="button" class="button" :class="action" :disabled="disabled" @click="$emit('create')">
      <span aria-hidden="true">＋</span>{{ add }}
    </button>
  </div>
</template>
<style scoped>
.tab-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.tab-heading .button {
  min-width: 174px;
}
.tab-heading h2 {
  flex: 1 1 auto;
  font-size: var(--text-l);
  margin: 0;
}
</style>
