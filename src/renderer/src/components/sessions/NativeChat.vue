<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { commandKeys } from '../../../../shared/commands'
import { ariaKeys, keyLabel } from '../../../../shared/command-keys'
import { api } from '../../app/api'
import { useNativeFind } from '../../composables/use-native-find'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useNativeChat } from '../../composables/use-native-chat'
import { isInFront, useEndSeen } from '../../composables/use-end-seen'
import { useNativeMail } from '../../composables/use-native-mail'
import { useNativeReading } from '../../composables/use-native-reading'
import { useNativeReview } from '../../composables/use-native-review'
import { useViewStore } from '../../stores/view'
import { useSendOnOpen } from '../../composables/use-send-on-open'
import AppIcon from '../ui/AppIcon.vue'
import NativeComposer from './NativeComposer.vue'
import { useDragStore } from '../../stores/drag'
import NativeTranscript from './NativeTranscript.vue'
import NativeReview from './NativeReview.vue'
import { targets } from '../../../../shared/provider-settings'
import NativeChatHeader from './NativeChatHeader.vue'
import ProfileHistory from './ProfileHistory.vue'
import NativeChanges from './NativeChanges.vue'
import NativeWorkspace from './NativeWorkspace.vue'
import NativeFind from './NativeFind.vue'
import NativePromptRestore from './NativePromptRestore.vue'
import NativeQueue from './NativeQueue.vue'
import NativeChatNotices from './NativeChatNotices.vue'
import NativeComposerIntent from './NativeComposerIntent.vue'
import { useChatIntent } from '../../composables/use-chat-intent'

