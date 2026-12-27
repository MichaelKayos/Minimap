<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useNativeEnd } from '../../composables/use-native-end'
import { nativeEnd, nativeEndLabel } from '../../sessions/native-end'
import AppIcon from '../ui/AppIcon.vue'

/** ■ Beenden einer Agenten-Session; beendet: „Verlauf lokal löschen“ (Kachel, „Beendet“, Kopfzeile). */
const props = defineProps<{ session: Pick<Session, 'id' | 'title' | 'status'> }>()
const t = useMessages()
const { pending, submit } = useNativeEnd()
const end = computed(() => nativeEnd(props.session.status))
const label = computed(() => nativeEndLabel(props.session.status))
</script>
<template>
  <button
    v-if="end.action === 'deleteHistory'"
    type="button"
    class="button quiet"
    :disabled="pending"
    @click.stop="submit(session)"
  >
    {{ t.nativeChat.nativeManagement.deleteHistory }}
  </button>
  <button
    v-else
    type="button"
    class="button quiet square native-end"
    :aria-disabled="end.blocked || pending"
    :aria-label="label"
    :title="label"
    @click.stop="submit(session)"
    @keydown.enter.stop
    @keydown.space.stop
  >
    <AppIcon name="stop" />
  </button>
</template>
