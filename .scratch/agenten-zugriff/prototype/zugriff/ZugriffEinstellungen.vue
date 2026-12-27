<script setup lang="ts">
/**
 * Entwurf (agenten-zugriff/04, Q2, Q3, Q9): Abschnitt *Zugriff* der Gruppe „MCP-Server“ der Einstellungen
 * (`SettingsMcpServer.vue`), nach *Server*. Oben dieselbe Liste wie in der Statusleiste, darunter „Vorab erteilt“ je
 * Minimap-Agent und je Client mit benanntem Client-Token. Eigene Agenten haben kein „Aus“: Sie lesen die Ansicht
 * immer (Q2), abschalten geht nur mit „Seite mitsenden“ je Fenster. Zeilen aus der App (`SettingsRow.vue`).
 */
import { computed, useId } from 'vue'
import SettingsRow from '@src/renderer/src/components/settings/SettingsRow.vue'
import { accessTexts } from './texte'
import ZugriffListe from './ZugriffListe.vue'
import { LEVELS, type Grant, type Level, type Pregrant } from './zugriff'

const props = defineProps<{ grants: readonly Grant[]; pregrants: readonly Pregrant[]; now: number }>()
const emit = defineEmits<{ end: [grant: Grant]; pregrant: [name: string, level: Level | 'off'] }>()

const t = accessTexts()
const id = useId()
const groups = computed(() => [
  { key: 'agents', title: t.settings.agents, rows: props.pregrants.filter((one) => one.kind === 'agent') },
  { key: 'clients', title: t.settings.clients, rows: props.pregrants.filter((one) => one.kind === 'client') }
])
const options = (kind: Pregrant['kind']): { value: Level | 'off'; label: string }[] => [
  ...(kind === 'client' ? [{ value: 'off' as const, label: t.settings.off }] : []),
  ...LEVELS.map((level) => ({ value: level, label: t.levels[level] }))
]

function change(name: string, event: Event): void {
  emit('pregrant', name, (event.target as HTMLSelectElement).value as Level | 'off')
}
</script>

<template>
  <section class="access-settings" :aria-labelledby="id" data-section="access">
    <h3 :id="id">{{ t.settings.section }}</h3>
    <h4>{{ t.settings.active }}</h4>
    <ZugriffListe :grants="grants" :now="now" @end="(grant) => emit('end', grant)" />
    <h4>{{ t.settings.pregrant }}</h4>
    <div v-for="group in groups" :key="group.key" class="pregrants" role="group" :aria-label="group.title">
      <h5>{{ group.title }}</h5>
      <SettingsRow v-for="row in group.rows" :key="row.name" :label="row.name" :setting="`access-${row.name}`">
        <select :value="row.level" @change="change(row.name, $event)">
          <option v-for="option in options(row.kind)" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </SettingsRow>
    </div>
  </section>
</template>

<style scoped>
h4 {
  margin: 14px 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

h5 {
  margin: 10px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}
</style>
