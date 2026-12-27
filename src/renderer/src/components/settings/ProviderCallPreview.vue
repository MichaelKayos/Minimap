<script setup lang="ts">
/**
 * „Aufruf“: der volle Aufruf des Wegs als Vorschau (cli-aufrufe/10, Spec „Zusammensetzung und Start“), nur lesend und
 * kopierbar. Wort für Wort aus `cliCalls.preview`; Werte je Aufruf stehen als Platzhalter (`<model>`), Tokens gekürzt,
 * beides leiser gesetzt. Lange Aufrufe brechen zwischen den Wörtern um und rollen nie seitlich. Proben und Befehle
 * der Sessions zeigen je Aufruf eine eigene Zeile (Q19). Kopiert wird unter Windows in PowerShell-Schreibweise, sonst
 * wie eine POSIX-Shell (Q24). Darunter die Vorlagenvariablen, die die Zusätze des Wegs nennen, mit Verweis auf ihren
 * Eintrag (Q23). Auf jedem Weg mit Abbildung die Wahl „Profil“ (Q37, cli-aufrufe/31; Vorgabe kein Profil: Platzhalter),
 * bei Codex darunter die RPC-Werte, nur lesend, je gewähltem Profil (Q7).
 */
import { computed, ref } from 'vue'
import { CLI_PROVIDERS, type ProgramProvider } from '../../../../shared/cli-calls/providers'
import type { ProfileId } from '../../../../shared/cli-calls/types'
import { api } from '../../app/api'
import { currentLanguage } from '../../composables/use-i18n'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { shownWord, variableLink, variableName, wordParts } from '../../settings/call-view'
import { copyLine, shellOf } from '../../settings/copy-line'
import { useSettingsPageStore } from '../../stores/settings-page'
import ProviderCallLine from './ProviderCallLine.vue'
import ProviderCallRpc from './ProviderCallRpc.vue'
import SettingsRow from './SettingsRow.vue'

interface Preview {
  env: { name: string; value: string }[]
  args: string[]
  stdin: string
  rpc?: Record<string, string> | undefined
}

const props = defineProps<{
  preview: Preview
  calls?: { call: string; preview: Preview }[] | undefined
  variables: string[]
  profiles: ProfileId[]
  program?: string | undefined
  provider: ProgramProvider
}>()
const profile = defineModel<ProfileId | undefined>('profile')
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
const page = useSettingsPageStore()
const copied = ref(false)

/** Ohne gefundenes Programm steht der Name der CLI da. */
const command = computed(() => props.program ?? CLI_PROVIDERS[props.provider].program.name)
const lines = computed(() => (props.calls ?? [{ call: '', preview: props.preview }]).map((item) => item.preview))
/** Die Wörter jeder Zeile zum Zeigen: Variablen vorn, dann Programm, Argumente und Eingabe. */
const shown = computed(() =>
  lines.value.map((line) => [
    ...line.env.map((variable) => ({
      kind: 'variable',
      prefix: variable.name + '=',
      parts: wordParts(shownWord(variable.value)),
      long: false
    })),
    { kind: 'program', prefix: '', parts: [{ text: command.value, kind: 'plain' }], long: command.value.length > 40 },
    ...line.args.map((word) => ({
      kind: 'arg',
      prefix: '',
      parts: wordParts(shownWord(word)),
      long: word.length > 40
    })),
    ...(line.stdin
      ? [{ kind: 'stdin', prefix: '', parts: [{ text: '< ' + line.stdin, kind: 'placeholder' }], long: false }]
      : [])
  ])
)
const rpc = computed(() => Object.entries(props.preview.rpc ?? {}))
const named = computed(() => props.variables.map((id) => ({ id, name: variableName(id, currentLanguage()) })))

async function copy(): Promise<void> {
  const shell = shellOf(api.host.id)
  const text = lines.value.map((line) => copyLine({ ...line, program: command.value }, shell)).join('\n')
  const written = await api.clipboard.writeText(text).catch(() => undefined)
  copied.value = written?.ok === true
  if (copied.value) setTimeout(() => (copied.value = false), 1500)
}

function open(id: string): void {
  const link = variableLink(id)
  page.open(link.section, link.setting)
}
</script>

<template>
  <h2 class="with-action" data-setting="call-preview">
    {{ words.call }}
    <span class="heading-end">
      <span v-if="copied" class="state" role="status">{{ words.copied }}</span>
      <button class="button quiet" type="button" @click="copy">{{ words.copy }}</button>
    </span>
  </h2>
  <ProviderCallLine v-for="(line, index) in shown" :key="index" :words="line" :label="words.call" />
  <p v-if="named.length" class="call-template-variables" data-setting="call-template-variables">
    <span class="call-template-label">{{ words.templateVariables }}</span>
    <a
      v-for="variable in named"
      :key="variable.id"
      href="#"
      class="call-template-link"
      :data-variable="variable.id"
      @click.prevent="open(variable.id)"
      >{{ variable.name }}</a
    >
  </p>
  <SettingsRow v-if="profiles.length" :label="words.profile" setting="call-profile">
    <select v-model="profile" name="call-profile">
      <option :value="undefined">–</option>
      <option v-for="id in profiles" :key="id" :value="id">{{ t.nativeOptions.profiles[id] }}</option>
    </select>
  </SettingsRow>
  <ProviderCallRpc v-if="rpc.length" :rpc="rpc" />
</template>

<style scoped>
.call-template-variables {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  margin: 6px 0 0;
  font-size: var(--text-s);
}

.call-template-label {
  color: var(--muted);
}

.call-template-link {
  font-family: var(--mono);
}
</style>
