<script setup lang="ts">
/** Der untere Rand der Startseite: eine Idee beschreiben, mit Projekt und Modell. Sie bekommt immer einen eigenen Worktree. */
import { computed } from 'vue'
import PhoneComposer from '@src/renderer/src/phone/components/composer/PhoneComposer.vue'
import EffortOption from '@src/renderer/src/phone/components/start/EffortOption.vue'
import ModelOption from '@src/renderer/src/phone/components/start/ModelOption.vue'
import StartPlace from '@src/renderer/src/phone/components/start/StartPlace.vue'
import { useAuswahl } from './angebot'
import { useRemote } from './steuerung'

const { go, begin, offline, rights, drafts, openProjects, texte } = useRemote()
const { offer, project, projects, choice, pick } = useAuswahl()
const provider = computed(() => offer.providers.find(({ id }) => id === choice.value?.provider))
const text = computed({ get: () => drafts['idea'] ?? '', set: (value) => (drafts['idea'] = value) })
const ready = computed(() => !offline && !!text.value.trim())
function submit(): void {
  const id = begin(text.value.trim(), project.value)
  text.value = ''
  go({ tab: 'idea', idea: id })
}
</script>

<template>
  <div v-if="!rights.start" class="dock">
    <p>{{ texte.noRight }}</p>
    <button type="button" class="button" @click="go({ tab: 'device' })">{{ texte.toDevice }}</button>
  </div>
  <div v-else-if="!openProjects.length" class="dock">
    <p>{{ texte.noProject }}</p>
  </div>
  <div v-else class="dock">
    <PhoneComposer
      v-model="text"
      :label="texte.idea.placeholder"
      :placeholder="texte.idea.placeholder"
      :action="texte.idea.begin"
      :ready="ready"
      @send="submit"
    >
      <template #place>
        <StartPlace
          :projects="projects"
          :project="project"
          :fixed="false"
          :in-pull="false"
          :worktree="false"
          :folder="undefined"
          @choose="project = $event"
        />
      </template>
      <template #options>
        <ModelOption class="first" :providers="offer.providers" :choice="choice" @pick="pick" />
        <EffortOption
          v-if="provider && choice"
          :provider="provider"
          :choice="choice"
          @pick="pick({ effort: $event })"
        />
        <span class="gap" />
      </template>
    </PhoneComposer>
  </div>
</template>

<style scoped>
.gap {
  flex: 1;
}
</style>
