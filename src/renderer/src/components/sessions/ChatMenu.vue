<script setup lang="ts">
/** Ein Knopf mit einer Anzahl von Chats; sein Menü nennt jeden mit Status und öffnet ihn. */
import { computed, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useButtonMenu } from '../../composables/use-button-menu'
import type { MenuItem } from '../../menus/menu-items'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'

const props = defineProps<{ icon: 'chat' | 'branch'; label: string; sessions: readonly Session[] }>()
const emit = defineEmits<{ open: [session: Session] }>()
const button = useTemplateRef('button')
const { at, toggle, close } = useButtonMenu(button)
const items = computed<MenuItem[]>(() =>
  props.sessions.map((session) => ({
    id: `branch-${session.id}`,
    label: [titleOf(session), session.status && sessionStatusWord(session.status)].filter(Boolean).join(' · '),
    run: () => emit('open', session)
  }))
)
</script>

<template>
  <button
    ref="button"
    type="button"
    class="button quiet small"
    :aria-label="label"
    :title="label"
    aria-haspopup="menu"
    :aria-expanded="!!at"
    @pointerdown.stop
    @click="toggle"
  >
    <AppIcon :name="icon" />{{ sessions.length }}
  </button>
  <Teleport to="body">
    <ContextMenu v-if="at" :items="items" :x="at.x" :y="at.y" :label="label" @close="close" />
  </Teleport>
</template>

<style scoped>
button {
  flex: none;
}
</style>
