<script setup lang="ts">
/**
 * Abschnitt „Anbieter › Vorgaben“ (app-rahmen/83, Entscheidung 4): Vorgaben, Tastenkürzel, Installationen und Regeln
 * für diesen Ordner in Zeilen, ohne „Speichern“. Jede Änderung schreibt kurz danach über den echten Entwurf
 * (`use-provider-draft.ts`); schaltet sie eine Installation ab, fragt die Seite in einer Zeile darunter, und „Abbrechen“
 * lädt den gespeicherten Stand zurück. Verbindungen und Diagnose stehen im Abschnitt daneben.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { commandKeys } from '@src/shared/commands'
import { keyLabel } from '@src/shared/command-keys'
import { sameTarget, targets } from '@src/shared/provider-settings'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'
import { providerSlots } from '@src/shared/settings'
import { api } from '@src/renderer/src/app/api'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useProviderDraft } from '@src/renderer/src/composables/use-provider-draft'
import { providerName } from '@src/renderer/src/sessions/session-identity'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import SettingsRow from './SettingsRow.vue'
import { useSaveSoon } from './speichern'
import { words } from './texte'

const t = useMessages()
const p = computed(() => t.value.providerSettings)
const w = computed(() => words())
const store = useProviderSettingsStore()
const { draft, actions, problem, saving, confirming, load, save } = useProviderDraft()

const label = (target: ProviderTarget): string => `${providerName(target.instanceId, p.value)} · ${p.value[target.kind]}`
const choices = computed(() =>
  store.choices.filter((item) => draft.value?.direct || !sameTarget(item, targets.direct))
)
const instances = computed(() => [...new Set(store.choices.map((item) => item.instanceId))])

/** Die Installation, deren Abschalten gerade gefragt wird: Die Rückfrage steht unter ihrer Zeile. */
const asking = ref<ProviderTarget['instanceId']>()
function toggle(id: ProviderTarget['instanceId']): void {
  const ids = draft.value?.disabled
  if (!ids) return
  if (ids.includes(id)) ids.splice(ids.indexOf(id), 1)
  else {
    ids.push(id)
    asking.value = id
  }
}
const stateOf = (id: ProviderTarget['instanceId']): string =>
  confirming.value && asking.value === id ? w.value.pending : draft.value?.disabled.includes(id) ? p.value.inactive : p.value.active
function cancel(): void {
  asking.value = undefined
  void load()
}

function manage(): void {
  if (!draft.value) return
  draft.value.policy = draft.value.policy
    ? null
    : { trusted: false, autonomous: false, handoffs: false, readOnly: true }
}

/** Sofort speichern: kurz nach der letzten Änderung, nie während der Rückfrage; beim Verlassen sofort. */
const saver = useSaveSoon(() => {
  if (!confirming.value && !saving.value) void save()
})
/** Ein neu geladener Entwurf (Laden, nach dem Speichern) ist keine Änderung. */
let loaded = draft.value
watch(
  [draft, actions],
  () => {
    if (draft.value !== loaded) return void (loaded = draft.value)
    if (confirming.value || saving.value) return
    saver.soon()
  },
  { deep: true }
)
/** Die Rückfrage bekommt den Fokus auf „Abbrechen“: Nichts wird abgeschaltet, ohne dass jemand bestätigt. */
watch(confirming, async (open) => {
  if (!open) return void (asking.value = undefined)
  await nextTick()
  const box = document.querySelector<HTMLElement>('.settings-confirm')
  box?.scrollIntoView({ block: 'nearest' })
  box?.querySelector<HTMLButtonElement>('.button.quiet')?.focus()
})
const policyRows = ['trusted', 'readOnly', 'autonomous', 'handoffs'] as const
const policyLabel = (key: (typeof policyRows)[number]): string =>
  key === 'autonomous' ? p.value.automation : p.value[key]
</script>

<template>
  <template v-if="draft">
    <SettingsRow :label="p.defaultProvider" setting="default-provider" scope="all">
      <select v-model="draft.primary">
        <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="p.defaultProvider" setting="folder-provider" scope="folder">
      <select v-model="draft.folder">
        <option :value="null">{{ p.inherit }}</option>
        <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="p.remember" setting="remember" scope="all">
      <input v-model="draft.remember" type="checkbox" />
    </SettingsRow>

    <h2 class="with-action" data-setting="shortcuts">
      {{ p.shortcuts }}<span class="scope">{{ w.allFolders }}</span>
    </h2>
    <SettingsRow
      v-for="slot in providerSlots"
      :key="slot"
      :label="keyLabel(commandKeys(api.host.id, slot))"
      :setting="`shortcut-${slot}`"
    >
      <select v-model="actions[slot]">
        <option :value="undefined">{{ p.unset }}</option>
        <option value="dialog">{{ t.sessionDialogs.newSession.title }}</option>
        <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
      </select>
    </SettingsRow>

    <h2 class="with-action" data-setting="installations">
      {{ p.installations }}<span class="scope">{{ w.allFolders }}</span>
    </h2>
    <template v-for="id in instances" :key="id">
      <SettingsRow :label="providerName(id, p)" :setting="`instance-${id}`">
        <span class="state">{{ stateOf(id) }}</span>
        <input type="checkbox" :checked="!draft.disabled.includes(id)" @change="toggle(id)" />
      </SettingsRow>
      <div v-if="confirming && asking === id" class="settings-confirm" @keydown.escape.stop="cancel">
        <span role="alert">{{ w.disableQuestion(providerName(id, p)) }}</span>
        <button class="button quiet" type="button" @click="cancel">{{ t.sessionDialogs.cancel }}</button>
        <button class="button danger" type="button" :disabled="saving" @click="save(true)">{{ p.confirm }}</button>
      </div>
    </template>
    <SettingsRow v-if="store.supportsDirect" :label="p.direct" setting="direct">
      <input v-model="draft.direct" type="checkbox" />
    </SettingsRow>
    <div v-if="confirming && !asking" class="settings-confirm" @keydown.escape.stop="cancel">
      <span role="alert">{{ p.confirmation }}</span>
      <button class="button quiet" type="button" @click="cancel">{{ t.sessionDialogs.cancel }}</button>
      <button class="button danger" type="button" :disabled="saving" @click="save(true)">{{ p.confirm }}</button>
    </div>

    <h2 class="with-action" data-setting="policy">
      {{ w.rules }}<span class="scope">{{ w.folderScope }}</span>
    </h2>
    <SettingsRow :label="p.managed" setting="managed">
      <input type="checkbox" :checked="!!draft.policy" @change="manage" />
    </SettingsRow>
    <template v-if="draft.policy">
      <SettingsRow v-for="key in policyRows" :key="key" :label="policyLabel(key)" :setting="`policy-${key}`">
        <input v-model="draft.policy[key]" type="checkbox" />
      </SettingsRow>
    </template>
  </template>
  <p v-else-if="!problem" role="status">{{ p.waiting }}</p>
  <p v-if="problem" class="problem">
    <span role="alert">{{ p[problem] }}</span>
    <button v-if="problem === 'stale'" type="button" class="button" @click="load">{{ t.browser.reload }}</button>
  </p>
</template>
