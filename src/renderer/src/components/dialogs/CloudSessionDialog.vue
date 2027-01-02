<script setup lang="ts">
import { cloudTarget, cloudProblem } from '../../sessions/cloud-target'
import { isCallRefusal } from '../../../../shared/cli-calls/types'
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import { isCloudRequest, type CloudAction } from '../../../../shared/sessions/cloud'
import { useMessages } from '../../composables/use-i18n'
import { useCloudStart } from '../../composables/use-direct-start'
import { cloudIdentifier, useCloudTargetsStore } from '../../stores/cloud-targets'
import CloudQuickActions from './CloudQuickActions.vue'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ModalDialog from '../ui/ModalDialog.vue'

/** Eine getrennte Eingabe verhindert, dass ein lokaler Entwurf oder eine Vorlage beim Wechsel in die Cloud gelangt. */
const emit = defineEmits<{ cancel: []; opened: [] }>()
const t = useMessages()
const words = computed(() => t.value.sessionDialogs.cloud)
const start = useCloudStart()
const kind = ref<CloudAction['kind']>('codex-start')
const environment = ref('')
const branch = ref('')
const targets = useCloudTargetsStore()
const identifiers = reactive({ codex: targets.recent.codex[0] ?? '', claude: targets.recent.claude[0] ?? '' })
const targetField = useTemplateRef<HTMLInputElement>('targetField')
// Beim Umschalten wartet jeder Entwurf auf seinen eigenen Anbieter.
const drafts = reactive({ codex: '', claude: '' })
const provider = computed(() => (kind.value.startsWith('codex-') ? 'codex' : 'claude'))
const pending = ref(false)
const unknown = ref(false)
const refused = ref<string>()
const locked = computed(() => pending.value || unknown.value)
const starts = computed(() => kind.value === 'codex-start' || kind.value === 'claude-start')
const fieldName = computed(() => (kind.value === 'claude-attach' ? 'url' : 'task'))
const selected = computed(() => cloudIdentifier(provider.value, identifiers[provider.value]))

const request = computed(() => ({
  cloud: cloudTarget(kind.value, {
    environment: environment.value,
    branch: branch.value,
    url: identifiers.claude,
    task: identifiers.codex
  }),
  instanceId: provider.value,
  prompt: starts.value ? drafts[provider.value] : ''
}))
const valid = computed(() => {
  const { instanceId, prompt, cloud } = request.value
  return isCloudRequest(instanceId, prompt, cloud)
})
const problem = computed(() => (valid.value ? undefined : cloudProblem(request.value.cloud, request.value.prompt)))

watch(request, () => {
  refused.value = undefined
})

function pick(id: string) {
  identifiers[provider.value] = id
  targetField.value?.focus()
}

function forget(id: string) {
  targets.forget(provider.value, id)
  if (selected.value === id) identifiers[provider.value] = ''
  targetField.value?.focus()
}

function field(name: string) {
  const invalid = problem.value === name
  return {
    required: true,
    readonly: locked.value,
    'aria-invalid': invalid,
    'aria-errormessage': invalid ? 'cloud-problem' : undefined
  }
}

async function submit() {
  if (locked.value || !valid.value) return
  refused.value = undefined
  pending.value = true
  const reply = await start(request.value).catch(() => undefined)
  pending.value = false
  // Die Antwort bestätigt nur das lokale Terminal. Fehlende Bestätigung löst keinen zweiten Versand aus.
  if (reply && 'value' in reply) emit('opened')
  else if (reply && reply.reason !== 'unknown') {
    refused.value = isCallRefusal(reply.reason) ? t.value.failures.refusals[reply.reason] : words.value[reply.reason]
  } else unknown.value = true
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog cloud-session"
    aria-labelledby="cloud-title"
    aria-describedby="cloud-account"
    :busy="pending"
    @close="emit('cancel')"
  >
    <header class="dialog-heading">
      <h1 id="cloud-title">{{ words.title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :disabled="pending"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('cancel')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div class="cloud-fields">
      <label class="field">
        <span class="caption">{{ words.action }}</span>
        <select v-model="kind" aria-describedby="cloud-instructions" autofocus :disabled="locked">
          <option value="codex-start">{{ words.codexStart }}</option>
          <option value="codex-status">{{ words.codexStatus }}</option>
          <option value="codex-diff">{{ words.codexDiff }}</option>
          <option value="claude-start">{{ words.claudeStart }}</option>
          <option value="claude-attach">{{ words.claudeAttach }}</option>
        </select>
      </label>
      <p id="cloud-instructions" class="hint" role="status">{{ words.instructions[kind] }}</p>
      <template v-if="kind === 'codex-start'">
        <label class="field">
          <span class="caption">{{ words.environment }}</span>
          <input
            v-model="environment"
            v-bind="field('environment')"
            type="text"
            autocomplete="off"
            spellcheck="false"
          />
        </label>
        <label class="field">
          <span class="caption">{{ words.branch }}</span>
          <input v-model="branch" v-bind="field('branch')" type="text" autocomplete="off" spellcheck="false" />
        </label>
      </template>
      <label v-if="starts" class="field">
        <span class="caption">{{ words.prompt }}</span>
        <textarea
          v-model="drafts[provider]"
          v-bind="field(kind)"
          aria-describedby="cloud-visibility"
          rows="4"
        ></textarea>
      </label>
      <label v-else class="field">
        <span class="caption">{{ words[fieldName] }}</span>
        <input
          ref="targetField"
          v-model="identifiers[provider]"
          v-bind="field(fieldName)"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </label>
      <p v-if="starts" id="cloud-visibility" class="hint">{{ words.visibility }}</p>
      <CloudQuickActions
        v-if="!starts"
        :targets="targets.recent[provider]"
        :selected="selected"
        :provider="provider"
        :locked="locked"
        @pick="pick"
        @forget="forget"
      />
      <p id="cloud-account" class="hint">{{ words.transfer }}</p>
      <p v-if="unknown" role="alert" class="error">{{ words.unknown }}</p>
      <p v-else-if="refused" role="alert" class="error">{{ refused }}</p>
      <p v-else-if="problem" id="cloud-problem" role="alert" class="error">{{ words.invalid[problem] }}</p>
    </div>
    <div class="actions">
      <LoadingNotice v-if="pending" class="dialog-note" :label="words.pending" />
      <button type="button" class="button quiet" :disabled="pending" @click="emit('cancel')">
        {{ unknown ? t.sessionDialogs.closeDialog : t.sessionDialogs.cancel }}
      </button>
      <button type="button" class="button primary" :disabled="locked || !valid" @click="submit">
        {{ words.run[kind] }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.cloud-session {
  width: min(520px, calc(100vw - 24px));
  overflow: hidden;
}

.cloud-session[open] {
  display: flex;
  flex-direction: column;
}

.cloud-fields {
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding: 14px 16px;
}
</style>
