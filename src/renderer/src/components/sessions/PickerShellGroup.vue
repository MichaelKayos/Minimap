<script setup lang="ts" generic="Shell extends { id: string; agent?: string }">
/** Die Gruppe „Terminals“ im Popup: Titel, Zustand und Ordner; ein schon offenes Terminal ist gesperrt. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import PickerCard from './PickerCard.vue'
import { providerLabel } from '../../sessions/session-identity'

defineProps<{
  rows: readonly {
    shell: Shell
    title: string
    cardTitle: string
    status: string
    folder: string | undefined
    blocked: boolean
  }[]
  pressed: string | undefined
}>()
const emit = defineEmits<{
  choose: [shell: Shell]
  dragstart: [event: DragEvent, shell: Shell]
  dragend: []
}>()

const t = useMessages()
const words = computed(() => t.value.environment.picker)
</script>

<template>
  <section class="choice-group" aria-labelledby="picker-terminals">
    <h2 id="picker-terminals">{{ t.sidebar.shells.group }}</h2>
    <div class="choice-list">
      <PickerCard
        v-for="{ shell, title, cardTitle, status, folder, blocked } in rows"
        :key="shell.id"
        :data-shell="shell.id"
        :disabled="blocked"
        :pressed="pressed === `shell:${shell.id}`"
        :title="cardTitle"
        @choose="emit('choose', shell)"
        @dragstart="emit('dragstart', $event, shell)"
        @dragend="emit('dragend')"
      >
        <span class="title">{{ title }}</span>
        <span class="facts">
          <span>{{ status }}</span>
          <span v-if="shell.agent">{{ providerLabel({ providerId: shell.agent }, t.providerSettings) }}</span>
          <span v-if="blocked" class="reason">{{ words.alreadyOpen }}</span>
          <span v-else-if="folder" class="folder truncate">{{ folder }}</span>
        </span>
      </PickerCard>
    </div>
  </section>
</template>

<style scoped src="./session-picker.css"></style>
