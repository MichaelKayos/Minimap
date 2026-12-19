<script setup lang="ts">
// Nach „Kontext voll“ eine neue Session anbieten (ollama-integration/08, G7): öffnet den Dialog „Neue Session“.
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'

const messages = useMessages()
const sidebar = useSidebarActions()
</script>

<template>
  <button type="button" class="button new-session" @click="sidebar.newSessionDialog()">
    {{ messages.sessionDialogs.newSession.title }}
  </button>
</template>
