<script setup lang="ts">
/**
 * Womit eine neue Session beginnt, als kompakte Auswahl über dem Eingabefeld: Projekt, Berechtigungen, Modell samt
 * Anbieter, Aufwand und Arbeitsordner. Eine Zeile, die zur Seite rollt, damit der Chat Platz behält. Alles kommt aus
 * dem Angebot des Rechners.
 */
import { computed } from 'vue'
import type { RemoteOffer, RemoteProject } from '../../../../shared/remote'
import { useMessages } from '../../composables/use-i18n'
import { useRemoteText } from '../composables/use-remote-text'
import { selectValue } from '../select-value'
import type { StartChoice } from '../start-choice'
import EffortOption from './EffortOption.vue'
import FolderOption from './FolderOption.vue'
import ModelOption from './ModelOption.vue'

const props = defineProps<{
  /** Leer, solange keines zur Wahl steht. */
  projects: RemoteProject[]
  project: string
  /** Projekt der Session oder des Pull Requests, von dem der Chat ausgeht. */
  fixed: boolean
  /** Im Worktree eines Pull Requests: Der Ordner steht fest. */
  inPull: boolean
  offer: RemoteOffer | undefined
  choice: StartChoice | undefined
}>()
const emit = defineEmits<{ choose: [project: string]; pick: [part: Partial<StartChoice>] }>()
const t = useRemoteText()
const messages = useMessages()
const words = computed(() => messages.value.nativeOptions)
const provider = computed(() => props.offer?.providers.find(({ id }) => id === props.choice?.provider))

function pickProfile(event: Event): void {
  const profile = provider.value?.profiles.find((item) => item === selectValue(event))
  if (profile) emit('pick', { profile })
}
</script>

<template>
  <div class="options">
    <select
      v-if="projects.length"
      :aria-label="t.project"
      :value="project"
      :disabled="fixed"
      @change="$emit('choose', selectValue($event))"
    >
      <option v-for="item in projects" :key="item.id" :value="item.id">{{ item.name }}</option>
    </select>
    <select v-if="choice && provider" :aria-label="words.access" :value="choice.profile" @change="pickProfile">
      <option v-for="profile in provider.profiles" :key="profile" :value="profile">
        {{ words.profiles[profile] }}
      </option>
    </select>
    <ModelOption v-if="offer" :providers="offer.providers" :choice="choice" @pick="$emit('pick', $event)" />
    <EffortOption
      v-if="choice && provider"
      :provider="provider"
      :choice="choice"
      @pick="$emit('pick', { effort: $event })"
    />
    <FolderOption
      v-if="choice"
      :folder="choice.folder"
      :worktree="!!offer?.worktree"
      :in-pull="inPull"
      @pick="$emit('pick', { folder: $event })"
    />
  </div>
</template>

<style scoped>
/* Bis an den Rand: Was angeschnitten ist, zeigt, dass es weitergeht. */
.options {
  display: flex;
  flex: 1 1 100%;
  gap: 6px;
  min-width: 0;
  margin: 0 -16px;
  padding: 2px 16px;
  overflow-x: auto;
  scrollbar-width: none;
}

.options :deep(select) {
  flex: none;
  max-width: 240px;
  field-sizing: content;
}
</style>
