<script setup lang="ts">
/**
 * Abschnitt „Anbieter › Aufruf“ (cli-aufrufe/09, Spec „Oberfläche“, Q3, Q4): je Anbieter außer Ollama Programm, Weg,
 * Vorschau des Aufrufs, Werte, Zusatzargumente und Zusatzvariablen, dazu „Alle zurücksetzen“. Liest die Vorschau über
 * `cliCalls.preview` und folgt `cliCalls.changed`; jede Änderung wirkt auf den nächsten Start. Ohne erklärende Sätze;
 * Zustände und Gründe stehen als Wort. Der Block „Profile“ (cli-aufrufe/30) kommt in den Platz `profiles`.
 */
import { computed, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import type { ProfileId } from '@src/shared/cli-calls/types'
import { api } from '@src/renderer/src/app/api'
import { PROGRAM_PROVIDERS } from '@src/shared/cli-calls/overrides'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import { pathsOf } from './call-view'
import { programs } from './programm'
import { useCallWords } from './texte'
import SettingsRow from '@src/renderer/src/components/settings/SettingsRow.vue'
import ProviderCallEntries from './ProviderCallEntries.vue'
import ProviderCallExtras from './ProviderCallExtras.vue'
import ProviderCallPreview from './ProviderCallPreview.vue'
import ProviderCallProgram from './ProviderCallProgram.vue'
import ProviderCallVariables from './ProviderCallVariables.vue'

const provider = defineModel<ProgramProvider>('provider', { required: true })
const path = defineModel<string>('path', { required: true })
/** Das Profil der Vorschau; nur Wege mit RPC-Werten (Codex-Chat) zeigen die Wahl. */
const profile = defineModel<ProfileId | undefined>('profile')

const words = useCallWords()
type Reply = Awaited<ReturnType<typeof api.cliCalls.preview>>
const read = shallowRef<Reply>()
const shown = computed(() => (read.value && 'preview' in read.value ? read.value : undefined))
const refused = computed(() => (read.value && 'reason' in read.value ? read.value.reason : undefined))
const paths = computed(() => pathsOf(provider.value))
const program = computed(() => programs[provider.value])

async function load(): Promise<void> {
  const id = path.value
  const reply = await api.cliCalls
    .preview({ path: id, ...(profile.value && { profile: profile.value }) })
    .catch(() => undefined)
  if (id === path.value) read.value = reply
}

/** Ein anderer Anbieter beginnt mit seinem ersten Weg. */
function pick(next: ProgramProvider): void {
  provider.value = next
  if (!pathsOf(next).some((candidate) => candidate.id === path.value)) path.value = pathsOf(next)[0]?.id ?? ''
  profile.value = undefined
}

async function resetAll(): Promise<void> {
  await api.cliCalls.resetOverride({ scope: 'provider', provider: provider.value })
}

watch([path, profile], () => void load(), { immediate: true })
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
      <div class="segmented" role="group" :aria-label="words.section">
        <button
          v-for="id in PROGRAM_PROVIDERS"
          :key="id"
          type="button"
          :aria-pressed="id === provider"
          :data-provider="id"
          @click="pick(id)"
        >
          {{ words.providers[id] }}
        </button>
      </div>
      <button class="button quiet call-reset-all" type="button" @click="resetAll">{{ words.resetAll }}</button>
    </div>

    <ProviderCallProgram :provider="provider" />

    <SettingsRow :label="words.path" setting="call-path">
      <select v-model="path" name="call-path">
        <option v-for="candidate in paths" :key="candidate.id" :value="candidate.id">
          {{ words.paths[candidate.id] ?? candidate.id }}
        </option>
      </select>
    </SettingsRow>

    <template v-if="shown">
      <ProviderCallPreview
        v-model:profile="profile"
        :preview="shown.preview"
        :profiles="shown.profiles.map((item) => item.profile)"
        :program="program.file ?? program.chosen"
        :provider="provider"
      />
      <ProviderCallEntries :key="path" :path-id="path" :overrides="shown.overrides.entries ?? {}" />
      <slot name="profiles" :path="path" :profiles="shown.profiles" />
      <ProviderCallExtras :key="path" :path-id="path" :extra="shown.overrides.extra ?? []" :help="program.help" />
      <ProviderCallVariables
        :key="path"
        :path-id="path"
        :env="(shown.overrides.env ?? []) as never"
        :fixed="shown.preview.env.filter((variable) => variable.fixed)"
        :inherits="shown.preview.inherits"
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
