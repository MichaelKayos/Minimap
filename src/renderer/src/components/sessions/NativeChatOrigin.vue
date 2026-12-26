<script setup lang="ts">
/** Wie die Chats eines Gesprächs zueinander führen (remote-control/72): der Weg zum Ursprung und die Zweige mit Menü. */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useChatFamily } from '../../composables/use-chat-family'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { titleOf } from '../../sessions/status'
import AppIcon from '../ui/AppIcon.vue'
import ChatMenu from './ChatMenu.vue'

const props = defineProps<{ session: Session | undefined }>()
const t = useMessages()
const actions = useSidebarActions()
const { origins, branches } = useChatFamily(() => props.session)
/** Ein Zweig hat einen Ursprung, ein zusammengeführter Chat mehrere. */
const origin = computed(() => (origins.value.length === 1 ? origins.value[0] : undefined))
</script>

<template>
  <button
    v-if="origin"
    type="button"
    class="button quiet small origin"
    :title="t.sidebar.tree.from(titleOf(origin))"
    @click="actions.open(origin)"
  >
    <AppIcon name="chat" /><span>{{ t.sidebar.tree.from(titleOf(origin)) }}</span>
  </button>
  <ChatMenu
    v-else-if="origins.length"
    icon="chat"
    :label="t.sidebar.tree.origins(origins.length)"
    :sessions="origins"
    @open="actions.open"
  />
  <ChatMenu
    v-if="branches.length"
    icon="branch"
    :label="t.sidebar.tree.branches(branches.length)"
    :sessions="branches"
    @open="actions.open"
  />
</template>

<style scoped>
.origin {
  flex: 0 1 auto;
  min-width: 28px;
  max-width: 16em;
}

.origin span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
