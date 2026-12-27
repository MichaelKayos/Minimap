<script setup lang="ts">
/**
 * Stellvertreter für die Gastseite (im echten Studio eine WebContentsView): die Musterseite eines Designsystems
 * (D7) oder ein Prototyp mit dem Token-Block seines Designsystems (D16). Inhalt der Gastseite ist erfunden und
 * kein App-Text; er nutzt nur die `--ds-*`-Variablen.
 */
import { computed } from 'vue'
import { useModel, type Tokens } from './model'

const { model, t } = useModel()
const s = model.state
const system = computed(() => model.system(s.active))
const prototype = computed(() => model.prototype(s.active))
const neutral: Tokens = {
  colors: { primary: '#444b57', surface: '#ffffff', ground: '#eeeeee', text: '#222222', muted: '#666666', danger: '#aa3333' },
  font: 'system-ui, sans-serif',
  radius: '4px',
  components: []
}
const tokens = computed(() => system.value?.tokens ?? model.system(prototype.value?.designSystem)?.tokens ?? neutral)
const vars = computed(() => {
  const { colors, font, radius } = tokens.value
  return {
    ...Object.fromEntries(Object.entries(colors).map(([k, v]) => [`--ds-color-${k}`, v])),
    '--ds-font': font,
    '--ds-radius': radius
  }
})
const scale = [32, 24, 18, 15, 13]
const spacing = [4, 8, 12, 16, 24, 32]
const invoices = [
  ['RE-2026-0412', '12.11.2026', '248,00 €', 'Offen'],
  ['RE-2026-0398', '28.10.2026', '1.120,50 €', 'Überfällig'],
  ['RE-2026-0371', '02.10.2026', '89,90 €', 'Bezahlt']
]
</script>

