<script setup lang="ts">
/**
 * Der Rahmen der Handyseite (remote-control/74): eine Hülle mit festen Regionen, also Hinweis, Liste, Ansicht und
 * Navigation. Er hält die Ränder des Geräts frei und folgt der Tastatur. Was die Regionen zeigen, weiß er nicht.
 */
import { useTemplateRef } from 'vue'
import { useVisibleArea } from '../../composables/use-visible-area'

defineProps<{
  /** Liste und Ansicht stehen nebeneinander (`use-wide.ts`). */
  wide: boolean
  /** Eine Ansicht ist offen; schmal verdeckt sie die Liste. */
  detail: boolean
  /** Statt der Regionen steht nur der Eingang da. */
  closed: boolean
}>()
defineSlots<{
  /** Der Eingang, solange das Gerät nicht gekoppelt ist. */
  gate(): unknown
  notice?(): unknown
  list(): unknown
  view(): unknown
  navigation(): unknown
}>()
const panes = useTemplateRef('panes')
defineExpose({ panes })
useVisibleArea()
</script>

<template>
  <div class="remote" :class="{ wide, closed }">
    <slot v-if="closed" name="gate" />
    <template v-else>
      <slot name="notice" />
      <main ref="panes" class="panes" :class="{ detail }">
        <div v-show="wide || !detail" class="master"><slot name="list" /></div>
        <div v-if="detail" class="view"><slot name="view" /></div>
      </main>
      <div class="navigation"><slot name="navigation" /></div>
    </template>
  </div>
</template>

<style scoped>
.remote {
  /* Unten hält die Navigation den Rand frei; ohne sie tut es, wer unten steht. */
  --bottom-inset: 0px;

  position: relative;
  top: var(--visible-top, 0);
  display: flex;
  flex-direction: column;
  height: var(--visible-height, 100dvh);
  box-sizing: border-box;
  padding-inline: env(safe-area-inset-left) env(safe-area-inset-right);
  overflow: clip;
  background: var(--base);
  /* Unter Uhr und Kamera steht nie etwas, mit Rand 0 auch auf dem Home-Bildschirm nicht. */
  border-top: max(env(safe-area-inset-top), var(--least-top, 0px)) solid var(--base);
}

.remote.closed {
  --bottom-inset: env(safe-area-inset-bottom);
}

/* Es rollen nur Listen und Verlauf, nie die Seite. */
:global(:root:has(.remote)) {
  overflow: hidden;
}

.panes {
  display: flex;
  flex: 1;
  min-height: 0;
}

.master,
.view {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.wide .master {
  flex: 0 0 360px;
  border-right: 1px solid var(--line);
}

/* Breit bleiben Verlauf und Eingabefeld lesbar schmal und an derselben Kante. */
.wide .view {
  --reading-inset: max(16px, calc((100% - 760px) / 2));
}

.navigation {
  flex: none;
}

/* Beim Tippen fehlt die Navigation ganz; sie kommt mit dem Schließen der Tastatur zurück. */
:global(:root[data-keyboard='true'] .remote) {
  --bottom-inset: 0px;
}

:global(:root[data-keyboard='true'] .remote .navigation) {
  display: none;
}
</style>
