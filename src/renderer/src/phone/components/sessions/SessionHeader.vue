<script setup lang="ts">
/**
 * Der Kopf einer Session: ihr Name, Status und Projekt, rechts seine Aktionen: der Kreis, der zeigt, wie voll der Kontext ist, und „Mehr zum Chat“ öffnet, und „⋯“ mit allem, was sich mit ihr tun lässt, auch der Weg zu ihrem Pull Request.
 */
import { computed } from 'vue'
import type { RemoteContext, RemoteRow, RemoteView } from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import NativeProviderMark from '../../../components/sessions/NativeProviderMark.vue'
import { useRemoteText } from '../../composables/use-remote-text'
import ContextMeter from './ContextMeter.vue'
import MenuButton from './MenuButton.vue'
import ScreenTop from '../frame/ScreenTop.vue'
import { chatLooks } from '../../state-looks'
import StateWord from '../ui/StateWord.vue'

const props = defineProps<{
  session: RemoteRow
  status: RemoteRow['status']
  /** Der Status als Wort, bei einer Idee auch, dass sie vollständig ist. */
  word: string
  /** Die offene Frage, nur zum Vorlesen. */
  question: string | undefined
  /** Der belegte Kontext; fehlt, wo ihn niemand nennt. */
  context: RemoteContext | undefined
  /** Der Chat arbeitet ohne Freigaben; das steht immer da. */
  allowsAll: boolean
  /** Minimap weckt ihn bei Änderungen an einer Datei (remote-control/124), täglich (139) oder bei Ereignissen (138); auch das steht immer da. */
  wakes: [RemoteView['wake'], RemoteView['daily'], RemoteView['events']]
  /** Mehr zum Chat steht darüber. */
  about: boolean
  /** Ihr Menü steht darüber; fehlt, wo sich mit ihr nichts tun lässt. */
  menu: boolean | undefined
}>()
defineEmits<{ back: []; about: []; menu: [] }>()
const t = useRemoteText()
const messages = useMessages()
/** Eines davon angehalten zählt mehr als eines, das noch weckt. */
const waking = computed(() => {
  const [file, daily, events] = props.wakes
  if (props.wakes.some((one) => one?.halted)) return t.value.wake.halted
  return file || daily || events?.items.length || events?.again ? t.value.wake.active : undefined
})
</script>

<template>
  <ScreenTop :title="session.title" long @back="$emit('back')">
    <StateWord :look="chatLooks[status]" :text="session.unclear ? messages.status.unclearSession : word" role="status"
      ><span v-if="question" class="sr-only">: {{ question }}</span></StateWord
    >
    <span v-if="waking" class="truncate">{{ waking }}</span>
    <span v-if="allowsAll" class="truncate">{{ messages.nativeDecision.all }}</span>
    <span v-else-if="!waking" class="project"
      ><NativeProviderMark :provider="session.provider" /><span class="truncate">{{ session.project }}</span></span
    >
    <template #end>
      <ContextMeter :context="context" :open="about" @show="$emit('about')" />
      <MenuButton v-if="menu !== undefined" :open="menu" @show="$emit('menu')" />
    </template>
  </ScreenTop>
</template>

<style scoped>
.project {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
</style>