<template>
  <div class="guest-frame">
    <div v-if="system && !system.hasPreview" class="missing">
      <p>{{ t.specimen.missing }}</p>
      <button v-if="!system.session" type="button" class="button" @click="model.startSession(system)">
        {{ t.specimen.start }}
      </button>
    </div>
    <div v-else class="guest" :style="vars">
      <template v-if="system">
        <h1>{{ system.name }}</h1>
        <section>
          <h2>Farben</h2>
          <div class="swatches">
            <div v-for="(value, key) in system.tokens.colors" :key="key" class="swatch">
              <span class="chip" :style="{ background: value }"></span>
              <span>{{ key }}</span>
              <code>{{ value }}</code>
            </div>
          </div>
        </section>
        <section>
          <h2>Schrift</h2>
          <p v-for="size in scale" :key="size" :style="{ fontSize: size + 'px', margin: '4px 0' }">
            {{ size }} px · Rechnungen im Überblick
          </p>
        </section>
        <section>
          <h2>Abstände</h2>
          <div class="spaces">
            <span v-for="space in spacing" :key="space" class="space">
              <span class="space-bar" :style="{ width: space * 2 + 'px' }"></span>
              <span class="space-label">{{ space }}</span>
            </span>
          </div>
        </section>
        <section>
          <h2>Komponenten</h2>
          <div class="row">
            <button type="button" class="ds-button">Bezahlen</button>
            <button type="button" class="ds-button secondary">Später</button>
            <button type="button" class="ds-button" disabled>Gesperrt</button>
          </div>
          <div class="row">
            <input class="ds-input" value="Max Mustermann" aria-label="Name" />
            <input class="ds-input error" value="max@" aria-label="E-Mail" />
          </div>
          <div class="row">
            <span class="ds-badge">Offen</span>
            <span class="ds-badge danger">Überfällig</span>
            <span class="ds-badge muted">Bezahlt</span>
          </div>
          <div class="ds-card">
            <strong>Karte</strong>
            <p>Offener Betrag 1.368,50 €</p>
          </div>
        </section>
      </template>
      <template v-else>
        <header class="portal-head">
          <strong>Kundenportal</strong>
          <span>Rechnungen · Profil · Hilfe</span>
        </header>
        <h1>{{ prototype?.name }}</h1>
        <div class="ds-card">
          <table>
            <thead>
              <tr><th>Nummer</th><th>Datum</th><th>Betrag</th><th>Status</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in invoices" :key="row[0]">
                <td>{{ row[0] }}</td><td>{{ row[1] }}</td><td>{{ row[2] }}</td>
                <td><span class="ds-badge" :class="{ danger: row[3] === 'Überfällig', muted: row[3] === 'Bezahlt' }">{{ row[3] }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="row">
          <button type="button" class="ds-button">2 Rechnungen bezahlen</button>
          <button type="button" class="ds-button secondary">Als PDF</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.guest-frame {
  display: flex;
  min-height: 0;
  padding: 12px;
  overflow: auto;
  background: var(--inset);
}

.missing {
  display: grid;
  flex: 1;
  gap: 10px;
  place-content: center;
  justify-items: center;
  color: var(--muted);
}

.missing p {
  margin: 0;
}

.guest {
  flex: 1;
  min-width: 0;
  padding: 24px 28px;
  color: var(--ds-color-text);
  font-family: var(--ds-font);
  background: var(--ds-color-ground);
  border-radius: var(--radius-s);
}

.guest h1 {
  margin: 0 0 16px;
  font-size: 26px;
}

.guest h2 {
  margin: 20px 0 8px;
  color: var(--ds-color-muted);
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
}

.swatch {
  display: grid;
  gap: 2px;
  font-size: 13px;
}

.swatch code {
  color: var(--ds-color-muted);
}

.chip {
  height: 40px;
  border: 1px solid rgb(0 0 0 / 12%);
  border-radius: var(--ds-radius);
}

.spaces {
  display: flex;
  gap: 10px;
  align-items: flex-end;
}

.space {
  display: grid;
  gap: 4px;
  justify-items: start;
}

.space-bar {
  height: 16px;
  background: var(--ds-color-primary);
  border-radius: 2px;
}

.space-label {
  color: var(--ds-color-muted);
  font-size: 12px;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 10px 0;
}

.ds-button {
  padding: 8px 14px;
  color: #fff;
  font: inherit;
  font-size: 14px;
  background: var(--ds-color-primary);
  border: 0;
  border-radius: var(--ds-radius);
}

.ds-button.secondary {
  color: var(--ds-color-primary);
  background: var(--ds-color-surface);
  border: 1px solid var(--ds-color-primary);
}

.ds-button:disabled {
  opacity: 0.45;
}

.ds-input {
  padding: 8px 10px;
  color: var(--ds-color-text);
  font: inherit;
  font-size: 14px;
  background: var(--ds-color-surface);
  border: 1px solid var(--ds-color-muted);
  border-radius: var(--ds-radius);
}

.ds-input.error {
  border-color: var(--ds-color-danger);
}

.ds-badge {
  padding: 2px 8px;
  color: var(--ds-color-primary);
  font-size: 12px;
  background: var(--ds-color-surface);
  border: 1px solid currentColor;
  border-radius: 999px;
}

.ds-badge.danger {
  color: var(--ds-color-danger);
}

.ds-badge.muted {
  color: var(--ds-color-muted);
}

.ds-card {
  overflow-x: auto;
  padding: 14px 16px;
  background: var(--ds-color-surface);
  border: 1px solid rgb(0 0 0 / 10%);
  border-radius: var(--ds-radius);
}

.ds-card p {
  margin: 6px 0 0;
}

.portal-head {
  display: flex;
  justify-content: space-between;
  margin: -8px 0 20px;
  color: var(--ds-color-muted);
  font-size: 14px;
}

.portal-head strong {
  color: var(--ds-color-primary);
}

table {
  width: 100%;
  font-size: 14px;
  border-collapse: collapse;
}

th {
  color: var(--ds-color-muted);
  font-weight: 600;
  text-align: left;
}

th,
td {
  padding: 8px 6px;
  border-bottom: 1px solid rgb(0 0 0 / 8%);
}
</style>
