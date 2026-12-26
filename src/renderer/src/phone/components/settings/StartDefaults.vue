<script setup lang="ts">
/** Womit ein neuer Chat auf diesem Gerät beginnt, mit denselben Auswahlen wie unter dem Eingabefeld. */
import { GitBranch } from '@lucide/vue'
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useOffer } from '../../composables/use-offer'
import { useRemoteText } from '../../composables/use-remote-text'
import { useStartDefaults } from '../../composables/use-start-defaults'
import ComposerChoice from '../composer/ComposerChoice.vue'
import { chosen } from '../../start/start-choice'
import AccessOption from '../start/AccessOption.vue'
import EffortOption from '../start/EffortOption.vue'
import ModelOption from '../start/ModelOption.vue'

const t = useRemoteText()
const messages = useMessages()
const words = computed(() => messages.value.nativeOptions)
// Anbieter und Modelle gehören zum Rechner; welches Projekt sie nennt, ist gleich.
const { offer } = useOffer({})
const { defaults, change } = useStartDefaults()
const shown = computed(() => {
  const choice = offer.value && chosen(offer.value, defaults.value)
  const provider = offer.value?.providers.find(({ id }) => id === choice?.provider)
  if (!offer.value || !choice || !provider) return undefined
  const efforts = provider.models.find(({ id }) => id === choice.model)?.efforts ?? []
  const folder: 'main' | 'worktree' = choice.folder === 'worktree' ? 'worktree' : 'main'
  return { offer: offer.value, choice, provider, folder, graded: efforts.length > 0 }
})
/** Ein Aufwand gilt nur für sein Modell. */
function changeEffort(effort: string | null): void {
  if (shown.value) change({ provider: shown.value.provider.id, model: shown.value.choice.model, effort })
}
</script>

<template>
  <section v-if="shown">
    <h2>{{ t.newChats }}</h2>
    <ul class="rows">
      <li>
        <span>{{ words.model }}</span>
        <ModelOption :providers="shown.offer.providers" :choice="shown.choice" arrow @pick="change" />
      </li>
      <li v-if="shown.graded">
        <span>{{ words.effort }}</span>
        <EffortOption :provider="shown.provider" :choice="shown.choice" arrow @pick="changeEffort" />
      </li>
      <li>
        <span>{{ words.access }}</span>
        <AccessOption :provider="shown.provider" :choice="shown.choice" arrow @pick="change({ profile: $event })" />
      </li>
      <li v-if="shown.offer.worktree">
        <span>{{ t.folder }}</span>
        <ComposerChoice
          :label="t.folder"
          :value="shown.folder"
          :shown="t.folders[shown.folder]"
          arrow
          @pick="change({ folder: $event === 'worktree' ? 'worktree' : 'main' })"
        >
          <template #icon><GitBranch aria-hidden="true" /></template>
          <option value="main">{{ t.folders.main }}</option>
          <option value="worktree">{{ t.folders.worktree }}</option>
        </ComposerChoice>
      </li>
    </ul>
  </section>
</template>

<style scoped>
li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

/* Der Wert schließt mit der Kante der Zeilen darunter ab. */
li > :last-child {
  margin-right: -6px;
  color: var(--text);
  font-size: var(--text-base);
}

li > span:first-child {
  flex: none;
}

li :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
}
</style>
