<script setup lang="ts">
/**
 * Die Ansicht „Releases“ des Feature Backlogs (releases/04, ADR 0042): offene Releases als Bahnen, abgeschlossene als
 * Liste, oder die Seite eines Releases. Beobachtet die Dateien, solange sie zu sehen ist; ein Wechsel zwischen Liste und
 * Seite beobachtet nicht neu.
 */
import { computed, onBeforeUnmount } from 'vue'
import { isFolderRead } from '../../../../../shared/releases/change'
import { useMessages } from '../../../composables/use-i18n'
import { useReleaseSource } from '../../../composables/use-release-source'
import { useReleasesStore } from '../../../stores/releases'
import { useViewStore } from '../../../stores/view'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import AppIcon from '../../ui/AppIcon.vue'
import LoadingNotice from '../../ui/LoadingNotice.vue'
import ReleaseLists from './ReleaseLists.vue'
import ReleasePage from './ReleasePage.vue'
import ReleasesHeader from './ReleasesHeader.vue'

const releases = useReleasesStore()
const dialogs = useWorkflowDialogsStore()
const view = useViewStore()
const t = useMessages()

onBeforeUnmount(releases.watch())

const words = computed(() => t.value.workflow.releases)
const list = computed(() => view.releasePlace?.list ?? 'open')
const fileName = computed(() => view.releasePlace?.fileName)
const entry = computed(() => {
  const { open, closed, invalid } = releases.lists
  return [...open, ...closed, ...invalid].find((one) => one.fileName === fileName.value)
})
const source = useReleaseSource()
const problem = computed(() => {
  const found = releases.folder?.problem
  return found ? words.value.problems.folder[found] : undefined
})
const unread = computed(() => !!releases.folder && !isFolderRead(releases.folder))
const filled = computed(() => !unread.value && !!releases.folder?.files.length)
const newRelease = (): void => void dialogs.show({ kind: 'new-release' })
</script>

<template>
  <ReleasePage
    v-if="fileName !== undefined"
    :key="fileName"
    :file-name="fileName"
    :entry="entry"
    :source="source"
    :problem="unread ? problem : undefined"
  />
  <section v-else class="page releases" aria-labelledby="features-title">
    <ReleasesHeader :list="list" :filled="filled" @create="newRelease" />
    <div class="body">
      <p v-if="problem" class="notice" role="status"><AppIcon name="warning" /> {{ problem }}</p>
      <template v-if="!unread">
        <LoadingNotice v-if="!releases.folder || !source" :label="words.common.loading" />
        <div v-else-if="!filled" class="empty">
          <button type="button" class="button primary" @click="newRelease">{{ words.create.open }}</button>
        </div>
        <ReleaseLists v-else :list="list" :source="source" />
      </template>
    </div>
  </section>
</template>

<style scoped>
.releases > .body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty {
  display: grid;
  flex: 1;
  place-items: center;
}

.notice .ui-icon {
  width: 14px;
  height: 14px;
}
</style>
