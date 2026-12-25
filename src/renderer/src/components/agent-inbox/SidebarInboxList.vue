<script setup lang="ts">
/**
 * Der Bereich Inbox der Seitenleiste (app-rahmen/71, Clickdummy Variante D, `inboxList`):
 * zuerst „Braucht dich“ als Statuswort in Amber, genau die Einträge, die das Ribbon zählt,
 * dann die übrigen offenen Unterhaltungen. Je Zeile Absender und Betreff, rechts die Zeit.
 * Klick oder Enter öffnet die Seite Inbox mit diesem Eintrag; der offene trägt
 * `aria-current`. Ohne Einträge „Alles erledigt“.
 */
import { computed, useTemplateRef } from 'vue'
import { nameOf, shortTime } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useInboxSidebar } from '../../composables/use-inbox-sidebar'
import { inboxGroups } from '../../agent-inbox/sidebar-rows'
import { sideListTarget } from '../../frame/sidebar-activity-rows'
import { useInboxStore } from '../../stores/inbox'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useViewStore } from '../../stores/view'
import SidebarPlaceList from '../frame/SidebarPlaceList.vue'

const t = useMessages()
const inbox = useInboxStore()
const attention = useInboxAttentionStore()
const memory = useInboxViewStore()
const view = useViewStore()
const actions = useInboxSidebar()
const list = useTemplateRef('list')

const groups = computed(() =>
  inboxGroups(
    {
      attention: attention.items,
      rows: inbox.rows,
      open: view.view.kind === 'inbox' ? memory.preferences : undefined
    },
    {
      needs: t.value.inbox.view.groups.needs,
      others: t.value.inbox.view.groups.others,
      sender: (participant) => nameOf(participant, inbox.recipients, t.value.inbox.owner),
      time: (timestamp) => shortTime(timestamp, currentLocale())
    }
  )
)

function open(key: string): void {
  const target = sideListTarget(key)
  if (target?.kind === 'thread') void actions.openInboxChat(target.id)
  if (target?.kind !== 'action') return
  const item = attention.items.find(({ id }) => id === target.id)
  if (item) void actions.openInboxAction(item)
}

defineExpose({ focusList: () => list.value?.focusList() })
</script>

<template>
  <SidebarPlaceList ref="list" :groups="groups" :label="t.inbox.title" :empty="t.inbox.view.allDone" @open="open" />
</template>
