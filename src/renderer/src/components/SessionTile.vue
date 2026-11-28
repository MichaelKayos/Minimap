<script setup lang="ts">
import type { Session } from '../../../shared/session'
import { timeFormat } from '../format'

defineProps<{ session: Session }>()
</script>

<template>
  <article class="tile session">
    <h2 class="title" :title="session.title">{{ session.title ?? '–' }}</h2>
    <p class="facts">
      <span class="model" title="Model">{{ session.model ?? '–' }}</span>
      <time title="Letzte Aktivität">{{ timeFormat.format(session.lastActivity) }}</time>
    </p>
    <p class="message">{{ session.lastMessage ?? '–' }}</p>
  </article>
</template>

<style scoped>
.session {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 10px 12px;
  overflow: hidden;
  background: #252526;
  border: 1px solid #3c3c3c;
  border-radius: 6px;
}

.title,
.facts,
.message {
  margin: 0;
  overflow-wrap: anywhere;
}

/* Höchstens zwei bzw. fünf Zeilen, danach „…“. */
.title,
.message {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
}

.title {
  flex-shrink: 0;
  font-size: 14px;
  -webkit-line-clamp: 2;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 8px;
  color: #9d9d9d;
  font-size: 12px;
}

.message {
  font-size: 13px;
  -webkit-line-clamp: 5;
}
</style>
