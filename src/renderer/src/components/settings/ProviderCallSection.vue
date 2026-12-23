<script setup lang="ts">
/**
 * Abschnitt Einstellungen › Anbieter › Aufruf (cli-aufrufe/10, aus dem Clickdummy 09; Spec „Oberfläche“, Q3, Q4,
 * Q19–Q24): je Anbieter außer Ollama Programm, Weg, Vorschau des Aufrufs, Werte, Zusatzargumente und Zusatzvariablen,
 * dazu „Alle zurücksetzen“. Alle Wege des Anbieters stehen zur Wahl (Q19). Liest die Vorschau über
 * `cliCalls.preview` und folgt `cliCalls.changed`; jede Änderung wirkt auf den nächsten Start. Ohne erklärende Sätze;
 * Zustände und Gründe stehen als Wort. Unter den Werten der Block „Profile“ (cli-aufrufe/31).
 */
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { ProfileId } from '../../../../shared/cli-calls/types'
import { api } from '../../app/api'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { CALL_PROVIDERS, lockedEntries, pathName, pathsOf, type CallProvider } from '../../settings/call-view'
import { useCliCallsStore } from '../../stores/cli-calls'
import SettingsRow from './SettingsRow.vue'
import ProviderCallEntries from './ProviderCallEntries.vue'
import ProviderCallExtras from './ProviderCallExtras.vue'
import ProviderCallPreview from './ProviderCallPreview.vue'
import ProviderCallProfiles from './ProviderCallProfiles.vue'
import ProviderCallProgram from './ProviderCallProgram.vue'
import ProviderCallVariables from './ProviderCallVariables.vue'

const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
const store = useCliCallsStore()
const provider = ref<CallProvider>('claude')
const path = ref('claude.chat')
/** Das Profil der Vorschau, auf jedem Weg mit Abbildung (Q37); ein anderer Weg beginnt ohne. */
const profile = ref<ProfileId>()

type Reply = Awaited<ReturnType<typeof api.cliCalls.preview>>
const read = shallowRef<Reply>()
const shown = computed(() => (read.value && 'preview' in read.value ? read.value : undefined))
const refused = computed(() => (read.value && 'reason' in read.value ? read.value.reason : undefined))
const paths = computed(() => pathsOf(provider.value))
const program = computed(() => store.programs[provider.value])
const locked = computed(() => lockedEntries(shown.value?.profiles ?? []))

async function load(): Promise<void> {
  const id = path.value
  const reply = await Promise.resolve()
    .then(() => api.cliCalls.preview({ path: id, ...(profile.value && { profile: profile.value }) }))
    .catch(() => undefined)
  if (id === path.value) read.value = reply
}

/** Ein anderer Anbieter beginnt mit seinem ersten Weg. */
function pick(next: CallProvider): void {
  provider.value = next
  if (!pathsOf(next).some((candidate) => candidate.id === path.value)) path.value = pathsOf(next)[0]?.id ?? ''
}

// Ein anderer Weg beginnt ohne Profil: Das gewählte bietet er vielleicht nicht an (Agenten-Turn ohne `approval`).
watch(path, () => (profile.value = undefined))
watch([path, profile], () => void load(), { immediate: true })
watch(provider, (next) => void store.program(next, 'read'), { immediate: true })
let unfollow: (() => void) | undefined
onMounted(() => {
  unfollow = api.cliCalls.onChanged(({ paths: changed }) => {
    if (changed.includes(path.value)) void load()
  })
})
onUnmounted(() => unfollow?.())
</script>

<template>
  <div class="provider-call" :data-provider="provider">
    <div class="call-head">
      <div class="segmented" role="group" :aria-label="words.call">
        <button
          v-for="id in CALL_PROVIDERS"
          :key="id"
          type="button"
          :aria-pressed="id === provider"
          :data-provider="id"
          @click="pick(id)"
        >
          {{ words.providers[id] }}
        </button>
      </div>
      <button
        class="button quiet call-reset-all"
        type="button"
        @click="store.reset({ scope: 'provider', provider: provider })"
      >
        {{ words.resetAll }}
      </button>
    </div>

    <ProviderCallProgram :provider="provider" />

    <SettingsRow :label="words.path" setting="call-path">
      <select v-model="path" name="call-path">
        <option v-for="candidate in paths" :key="candidate.id" :value="candidate.id">
          {{ pathName(words.paths, candidate) }}
        </option>
      </select>
    </SettingsRow>

    <template v-if="shown">
      <ProviderCallPreview
        v-model:profile="profile"
        :preview="shown.preview"
        :calls="shown.calls"
        :variables="shown.variables"
        :profiles="shown.profiles.map((item) => item.profile)"
        :program="program && 'file' in program ? program.file : undefined"
        :provider="provider"
      />
      <ProviderCallEntries :key="path" :path-id="path" :overrides="shown.overrides.entries ?? {}" :locked="locked" />
      <ProviderCallProfiles :key="path" :path-id="path" :profiles="shown.profiles" />
      <ProviderCallExtras
        :key="path"
        :path-id="path"
        :extra="shown.overrides.extra ?? []"
        :unavailable="shown.preview.unavailable"
        :states="shown.extraStates"
      />
      <ProviderCallVariables
        :key="path"
        :path-id="path"
        :env="shown.overrides.env ?? []"
        :fixed="shown.preview.env.filter((variable) => variable.fixed)"
        :inherits="shown.preview.inherits"
        :unavailable="shown.preview.unavailable"
      />
    </template>
    <p v-else-if="refused" class="call-refused" role="status">{{ words.reasons[refused] }}</p>
  </div>
</template>

<style scoped>
.call-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin: 8px 0 4px;
}

.call-refused {
  color: var(--red);
}
</style>
