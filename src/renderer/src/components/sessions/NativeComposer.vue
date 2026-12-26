<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import { ArrowUp, Plus, Square, AtSign } from '@lucide/vue'
import type { NativeMail } from '../../composables/use-native-mail'
import type { SessionId } from '../../../../shared/brands'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { openRequests, type NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useNativeChatStore } from '../../stores/native-chat'
import { useNativeDecisions } from '../../stores/native-decisions'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useNativeReferences, type ReferenceCatalog } from '../../composables/use-native-references'
import NativeComposerContext from './NativeComposerContext.vue'
import NativeContextMeter from './NativeContextMeter.vue'
import NativeSessionWords from './NativeSessionWords.vue'
import type { NativeGrant } from '../../../../shared/sessions/native-grants'
import type { RunTokens } from '../../sessions/native-run-tokens'
import NativeSkillText from './NativeSkillText.vue'
import NativeQueue from './NativeQueue.vue'
import NativeOptions from './NativeOptions.vue'
import NativeMailRecipients from './NativeMailRecipients.vue'
import NativeMailButtons from './NativeMailButtons.vue'
import NativeReferencePicker from './NativeReferencePicker.vue'
import NativeAttachmentNotices from './NativeAttachmentNotices.vue'
import NativeComposerWork from './NativeComposerWork.vue'
import NativePageContext from './NativePageContext.vue'
import NativeGlanceButton from './NativeGlanceButton.vue'
import { imageFile } from '../../../../shared/sessions/native-context'
import { composerKey, composerSettings, composing, offersInteractions } from '../../sessions/native-composer'
import { useNativeComposerTexts } from '../../composables/use-native-composer-texts'
import { modelFacts } from '../../sessions/native-options'

