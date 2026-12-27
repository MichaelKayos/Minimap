<script setup lang="ts">
/**
 * „Schreibziel wechseln“ am Arbeitsstand eines nativen Chats (M15, Ticket 58; S-30): klappt die anderen
 * aktiven Stände auf; ohne Schreibziel heißt der Knopf „Stand wählen“. Der Startort bleibt, der
 * bisherige gilt als früher zugeordnet.
 */
import { computed, ref } from 'vue'
import type { WorkContextSummary } from '../../../../shared/work-contexts/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSessionsStore } from '../../stores/work-context-sessions'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ sessionId: string; others: readonly WorkContextSummary[]; unlinked: boolean }>()

const t = useMessages()
const words = computed(() => t.value.workContextSessions)
const store = useWorkContextSessionsStore()
const switching = ref(false)
async function retarget(id: string) {
  switching.value = false
  // Eine schon verknüpfte Session bekommt nie einen neuen Startort (S-30).
  await store.retarget(props.sessionId, id)
}
</script>

<template>
  <div class="retarget">
    <button type="button" class="button small quiet" :aria-expanded="switching" @click="switching = !switching">
      <AppIcon name="layers" /> {{ unlinked ? words.choose : words.retarget }}
    </button>
    <div v-if="switching" class="choice" role="group" :aria-label="words.retarget">
      <button v-for="item in others" :key="item.id" type="button" class="button small" @click="retarget(item.id)">
        {{ item.title }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.choice,
.retarget {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
