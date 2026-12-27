<script setup lang="ts">
/**
 * Ein Knopf im Ribbon (AppRibbon.vue, app-rahmen/65 und 69): das Symbol, ausgeklappt Name
 * und Zähler übereinander, eingeklappt die Zahl auf der Ecke des Symbols. Id, Name für
 * Vorleser, Titel, Kürzel, `aria-current`, Tabstopp und Klick setzt das Ribbon als
 * Attribute direkt auf den Knopf.
 */
import { computed } from 'vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  icon: InstanceType<typeof AppIcon>['$props']['name']
  name: string
  /** Die Sprache des Namens, wenn er aus dem Katalog einer Nutzer-Erweiterung kommt (Q19, erweiterungen/29). */
  nameLang?: 'de' | 'en' | undefined
  /** Ausgeklappt: Name und Zähler neben dem Symbol. */
  open: boolean
  /** Der Zähler unter dem Namen; eine Statusfarbe nur mit Wort (Entscheidung 13). */
  word?: { text: string; tone?: 'needs-you' | 'running' | undefined; lang?: 'de' | 'en' | undefined } | undefined
  /** Die Zahl auf dem Symbol, eingeklappt. */
  badge?: string | undefined
}>()

const wordClass = computed(() => (props.word?.tone ? ['status-word', `status-${props.word.tone}`] : undefined))
</script>

<template>
  <button type="button" class="ribbon-item" :class="{ open }">
    <AppIcon :name="icon" />
    <span v-if="open" class="text">
      <span class="label truncate" :lang="nameLang">{{ name }}</span>
      <span v-if="word" class="word truncate" :class="wordClass" :lang="word.lang">{{ word.text }}</span>
    </span>
    <!-- Die Zahl auf der Ecke ist für Vorleser still: Das Wort steht im Namen des Knopfs. -->
    <span v-else-if="badge" class="badge" aria-hidden="true">{{ badge }}</span>
  </button>
</template>

<style scoped>
.ribbon-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 36px;
  padding: 0 8px;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-m);
  font: inherit;
  font-size: var(--text-m);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

/* Eingeklappt steht das Symbol mittig; ausgeklappt sind alle Zeilen gleich hoch. */
.ribbon-item:not(.open) {
  justify-content: center;
  padding: 0;
}

.ribbon-item:hover {
  color: var(--text);
  background: var(--hover);
}

.ribbon-item[aria-current] {
  color: var(--text);
  background: var(--selected);
}

.ribbon-item:focus-visible {
  outline-offset: -2px;
}

.ribbon-item .ui-icon {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
}

.label {
  flex: 1;
  min-width: 0;
}

/* Ausgeklappt Name und Zähler übereinander; die Zeile bleibt 36 px hoch (Clickdummy `.rtext`). */
.text {
  display: grid;
  flex: 1;
  min-width: 0;
  line-height: 1.25;
}

.word {
  color: var(--hidden);
  font-size: var(--text-s);
}

.word.status-word {
  color: var(--status-color);
}

/*
 * Eingeklappt liegt die Zahl auf der oberen rechten Ecke des Symbols und verbreitert die
 * Leiste nicht (Entscheidung 5): absolut im Knopf, der Hintergrund des Knopfs als Rand.
 */
.badge {
  position: absolute;
  top: 2px;
  left: calc(50% + 3px);
  min-width: 14px;
  padding: 0 3px;
  color: var(--amber);
  background: var(--sidebar);
  border-radius: var(--radius-round);
  font-size: var(--text-s);
  font-weight: 700;
  line-height: 14px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ribbon-item:hover .badge {
  background: var(--hover);
}

.ribbon-item[aria-current] .badge {
  background: var(--selected);
}

@media (forced-colors: active) {
  .ribbon-item[aria-current] {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
}
</style>
