<script setup lang="ts">
/**
 * Die Zeile der Angaben auf der Karte eines Ordners (RecentCard.vue): an einer Sandbox zuerst ihr Chip, dann Sessions
 * und Status, ihre Änderungen und die Zeit; fehlt der Ordner, nur das. Eine verwaiste hat eigene
 * (OrphanDetails.vue). Was noch nicht bekannt ist, steht nicht da (L3).
 */
import type { RecentEnvironment } from '../../../../shared/environment'
import type { SandboxChangesReply } from '../../../../shared/sandbox/changes'
import type { OrphanedSandbox } from '../../../../shared/sandbox/orphan'
import type { SessionOverview } from '../../../../shared/session'
import { useStartMessages } from '../../composables/use-start-i18n'
import { sessionStatusWord, statusHint } from '../../sessions/status'
import { doingText, lossTexts, type SandboxDoing } from '../../start/sandbox-texts'
import { formatTime, formatWhen } from '../../util/format'
import SandboxChip from '../ui/SandboxChip.vue'
import OrphanDetails from './OrphanDetails.vue'

defineProps<{
  environment: RecentEnvironment
  overview?: SessionOverview | undefined
  changes?: SandboxChangesReply | undefined
  orphan?: OrphanedSandbox | undefined
  /** In der verwaisten arbeitet Fremdes, oder es lässt sich nicht nachsehen. */
  foreign?: boolean
  /** Was Minimap gerade mit ihr tut, als Wort; vorgelesen wird es außerhalb der Karte (StartPage.vue). */
  doing?: SandboxDoing | undefined
}>()
const t = useStartMessages()
</script>

<template>
  <span class="card-details">
    <SandboxChip v-if="environment.sandbox" />
    <span v-if="doing" class="doing">{{ doingText(t, doing) }}</span>
    <OrphanDetails v-else-if="orphan" :orphan="orphan" :changes="changes" :foreign="foreign" />
    <span v-else-if="environment.missing" class="missing-note">{{ t.start.missing }}</span>
    <template v-else>
      <template v-if="overview">
        <span>{{ t.start.sessionCount(overview.count) }}</span>
        <span v-if="overview.status" class="state-word status-label" :title="statusHint(overview.status)">
          <span class="status-dot" aria-hidden="true"></span>
          <span class="status-word">{{ sessionStatusWord(overview.status) }}</span>
        </span>
      </template>
      <template v-if="changes">
        <span v-for="text in lossTexts(t, changes)" :key="text" class="changes">{{ text }}</span>
      </template>
      <time :datetime="new Date(environment.openedAt).toISOString()" :title="formatTime(environment.openedAt)">
        {{ formatWhen(environment.openedAt) }}
      </time>
    </template>
  </span>
</template>

<style scoped>
.card-details {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 0;
  margin: 2px 0 0 -15px;
  color: var(--muted);
  font-size: var(--text-s);
  /* Am Anfang einer umbrochenen Zeile liegt der Punkt links der Kante und fällt weg. */
  clip-path: inset(0 0 0 15px);
}

.card-details > :deep(:first-child) {
  margin-left: 15px;
}

/* Der Punkt zwischen den Angaben entfällt, wenn eine Angabe fehlt. */
.card-details > :deep(* + *)::before {
  display: inline-block;
  flex: none;
  width: 15px;
  color: var(--hidden);
  text-align: center;
  content: '·';
}

/* Punkt und Wort: `.status-label` und `.status-dot` in sessions/status.css; ihr Abstand zählt hier nicht mit. */
.card-details > :deep(.state-word)::before {
  margin-right: -5px;
}

.card-details time {
  font-variant-numeric: tabular-nums;
}

.missing-note {
  color: var(--red);
  font-weight: 600;
}
</style>
