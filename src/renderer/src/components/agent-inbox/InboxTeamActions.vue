<script setup lang="ts">
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import FullConfirmation from '../sessions/FullConfirmation.vue'

/**
 * Die Fußleiste des Team- und Kontaktdialogs: „Abbrechen“ und „Team prüfen“ oder „Übernehmen“. Wartet ein Übernehmen
 * mit `full` auf seine Bestätigung, steht sie an Stelle der Knöpfe und bekommt den Fokus (cli-aufrufe/41).
 */
defineProps<{ pending: boolean; reviewing: boolean; fullPending: boolean; canReview: boolean }>()
const emit = defineEmits<{ back: []; review: []; apply: []; confirmFull: [] }>()
const t = useInboxProfileMessages()
</script>

<template>
  <footer v-if="fullPending">
    <FullConfirmation
      autofocus
      class="full"
      :label="t.inboxProfile.capabilities.full"
      @confirm="emit('confirmFull')"
      @cancel="emit('back')"
    />
  </footer>
  <footer v-else>
    <button class="button" :disabled="pending" @click="emit('back')">{{ t.inboxProfile.cancel }}</button>
    <button v-if="reviewing" class="button primary" data-team-apply :disabled="pending" @click="emit('apply')">
      {{ t.inboxProfile.applyTeam }}
    </button>
    <button v-else class="button primary" data-team-review :disabled="!canReview" @click="emit('review')">
      {{ t.inboxProfile.reviewTeam }}
    </button>
  </footer>
</template>

<style scoped>
.full {
  flex: 1;
}
</style>
