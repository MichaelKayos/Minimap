<script setup lang="ts">
/**
 * Entwurf (agenten-zugriff/04, Spec „Sichtbar und widerrufbar“): die Liste der erteilten Zugriffe mit „Beenden“ je
 * Eintrag. Dieselbe Liste steht im Feld der Statusleiste (`ZugriffStatus.vue`) und in der Gruppe „MCP-Server“ der
 * Einstellungen (`ZugriffEinstellungen.vue`). Höchste Stufe zuerst; feste Höhe, die rollt.
 */
import { computed } from 'vue'
import { accessTexts } from './texte'
import { byWeight, minutesLeft, type Grant } from './zugriff'

const props = defineProps<{ grants: readonly Grant[]; now: number }>()
const emit = defineEmits<{ end: [grant: Grant] }>()

const t = accessTexts()
const rows = computed(() =>
  byWeight(props.grants).map((item) => {
    const left = minutesLeft(item, props.now)
    return {
      item,
      word: t.doing[item.level](item.caller.name),
      meta: [item.caller.folder, left === undefined ? t.untilQuit : t.left(left)].join(' · ')
    }
  })
)
</script>

<template>
  <ul v-if="rows.length" class="access-list" data-access-list>
    <li v-for="row in rows" :key="row.item.id" :data-level="row.item.level">
      <span class="access-text">
        <span class="access-word">{{ row.word }}</span>
        <span class="access-meta">{{ row.meta }}</span>
      </span>
      <button type="button" class="button quiet small" @click="emit('end', row.item)">{{ t.list.end }}</button>
    </li>
  </ul>
  <p v-else class="settings-empty access-none">{{ t.list.none }}</p>
</template>

<style scoped>
.access-list {
  display: grid;
  max-height: 260px;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
}

.access-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
}

.access-list li + li {
  border-top: 1px solid var(--line);
}

.access-text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.access-word {
  color: var(--text);
  overflow-wrap: anywhere;
}

.access-list li[data-level='control'] .access-word {
  font-weight: 600;
}

.access-meta {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.access-none {
  margin: 0;
  color: var(--muted);
}

.access-list .button {
  flex: none;
}
</style>
