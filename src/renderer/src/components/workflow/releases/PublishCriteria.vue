<script setup lang="ts">
/** Die Freigabekriterien in „Veröffentlichen …“ (D29): die Summe und die nicht erfüllten, nur zu lesen. */
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import type { CriteriaView } from '../../../workflow/release-criteria'
import CriterionRow from './CriterionRow.vue'
import './framed-list.css'

const props = defineProps<{ view: CriteriaView }>()

const t = useMessages()
const open = computed(() => props.view.rows.filter(({ met }) => !met))
</script>

<template>
  <section class="publish-criteria" aria-labelledby="publish-criteria">
    <h2 id="publish-criteria">{{ t.workflow.releases.publish.criteria(view.met, view.rows.length) }}</h2>
    <ul v-if="open.length" class="framed-list">
      <li v-for="(row, at) in open" :key="at">
        <CriterionRow :row="row" :editable="false" :aligned="false" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.publish-criteria {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
