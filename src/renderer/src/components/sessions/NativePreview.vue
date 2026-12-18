<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { addressOf } from '../../../../shared/browser'
import type { Draft } from '../../stores/native-chat'
import { useMessages } from '../../composables/use-i18n'
import { useFollowers } from '../../composables/use-followers'
import { useInterval } from '../../composables/use-dom-event'
import { useNativePreviewSession } from '../../composables/use-native-preview-session'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useNativePreview } from '../../stores/native-preview'
import { surfaceOf } from '../../browser/tabs'
import { previewImages } from '../../sessions/native-preview'
import BrowserModeBar from '../browser/BrowserModeBar.vue'
import BrowserNavBar from '../browser/BrowserNavBar.vue'
import GuestProblem from '../browser/GuestProblem.vue'
import GuestSurface from '../browser/GuestSurface.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import NativePreviewControl from './NativePreviewControl.vue'
import NativeVerification from './NativeVerification.vue'
import NativePreviewAddress from './NativePreviewAddress.vue'

const props = defineProps<{
  hidden?: boolean
  docked?: boolean
  snapshot: NativeSnapshot
  draft: Draft
  title: string
  disabled: boolean
  capabilities: NativeCapabilities | undefined
}>()
const emit = defineEmits<{ close: [focus?: boolean] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeActions)
const session = props.snapshot.sessionId
const preview = useNativePreview()
const tabs = useBrowserTabsStore()
const marking = useBrowserMarkingStore()
useFollowers([tabs, marking])
const previous = preview.previous(session)
const images = computed(() => previewImages(props.capabilities, props.draft.options?.model))
const desk = useNativePreviewSession(
  {
    session,
    previous,
    current: () => props.snapshot.sessionId,
    disabled: () => props.disabled,
    draft: () => props.draft,
    images: () => images.value
  },
  {
    request: (id, action) => preview.request(id, action),
    screen: (tabId, epoch, size) => preview.screen(tabId, epoch, size),
    remember: (id, address, viewport) => preview.remember(id, address, viewport),
    tabs: () => tabs.tabs,
    active: () => tabs.active,
    activeFrame: () => tabs.activeFrame,
    openCheckTab: (...args) => tabs.openCheckTab(...args),
    setViewport: (viewport) => tabs.setViewport(viewport),
    closeTab: (id) => tabs.closeTab(id),
    close: (focus) => emit('close', focus)
  }
)
const { address, feedback, included, problem, state, busy, tab, run, poll, open, disconnect, add } = desk
const selected = ref('')
const access = computed(() => tab.value?.guest)
const permit = computed(() => (state.value?.agent?.tabId === tab.value?.id ? state.value?.agent : undefined))
const controlDisabled = computed(() => props.disabled || busy.value)
const surface = computed(() => (tab.value ? surfaceOf(tab.value) : 'blank'))
const rejectedAddress = computed(
  () => tab.value?.rejected ?? (tab.value?.source ? addressOf(tab.value.source) : address.value)
)
const output = computed(() => [state.value?.output, state.value?.console].filter(Boolean).join('\n'))
const showFooter = computed(() => !!tab.value || !!included.value || !!feedback.value)
const noImage = computed(() => busy.value || !images.value || !tab.value?.guest || surface.value !== 'guest')
const imageTitle = computed(() => (images.value ? t.value.image : t.value.limit))
onMounted(() => void run({ kind: 'status' }))
useInterval(() => void poll(), 1400, desk.canPoll)
onBeforeUnmount(desk.dispose)
watch(
  () => [props.snapshot.sessionId, props.disabled],
  () => {
    if (desk.blocked()) emit('close')
  }
)
function selectOutput(event: Event) {
  const field = event.target
  if (field instanceof HTMLTextAreaElement) selected.value = field.value.slice(field.selectionStart, field.selectionEnd)
}
watch(
  () => marking.commentRequest,
  (value) => {
    if (value && value.tabId === tab.value?.id) void add(value)
  }
)
</script>
<template>
  <ModalDialog
    :docked="docked"
    class="modal-dialog chat-preview"
    :class="{ viewing: tab }"
    :aria-label="t.preview"
    return-focus
    @close="emit('close')"
  >
    <header>
      <strong>{{ t.preview }} · {{ title }}</strong>
      <button class="button quiet" type="button" @click="emit('close')">{{ t.close }}</button>
    </header>
    <template v-if="tab">
      <BrowserNavBar
        ><button class="button quiet back-preview" type="button" @click="disconnect">
          {{ t.scripts }}
        </button></BrowserNavBar
      >
      <BrowserModeBar :action="t.selection" />
      <div class="view">
        <GuestSurface
          v-if="surface === 'guest'"
          :in-dialog="!docked"
          :tab-id="tab.id"
          :viewport="tab.viewport"
          :hidden="!!hidden"
        />
        <GuestProblem
          v-else-if="surface !== 'blank'"
          :surface="surface"
          :address="rejectedAddress"
          @reload="tabs.reload()"
          @change-address="disconnect"
          @close="disconnect"
        />
      </div>
    </template>
    <template v-else>
      <NativePreviewAddress
        v-model="address"
        :state="state"
        :busy="busy"
        :previous="previous?.address"
        @open="open"
        @start="(script) => run({ kind: 'start', script, confirmed: true })"
        @stop="run({ kind: 'stop' })"
      />
    </template>
    <NativePreviewControl
      v-if="access"
      :snapshot="snapshot"
      :tab-id="access.tabId"
      :epoch="access.documentEpoch"
      :state="state"
      :disabled="controlDisabled"
      @refresh="poll"
    />
    <NativeVerification
      v-if="permit"
      :agent="permit"
      :snapshot="snapshot"
      :draft="draft"
      :hidden="!!hidden"
      @refresh="poll"
    />
    <details>
      <summary>{{ t.logs }}</summary>
      <textarea readonly :aria-label="t.logs" :placeholder="t.empty" :value="output" @select="selectOutput" />
      <button
        type="button"
        class="button"
        :disabled="!selected"
        @click="
          included = selected;
          selected = ''
        "
      >
        {{ t.include }}
      </button>
    </details>
    <button v-if="included" class="button quiet" type="button" @click="included = ''">
      {{ t.clear }} · {{ included.slice(0, 40) }}
    </button>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <footer v-if="showFooter">
      <textarea v-model="feedback" rows="2" class="feedback" :aria-label="t.feedback" :placeholder="t.feedback" />
      <button
        v-if="tab"
        class="button preview-image"
        type="button"
        :title="imageTitle"
        :disabled="noImage"
        @click="add(undefined, true)"
      >
        {{ t.image }}
      </button>
      <button class="button primary add-preview" type="button" :disabled="busy" @click="add()">{{ t.add }}</button>
    </footer>
  </ModalDialog>
</template>
<style scoped src="./native-preview.css"></style>
