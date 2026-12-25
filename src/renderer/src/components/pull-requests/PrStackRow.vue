<script setup lang="ts">
/** Eine Zeile des Stapels (workflows/90): der Pull Request oder das Feature, sein Zustand als Wort und was sich ändern lässt. */
defineProps<{
  title: string
  word: string
  details: readonly string[]
  /** Nur was läuft oder dich braucht, hat Farbe. */
  tone?: 'status-running' | 'status-needs-you' | undefined
}>()
defineSlots<{ default(): unknown }>()
</script>
<template>
  <li class="row">
    <div class="text">
      <strong class="title">{{ title }}</strong>
      <span class="state" :class="tone">
        <span v-if="tone" class="status-dot" aria-hidden="true"></span>
        <span class="status-word">{{ word }}</span>
        <span v-for="detail in details" :key="detail" class="detail">{{ detail }}</span>
      </span>
    </div>
    <div class="actions"><slot /></div>
  </li>
</template>
<style scoped>
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 4px 8px;
  padding: 10px 12px 10px 14px;
  border-bottom: 1px solid var(--line);
}
.row:last-child {
  border-bottom: 0;
}
.text {
  flex: 1 1 240px;
  min-width: 0;
  display: grid;
  gap: 2px;
}
/* Schalter und Knopf brechen zusammen um. */
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.title,
.detail {
  overflow-wrap: anywhere;
}
.state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
