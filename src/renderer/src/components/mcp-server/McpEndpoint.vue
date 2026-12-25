<script setup lang="ts">
/**
 * Abschnitt *Endpunkt* der Gruppe „MCP-Server“ (mcp-server/07 aus dem Clickdummy 02, Q3, Q9, Q10, Q24, Q26): Zustand
 * als Wort mit Start, Stopp oder neuem Versuch, die Adresse, solange er läuft, „Mit der App starten“, der Port (1024
 * bis 65535, nur gestoppt änderbar) und die Zeile zum Kopieren des Tokens, unter Windows in der Form für PowerShell,
 * gezeigt gekürzt, kopiert ganz. „Token erneuern …“ fragt vorher und nennt, wie viele Verbindungen es trennt. Der
 * Abschnitt hält keinen Stand außer dem Feld des Ports, der Rückfrage und „Kopiert“; alles andere meldet er nach oben.
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { MCP_ENDPOINT_HOST, type McpEndpointState } from '../../../../shared/mcp/endpoint'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { endpointAction, portDraftValid, shownTokenLine, tokenLine } from '../../settings/mcp-server-rows'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{
  endpoint: McpEndpointState
  withApp: boolean
  port: number
  /** Noch nicht gelesen: Die Zeile steht ganz gekürzt da, „Kopieren“ wartet. */
  token: string | undefined
  /** Verbindungen, die „Token erneuern“ trennt. */
  connections: number
  windows: boolean
  /** Die Rückfrage steht beim Erscheinen offen (für den Clickdummy). */
  asking?: boolean
}>()
const emit = defineEmits<{
  start: []
  stop: []
  'update:withApp': [on: boolean]
  'update:port': [port: number]
  renew: []
}>()

const t = useMessages()
const words = computed(() => t.value.mcpServer)
const portId = useId()
const hintId = useId()
const asking = ref(props.asking ?? false)
const copied = ref<'copied' | 'copyFailed'>()
let resetCopied: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(resetCopied))
const draft = ref(String(props.port))
watch(
  () => props.port,
  (port) => (draft.value = String(port))
)

const word = computed(() => {
  const { endpoint } = props
  return words.value.states[endpoint.state]('port' in endpoint ? endpoint.port : props.port)
})
const busy = computed(() => props.endpoint.state === 'running' || props.endpoint.state === 'starting')
const failed = computed(() => props.endpoint.state === 'port-in-use' || props.endpoint.state === 'bind-failed')
const action = computed(() => {
  const kind = endpointAction(props.endpoint)
  return { label: words.value.endpoint[kind], run: () => (kind === 'stop' ? emit('stop') : emit('start')) }
})
const valid = computed(() => portDraftValid(draft.value))
/** Der Port der Zeile zum Kopieren: der gebundene, solange er läuft, sonst der eingestellte. */
const linePort = computed(() => ('port' in props.endpoint ? props.endpoint.port : props.port))
const shown = computed(() => shownTokenLine(props.token, props.windows, linePort.value))

function commitPort(): void {
  if (valid.value && Number(draft.value) !== props.port) emit('update:port', Number(draft.value))
}

async function copy(): Promise<void> {
  if (props.token === undefined) return
  const written = await api.clipboard
    .writeText(tokenLine(props.token, props.windows, linePort.value))
    .catch(() => ({ ok: false }))
  copied.value = written.ok ? 'copied' : 'copyFailed'
  clearTimeout(resetCopied)
  resetCopied = setTimeout(() => (copied.value = undefined), 1600)
}
</script>

<template>
  <div class="settings-fields endpoint">
    <div class="settings-line">
      <span>{{ words.endpoint.state }}</span>
      <span class="control-row">
        <strong class="state" role="status" :data-state="endpoint.state" :class="{ failed }">{{ word }}</strong>
        <button type="button" class="button" :disabled="endpoint.state === 'starting'" @click="action.run()">
          {{ action.label }}
        </button>
      </span>
    </div>
    <div v-if="endpoint.state === 'running'" class="settings-line">
      <span>{{ words.endpoint.address }}</span>
      <code class="value">http://{{ MCP_ENDPOINT_HOST }}:{{ endpoint.port }}</code>
    </div>
    <label class="check" data-setting="mcp-with-app"
      ><input
        type="checkbox"
        name="mcp-with-app"
        :checked="withApp"
        @change="emit('update:withApp', ($event.target as HTMLInputElement).checked)"
      />{{ words.endpoint.withApp }}</label
    >
    <div class="settings-line" data-setting="mcp-port">
      <label :for="portId">{{ words.endpoint.port }}</label>
      <input
        :id="portId"
        v-model="draft"
        class="port"
        name="mcp-port"
        inputmode="numeric"
        :disabled="busy"
        :aria-invalid="!valid"
        :aria-describedby="valid ? undefined : hintId"
        @change="commitPort"
      />
    </div>
    <small v-if="!valid" :id="hintId" class="field-hint" role="status">{{ words.endpoint.portRange }}</small>
    <div class="token" data-setting="mcp-token">
      <span>{{ words.endpoint.token }}</span>
      <code class="token-line">{{ shown }}</code>
      <span class="control-row">
        <button type="button" class="button" :disabled="token === undefined" @click="copy">
          {{ words.endpoint[copied ?? 'copy'] }}
        </button>
        <button type="button" class="button quiet" aria-haspopup="dialog" @click="asking = true">
          {{ words.endpoint.renew }}
        </button>
      </span>
    </div>
  </div>
  <ModalDialog
    v-if="asking"
    v-slot="{ close, answer }"
    once
    return-focus
    class="modal-dialog question-dialog renew-dialog"
    role="alertdialog"
    aria-labelledby="renew-dialog-title"
    @close="asking = false"
  >
    <header class="dialog-heading">
      <h1 id="renew-dialog-title">{{ words.renew.title(connections) }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="actions">
      <button type="button" class="button quiet" autofocus @click="close">{{ words.renew.cancel }}</button>
      <button type="button" class="button danger" @click="answer(() => ((asking = false), emit('renew')))">
        {{ words.renew.confirm }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.state {
  font-weight: 600;
}

.state[data-state='starting'],
.state[data-state='off'],
.state[data-state='stopped'] {
  color: var(--muted);
}

.state.failed {
  color: var(--red);
}

.value,
.token-line {
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
  user-select: text;
}

.port {
  width: 10ch;
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.field-hint {
  justify-self: end;
  color: var(--red);
}

/* Die Zeile zum Kopieren steht über ihren Knöpfen: Sie ist zu lang für eine Spalte rechts. */
.token {
  display: grid;
  gap: 6px;
}

.token-line {
  padding: 8px 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.renew-dialog {
  width: min(440px, calc(100vw - 24px));
}
</style>
