<script setup lang="ts">
/** Die Angaben eines abgeschlossenen Releases, die sich auf seiner Seite nicht ändern lassen (D9); offen keine. */
import { computed } from 'vue'
import { isOpenRelease, type Release } from '../../../../../shared/releases/model'
import { useMessages } from '../../../composables/use-i18n'
import { dayText } from '../../../workflow/releases-view'

const props = defineProps<{ release: Release }>()

const t = useMessages()
const facts = computed(() => {
  const { fields, common } = t.value.workflow.releases
  const { status, plannedReleaseDate, releaseDate } = props.release
  if (isOpenRelease(props.release)) return []
  const planned = { term: fields.planned_release_date, text: dayText(plannedReleaseDate) }
  if (status !== 'released') return [planned]
  return [
    { term: fields.status, text: common.status[status] },
    planned,
    { term: fields.release_date, text: dayText(releaseDate) }
  ]
})
</script>

<template>
  <dl v-if="facts.length" class="facts">
    <div v-for="fact in facts" :key="fact.term">
      <dt>{{ fact.term }}</dt>
      <dd>{{ fact.text }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
  margin: 4px 0;
}

.facts dt {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.facts dd {
  margin: 2px 0 0;
  font-variant-numeric: tabular-nums;
}
</style>
