<script setup lang="ts">
// Entwurf der Seite „Metriken“ (entwicklungsmetriken/01) mit dem echten Bericht über Minimap vom 22.12.2026.
import '@src/renderer/src/components/costs/cost-page.css'
import { computed, ref, watch } from 'vue'
import CostSegmented from '@src/renderer/src/components/costs/CostSegmented.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import LoadingNotice from '@src/renderer/src/components/ui/LoadingNotice.vue'
import { useClickdummy } from '@clickdummy/kit'
import type { Report } from '../../../../scripts/lib/metriken.mjs'
import bericht from './bericht.json'
import MetrikVerlauf from './MetrikVerlauf.vue'
import MetrikZuordnung from './MetrikZuordnung.vue'
import { groupsOf, missingOf, stretched, weekName } from './zeilen'

const { state, isOn, load } = useClickdummy()
const report = bericht as Report
const range = ref<8 | 12 | 26>(load ? 26 : 8)
const open = ref<string>()
const github = computed(() => state.value !== 'ohne-github')
const fetched = computed(() => !['erstmals', 'laedt'].includes(state.value))
const weeks = computed(() => {
  const all = load ? stretched(report.weeks, 26) : report.weeks
  // Wochen vor dem ersten Wert bleiben weg.
  const first = all.findIndex(({ metrics }) => metrics.throughput || metrics.defects || metrics.buildMinutes)
  return all.slice(Math.max(first, all.length - range.value))
})
const full = computed(() => weeks.value.length - 2)
const groups = computed(() => groupsOf(weeks.value, github.value))
const toggle = (key: string) => (open.value = open.value === key ? undefined : key)

watch(state, (name) => (open.value = name === 'verlauf' ? 'cycle' : undefined), { immediate: true })
</script>

<template>
  <div class="app-frame">
    <div class="app-view lined">
      <section class="page metrics-page" aria-labelledby="metrics-title">
        <header>
          <div class="head">
            <div>
              <h1 id="metrics-title" tabindex="-1" class="page-title">Metriken</h1>
              <p class="meta">
                {{ github ? 'MichaelKayos/Minimap' : 'Nur Git und Tickets' }}
                <template v-if="fetched"> · Stand 22.12.2026, 20:01</template>
              </p>
            </div>
            <div class="tools">
              <CostSegmented
                v-if="fetched"
                v-model="range"
                :choices="[8, 12, 26] as const"
                :choice-label="(count) => `${count} Wochen`"
                label="Zeitraum"
              />
              <button v-if="github" type="button" class="button quiet" @click="state = 'zuordnung'">
                <AppIcon name="settings" /> Zuordnung
              </button>
              <button v-if="fetched" type="button" class="button" @click="state = 'laedt'">Aktualisieren</button>
            </div>
          </div>
        </header>
        <div class="body">
          <p v-if="isOn('abgemeldet')" class="notice" role="alert">
            GitHub CLI ist nicht angemeldet. Der Stand vom 22.12.2026 bleibt stehen.
          </p>
          <LoadingNotice v-if="state === 'laedt'" label="Metriken werden abgerufen …" />
          <div v-else-if="state === 'erstmals'" class="first">
            <p>Noch kein Stand für dieses Projekt.</p>
            <button type="button" class="button primary" @click="state = 'zuordnung'">Von GitHub abrufen</button>
          </div>
          <div v-else class="cost-table-scroll">
            <table class="cost-table metrics">
              <thead>
                <tr>
                  <th scope="col">Metrik</th>
                  <th scope="col" class="end">{{ weekName(weeks[full]!) }}</th>
                  <th scope="col" class="end">Vorwoche</th>
                  <th scope="col" class="narrow">Verlauf</th>
                </tr>
              </thead>
              <tbody v-for="group in groups" :key="group.title">
                <tr class="group">
                  <th scope="rowgroup" colspan="4">{{ group.title }}</th>
                </tr>
                <template v-for="row in group.rows" :key="row.key">
                    <tr class="line" :class="{ open: open === row.key }" @click="toggle(row.key)">
                      <td>
                        <button type="button" class="name" :aria-expanded="open === row.key" @click.stop="toggle(row.key)">
                          {{ row.label }}
                        </button>
                      </td>
                      <td class="end now-value">{{ row.cells[full]?.value }}</td>
                      <td class="end before">{{ row.cells[full - 1]?.value ?? '–' }}</td>
                      <td class="narrow"><MetrikVerlauf small :cells="row.cells" :weeks="weeks" :label="row.label" /></td>
                    </tr>
                    <tr v-if="open === row.key">
                      <td colspan="4" class="detail">
                        <MetrikVerlauf :cells="row.cells" :weeks="weeks" :label="`${row.label} je Woche`" />
                      </td>
                    </tr>
                </template>
              </tbody>
              <tbody>
                <tr class="group"><th scope="rowgroup" colspan="4">Nicht gemessen</th></tr>
                <tr v-for="{ names, reason } in missingOf(github)" :key="reason">
                  <td class="missing">{{ names }}</td>
                  <td colspan="3" class="missing reason">{{ reason }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <MetrikZuordnung v-if="state === 'zuordnung'" @close="state = 'seite'" />
    </div>
  </div>
</template>

<style scoped>
.head,
.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.head {
  justify-content: space-between;
  width: 100%;
}

.meta {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.first {
  display: grid;
  justify-items: start;
  gap: 12px;
}

.first p {
  margin: 0;
}

.metrics {
  font-variant-numeric: tabular-nums;
}

.metrics .group th {
  padding: 14px 12px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  text-align: left;
  border-bottom: 1px solid var(--line);
}

.line {
  cursor: pointer;
}

.line:is(:hover, .open) td {
  background: var(--sidebar);
}

.name {
  padding: 0;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.now-value {
  font-weight: 600;
}

.before,
.missing {
  color: var(--muted);
}

.reason {
  vertical-align: top;
}

.metrics .detail {
  padding: 12px 16px;
}
</style>
