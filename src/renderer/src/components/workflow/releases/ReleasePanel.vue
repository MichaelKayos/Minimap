<script setup lang="ts">
/** Der Bereich unter den Reitern (`ReleaseTabs`) auf der Seite eines Releases: ein Zweig je Reiter. */
import type { CriteriaView } from '../../../workflow/release-criteria'
import type { FollowUpsView } from '../../../workflow/release-follow-ups'
import type { ReleaseSource, ReleaseTab, ScopeCard, ShownRelease } from '../../../workflow/releases-view'
import ReleaseCriteria from './ReleaseCriteria.vue'
import ReleaseFollowUps from './ReleaseFollowUps.vue'
import ReleaseNotes from './ReleaseNotes.vue'
import ReleaseScope from './ReleaseScope.vue'

defineProps<{
  tab: ReleaseTab
  entry: ShownRelease
  source: ReleaseSource
  cards: readonly ScopeCard[]
  criteria: CriteriaView
  followUps: FollowUpsView
}>()
</script>

<template>
  <div id="release-panel" class="release-panel" role="tabpanel" :aria-labelledby="`release-tab-${tab}`">
    <ReleaseScope v-if="tab === 'scope'" :release="entry.release" :source="source" :cards="cards" />
    <ReleaseCriteria v-else-if="tab === 'criteria'" :entry="entry" :view="criteria" />
    <ReleaseNotes v-else-if="tab === 'notes'" :entry="entry" />
    <ReleaseFollowUps v-else :file-name="entry.fileName" :view="followUps" />
  </div>
</template>

<style scoped>
.release-panel {
  --reference-width: 148px;

  max-width: 860px;
  padding-top: 6px;
}

@container workflow (max-width: 560px) {
  .release-panel {
    --reference-width: auto;
  }
}
</style>
