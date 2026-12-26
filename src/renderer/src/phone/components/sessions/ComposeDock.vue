<script setup lang="ts">
/** Das Eingabefeld eines Chats, mit „Abzweigen“ neben „Senden“. Lässt sich im Lauf nichts abschicken, bleibt der Text für danach stehen. */
import { computed } from 'vue'
import { ShieldCheck } from '@lucide/vue'
import { useMessages } from '../../../composables/use-i18n'
import type { ImageInput } from '../../composables/use-images'
import { useRemoteText } from '../../composables/use-remote-text'
import BranchButton from './BranchButton.vue'
import BranchSpot from './BranchSpot.vue'
import ComposerChoice from '../composer/ComposerChoice.vue'
import PhoneComposer from '../composer/PhoneComposer.vue'
import ScreenDock from '../frame/ScreenDock.vue'

const props = defineProps<{
  writable: boolean
  running: boolean
  /** Die Nachricht wartet am Rechner auf das Ende des Laufs; dann warten auch Anhänge. */
  queues?: boolean
  interruptible: boolean
  locked: boolean
  /** Ob der Chat ohne Freigaben arbeitet; ohne Angabe steht es hier nicht zur Wahl. */
  allowsAll: boolean | undefined
  images?: ImageInput | undefined
  /** Die Nachricht darf einen eigenen Chat beginnen. */
  splits?: boolean
  /** Die Antwort, ab der sie es tut; dann geht hier nur das. */
  spot?: string | undefined
}>()
defineEmits<{ send: []; branch: []; end: []; interrupt: []; 'allow-all': [on: boolean] }>()
const draft = defineModel<string>({ required: true })
const t = useRemoteText()
const messages = useMessages()
const written = computed(() => !!draft.value.trim())
const branching = computed(() => props.spot !== undefined)
const ready = computed(() => (props.writable || branching.value) && written.value)
const splittable = computed(() => written.value && !props.locked && !props.images?.blocked)
/** Im Lauf geht hier gar nichts ab, etwa bei einem unbeaufsichtigten Profil: Das steht da, solange jemand schreibt, sonst wirkte das gesperrte „Senden“ kaputt. */
const drafting = computed(() => props.running && !props.writable && !branching.value)
const hint = computed(() => {
  if (branching.value) return t.value.tree.thought
  return props.running && props.writable ? t.value.followUp : t.value.placeholder
})
</script>

<template>
  <ScreenDock>
    <PhoneComposer
      v-model="draft"
      :label="t.placeholder"
      :placeholder="hint"
      :action="branching ? t.branchOff : undefined"
      :labelled="branching"
      :ready="ready"
      :locked="locked"
      :interruptible="interruptible"
      :images="images"
      :images-wait="running && !queues && !branching"
      rests
      @send="$emit('send')"
      @interrupt="$emit('interrupt')"
    >
      <template v-if="spot !== undefined" #place
        ><BranchSpot :text="t.tree.at(spot)" ends @end="$emit('end')"
      /></template>
      <template v-else-if="drafting" #place><span class="drafting">{{ t.afterwards }}</span></template>
      <template v-if="allowsAll !== undefined || splits" #options>
        <ComposerChoice
          v-if="allowsAll !== undefined"
          :label="messages.nativeOptions.access"
          :value="allowsAll ? 'all' : 'ask'"
          :shown="allowsAll ? messages.nativeDecision.all : messages.nativeOptions.askFirst"
          :disabled="locked"
          class="access"
          @pick="$emit('allow-all', $event === 'all')"
        >
          <template #icon><ShieldCheck aria-hidden="true" /></template>
          <option value="ask">{{ messages.nativeOptions.askFirst }}</option>
          <option value="all">{{ messages.nativeDecision.all }}</option>
        </ComposerChoice>
        <BranchButton v-if="splits && !branching" :disabled="!splittable" @branch="$emit('branch')" />
      </template>
    </PhoneComposer>
  </ScreenDock>
</template>

<style scoped>
.drafting {
  padding: 6px 6px 0;
  color: var(--muted);
  font-size: var(--text-m);
}

.access {
  margin-right: auto;
}

/* „Abzweigen“ steht vor „Senden“ und „Unterbrechen“ (`BranchButton.vue`). */
.dock :deep(:is(.send, .interrupt)) {
  order: 2;
}
</style>
