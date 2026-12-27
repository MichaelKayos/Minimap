<script setup lang="ts">
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useNativeArchive } from '../../composables/use-native-archive'

/** Archivieren unter „Beendet“, Wiederherstellen im Archiv: für Agenten-Sessions (native-agent-sessions/81). */
const props = defineProps<{ session: Session }>()
const t = useMessages()
const { pending, toggle } = useNativeArchive()
</script>
<template>
  <button type="button" class="button quiet" :disabled="pending" @click.stop="toggle(props.session)">
    {{ props.session.archived ? t.sidebar.menu.unarchive : t.sidebar.menu.archive }}
  </button>
</template>
