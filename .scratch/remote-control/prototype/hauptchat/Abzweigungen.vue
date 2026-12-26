<script setup lang="ts">
/** Was aus dem Hauptchat entstand: je Zeile Titel, Zustand, Pull Request und Alter. Wer dich braucht, steht oben. */
import { computed } from 'vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import type { Branched } from './daten'

const props = defineProps<{ items: readonly Branched[] }>()
defineEmits<{ open: [id: string] }>()
const order = ['needs-you', 'running', 'free', 'ended']
const sorted = computed(() => props.items.toSorted((a, b) => order.indexOf(a.status) - order.indexOf(b.status)))
</script>

<template>
  <ul class="branches">
    <li v-for="item in sorted" :key="item.id">
      <button type="button" @click="$emit('open', item.id)">
        <span class="title">{{ item.title }}</span>
        <span class="meta">
          <span class="status-label" :class="statusClass(item.status)"
            ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(item.status) }}</span></span
          >
          <span v-if="item.where">{{ item.where }}</span>
          <span class="age">{{ item.age }}</span>
        </span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
.branches {
  margin: 0;
  padding: 4px;
  overflow-y: auto;
  list-style: none;
}

button {
  display: grid;
  gap: 2px;
  width: 100%;
  min-height: 44px;
  padding: 6px 10px;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

button:hover {
  background: var(--hover);
}

.title {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta {
  display: flex;
  gap: 10px;
  color: var(--muted);
  font-size: var(--text-m);
}

.age {
  margin-left: auto;
}
</style>
