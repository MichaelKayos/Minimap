<script setup lang="ts">
/**
 * Abschnitt *Client-Tokens* der Gruppe „MCP-Server“ (agenten-zugriff/15, Q3), nach *Zugriff*: die benannten Clients
 * der Umgebung mit Name, gekürztem Token und wann angelegt, „Widerrufen“ mit Rückfrage. „Neuer Client“ legt ein Token
 * nur auf Klick an. Den Klartext hält nur diese Komponente, solange die Ansicht nach dem Anlegen offen ist; gezeigt
 * wird er gekürzt, kopiert ganz. Der Eintrag für den Client nennt nur Variablen, nie das Token.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue'
import { CLIENT_TOKEN_VARIABLE, shortToken } from '../../../../shared/agent-api/caller-tokens'
import type {
  ClientTokenRow,
  CreateClientTokenReason,
  RevokeClientTokenReason
} from '../../../../shared/contract/client-tokens'
import { clientEntrySnippet, clientNameValid } from '../../agent-access/client-tokens'
import { api } from '../../app/api'
import { useFollowers } from '../../composables/use-followers'
import { useMessages } from '../../composables/use-i18n'
import { useClientTokensStore } from '../../stores/client-tokens'
import { useDialogsStore } from '../../stores/dialogs'
import { useSettingsStore } from '../../stores/settings'
import { formatTime, formatWhen } from '../../util/format'

const store = useClientTokensStore()
const settings = useSettingsStore()
const dialogs = useDialogsStore()
const t = useMessages()
const words = computed(() => t.value.clientTokens)
const id = useId()
onMounted(() => void store.load())
useFollowers([{ follow: () => store.follow() }])

const drafting = ref(false)
const draft = ref('')
const busy = ref(false)
const failure = ref<CreateClientTokenReason | RevokeClientTokenReason>()
/** Das neue Token, nur bis „Fertig“; danach steht es nirgends mehr in der Oberfläche. */
const created = ref<{ token: string; name: string }>()
const copied = ref<{ what: 'token' | 'entry'; word: 'copied' | 'copyFailed' }>()
let resetCopied: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => {
  clearTimeout(resetCopied)
  created.value = undefined
})

const valid = computed(() => clientNameValid(draft.value))

/**
 * Wo der Fokus hinkommt, wenn sein Knopf verschwindet (Impeccable-Kritik): ins Feld des Namens, auf „Kopieren“ des
 * neuen Tokens, zurück auf „Neuer Client“.
 */
const nameField = useTemplateRef<HTMLInputElement>('nameField')
const copyToken = useTemplateRef<HTMLButtonElement>('copyToken')
const addButton = useTemplateRef<HTMLButtonElement>('addButton')
const focusLater = (target: () => HTMLElement | null): void => void nextTick(() => target()?.focus())
const snippet = computed(() => clientEntrySnippet(settings.values.mcpEndpointPort))

function startDraft(): void {
  drafting.value = true
  draft.value = ''
  failure.value = undefined
  focusLater(() => nameField.value)
}

function cancel(): void {
  drafting.value = false
  focusLater(() => addButton.value)
}

async function create(): Promise<void> {
  if (!valid.value || busy.value) return
  busy.value = true
  const result = await store.create(draft.value)
  busy.value = false
  if ('reason' in result) {
    failure.value = result.reason
    return
  }
  failure.value = undefined
  drafting.value = false
  created.value = { token: result.token, name: result.entry.name }
  focusLater(() => copyToken.value)
}

function done(): void {
  created.value = undefined
  copied.value = undefined
  focusLater(() => addButton.value)
}

async function copy(what: 'token' | 'entry'): Promise<void> {
  const text = what === 'token' ? created.value?.token : snippet.value
  if (text === undefined) return
  const written = await api.clipboard.writeText(text).catch(() => ({ ok: false }))
  copied.value = { what, word: written.ok ? 'copied' : 'copyFailed' }
  clearTimeout(resetCopied)
  resetCopied = setTimeout(() => (copied.value = undefined), 1600)
}

