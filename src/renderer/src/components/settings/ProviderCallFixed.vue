<script setup lang="ts">
/**
 * Die festen Werte eines Wegs unter „Werte“ (cli-aufrufe/10): Protokoll und von jedem Profil gesetzt „fest“ (Q28),
 * Werte je Aufruf „je Aufruf“; nur lesend, zugeklappt, auf einem Weg ohne einstellbaren Eintrag offen (Q19).
 */
import { computed } from 'vue'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'

defineProps<{ rows: { id: string; label: string; call: string; state: string; word: string }[]; open: boolean }>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
</script>

<template>
  <details class="call-fixed" :open="open">
    <summary>{{ words.fixedValues }} · {{ rows.length }}</summary>
    <ul>
      <li v-for="row in rows" :key="row.id">
        <span class="call-fixed-label">
          <span>{{ row.label }}</span>
          <code class="call-name">{{ row.call }}</code>
        </span>
        <span class="state" :data-state="row.state">{{ row.word }}</span>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.call-name {
  color: var(--muted);
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.call-fixed {
  margin-top: 10px;
}

.call-fixed summary {
  cursor: pointer;
  padding: 6px 0;
  color: var(--muted);
}

.call-fixed ul {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.call-fixed li {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 4px 16px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

.call-fixed-label {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.call-fixed .state {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
