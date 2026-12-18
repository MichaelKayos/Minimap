<script setup lang="ts">
// Das Panel „Prototyp“ der Clickdummy-Werkbank (user-interface/15): außerhalb der App-Fläche, mit den Stilen der App. Seine
// Texte gehören der Werkbank, nicht dem Katalog der App, und sind darum hier deutsch geschrieben.
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import PanelChoices from './PanelChoices.vue'
import type { Workbench } from './workbench'
import WriteLog from './WriteLog.vue'

const props = defineProps<{ workbench: Workbench }>()
const { panel, log } = props.workbench
</script>

<template>
  <button
    v-if="!panel"
    type="button"
    class="button quiet clickdummy-toggle"
    aria-controls="clickdummy-prototype"
    aria-expanded="false"
    @click="panel = true"
  >
    Prototyp
  </button>
  <aside v-else id="clickdummy-prototype" class="clickdummy-prototype" aria-label="Prototyp">
    <header>
      <strong>Prototyp</strong>
      <button type="button" class="icon-button" aria-label="Panel „Prototyp“ schließen" @click="panel = false">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="body">
      <p>Clickdummy aus den echten Komponenten mit Beispieldaten. Nichts wird gespeichert.</p>
      <p v-if="workbench.options.hint">{{ workbench.options.hint }}</p>
      <PanelChoices :workbench="workbench" />
      <div class="control-row">
        <button type="button" class="button" @click="workbench.reset()">Zurücksetzen</button>
      </div>
      <WriteLog :log="log" />
    </div>
  </aside>
</template>

<!-- Nicht `scoped`: Abschnitte, Überschriften und Hinweise der Teile des Panels sehen gleich aus. -->
<style>
/* Gestrichelt: gehört nicht zur App. */
.clickdummy-toggle,
.clickdummy-prototype {
  position: fixed;
  right: 12px;
  bottom: 12px;
  z-index: 1000;
}

/* Mit `.button.quiet` im Selektor: Sonst gewinnt dessen durchsichtiger Rahmen aus buttons.css. */
.button.quiet.clickdummy-toggle {
  border: 1px dashed var(--line-strong);
  background: var(--inset);
}

.clickdummy-prototype {
  display: flex;
  flex-direction: column;
  width: min(420px, calc(100vw - 24px));
  max-height: calc(100vh - 24px);
  background: var(--inset);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-l);
  font-size: var(--text-m);
}

.clickdummy-prototype header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px dashed var(--line);
}

.clickdummy-prototype .body {
  display: grid;
  gap: 12px;
  padding: 10px 12px;
  overflow: auto;
}

.clickdummy-prototype section {
  display: grid;
  gap: 6px;
}

.clickdummy-prototype h2 {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.clickdummy-prototype p {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
