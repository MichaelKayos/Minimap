<script setup lang="ts">
/** Ein neuer Chat, noch leer, wie auf der gebauten Handyseite; auch als Fortsetzung einer Session, die nur lesbar ist. */
import { computed, reactive, ref } from 'vue'
import StartDock from '@src/renderer/src/phone/components/start/StartDock.vue'
import StartOptions from '@src/renderer/src/phone/components/start/StartOptions.vue'
import StartPlace from '@src/renderer/src/phone/components/start/StartPlace.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useAuswahl } from './angebot'
import Kopf from './Kopf.vue'
import { useRemote } from './steuerung'

const { route, go, start, find, rights, offline, drafts, texte } = useRemote()
const t = useMessages()
const source = find(route.value.form?.from)
const { offer, project, projects, choice, pick } = useAuswahl(source?.project)
// Läuft die Vorlage noch, arbeitet der neue Chat getrennt: nie zwei Agenten im selben Ordner.
if (source?.status === 'running') pick({ folder: 'worktree' })
const parts = reactive({ ask: true, latest: true, files: false })
const starting = ref(false)
const text = computed({ get: () => drafts['session'] ?? '', set: (value) => (drafts['session'] = value) })
function submit(): void {
  if (!choice.value) return
  starting.value = true
  const picked = { ...choice.value, prompt: text.value.trim(), project: project.value }
  setTimeout(() => {
    text.value = ''
    start(picked)
  }, 900)
}
function cancel(): void {
  const { form: _form, ...rest } = route.value
  go(rest)
}
</script>

<template>
  <article>
    <Kopf :title="source ? t.nativeContinuation.title : texte.newSession" @back="cancel" />
    <div class="scroll">
      <fieldset v-if="source">
        <legend>{{ texte.handover }}</legend>
        <p>{{ source.title }}</p>
        <label v-for="(word, part) in texte.parts" :key="part"
          ><input v-model="parts[part]" type="checkbox" />{{ word }}</label
        >
      </fieldset>
    </div>
    <StartDock
      v-model="text"
      :allowed="rights.start"
      :ready="!offline && !!text.trim() && !!choice"
      :starting="starting"
      :focused="false"
      @device="go({ tab: 'device' })"
      @send="submit"
    >
      <template #place>
        <StartPlace
          :projects="projects"
          :project="project"
          :fixed="!!source"
          :in-pull="false"
          :worktree="offer.worktree"
          :folder="choice?.folder"
          @choose="project = $event"
          @pick="pick"
        />
      </template>
      <template #options><StartOptions :offer="offer" :choice="choice" @pick="pick" /></template>
    </StartDock>
  </article>
</template>

<style scoped>
fieldset {
  margin: 16px 0 0;
  padding: 0;
  border: 0;
}

legend {
  padding: 0;
  font-weight: 650;
}

p {
  margin: 2px 0 6px;
  color: var(--muted);
}

label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
}
</style>
