<script setup lang="ts">
import RemoteChoices from './RemoteChoices.vue'
import RemotePanel from './RemotePanel.vue'
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useInterval } from '../../composables/use-dom-event'
import type { RemoteInfo, RemoteLaunch, RemoteSettings, RemoteUnsaved } from '../../../../shared/remote'
import { Smartphone } from '@lucide/vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { remoteText } from '../../../../shared/i18n/remote'
import { currentLanguage } from '../../composables/use-i18n'
import { useNativeChatStore } from '../../stores/native-chat'
import { useSettingsStore } from '../../stores/settings'
import NativePopover from './NativePopover.vue'

defineProps<{ inert?: boolean }>()
const store = useNativeChatStore()
const settings = useSettingsStore()
const t = computed(() => remoteText(currentLanguage()))
/** Gilt ab dem nächsten Start der App; die Freigabe von jetzt bleibt, wie sie ist. */
const autoStart = computed({
  get: () => settings.values.remoteControlAutoStart,
  set: (value: boolean) => settings.set('remoteControlAutoStart', value)
})
const button = useTemplateRef('button')
const panel = useTemplateRef('panel')
const open = ref(false)
const pending = ref(false)
const share = ref<RemoteInfo>()
const error = ref('')
/** Der Entzug, der gilt, aber nicht gespeichert ist: immer aus der letzten Antwort des Rechners, nie selbst gemerkt. */
const unsaved = ref<RemoteUnsaved['reason']>()
/** Wie es um das Einschalten mit der App steht, solange die Freigabe aus ist. */
const launch = ref<RemoteLaunch>()
type Reply = Awaited<ReturnType<typeof store.remote>>
function show(reply: Reply) {
  unsaved.value = reply.unsaved
  launch.value = 'launch' in reply ? reply.launch : undefined
  if ('url' in reply) share.value = reply
  else if (reply.reason === 'off') share.value = undefined
}
async function inspect() {
  if (pending.value) return
  const before = share.value
  try {
    const reply = await store.remote({ enabled: true, inspect: true })
    if (before === share.value && !pending.value) show(reply)
  } catch {
    if (open.value) error.value = t.value.unavailable
  }
}
onMounted(inspect)
useDomEvent('window', 'focus', inspect)
useInterval(inspect, 2000, () => open.value)
function toggle() {
  open.value = !open.value
  if (open.value) void inspect()
}
function close() {
  open.value = false
  button.value?.focus({ preventScroll: true })
}
const isUnsaved = (reply: object): reply is RemoteUnsaved =>
  'reason' in reply && (reply.reason === 'removal-unsaved' || reply.reason === 'right-unsaved')
async function change(enabled: boolean, options: Omit<RemoteSettings, 'enabled'> = {}) {
  if (pending.value) return
  pending.value = true
  error.value = ''
  let withdrawn = false
  try {
    const reply = await store.remote({ enabled, ...options })
    show(reply)
    if (isUnsaved(reply)) withdrawn = true
    else if ('reason' in reply && reply.reason !== 'off') error.value = t.value[reply.reason]
  } catch {
    error.value = t.value.unavailable
  } finally {
    pending.value = false
  }
  // Der Entzug gilt schon: Der Dialog zeigt den Stand ohne das Gerät oder das Recht.
  if (withdrawn) await inspect()
  await keepFocus()
}
/** Verschwand der fokussierte Knopf mit der Antwort, bekommt der Dialog den Fokus: Esc schließt ihn weiter. */
async function keepFocus() {
  await nextTick()
  const element: unknown = panel.value?.$el
  if (element instanceof HTMLElement && document.activeElement === document.body) element.focus({ preventScroll: true })
}
</script>
<template>
  <button
    ref="button"
    type="button"
    class="button quiet remote-toggle"
    :inert="inert"
    :title="t.title"
    :aria-label="t.title"
    :aria-expanded="open"
    @click="toggle"
  >
    <Smartphone :size="16" aria-hidden="true" /><span v-if="share">{{ t.on }}</span>
  </button>
  <NativePopover
    v-if="open && button"
    ref="panel"
    :anchor="button"
    :width="360"
    right
    class="remote"
    role="region"
    tabindex="-1"
    :aria-label="t.title"
    @dismiss="open = false"
  >
    <b>{{ t.title }}</b>
    <RemotePanel v-if="share" :share="share" :pending="pending" @change="change" />
    <p v-else>{{ autoStart ? t.intro : `${t.intro} ${t.ends}` }}</p>
    <p v-if="!share && (pending || launch === 'waiting')" role="status">{{ t.pairing }}</p>
    <p v-else-if="launch && launch !== 'waiting'" role="alert">{{ t[launch] }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="unsaved" role="alert">{{ t[unsaved] }}</p>
    <label class="auto-start"><input v-model="autoStart" type="checkbox" />{{ t.autoStart }}</label>
    <RemoteChoices :shared="!!share" :pending="pending" :unsaved="!!unsaved" @change="change" @close="close" />
  </NativePopover>
</template>
<style scoped>
.remote-toggle {
  -webkit-app-region: no-drag;
  flex: none;
  padding: 5px;
}
.remote[popover] {
  -webkit-app-region: no-drag;
  position: fixed;
  inset: 0;
  margin: auto;
  width: min(420px, 94vw);
  max-height: 90vh;
  height: fit-content;
  padding: 16px;
  white-space: normal;
  line-height: 1.5;
}
.remote p,
.remote details,
.remote code {
  margin-block: 8px;
}
.auto-start {
  display: block;
  margin-block: 12px;
}
.remote [role='alert'] {
  font-weight: 600;
}
span {
  color: var(--accent);
}
</style>
