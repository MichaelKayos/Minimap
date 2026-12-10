<script setup lang="ts">
/**
 * Die Rückfrage „Eintrag entfernen …“ bei „fehlt“ (worktree-management/11,
 * Q30, wie im Clickdummy `#dialog=prune`): Git kennt nur `worktree prune` für
 * alle verwaisten Einträge des Repos, darum nennt sie alle, die verschwinden,
 * und die Branches, die bleiben. Der Fokus liegt auf „Abbrechen“. Entfernt wird
 * nur, was sie nannte; hat sich die Liste geändert, sagt sie das.
 */
import { computed, onMounted, ref } from 'vue'
import type { RemoveEntriesReason } from '../../../../shared/git/worktree-cleanup'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { keptBranches } from '../../sessions/worktree-cleanup'
import { reportError } from '../../shell/report-error'
import { useWorktreesStore } from '../../stores/worktrees'
import AppIcon from '../frame/AppIcon.vue'
import ModalDialog from './ModalDialog.vue'

const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const store = useWorktreesStore()
const words = computed(() => t.value.sidebar.worktreeList.removeEntryDialog)

const entries = ref<{ path: string; branch: string | null }[]>()
const failure = ref<RemoveEntriesReason>()
const running = ref(false)

const kept = computed(() => keptBranches(entries.value ?? []))

onMounted(async () => {
  try {
    const read = await api.git.removeEntriesPreview()
    if (read.ok) entries.value = read.entries
    else failure.value = read.reason
  } catch (error) {
    reportError('Rückfrage zu verwaisten Worktree-Einträgen lesen', error)
    failure.value = 'git'
  }
})

async function confirm(): Promise<void> {
  if (!entries.value?.length) return
  running.value = true
  failure.value = await store.confirmRemoveEntries(entries.value.map(({ path }) => path))
  running.value = false
}
</script>

<template>
  <ModalDialog
    v-slot="{ close }"
    :busy="running"
    class="modal-dialog question-dialog worktree-remove-entries"
    role="alertdialog"
    aria-labelledby="worktree-remove-entries-title"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="worktree-remove-entries-title">{{ words.title(entries?.length || 1) }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <dl v-if="entries?.length" class="facts">
      <dt>{{ words.missing }}</dt>
      <dd class="mono">
        <ul>
          <li v-for="entry in entries" :key="entry.path">{{ entry.path }}</li>
        </ul>
      </dd>
      <template v-if="kept.length">
        <dt>{{ words.kept }}</dt>
        <dd class="mono">
          <ul>
            <li v-for="branch in kept" :key="branch">{{ branch }}</li>
          </ul>
        </dd>
      </template>
    </dl>
    <p v-if="failure" class="detail failure" role="alert">{{ words.failed[failure] }}</p>
    <p v-else-if="!entries" class="detail">{{ words.reading }}</p>
    <p v-else-if="!entries.length" class="detail">{{ words.none }}</p>
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus :disabled="running" @click="close">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button
        type="button"
        class="button danger confirm"
        :disabled="!entries?.length || !!failure || running"
        @click="confirm"
      >
        {{ words.confirm }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf, Angaben (`.facts`) und Knopfleiste: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.worktree-remove-entries {
  width: min(520px, calc(100vw - 24px));
}
</style>
