<script setup lang="ts">
/** Verbinden: Organisation und Projekt, vorbelegt aus origin; oder die Verbindung aus dem Repository, unbestätigt. */
import { computed, onUnmounted, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { connection, suggestion } from './daten'
import { reasonOf } from './zustaende'
import { useTexte } from './texte'
import Frage from './Frage.vue'
import Grund from './Grund.vue'
import LoadingNotice from '@src/renderer/src/components/ui/LoadingNotice.vue'

const t = useTexte()
const { state, isOn } = useClickdummy()
const suggested = !isOn('ohne-origin')
const organization = ref(suggested ? suggestion.organization : '')
const project = ref(suggested ? suggestion.project : '')
const reason = computed(() => reasonOf(state.value))
const changed = computed(() => state.value === 'verbinden-geaendert')
const checking = computed(() => state.value === 'verbinden-prueft')
const given = computed(() => changed.value || state.value === 'verbinden-fremd')
let timer: ReturnType<typeof setTimeout> | undefined
onUnmounted(() => clearTimeout(timer))
const target = computed(() => {
  if (changed.value) return { organization: 'nordlicht-gruppe', project: suggestion.project }
  return given.value ? suggestion : { organization: organization.value.trim(), project: project.value.trim() }
})
const invalid = computed(
  () => !!organization.value.trim() && !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(organization.value.trim())
)
const ready = computed(() => !invalid.value && !!organization.value.trim() && !!project.value.trim())
const asking = ref(false)
watch(state, (next) => (asking.value = next === 'verbinden-frage'), { immediate: true })
function close() {
  asking.value = false
  if (state.value === 'verbinden-frage') state.value = 'verbinden'
}
function connect() {
  Object.assign(connection, target.value)
  const next = given.value ? 'bestaetigt' : 'neu'
  before.value = state.value
  state.value = 'verbinden-prueft'
  timer = setTimeout(() => (state.value = next), 2500)
}
const before = ref('verbinden')
function cancel() {
  clearTimeout(timer)
  state.value = before.value === 'verbinden-frage' ? 'verbinden' : before.value
}
</script>

<template>
  <section class="page" :aria-label="t.title">
    <header>
      <h1 class="page-title">{{ t.title }}</h1>
    </header>
    <div class="body">
      <div v-if="checking" class="given">
        <dl>
          <dt>{{ t.organization }}</dt>
          <dd>{{ connection.organization }}</dd>
          <dt>{{ t.project }}</dt>
          <dd>{{ connection.project }}</dd>
        </dl>
        <LoadingNotice :label="t.checking" />
        <button class="button" @click="cancel">{{ t.cancel }}</button>
      </div>
      <div v-else-if="given" class="given">
        <p class="attention" role="status">{{ changed ? t.changedConnection : t.unconfirmed }}</p>
        <dl>
          <dt>{{ t.organization }}</dt>
          <dd>{{ target.organization }}</dd>
          <dt>{{ t.project }}</dt>
          <dd>{{ target.project }}</dd>
          <template v-if="changed">
            <dt>{{ t.before }}</dt>
            <dd>{{ suggestion.organization }} / {{ suggestion.project }}</dd>
          </template>
        </dl>
        <button class="button primary" @click="asking = true">{{ t.review }}</button>
      </div>
      <form v-else class="form-dialog" @submit.prevent="asking = ready">
        <label class="field">
          <span class="caption"
            >{{ t.organization
            }}<small v-if="suggested && organization === suggestion.organization"> · {{ t.fromOrigin }}</small></span
          >
          <input
            v-model="organization"
            autocomplete="off"
            spellcheck="false"
            :aria-invalid="invalid"
            aria-describedby="azure-organization-error"
          />
          <span id="azure-organization-error" class="error" role="alert">{{ invalid ? t.invalidName : '' }}</span>
        </label>
        <label class="field">
          <span class="caption"
            >{{ t.project
            }}<small v-if="suggested && project === suggestion.project"> · {{ t.fromOrigin }}</small></span
          >
          <input v-model="project" autocomplete="off" spellcheck="false" />
        </label>
        <Grund v-if="reason" :reason="reason" />
        <button class="button primary" :disabled="!ready">{{ reason ? t.retry : t.connect }}</button>
      </form>
      <div v-if="given" class="shared"><slot /></div>
    </div>
  </section>
  <Frage v-if="asking" :title="t.confirmTitle" :action="t.connect" @close="close" @confirm="connect">
    <dl class="facts">
      <dt>{{ t.organization }}</dt>
      <dd>{{ target.organization }}</dd>
      <dt>{{ t.project }}</dt>
      <dd>{{ target.project }}</dd>
      <dt>{{ t.address }}</dt>
      <dd class="mono">https://dev.azure.com/{{ target.organization }}</dd>
      <dt>{{ t.inRepository }}</dt>
      <dd class="mono">
        <ul>
          <li>.minimap/azure-devops/connection.json</li>
          <li>.minimap/azure-devops/backlog/*.md</li>
        </ul>
      </dd>
      <dt>{{ t.visibleTo }}</dt>
      <dd>{{ t.everyone }}</dd>
    </dl>
  </Frage>
</template>

<style scoped>
form,
.given {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 420px;
}
form > .button,
.given > .button {
  align-self: flex-start;
}
.error:empty {
  display: none;
}
.given p {
  margin: 0;
}
.shared {
  margin-top: 24px;
}
.attention {
  color: var(--amber);
}
.given dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 14px;
  margin: 0;
}
.given dt {
  color: var(--muted);
}
.given dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
