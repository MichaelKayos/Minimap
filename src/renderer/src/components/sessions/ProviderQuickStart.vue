<script setup lang="ts">
import { computed, ref } from 'vue'
import { sameTarget, targets } from '../../../../shared/provider-settings'
import { isCallRefusal } from '../../../../shared/cli-calls/types'
import type { ProviderTarget } from '../../../../shared/sessions/provider-target'
import type { SessionTemplate } from '../../../../shared/workflow/templates'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { useNewSessionStore } from '../../stores/new-session'
import { useDirectStart } from '../../composables/use-direct-start'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import { NOTICE_TTL, useNoticesStore } from '../../stores/notices'
import { useSettingsStore } from '../../stores/settings'
import { NO_WORKTREE } from '../../sessions/worktree-choice'
import { providerName } from '../../sessions/session-identity'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{ worktree?: string | undefined }>()
const emit = defineEmits<{ template: [template: SessionTemplate]; background: [] }>()
const t = useMessages()
const settings = useSettingsStore()
const store = useProviderSettingsStore()
const templates = useWorkflowTemplatesStore()
const sessions = useNewSessionStore()
const launchDirect = useDirectStart()
const notices = useNoticesStore()
const open = ref(false)
const pending = ref(false)
const actions = useSidebarActions()
const recent = computed(() =>
  settings.values.recentSessionTemplates.flatMap((id) =>
    templates.templatesOf('session').filter((item) => item.id === id)
  )
)
const choices = computed(() => store.choices)
function label(target: ProviderTarget) {
  const words = t.value.providerSettings
  if (sameTarget(target, targets.background)) return words.background
  if (sameTarget(target, targets.chat)) return words.chat
  if (sameTarget(target, targets.direct)) return words.direct
  return providerName(target.instanceId, words) + ' · ' + words[target.kind]
}
async function show() {
  open.value = true
  await store.load().catch(() => {
    store.current = undefined
  })
}
/** Startet direkt; einen Grund mit eigenem Wort zeigt die Meldung (cli-aufrufe/53), den Rest klärt der Dialog. */
async function startedDirect(target: ProviderTarget): Promise<boolean> {
  const started = await launchDirect(target, { prompt: '' })
  if ('value' in started) return true
  if (isCallRefusal(started.reason))
    notices.show({
      kind: 'window',
      tone: 'error',
      text: t.value.environment.pane.startFailed,
      detail: t.value.failures.refusals[started.reason],
      ttl: NOTICE_TTL.window
    })
  return false
}
async function choose(target: ProviderTarget) {
  if (pending.value) return
  const dialog = () => sessions.openDialog({ name: '', prompt: '', worktree: props.worktree, target })
  pending.value = true
  try {
    const reply = await api.providers.offer({ ...target })
    if (!open.value) return
    open.value = false
    if ('reason' in reply || target.kind === 'native') return dialog()
    if (sameTarget(target, targets.background)) return emit('background')
    if (props.worktree && props.worktree !== NO_WORKTREE) return dialog()
    if (!(await startedDirect(target))) dialog()
  } catch {
    open.value = false
    dialog()
  } finally {
    pending.value = false
  }
}
function selectTemplate(template: SessionTemplate) {
  open.value = false
  emit('template', template)
}
/** „Anbieter“: schließt die Liste und springt zur Gruppe Anbieter der Seite Einstellungen (app-rahmen/76). */
function manage() {
  open.value = false
  void actions.settings('providers')
}
</script>
<template>
  <button
    type="button"
    class="button quiet quick-arrow small"
    :aria-label="t.providerSettings.quick"
    :title="t.providerSettings.quick"
    aria-haspopup="dialog"
    @click="show"
  >
    <AppIcon name="right" />
  </button>
  <ModalDialog
    v-if="open"
    class="modal-dialog form-dialog quick-targets"
    aria-labelledby="quick-title"
    @close="open = false"
  >
    <header class="dialog-heading"><h1 id="quick-title">{{ t.providerSettings.quick }}</h1></header>
    <div class="list">
      <button
        v-for="target in choices"
        :key="label(target)"
        type="button"
        class="button quiet"
        :disabled="pending"
        @click="choose(target)"
      >
        {{ label(target) }}
      </button>
      <small v-if="recent.length">{{ t.providerSettings.recent }}</small>
      <button
        v-for="template in recent"
        :key="template.id"
        class="button quiet"
        type="button"
        :disabled="pending"
        @click="selectTemplate(template)"
      >
        {{ template.name }}
      </button>
      <button class="button quiet" type="button" :disabled="pending" @click="manage">
        <AppIcon name="settings" />{{ t.providerSettings.title }}
      </button>
    </div>
  </ModalDialog>
</template>
<style scoped>
.quick-arrow {
  padding: 3px 6px;
  margin-left: -6px;
  border-left: 1px solid var(--line);
  border-radius: 0 var(--radius-m) var(--radius-m) 0;
}
.quick-arrow :deep(svg) {
  height: 13px;
  width: 13px;
  transform: rotate(90deg);
}
.quick-targets {
  width: min(360px, calc(100vw - 24px));
}
.list {
  display: grid;
  gap: 4px;
  padding: 10px;
}
.list .button {
  justify-content: flex-start;
  gap: 6px;
}
small {
  padding: 8px;
  color: var(--muted);
}
</style>
