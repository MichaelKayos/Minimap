<script setup lang="ts">
// Der aktuelle Stand des Composers (composer/04): nichts nachgebaut. Je Zustand zeigt der Clickdummy die echte
// NativeChat einer eigenen Session aus den Beispieldaten oder die echte InboxView mit gewähltem Chat.
import { computed } from 'vue'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import InboxView from '@src/renderer/src/components/agent-inbox/InboxView.vue'
import type { SessionId } from '@src/shared/brands'
import { useFollowers } from '@src/renderer/src/composables/use-followers'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { useClickdummy } from '@clickdummy/kit'
import { sessionIds } from './native-daten'
import { inboxState, titles } from './zustaende'

const { state, isOn } = useClickdummy()
// In der App lässt EnvironmentView die Inbox folgen (use-environment-followers.ts); hier tut es die Wurzel.
const delivery = useInboxDelivery()
useFollowers([useInboxStore(), { follow: () => delivery.follow() }])
const sessionId = computed(() => (sessionIds[state.value] ?? sessionIds['antwort']) as SessionId)
const title = computed(() => titles[state.value] ?? '')
</script>

<template>
  <main class="composer-dummy" :class="{ narrow: isOn('seitenleiste') }">
    <InboxView v-if="state === inboxState" />
    <NativeChat v-else :key="state" :session-id="sessionId" :title="title" cwd="/nordlicht" />
  </main>
</template>

<style scoped>
.composer-dummy {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-width: 0;
}
.composer-dummy.narrow {
  width: 380px;
  border-right: 1px solid var(--border);
}
</style>
