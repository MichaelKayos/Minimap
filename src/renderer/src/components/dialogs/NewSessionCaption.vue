<script setup lang="ts">
/**
 * Die Beschriftung eines Feldes im Dialog „Neue Session“: der Text, dahinter
 * leise „optional“ oder, beim Startauftrag eines neuen Designsystems
 * (design-systems/06, D21), „angepasst“, wenn er von Hand geändert ist.
 */
import { useMessages } from '../../composables/use-i18n'

defineProps<{ text: string; optional?: boolean; edited?: string | undefined }>()
const t = useMessages()
</script>

<template>
  <span class="caption"
    >{{ text }} <small v-if="optional">{{ t.sessionDialogs.newSession.optional }}</small
    ><small v-else-if="edited" data-request-edited>{{ edited }}</small></span
  >
</template>
