<script setup lang="ts">
/** Die Kommentare der Plattform, der älteste zuerst, im Wortlaut als reiner Text. */
import type { RemotePullView } from '../../../../../shared/remote/pulls'
import { useRemoteText } from '../../composables/use-remote-text'
import PullComment from './PullComment.vue'

defineProps<{ comments: RemotePullView['view']['comments'] }>()
const t = useRemoteText()
</script>

<template>
  <p v-if="!comments?.items.length" class="empty">{{ comments ? t.pulls.noComments : t.pulls.notRead }}</p>
  <template v-else>
    <p v-if="comments.total > comments.items.length" class="quiet">
      {{ t.pulls.newest(comments.items.length, comments.total) }}
    </p>
    <ul class="rows">
      <PullComment v-for="(comment, index) in comments.items" :key="index" :comment="comment" />
    </ul>
  </template>
</template>

<style scoped>
.rows {
  margin-top: 6px;
}
</style>
