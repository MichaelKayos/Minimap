<script setup lang="ts">
import { useSessionsStore } from '../stores/sessions'

/** Die Namen der archivierten Sessions der Umgebung. */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
</script>

<template>
  <div class="archive">
    <header>
      <button type="button" class="button back" @click="$emit('back')">◀ Raster</button>
      <h1>Archiv</h1>
    </header>
    <div class="body">
      <p v-if="store.failure" class="notice">
        Die Sessions ließen sich nicht laden: {{ store.failure }}
      </p>
      <p v-else-if="!store.archived" class="notice">Sessions werden geladen …</p>
      <p v-else-if="!store.archived.length" class="notice">Keine archivierten Sessions.</p>
      <ul v-else>
        <li v-for="session in store.archived" :key="session.id">{{ session.title ?? '–' }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.archive {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px 0;
}

h1 {
  margin: 0;
  font-size: 14px;
}

.body {
  flex: 1;
  min-height: 0;
  padding: 16px;
  overflow: auto;
}

.notice {
  margin: 0;
  color: #9d9d9d;
  overflow-wrap: anywhere;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  padding: 6px 0;
  border-bottom: 1px solid #3c3c3c;
  overflow-wrap: anywhere;
}
</style>