const copyWord = (what: 'token' | 'entry'): string =>
  words.value[copied.value?.what === what ? copied.value.word : 'copy']

async function revoke(row: ClientTokenRow): Promise<void> {
  const confirmed = await dialogs.confirm({
    title: words.value.revokeTitle(row.name),
    action: words.value.revoke,
    destructive: true,
    name: 'client-token-revoke'
  })
  if (!confirmed) return
  const index = store.rows.findIndex((one) => one.clientId === row.clientId)
  const result = await store.revoke(row.clientId)
  failure.value = 'reason' in result ? result.reason : undefined
  if (!failure.value) focusLater(() => revokeButtons()[Math.min(index, store.rows.length - 1)] ?? addButton.value)
}

const list = useTemplateRef<HTMLElement>('list')
const revokeButtons = (): HTMLElement[] => [
  ...(list.value?.querySelectorAll<HTMLElement>('[data-client] button') ?? [])
]
</script>

<template>
  <section class="client-tokens" :aria-labelledby="id" data-section="client-tokens">
    <h3 :id="id">{{ words.section }}</h3>
    <ul v-if="store.rows.length" ref="list" class="client-list">
      <li v-for="row in store.rows" :key="row.clientId" class="settings-line" :data-client="row.clientId">
        <span class="client">
          <strong class="client-name">{{ row.name }}</strong>
          <code class="hint">{{ row.hint }}</code>
          <small class="meta" :title="formatTime(row.createdAt)">{{ words.created(formatWhen(row.createdAt)) }}</small>
        </span>
        <button type="button" class="button quiet" aria-haspopup="dialog" @click="revoke(row)">
          {{ words.revoke }}
        </button>
      </li>
    </ul>
    <p v-else class="settings-empty">{{ words.none }}</p>
    <div v-if="created" class="created" data-created>
      <strong role="status">{{ words.once }}</strong>
      <div class="settings-line">
        <span>{{ words.token }}</span>
        <span class="control-row">
          <code class="value">{{ shortToken(created.token) }}</code>
          <button ref="copyToken" type="button" class="button" data-copy="token" @click="copy('token')">
            {{ copyWord('token') }}
          </button>
        </span>
      </div>
      <div class="settings-line">
        <span>{{ words.variable }}</span>
        <code class="value">{{ CLIENT_TOKEN_VARIABLE }}</code>
      </div>
      <div class="entry">
        <span>{{ words.entry }}</span>
        <pre class="snippet">{{ snippet }}</pre>
        <span class="control-row">
          <button type="button" class="button" data-copy="entry" @click="copy('entry')">{{ copyWord('entry') }}</button>
          <button type="button" class="button quiet" data-done @click="done">{{ words.done }}</button>
        </span>
      </div>
    </div>
    <form v-else-if="drafting" class="settings-line new-client" @submit.prevent="create">
      <label :for="`${id}-name`">{{ words.name }}</label>
      <span class="control-row">
        <input :id="`${id}-name`" ref="nameField" v-model="draft" name="client-name" maxlength="80" />
        <button type="submit" class="button" :disabled="!valid || busy">{{ words.create }}</button>
        <button type="button" class="button quiet" @click="cancel">{{ words.cancel }}</button>
      </span>
    </form>
    <p v-else class="control-row">
      <button ref="addButton" type="button" class="button" data-new-client @click="startDraft">{{ words.add }}</button>
    </p>
    <small v-if="failure" class="failure" role="status">{{ words.reasons[failure] }}</small>
  </section>
</template>

<style scoped>
.client-tokens {
  margin-top: 8px;
}

.client-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.client {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: baseline;
  min-width: 0;
}

.client-name {
  overflow-wrap: anywhere;
}

.hint,
.value,
.snippet {
  font: var(--text-s) var(--mono);
  user-select: text;
}

.meta,
.failure {
  color: var(--muted);
}

.created,
.entry {
  display: grid;
  gap: 6px;
  margin-top: 8px;
}

.snippet {
  margin: 0;
  padding: 8px 10px;
  overflow-x: auto;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
