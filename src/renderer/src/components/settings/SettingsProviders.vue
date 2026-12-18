<script setup lang="ts">
/**
 * Gruppe „Anbieter“ der Seite Einstellungen (app-rahmen/76, Entscheidungen 19 und 25): die
 * Felder des früheren Dialogs „Anbieter“. Vorgaben, Tastenkürzel, Installationen mit
 * Verbindungen und Diagnose und die Regeln für diesen Ordner ändern einen Entwurf
 * (`use-provider-draft.ts`), „Speichern“ am Ende schreibt ihn. Verbindungen und Diagnose
 * prüfen und melden ab, ohne den Entwurf.
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import { targets } from '../../../../shared/provider-settings'
import { useMessages } from '../../composables/use-i18n'
import { useProviderDraft } from '../../composables/use-provider-draft'
import ProviderDefaults from './ProviderDefaults.vue'
import ProviderInstallations from './ProviderInstallations.vue'
import ProviderPolicy from './ProviderPolicy.vue'

const t = useMessages()
const words = computed(() => t.value.providerSettings)
const { draft, actions, problem, saving, confirming, saved, load, save } = useProviderDraft()
const saveButton = useTemplateRef<HTMLButtonElement>('save-button')
const cancelButton = useTemplateRef<HTMLButtonElement>('cancel-button')

/** Was das gewählte Ziel bedeutet, unter den Vorgaben. */
const description = computed(() => {
  const target = draft.value?.folder ?? draft.value?.primary
  if (!target) return ''
  const labels = t.value.sessionDialogs.newSession.native
  if (target.kind === 'native')
    return target.instanceId === targets.claudeChat.instanceId ? labels.claude.billing : labels.nativeDescription
  return target.instanceId === targets.background.instanceId ? labels.terminalDescription : words.value.terminalLogin
})
const problemText = computed(() => problem.value && words.value[problem.value])

/**
 * Nach „Speichern“ und „Bestätigen“ steht der Fokus, wo er hingehört: bei der Rückfrage auf
 * „Abbrechen“ (nichts schaltet ab, ohne dass man es bestätigt), danach wieder auf „Speichern“.
 */
async function settle(): Promise<void> {
  await nextTick()
  if (confirming.value) cancelButton.value?.focus()
  else saveButton.value?.focus()
}
async function submit(confirmed = false): Promise<void> {
  await save(confirmed)
  await settle()
}
async function cancel(): Promise<void> {
  confirming.value = false
  await settle()
}
</script>

<template>
  <div class="provider-group">
    <template v-if="draft">
      <ProviderDefaults v-model="draft" v-model:actions="actions" />
      <small role="status">{{ description }}</small>
      <ProviderInstallations v-model="draft" />
      <ProviderPolicy v-model="draft" />
    </template>
    <p v-else-if="!problem" role="status">{{ words.waiting }}</p>
    <p v-if="problemText" class="problem">
      <span role="alert">{{ problemText }}</span>
      <button v-if="problem === 'stale'" type="button" class="button reload" @click="load">
        {{ t.browser.reload }}
      </button>
    </p>
    <div v-if="draft && confirming" class="actions confirmation" @keydown.escape.stop="cancel">
      <span role="alert">{{ words.confirmation }}</span>
      <button ref="cancel-button" class="button quiet cancel" type="button" @click="cancel">
        {{ t.sessionDialogs.cancel }}
      </button>
      <button class="button primary confirm" type="button" :disabled="saving" @click="submit(true)">
        {{ words.confirm }}
      </button>
    </div>
    <div v-else-if="draft" class="actions">
      <button ref="save-button" class="button primary save" type="button" :disabled="saving" @click="submit()">
        {{ t.sessionDialogs.newSession.native.save }}
      </button>
      <span v-if="saved" role="status" class="saved">{{ t.workflows.library.saved }}</span>
    </div>
  </div>
</template>

<style scoped src="./settings-providers.css"></style>
