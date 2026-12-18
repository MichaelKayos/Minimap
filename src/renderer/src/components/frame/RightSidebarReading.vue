<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import type { Session } from '../../../../shared/session'
import ReadingView from '../sessions/ReadingView.vue'

const NativeChat = defineAsyncComponent(() => import('../sessions/NativeChat.vue'))

/** Eine native Session hat kein Terminal-Protokoll: Sie zeigt ihren Chat statt der Lesesicht, wie im Feld. */
defineProps<{ session: Session; sessions: Session[] }>()
</script>

<template>
  <NativeChat
    v-if="session.kind === 'native'"
    :session-id="session.id"
    :cwd="session.cwd"
    :title="session.title ?? session.model ?? session.cwd"
  />
  <ReadingView v-else :session-id="session.id" :sessions="sessions" :active="false" />
</template>