const props = defineProps<{
  mail?: NativeMail
  sessionId: SessionId
  cwd: string | undefined
  activePane: boolean
  snapshot: NativeSnapshot | undefined
  capabilities: NativeCapabilities | undefined
  canSend: boolean
  busy: boolean
  grants?: readonly NativeGrant[]
  tokens?: RunTokens | undefined
  draftProvider?: NativeSnapshot['providerId'] | undefined
  catalog?: ReferenceCatalog | undefined
  droppedPath: (data: DataTransfer | null) => string | undefined
}>()
const draft = useNativeChatStore().draftFor(props.sessionId)
const slots = usePluginSlotsStore()
const decisions = useNativeDecisions()
const emit = defineEmits<{ submit: []; interrupt: []; context: [button: HTMLElement] }>()
const allowed = computed(() => !!props.mail && !!props.snapshot && !props.busy && !props.mail.blocked.value)
const sendable = computed(() => (draft.mail ? allowed.value && props.mail?.valid.value : props.canSend))
const recipients = computed(() => draft.mail && props.mail)
const settings = computed(() =>
  composerSettings(props.snapshot, props.draftProvider, draft.options, props.capabilities, !!draft.mail)
)
/** Was für die ganze Session gilt, unter den Knöpfen (`NativeSessionWords.vue`). */
const sessionWords = computed(() => ({
  grants: props.grants ?? [],
  tokens: props.tokens,
  providerId: props.snapshot?.providerId ?? props.draftProvider,
  ...modelFacts(props.snapshot, draft.options?.model)
}))
const controls = computed(() => props.snapshot && props.mail)
const page = useTemplateRef('page')
function submit() {
  if (!sendable.value) return
  if (draft.mail) return props.mail?.open('review')
  page.value?.attach()
  emit('submit')
}
function address() {
  const range = query.value
  dismiss()
  props.mail?.open('targets', range?.tab === 'files' ? range : undefined)
}
const field = useTemplateRef('field')
const skillText = useTemplateRef('skillText')
const selectedSkills = computed(() =>
  draft.references.filter((item) => item.kind === 'skill').map((item) => '/' + item.id)
)
const listId = useId()
const addControls = computed(() => (query.value ? listId : undefined))
const activeOption = computed(() => (matches.value.length ? listId + '-' + active.value : undefined))
const imageWarning = computed(() => !images.value && draft.attachments.some((file) => imageFile.test(file.name)))
const discardBlocked = computed(() => props.busy || draft.review?.state === 'pending')
const lockedReview = computed(() => !!draft.review && (discardBlocked.value || !!draft.review.commandId))
const pageLocked = computed(() => props.busy || lockedReview.value || props.snapshot?.phase === 'active')
const interruptDisabled = computed(() => props.busy || props.snapshot?.phase !== 'active' || !!props.snapshot.control)
const skills = computed(() => props.capabilities?.features.skills === 'confirmed')
/** „Interaktiv darstellen …“ der Erweiterung, nur wenn der Anbieter den Server annehmen kann (Ticket 41). */
const interaction = computed(() => (offersInteractions(props.capabilities) ? slots.nativeChat?.composer : undefined))
const composerTexts = useNativeComposerTexts(props.sessionId, draft, skills)
const { messages, t, labels, texts, sendLabel, sendTitle, inputTitle } = composerTexts
const referenceInput = useNativeReferences(props, draft, field, (range) => {
  if (!allowed.value) return false
  props.mail?.open('targets', range)
  return true
})
const { query, active, matches, unavailable, loading, problem, open, update, choose, key } = referenceInput
const { remove, drop, dismiss, moved, insertPaths, paste, resolveCollision, images } = referenceInput
const references = useTemplateRef('references')
/** Eine Meldung über dem Feld: zuerst der Fehler der Auswahl, sonst Bilder ohne Unterstützung. */
const alert = computed(() =>
  problem.value ? t.value[problem.value] : imageWarning.value ? t.value.noImages : undefined
)
function openPicker(tab: 'files' | 'skills') {
  open(tab)
  void nextTick(() => references.value?.focus())
}
const picker = useTemplateRef('picker')
function picked() {
  const input = picker.value
  if (input?.files?.length) {
    insertPaths(Array.from(input.files))
    input.value = ''
  }
  focus()
}
const waiting = computed(() => !!props.snapshot && openRequests(props.snapshot).length > 0)
const focus = () => field.value?.focus()
watch(
  () => field.value && props.activePane && draft.review,
  (review) => {
    if (review && review.state === 'ready') focus()
  },
  { immediate: true, flush: 'post' }
)
function togglePicker() {
  if (problem.value || !query.value) return openPicker('files')
  dismiss()
  focus()
}
const addressable = computed(() => allowed.value && query.value?.tab === 'files')
defineExpose({ focus })
function enter(event: KeyboardEvent) {
  if (addressable.value && event.key === 'Tab' && !event.shiftKey && !composing(event)) {
    event.preventDefault()
    address()
    return
  }
  const action = composerKey(event, !!query.value, !!sendable.value)
  if (action === 'picker') return key(event)
  if (action === 'none') return
  event.preventDefault()
  if (action === 'send') submit()
}
function leave(event: FocusEvent) {
  const form = event.currentTarget
  if (form instanceof HTMLElement && event.relatedTarget instanceof Node && form.contains(event.relatedTarget)) return
  dismiss()
}
</script>
<template>
  <form
    :class="{ picking: !!query }"
    @submit.prevent="submit"
    @dragover.prevent.stop
    @drop.prevent.stop="drop"
    @focusout="leave"
  >
    <input hidden ref="picker" type="file" multiple @change="picked" @cancel="references?.focus()" />
    <NativeReferencePicker
      v-if="query"
      ref="references"
      :tab="query.tab"
      v-model:filter="query.filter"
      @update:filter="active = 0"
      @navigate="key"
      :matches="matches"
      :unavailable="unavailable"
      :active="active"
      :loading="loading"
      :list-id="listId"
      :skills="skills"
      @browse="picker?.click()"
      @dismiss="
        dismiss();
        focus()
      "
      @choose="choose"
      @open="openPicker"
      ><button v-if="allowed" type="button" class="button quiet" @click="address">
        <AtSign :size="14" />{{ labels.sessions }}
      </button>
      <component :is="interaction" v-if="interaction" :session-id="sessionId"
    /></NativeReferencePicker>
    <p v-if="alert" role="alert">{{ alert }}</p>
    <NativeAttachmentNotices
      :collision="draft.collisions[0]"
      :attachments="draft.attachments"
      @resolve="
        resolveCollision($event);
        focus()
      "
    />
    <NativeComposerContext :session-id="sessionId" :discard-blocked="discardBlocked" @remove="remove" @focus="focus" />
    <NativeQueue :session-id="sessionId" :snapshot="snapshot" :busy="busy" :capabilities="capabilities" />
    <NativeComposerWork :session-id="sessionId" :snapshot="snapshot" :cwd="cwd" />
    <NativeMailRecipients
      v-if="recipients"
      :mail="recipients"
      @clear="
        draft.mail = undefined;
        focus()
      "
    />
    <NativePageContext
      ref="page"
      :session-id="sessionId"
      :capabilities="capabilities"
      :cwd="cwd"
      :disabled="pageLocked"
      @send="submit"
    />
    <div class="editor">
      <textarea
        ref="field"
        @scroll="skillText?.sync()"
        v-model="draft.text"
        :readonly="lockedReview"
        :aria-label="messages.nativeChat.message"
        :placeholder="texts.placeholder"
        rows="1"
        maxlength="100000"
        @keydown="enter"
        @keyup="moved"
        @click="moved"
        @select="moved"
        @input="update"
        @paste="paste"
        :title="inputTitle"
        :aria-controls="addControls"
        :aria-activedescendant="activeOption"
      />
      <NativeSkillText
        v-if="selectedSkills.length"
        ref="skillText"
        :field="field"
        :text="draft.text"
        :skills="selectedSkills"
      />
    </div>
    <div class="actions">
      <button
        type="button"
        class="button quiet add"
        :aria-label="texts.add"
        :title="texts.addTitle"
        :aria-expanded="!!query"
        :aria-controls="addControls"
        @mousedown.prevent
        @click="togglePicker"
      >
        <Plus aria-hidden="true" />
      </button>
      <NativeGlanceButton :capabilities="capabilities" :draft="draft" />
      <NativeMailButtons v-if="controls" :mail="controls" :allowed="allowed" @dismiss="dismiss" />
      <NativeOptions
        v-if="settings"
        v-bind="settings"
        @update:model-value="draft.options = $event"
        :session-id="sessionId"
        :draft="draft"
        :busy="busy"
        @opening="dismiss"
      />
      <NativeContextMeter
        v-if="snapshot"
        :snapshot="snapshot"
        :draft="draft"
        @open="
          dismiss();
          emit('context', $event)
        "
      />
      <button
        type="button"
        v-if="snapshot?.phase === 'active'"
        class="button quiet interrupt"
        :aria-label="messages.nativeChat.interrupt"
        :title="messages.nativeChat.interrupt"
        :disabled="interruptDisabled"
        @click="emit('interrupt')"
      >
        <Square aria-hidden="true" />
      </button>
      <button
        type="submit"
        class="button send"
        :aria-label="sendLabel"
        :title="sendTitle"
        :class="{ primary: !waiting || draft.mail, preview: !!draft.mail }"
        :disabled="!sendable"
      >
        <template v-if="draft.mail">{{ labels.preview }}</template><ArrowUp v-else aria-hidden="true" />
      </button>
    </div>
    <NativeSessionWords v-bind="sessionWords" @ask-again="decisions.allowAll(sessionId, false)" />
  </form>
</template>
<style scoped src="./native-composer.css"></style>
