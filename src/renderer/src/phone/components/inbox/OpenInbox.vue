<script setup lang="ts">
/** Die offene Unterhaltung mit ihren Wegen: zurück, ins Archiv, und was sich mit ihren Aufträgen tun lässt. */
import { computed, ref, useTemplateRef, watch } from 'vue'
import { Archive } from '@lucide/vue'
import type { InboxMove, InboxOrder } from '../../../../../shared/inbox-view'
import { useConnection } from '../../composables/use-connection'
import { useFollowEnd } from '../../composables/use-follow-end'
import { useInboxChat } from '../../composables/use-inbox-chat'
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'
import { openQuestion } from '../../inbox/inbox-reply'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'
import ScreenView from '../frame/ScreenView.vue'
import ConfirmDock from '../sessions/ConfirmDock.vue'
import LoadingState from '../ui/LoadingState.vue'
import InboxDock from './InboxDock.vue'
import InboxThread from './InboxThread.vue'

const t = useRemoteText()
const { online, device } = useConnection()
const { navigation, opened, inbox } = usePhone()
const row = opened.inbox
const id = row.value?.id ?? ''
const { chat, failed, problem, acting, refresh, move } = useInboxChat(id, {
  gone: () => navigation.lost({ tab: 'inbox' }, t.value.inbox.gone),
  changed: () => void inbox.refresh()
})
const shown = computed(() => chat.value?.row ?? row.value)
const context = computed(() => [shown.value?.agents.join(', '), shown.value?.project].filter(Boolean).join(' · '))
const scrolled = useFollowEnd(
  useTemplateRef<{ $el: HTMLElement }>('content'),
  () => `${chat.value?.messages.at(-1)?.id} ${chat.value?.orders.length}`
)
/** Die gewählte Möglichkeit gilt nur für ihre Frage. */
const option = ref('')
watch(
  () => chat.value && openQuestion(chat.value)?.id,
  () => (option.value = '')
)
/** Was einen Lauf beendet oder einen Auftrag wegwirft, fragt nach. */
const asked = ref<{ order: InboxOrder; action: 'stop' | 'cancel' }>()
const orderMove = (order: InboxOrder, action: InboxOrder['actions'][number]): InboxMove => ({
  kind: 'order',
  chat: id,
  order: order.id,
  action
})
function act(order: InboxOrder, action: InboxOrder['actions'][number]): void {
  if (action === 'stop' || action === 'cancel') asked.value = { order, action }
  else void move(orderMove(order, action))
}
async function confirm(): Promise<void> {
  if (!asked.value) return
  await move(orderMove(asked.value.order, asked.value.action))
  asked.value = undefined
}
async function archive(): Promise<void> {
  if (await move({ kind: 'archive', chat: id, on: true })) navigation.go({ tab: 'inbox' }, id)
}
</script>

<template>
  <ScreenView v-if="shown">
    <template #header>
      <ScreenHeader :title="shown.title" long @back="navigation.go({ tab: 'inbox' }, id)">
        <span class="truncate">{{ context }}</span>
        <template #end>
          <button
            v-if="device.start && chat && !chat.row.archived"
            type="button"
            class="icon-button"
            :aria-label="t.inbox.archiveIt"
            :disabled="acting || !online"
            @click="archive"
          >
            <Archive :size="20" :stroke-width="1.5" aria-hidden="true" />
          </button>
        </template>
      </ScreenHeader>
    </template>
    <ScreenContent ref="content" chat @scroll.passive="scrolled">
      <LoadingState v-if="!chat" :failed="failed" @retry="refresh" />
      <InboxThread
        v-else
        v-model:option="option"
        :chat="chat"
        :allowed="device.start && !chat.row.archived"
        :locked="acting || !online"
        @order="act"
      />
    </ScreenContent>
    <template v-if="chat" #footer>
      <ScreenNotice alert :text="problem && t.inbox.problem[problem]" />
      <ConfirmDock
        v-if="asked"
        :question="t.inbox.confirm[asked.action](asked.order.agent)"
        :action="t.inbox.action[asked.action]"
        :locked="acting || !online"
        @confirm="confirm"
        @cancel="asked = undefined"
      />
      <InboxDock v-else :chat="chat" :locked="acting" :option="option" :move="move" />
    </template>
  </ScreenView>
</template>
