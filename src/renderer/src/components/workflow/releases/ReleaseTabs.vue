<script setup lang="ts" generic="Key extends string">
/**
 * Die Reiter auf der Seite eines Releases, bedient wie in „Einstellungen › Vorlagen“. Ein weiterer Reiter ist ein
 * Eintrag in `tabs` und ein Zweig im Bereich `release-panel` (`ReleasePanel.vue`).
 */
import { useMessages } from '../../../composables/use-i18n'
import { onTabKeys } from '../../../util/tab-keys'

const props = defineProps<{
  tabs: readonly {
    readonly key: Key
    readonly label: string
    /** So viele Einträge des Reiters sind offen; bei 0 steht nichts da. */
    readonly open?: number
  }[]
}>()
const selected = defineModel<Key>({ required: true })
const t = useMessages()

const keydown = (event: KeyboardEvent): void =>
  onTabKeys(
    event,
    props.tabs.map(({ key }) => key),
    selected.value,
    (key) => (selected.value = key)
  )
</script>

<template>
  <div class="release-tabs segmented" role="tablist" :aria-label="t.workflow.releases.view.tabs" @keydown="keydown">
    <button
      v-for="{ key, label, open } in tabs"
      :id="`release-tab-${key}`"
      :key="key"
      type="button"
      role="tab"
      :data-tab="key"
      :aria-selected="selected === key"
      aria-controls="release-panel"
      :tabindex="selected === key ? 0 : -1"
      @click="selected = key"
    >
      {{ label }}
      <span v-if="open" class="open">
        {{ open }} <span class="visually-hidden">{{ t.workflow.counts.open }}</span>
      </span>
    </button>
  </div>
</template>

<style scoped>
.release-tabs {
  flex-wrap: wrap;
  margin-top: 6px;
}

.release-tabs > button {
  padding: 0 12px;
  font-size: var(--text-m);
}

.open {
  position: relative;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
</style>
