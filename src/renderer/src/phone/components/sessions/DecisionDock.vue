<script setup lang="ts">
/**
 * Antwort auf die offene Anfrage: ablehnen, einmal, für die Session oder alles erlauben, eine Frage beantworten.
 * Nur „Alles erlauben“ fragt nach. Weil die Knöpfe von selbst erscheinen, gilt der erste Augenblick nicht (`useTapGuard`).
 */
import { computed, ref } from 'vue'
import type { RemoteRequest } from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import { usePressed } from '../../composables/use-asked'
import { useRemoteText } from '../../composables/use-remote-text'
import { useTapGuard } from '../../composables/use-tap-guard'
import ApproveButton from './ApproveButton.vue'
import ConfirmDock from './ConfirmDock.vue'
import PhoneComposer from '../composer/PhoneComposer.vue'
import ScreenDock from '../frame/ScreenDock.vue'

const props = defineProps<{
  request: RemoteRequest
  /** Eine Antwort ist unterwegs, oder diese Anfrage ist schon beantwortet. */
  locked: boolean
  /** Ob eine Antwort dasteht, gewählt, geschrieben oder beides. */
  answered: boolean
  /** Ob sich hier alles Weitere erlauben lässt. */
  allowable: boolean
  /** Ob sich der Lauf anhalten lässt, statt nur diese Anfrage abzulehnen. */
  interruptible: boolean
}>()
const emit = defineEmits<{
  decide: [decision: 'approve' | 'approve-session' | 'deny']
  'allow-all': []
  interrupt: []
  reply: []
}>()
/** Die eigene Antwort auf eine Frage oder was zur gewählten noch zu sagen ist. */
const answer = defineModel<string>('answer', { required: true })
const t = useRemoteText()
const messages = useMessages()
const confirming = ref(false)
const waiting = useTapGuard()
const pressed = usePressed<'deny' | 'approve'>(() => props.locked)
const inert = computed(() => props.locked || waiting.value)

function decide(decision: 'approve' | 'approve-session' | 'deny'): void {
  pressed.value = decision === 'deny' ? 'deny' : 'approve'
  emit('decide', decision)
}
</script>

<template>
  <ConfirmDock
    v-if="confirming"
    :question="t.confirmAll"
    :action="messages.nativeDecision.all"
    :locked="locked"
    @confirm="$emit('allow-all')"
    @cancel="confirming = false"
  />
  <ScreenDock v-else-if="request.kind === 'question'">
    <PhoneComposer
      v-model="answer"
      :label="t.ownAnswer"
      :placeholder="t.ownAnswer"
      :action="t.reply"
      labelled
      :ready="answered && !waiting"
      :locked="locked"
      @send="$emit('reply')"
    >
      <template #options>
        <button
          type="button"
          class="button quiet deny"
          :disabled="inert"
          :aria-busy="pressed === 'deny'"
          @click="decide('deny')"
        >
          {{ t.deny }}
        </button>
      </template>
    </PhoneComposer>
  </ScreenDock>
  <ScreenDock v-else choice role="group" :aria-label="t.asks(t[request.kind], request.subject)">
    <button type="button" class="button" :disabled="inert" :aria-busy="pressed === 'deny'" @click="decide('deny')">
      {{ t.deny }}
    </button>
    <ApproveButton
      v-if="request.canApprove"
      :locked="inert"
      :busy="pressed === 'approve'"
      :for-session="!!request.forSession"
      :allowable="allowable"
      @approve="decide('approve')"
      @approve-session="decide('approve-session')"
      :interruptible="interruptible"
      @interrupt="$emit('interrupt')"
      @allow-all="confirming = true"
    />
  </ScreenDock>
</template>

<style scoped>
.dock .actions .button.deny {
  margin-right: auto;
  font-size: var(--text-m);
}

/* „Ablehnen“ bleibt schmaler; beide stehen auch bei 320 px in einer Zeile. */
.split-button {
  flex: 2;
}
</style>
