<script setup lang="ts">
/**
 * Die Dateien, die eine eigene Seite als Kopie braucht, im vertrauenswürdigen Rahmen der Frage
 * (agent-driven-interactions/10, Q17, Q32; gebaut in 09): je Datei Art (Ticket 19), Pfad, Zweck und Stand als Wort,
 * dazu Ablehnen,
 * Einmal, Bis Widerruf oder Widerrufen. Eine Entscheidung wirkt ab dem nächsten Laden der Seite; darum meldet
 * die Liste sie (`decided`), und der Rahmen lädt die Seite mit ihrem Checkpoint neu (Ticket 09).
 */
import { computed, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { FileDecision } from '../../../../shared/interactions/file-access'
import { useMessages } from '../../composables/use-i18n'
import { fileChoicesOf, fileWordOf } from '../../interactions/file-words'
import { useInteractionAccessStore } from '../../stores/interaction-access'

/** `guest`: der Gast des Rahmens; ein neuer kann eine einmalige Freigabe verbraucht haben, darum neu lesen. */
const props = defineProps<{ item: FrameItem; locked: boolean; guest?: string | false | undefined }>()
const emit = defineEmits<{ decided: [] }>()

const t = useMessages()
const access = useInteractionAccessStore()
const files = computed(() => access.files[props.item.interactionId] ?? [])
const words = computed(() => ({
  ...t.value.interactionAccess.files.decision,
  ...t.value.interactionAccess.files.target
}))

watch(
  () => [props.item.interactionId, props.item.version, props.guest] as const,
  ([id]) => void access.loadFiles(id),
  { immediate: true }
)

async function decide(fileId: string, choice: FileDecision | 'revoke'): Promise<void> {
  const { interactionId, version } = props.item
  if (await access.decideFile(interactionId, version, fileId, choice)) emit('decided')
}
</script>

<template>
  <section v-if="files.length > 0" class="files" :aria-label="t.interactionAccess.files.heading">
    <h2 class="files-heading">{{ t.interactionAccess.files.heading }}</h2>
    <ul class="files-list">
      <li
        v-for="file in files"
        :key="file.id"
        class="file"
        role="group"
        :aria-label="t.interactionAccess.files.item(file.path, file.purpose)"
        :data-test="`file-${file.id}`"
      >
        <span v-if="file.kind" class="file-kind" data-test="file-kind">{{
          t.interactionAccess.files.kind[file.kind]
        }}</span>
        <code class="file-path">{{ file.path }}</code>
        <span class="file-purpose">{{ file.purpose }}</span>
        <span class="file-state" role="status" :data-state="fileWordOf(file)">{{ words[fileWordOf(file)] }}</span>
        <span class="file-actions">
          <button
            v-for="choice in fileChoicesOf(file)"
            :key="choice"
            type="button"
            class="button quiet"
            :disabled="locked || access.deciding === `${item.interactionId}/${file.id}`"
            :data-test="`file-${choice}`"
            @click="decide(file.id, choice)"
          >
            {{ t.interactionAccess.files.choice[choice] }}
          </button>
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.files {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.files-heading {
  margin: 0;
  font-size: var(--text-s);
  color: var(--muted);
}

.files-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Pfad, Zweck und Stand umbrechen auf schmalen Flächen; die Aktionen stehen rechts. */
.file {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.file-path {
  overflow-wrap: anywhere;
}

/* Die Art eines Projektinhalts (Ticket 19) vor dem Pfad, ruhig wie der Zweck. */
.file-kind {
  font-size: var(--text-s);
  color: var(--muted);
}

.file-purpose {
  color: var(--muted);
  overflow-wrap: anywhere;
}

.file-actions {
  display: flex;
  gap: 6px;
  margin-inline-start: auto;
}
</style>
