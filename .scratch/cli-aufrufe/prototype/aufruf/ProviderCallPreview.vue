<script setup lang="ts">
/**
 * „Aufruf“: der volle Aufruf des Wegs als Vorschau (cli-aufrufe/09, Spec „Zusammensetzung und Start“), nur lesend und
 * kopierbar. Wort für Wort aus `cliCalls.preview`; Werte je Aufruf stehen als Platzhalter (`<model>`), Tokens gekürzt,
 * beides leiser gesetzt. Lange Aufrufe brechen zwischen den Wörtern um und rollen nie seitlich. Bei Codex stehen die
 * RPC-Werte darunter, nur lesend, je gewähltem Profil (Q7). Die Variablen stehen vorn wie in der Shell (`NAME=wert`),
 * Zusatzvariablen vor Minimaps eigenen; geheime Werte und Tokens nur gekürzt.
 */
import { computed, ref } from 'vue'
import type { ProfileId } from '@src/shared/cli-calls/types'
import { api } from '@src/renderer/src/app/api'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import SettingsRow from '@src/renderer/src/components/settings/SettingsRow.vue'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import { shellWord, wordParts } from './call-view'
import { useCallWords } from './texte'

interface Preview {
  path: string
  env: { name: string; value: string }[]
  args: string[]
  stdin: string
  rpc?: Record<string, string> | undefined
}

const props = defineProps<{ preview: Preview; profiles: ProfileId[]; program?: string | undefined; provider: ProgramProvider }>()
const profile = defineModel<ProfileId | undefined>('profile')
const t = useMessages()
const words = useCallWords()
const copied = ref(false)

/** Ohne gefundenes Programm steht der Name der CLI da. */
const command = computed(() => props.program ?? { claude: 'claude', codex: 'codex', antigravity: 'agy' }[props.provider])
const rpc = computed(() => Object.entries(props.preview.rpc ?? {}))
const variables = computed(() => props.preview.env.map(({ name, value }) => ({ name, value: shellWord(value) })))
const line = computed(() =>
  [
    ...variables.value.map(({ name, value }) => name + '=' + value),
    shellWord(command.value),
    ...props.preview.args.map(shellWord)
  ].join(' ') + (props.preview.stdin ? ' < ' + props.preview.stdin : '')
)

async function copy(): Promise<void> {
  const written = await api.clipboard.writeText(line.value).catch(() => ({ ok: false }))
  copied.value = written.ok
  if (written.ok) setTimeout(() => (copied.value = false), 1500)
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
  <code class="call-line" :aria-label="words.call"
    ><template v-for="variable in variables" :key="variable.name"
      ><span class="call-word call-variable-word"
        >{{ variable.name }}=<span v-for="(part, at) in wordParts(variable.value)" :key="at" :data-kind="part.kind">{{
          part.text
        }}</span></span
      >{{ ' ' }}</template
    ><span class="call-word call-program-word" :data-long="command.length > 40 ? '' : undefined">{{ command }}</span
    ><template v-for="(word, index) in preview.args" :key="index"
      >{{ ' ' }}<span class="call-word" :data-long="word.length > 40 ? '' : undefined"
        ><span v-for="(part, at) in wordParts(shellWord(word))" :key="at" :data-kind="part.kind">{{
          part.text
        }}</span></span
      ></template
    ><template v-if="preview.stdin"
      >{{ ' ' }}<span class="call-word" data-kind="placeholder">&lt; {{ preview.stdin }}</span></template
    ></code
  >
  <template v-if="rpc.length">
    <SettingsRow v-if="profiles.length" :label="words.profile" setting="call-profile">
      <select v-model="profile" name="call-profile">
        <option :value="undefined">–</option>
        <option v-for="id in profiles" :key="id" :value="id">{{ t.nativeOptions.profiles[id] }}</option>
      </select>
    </SettingsRow>
    <dl class="call-rpc">
      <div v-for="[name, value] in rpc" :key="name" class="call-rpc-row">
        <dt><code>{{ name }}</code></dt>
        <dd>
          <code
            ><span v-for="(part, at) in wordParts(value)" :key="at" :data-kind="part.kind">{{ part.text }}</span></code
          >
          <span class="state">{{ words.states.fixed }}</span>
        </dd>
      </div>
    </dl>
  </template>
</template>

<style scoped>
.call-line {
  display: block;
  margin: 10px 0 4px;
  padding: 10px 12px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: var(--text-s) / 1.6 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}

/* Kurze Wörter brechen nie am Bindestrich; lange (JSON in `--settings`) brechen, wo sie müssen. */
.call-word:not([data-long]) {
  white-space: nowrap;
}

.call-program-word {
  font-weight: 600;
}

.call-variable-word {
  color: var(--muted);
}

.call-line [data-kind='placeholder'],
.call-line [data-kind='secret'] {
  color: var(--muted);
}

.call-rpc {
  display: grid;
  margin: 0;
}

.call-rpc-row {
  display: grid;
  gap: 2px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.call-rpc dt code,
.call-rpc dd code {
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.call-rpc dd {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
  min-width: 0;
  margin: 0;
}

.call-rpc dd code {
  min-width: 0;
}

.call-rpc [data-kind='placeholder'] {
  color: var(--muted);
}

.call-rpc .state {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
