<script setup lang="ts">
/**
 * Die Rückfrage „Aufräumen“ (worktree-management/11, Q18, Q25, wie im
 * Clickdummy): Ordner, Branch, die Sessions, die sich danach nicht mehr
 * fortsetzen lassen, und die ignorierten Dateien, die verloren gehen. Der
 * Fokus liegt auf „Abbrechen“. Scheitert ein Schritt, bleibt sie offen und
 * nennt den Grund; erneut versuchen geht erst nach neuem Öffnen.
 */
import { computed, onMounted, ref } from 'vue'
import type { CleanUpReason } from '../../../../shared/git/worktree-cleanup'
import { worktreeName } from '../../../../shared/git/worktrees'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { ignoredPreview, lostSessions } from '../../sessions/worktree-cleanup'
import { reportError } from '../../shell/report-error'
import { useSessionsStore } from '../../stores/sessions'
import { useWorktreesStore } from '../../stores/worktrees'
import AppIcon from '../frame/AppIcon.vue'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ path: string }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const store = useWorktreesStore()
const sessions = useSessionsStore()
const words = computed(() => t.value.sidebar.worktreeList.cleanUpDialog)

const preview = ref<{ branch: string | null; ignored: string[] }>()
const failure = ref<CleanUpReason>()
const running = ref(false)

const lost = computed(() => lostSessions(sessions.sessions, props.path))
const ignored = computed(() => ignoredPreview(preview.value?.ignored ?? []))

onMounted(async () => {
  try {
    const read = await api.git.cleanUpPreview({ path: props.path })
    if (read.ok) preview.value = read
    else failure.value = read.reason
  } catch (error) {
    reportError('Rückfrage zum Aufräumen lesen', error)
    failure.value = 'git'
  }
})

async function confirm(): Promise<void> {
  running.value = true
  failure.value = await store.confirmCleanUp(props.path)
  running.value = false
}
</script>

<template>
  <ModalDialog
    v-slot="{ close }"
    :busy="running"
    class="modal-dialog question-dialog worktree-clean-up"
    role="alertdialog"
    aria-labelledby="worktree-clean-up-title"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="worktree-clean-up-title">{{ words.title(worktreeName(path)) }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <dl class="facts">
      <dt>{{ words.folder }}</dt>
      <dd class="mono">{{ path }}</dd>
      <template v-if="preview?.branch">
        <dt>{{ words.branch }}</dt>
        <dd class="mono">{{ preview.branch }}</dd>
      </template>
      <template v-if="lost.length">
        <dt>{{ words.sessions }}</dt>
        <dd>
          <ul class="sessions">
            <li v-for="(title, index) in lost" :key="index">{{ title }}</li>
          </ul>
        </dd>
      </template>
      <template v-if="ignored.shown.length">
        <dt>{{ words.ignored }}</dt>
        <dd class="mono">
          <ul class="ignored">
            <li v-for="file in ignored.shown" :key="file">{{ file }}</li>
            <li v-if="ignored.more" class="more">{{ words.moreIgnored(ignored.more) }}</li>
          </ul>
        </dd>
      </template>
    </dl>
    <p v-if="failure" class="detail failure" role="alert">{{ words.failed[failure] }}</p>
    <p v-else-if="!preview" class="detail">{{ words.reading }}</p>
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus :disabled="running" @click="close">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button danger confirm" :disabled="!preview || !!failure || running" @click="confirm">
        {{ words.confirm }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf, Angaben (`.facts`) und Knopfleiste: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.worktree-clean-up {
  width: min(520px, calc(100vw - 24px));
}

.more {
  color: var(--muted);
  font-family: var(--sans);
}
</style>