const props = defineProps<{ sessionId: SessionId; title: string; cwd?: string; pane?: PaneId }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const view = useViewStore()
const chat = useNativeChat(props.sessionId, props.pane)
const { snapshot, observing, draft, draftConflict, capabilities, profileRefused, reason, contextProblem } = chat
const { status, rows, usage, disconnected, refused, canSend, busy, waits, grants } = chat
const { submit, implement, interrupt, resume, acceptLogin, retry } = chat
const drag = useDragStore()
const activePane = computed(() => !props.pane || view.activePane === props.pane)
const receiving = computed(() => drag.dragging === 'file' && view.activePane === props.pane)
const problem = computed(() => {
  if (disconnected.value) return t.value.error
  if (chat.registerFailure.value) return messages.value.failures.stop.register
  if (contextProblem.value) return messages.value.nativeReferences[contextProblem.value]
  return profileRefused.value ? messages.value.nativeOptions.denied : t.value.refused
})
const field = useTemplateRef('field')
const focusField = () => field.value?.focus()
const { chatParts, intentOpen, anchored, leaveIntent } = useChatIntent(props.sessionId, chat, focusField)
const mail = useNativeMail(
  props.sessionId,
  () => !!snapshot.value && !observing.value && !disconnected.value && !draftConflict.value,
  focusField
)
const NativeMailSurface = defineAsyncComponent(() => import('./NativeMailSurface.vue'))
const header = useTemplateRef('header')
const showContext = (button: HTMLElement) => header.value?.showContext(button)
const history = useTemplateRef('history')
const NativeFork = defineAsyncComponent(() => import('./NativeFork.vue'))
const branch = ref<string>()
const { reviewing, reviewLine, reviewOpen, referenceFull, inspect, leaveReview } = useNativeReview(
  () => draft.references,
  {
    stopSearch: () => (searching.value = false),
    focusField,
    focusHistory: () => history.value?.focus()
  }
)
const unavailable = computed(() => observing.value || disconnected.value)
const viewOnly = computed(() => unavailable.value || busy.value)
const live = computed(() => (unavailable.value ? undefined : snapshot.value))
const ended = computed(() => status.value === 'ended')
const provider = computed(() => snapshot.value?.providerId)
const fork = computed(() =>
  branch.value && snapshot.value && !viewOnly.value ? { commandId: branch.value, snapshot: snapshot.value } : undefined
)
const findCount = computed(() => snapshot.value?.sequence ?? rows.length)
const findKeys = commandKeys(api.host.id, 'native-find')
const search = useTemplateRef('search')
const findButton = useTemplateRef('findButton')
const promptRestore = useTemplateRef('promptRestore')
const browsing = ref(false)
const inspecting = computed(() => reviewing.value !== undefined || browsing.value)
const showHistory = computed(() => browsing.value && reviewing.value === undefined)
const ready = computed(() => !observing.value && status.value === 'free')
const canFind = computed(() => !inspecting.value && rows.length > 0)
/** Auch beim Wiederaufnehmen steht die Eingabe schon da, mit dem Ladezeichen. */
const editable = computed(() => !observing.value && (status.value !== 'ended' || busy.value))
const mailJobs = computed(() => mail.state.value?.jobs)
const hasMail = computed(() => !!mailJobs.value?.length || !!mailDialog.value)
const mailDisabled = computed(() => viewOnly.value || ended.value)
const mailDialog = computed(() => (mail.mode.value && editable.value ? snapshot.value : undefined))
const planPanel = computed(() =>
  draft.plan && !observing.value
    ? { plan: draft.plan, draft, locked: viewOnly.value || !ready.value, capabilities: capabilities.value }
    : undefined
)
const skipHistory = computed(() => editable.value && rows.length > 0)
const { searching, closeFind, toggleFind } = useNativeFind(history, canFind, search, findButton)
function restorePrompt(text: string, retry: boolean, source: EventTarget | null) {
  promptRestore.value?.restore(text, retry, source)
}
const browseButton = useTemplateRef('browseButton')
const canBrowse = computed(
  () =>
    String(snapshot.value?.providerId) === targets.chat.instanceId &&
    snapshot.value?.phase === 'free' &&
    !observing.value &&
    !searching.value &&
    !disconnected.value &&
    reviewing.value === undefined
)
const decision = computed(() => {
  const state = snapshot.value
  if (observing.value || state?.phase !== 'active' || state.control) return undefined
  return state
})
async function leaveHistory() {
  browsing.value = false
  await nextTick()
  browseButton.value?.focus()
}
useSendOnOpen(props.sessionId, canSend, submit)
watch([() => props.sessionId, () => snapshot.value?.phase, disconnected], () => {
  browsing.value = false
})
const reading = useNativeReading(props.sessionId, history, { searching, snapshot, rows, activePane, mail })

useEndSeen(
  {
    sequence: () => (disconnected.value ? undefined : snapshot.value?.sequence),
    atEnd: () => reading.atEnd && !reading.held && !inspecting.value,
    writes: () => snapshot.value?.phase === 'active' && !snapshot.value.pending.length,
    inFront: () => isInFront(history.value)
  },
  chat.seen
)

