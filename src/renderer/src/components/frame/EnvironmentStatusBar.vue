<script setup lang="ts">
/** Die Fußzeile einer Umgebung (EnvironmentView.vue): Pfad des Ordners und, in einem Repo, der Git-Branch. */
import { storeToRefs } from 'pinia'
import { onBeforeUnmount, onMounted } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useGitBranchStore } from '../../stores/git-branch'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ path: string }>()

const t = useMessages()
/** Der Git-Branch der Umgebung; den Beobachter teilt sie mit dem Umschalter der Titelzeile. */
const store = useGitBranchStore()
const { branch: gitBranch } = storeToRefs(store)
let release: (() => void) | undefined

onMounted(() => {
  release = store.watch()
})
onBeforeUnmount(() => release?.())
</script>

<template>
  <footer class="statusbar">
    <AppIcon name="folder" /> <span :title="path">{{ path }}</span>
    <span v-if="gitBranch" class="branch" :title="t.environment.view.branch(gitBranch)">
      <AppIcon name="branch" /> <span>{{ gitBranch }}</span>
    </span>
  </footer>
</template>

<style scoped>
.statusbar {
  grid-area: status;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0 15px;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
}

.statusbar span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.statusbar .branch {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 40%;
  margin-left: 10px;
}

.statusbar .branch span {
  min-width: 0;
}

.statusbar .ui-icon {
  flex: none;
  width: 13px;
  height: 13px;
}
</style>
