<script setup lang="ts">
/**
 * Die Zeilen über dem Composer des nativen Chats: zum neuesten Beitrag und die Anzeigepause (native-agent-sessions/53),
 * die Warnung zum Verlauf, Beobachten oder der Status des Laufs, der Plan und die offene Entscheidung.
 */
import { computed, defineAsyncComponent } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { NativePlan } from '../../../../shared/sessions/native-plan'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeReason } from '../../../../shared/sessions/native-values'
import type { Draft } from '../../sessions/native-queue'
import { useMessages } from '../../composables/use-i18n'
import NativeDecision from './NativeDecision.vue'
import NativeHistoryWarning from './NativeHistoryWarning.vue'
import NativeRunStatus from './NativeRunStatus.vue'

const props = defineProps<{
  resend?: boolean
  sessionId: SessionId
  reading: { atEnd: boolean; canHold: boolean; held: boolean; toLatest(): void; toggleHold(): void }
  observing: boolean
  snapshot: NativeSnapshot | undefined
  reason: NativeReason | undefined
  busy: boolean
  disconnected: boolean
  refused: boolean
  fallback: string
  plan: { plan: NativePlan; draft: Draft; locked: boolean; capabilities: NativeCapabilities | undefined } | undefined
  decision: NativeSnapshot | undefined
}>()
defineEmits<{ retry: []; resume: []; 'accept-login': []; implement: []; dismiss: [] }>()

const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const NativePlanPanel = defineAsyncComponent(() => import('./NativePlanPanel.vue'))
const readingShown = computed(() => !props.reading.atEnd || props.reading.canHold)
const holdLabel = computed(() => (props.reading.held ? t.value.reading.resume : t.value.reading.hold))
</script>

<template>
  <div v-if="readingShown" class="reading">
    <button v-if="!reading.atEnd" type="button" class="button latest" @click="reading.toLatest">
      {{ t.latest }}
    </button>
    <template v-if="reading.canHold">
      <span v-if="reading.held" role="status">{{ t.reading.held }}</span>
      <button type="button" class="button quiet hold" @click="reading.toggleHold">
        {{ holdLabel }}
      </button>
    </template>
  </div>
  <NativeHistoryWarning :session-id="sessionId" />
  <p v-if="observing" role="status">
    {{ messages.providerSettings.observing }}
    <button type="button" class="button quiet" @click="$emit('retry')">
      {{ messages.providerSettings.recheckOwner }}
    </button>
  </p>
  <NativeRunStatus
    :resend="resend"
    v-else
    :snapshot="snapshot"
    :reason="reason"
    :busy="busy"
    :disconnected="disconnected"
    :refused="refused"
    :fallback="fallback"
    @retry="$emit('retry')"
    @resume="$emit('resume')"
    @accept-login="$emit('accept-login')"
  />
  <NativePlanPanel v-if="plan" v-bind="plan" @implement="$emit('implement')" @dismiss="$emit('dismiss')" />
  <NativeDecision v-if="decision" :snapshot="decision" />
</template>
<style scoped src="./native-chat.css"></style>