function quote(text: string) {
  chat.edited('quote')
  draft.quote = text
  field.value?.focus()
}
</script>
<template>
  <NativeWorkspace
    :pane="pane"
    :session-id="sessionId"
    :snapshot="snapshot"
    :draft="draft"
    :title="title"
    :cwd="cwd"
    :disabled="unavailable"
    :busy="busy"
    :capabilities="capabilities"
    :plan-panel="planPanel"
    @focus="focusField()"
    @implement="implement"
    @dismiss="draft.plan = undefined"
    v-slot="{ inlinePlan }"
  >
    <section class="native-chat" :class="{ inspecting, receiving }">
      <NativeChatHeader
        ref="header"
        :session-id="sessionId"
        :title="title"
        :pane="pane"
        :status="status"
        :snapshot="snapshot"
        :capabilities="capabilities"
        :view-only="viewOnly"
        :observing="observing"
        :draft="draft"
        :cwd="cwd"
        :rows="rows"
        @focus="focusField()"
      >
        <button
          v-if="canBrowse"
          ref="browseButton"
          class="button quiet square browse"
          type="button"
          :title="t.discovery.label"
          :aria-label="t.discovery.label"
          :aria-expanded="browsing"
          @click="browsing = !browsing"
        >
          <AppIcon name="history" />
        </button>
        <NativeChanges v-if="snapshot" :snapshot="snapshot" :disabled="viewOnly" @focus="focusField()" />
        <button
          ref="findButton"
          type="button"
          class="button quiet square find-button"
          :aria-label="t.find"
          :aria-keyshortcuts="ariaKeys(findKeys)"
          :title="t.find + ' (' + keyLabel(findKeys) + ')'"
          :disabled="!canFind"
          :aria-expanded="searching"
          @click="toggleFind"
        >
          <AppIcon name="search" />
        </button>
      </NativeChatHeader>
      <NativeFind
        v-if="searching"
        ref="search"
        :history="history"
        :count="findCount"
        :rows="rows"
        :session-id="sessionId"
        @close="closeFind"
      />
      <div ref="history" class="history" tabindex="0" role="region" :aria-label="t.history" @scroll="reading.scroll">
        <button v-if="skipHistory" class="button skip" type="button" @click="focusField()">
          {{ t.toMessage }}
        </button>
        <NativeTranscript
          :mail-jobs="mailJobs"
          :cwd="cwd"
          :ended="ended"
          :observing="observing"
          :rows="reading.rows"
          :ready="ready"
          :provider="provider"
          :live="live"
          @quote="quote"
          @fork="branch = $event"
          @restore="restorePrompt"
          @review="inspect"
        />
        <component :is="chatParts.items" v-if="chatParts" :session-id="sessionId" :anchored="anchored" />
        <NativeMailSurface v-if="hasMail" :mail="mail" :disabled="mailDisabled" :dialog="mailDialog" :cwd="cwd" />
      </div>
      <NativeFork v-if="fork" v-bind="fork" :rows="rows" :title="title" @close="branch = undefined" />
      <footer>
        <div class="column">
          <NativeChatNotices
            :resend="chat.resend.value"
            :session-id="sessionId"
            :reading="reading"
            :observing="observing"
            :snapshot="snapshot"
            :reason="reason"
            :busy="busy"
            :disconnected="disconnected"
            :refused="refused"
            :fallback="problem"
            :plan="inlinePlan"
            :decision="decision"
            @retry="retry"
            @resume="resume"
            @accept-login="acceptLogin"
            @implement="implement"
            @dismiss="draft.plan = undefined"
          />
          <template v-if="editable"
            ><NativePromptRestore
              ref="promptRestore"
              :draft="draft"
              @restore-text="draft.text = $event"
              @focus="focusField()"
            />
            <NativeComposerIntent v-if="intentOpen" ref="field" :session-id="sessionId" @leave="leaveIntent" />
            <NativeComposer
              v-else
              ref="field"
              :mail="mail"
              :session-id="sessionId"
              :cwd="cwd"
              :active-pane="activePane"
              :snapshot="snapshot"
              :capabilities="capabilities"
              :can-send="canSend"
              :busy="busy"
              :waits="waits"
              :grants="grants"
              :tokens="usage"
              :dropped-path="drag.marks.droppedPath"
              @edit-text="chat.edited('text')"
              @submit="submit"
              @interrupt="interrupt"
              @context="showContext"
            /> </template
          ><NativeQueue v-else-if="!observing" :cwd="cwd" :session-id="sessionId" :snapshot="snapshot" :busy="busy" />
        </div>
      </footer>
      <ProfileHistory
        v-if="showHistory"
        :session-id="sessionId"
        :snapshot="snapshot"
        :disabled="viewOnly"
        @close="leaveHistory"
      />
      <NativeReview
        v-if="reviewOpen"
        :key="JSON.stringify([reviewing, reviewLine])"
        :session-id="sessionId"
        :sequence="reviewing!"
        :line="reviewLine"
        :reference-full="referenceFull"
        @close="leaveReview()"
        @reference="leaveReview"
      />
    </section>
  </NativeWorkspace>
</template>
<style scoped src="./native-chat.css"></style>
