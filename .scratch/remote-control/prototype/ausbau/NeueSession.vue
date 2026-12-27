<script setup lang="ts">
/** Eine native Session vom Handy starten: frei, zu einem Pull Request oder als Fortsetzung einer Session, die nur lesbar ist. */
import { computed, reactive, ref, watch } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import NativeProviderMark from '@src/renderer/src/components/sessions/NativeProviderMark.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { providerShortName } from '@src/renderer/src/sessions/session-identity'
import { remoteText } from '@src/shared/i18n/remote'
import type { Access, Provider } from './modell'
import { useRemote } from './steuerung'

const { route, go, start, find, prs, openProjects, rights, offline, texte } = useRemote()
const t = useMessages()
const remote = remoteText('de')
const form = route.value.form ?? {}
const source = find(form.from)
const chosenPr = prs.find((item) => item.number === form.pr)

const models: Record<Provider, string[]> = {
  claude: ['Opus 5.6', 'Sonnet 5.6', 'Haiku 5.5'],
  codex: ['GPT-5.5', 'GPT-5.5 mini'],
  ollama: ['qwen3-coder:30b', 'gemma4:12b']
}
const providers: Provider[] = ['claude', 'codex', 'ollama']
const accesses: Access[] = ['read-only', 'approval']
const project = source?.project ?? chosenPr?.project ?? openProjects.value[0] ?? ''
const projects = computed(() => [...new Set([project, ...openProjects.value])].filter(Boolean))
const draft = reactive({
  prompt: '',
  project,
  provider: source?.provider ?? ('claude' as Provider),
  model: models[source?.provider ?? 'claude'][0]!,
  effort: 'high' as 'low' | 'medium' | 'high',
  access: 'approval' as Access,
  // Läuft die Vorlage noch, arbeitet der neue Chat getrennt: nie zwei Agenten im selben Ordner.
  folder: chosenPr ? texte.worktree.pr : source?.status === 'running' ? texte.worktree.new : texte.worktree.main,
  pr: chosenPr?.number
})
const parts = reactive({ ask: true, latest: true, files: false })
const projectPrs = computed(() => prs.filter((item) => item.project === draft.project))
const folders = computed(() => [
  texte.worktree.main,
  texte.worktree.new,
  ...(draft.pr === undefined ? [] : [texte.worktree.pr])
])
watch(
  () => draft.provider,
  (provider) => (draft.model = models[provider][0]!)
)
watch(
  () => draft.project,
  () => (draft.pr = undefined)
)
watch(
  () => draft.pr,
  (number) => {
    if (number !== undefined) draft.folder = texte.worktree.pr
    else if (draft.folder === texte.worktree.pr) draft.folder = texte.worktree.main
  }
)

const starting = ref(false)
const blocked = computed(() => offline || !rights.start || starting.value || !draft.prompt.trim())
function submit(): void {
  if (blocked.value) return
  starting.value = true
  const { effort, ...rest } = draft
  const model = rest.provider === 'ollama' ? rest.model : `${rest.model} · ${t.value.nativeOptions.efforts[effort]}`
  setTimeout(() => start({ ...rest, model }, t.value.nativeOptions.profiles[rest.access]), 900)
}
function cancel(): void {
  const { form: _form, ...rest } = route.value
  go(rest)
}
</script>

<template>
  <form @submit.prevent="submit">
    <header class="top sub">
      <button type="button" class="icon-button" :aria-label="texte.back" @click="cancel"><AppIcon name="back" /></button>
      <h1>{{ source ? t.nativeContinuation.title : texte.newSession }}</h1>
    </header>
    <div class="scroll">
      <fieldset v-if="source" class="field">
        <legend>{{ texte.handover }}</legend>
        <p class="source">{{ source.title }}</p>
        <label v-for="(word, part) in texte.parts" :key="part" class="check"
          ><input v-model="parts[part]" type="checkbox" />{{ word }}</label
        >
      </fieldset>
      <label class="field"
        ><span>{{ texte.prompt }}</span
        ><textarea v-model="draft.prompt" rows="4" :placeholder="remote.placeholder" />
      </label>
      <label class="field"
        ><span>{{ texte.project }}</span
        ><select v-model="draft.project" :disabled="!!source || !!chosenPr">
          <option v-for="name in projects" :key="name">{{ name }}</option>
        </select>
      </label>
      <label v-if="projectPrs.length" class="field"
        ><span>{{ texte.pr }}</span
        ><select v-model="draft.pr">
          <option :value="undefined">{{ texte.none }}</option>
          <option v-for="item in projectPrs" :key="item.number" :value="item.number">
            #{{ item.number }} {{ item.title }}
          </option>
        </select>
      </label>
      <label class="field"
        ><span>{{ texte.fields.folder }}</span
        ><select v-model="draft.folder">
          <option v-for="folder in folders" :key="folder">{{ folder }}</option>
        </select>
      </label>
      <fieldset class="field">
        <legend>{{ texte.provider }}</legend>
        <div class="segmented">
          <button
            v-for="provider in providers"
            :key="provider"
            type="button"
            :aria-pressed="draft.provider === provider"
            @click="draft.provider = provider"
          >
            <NativeProviderMark :provider="provider" />{{ providerShortName(provider, t.providerSettings) }}
          </button>
        </div>
      </fieldset>
      <div class="pair">
        <label class="field"
          ><span>{{ texte.fields.model }}</span
          ><select v-model="draft.model">
            <option v-for="model in models[draft.provider]" :key="model">{{ model }}</option>
          </select>
        </label>
        <label v-if="draft.provider !== 'ollama'" class="field"
          ><span>{{ texte.effort }}</span
          ><select v-model="draft.effort">
            <option v-for="effort in ['low', 'medium', 'high'] as const" :key="effort" :value="effort">
              {{ t.nativeOptions.efforts[effort] }}
            </option>
          </select>
        </label>
      </div>
      <fieldset class="field">
        <legend>{{ texte.fields.access }}</legend>
        <div class="segmented">
          <button
            v-for="access in accesses"
            :key="access"
            type="button"
            :aria-pressed="draft.access === access"
            @click="draft.access = access"
          >
            {{ t.nativeOptions.profiles[access] }}
          </button>
        </div>
      </fieldset>
    </div>
    <div class="dock">
      <template v-if="!rights.start">
        <p class="right">{{ texte.noRight }}</p>
        <button type="button" class="button" @click="go({ tab: 'device' })">{{ texte.toDevice }}</button>
      </template>
      <button v-else class="button primary start" :disabled="blocked">
        {{ starting ? texte.starting : texte.start }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.field {
  display: block;
  min-width: 0;
  margin: 18px 0 0;
  padding: 0;
  border: 0;
}

.field > :is(span, legend) {
  display: block;
  margin-bottom: 6px;
  padding: 0;
  font-size: var(--text-m);
  font-weight: 600;
}

.field > :is(select, textarea) {
  width: 100%;
}

.source {
  margin: 0;
  color: var(--muted);
}

.check {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
}

.check input {
  min-height: 0;
}

.segmented > button {
  flex: 1;
}

.pair {
  display: flex;
  gap: 12px;
}

.pair > * {
  flex: 1;
}

.start {
  flex: 1;
}

.scroll > * {
  max-width: 640px;
}

.right {
  flex: 1;
  margin: 0;
}
</style>
