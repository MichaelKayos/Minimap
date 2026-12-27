<script setup lang="ts">
import { computed } from 'vue'
import { useComparisonBase, type ComparisonDocument } from '../../composables/use-comparison-base'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import HandoffFeedback from './HandoffFeedback.vue'
import ChangeReview from './ChangeReview.vue'
import ComparisonView from './ComparisonView.vue'

const props = defineProps<ComparisonDocument>()
const emit = defineEmits<{ close: []; replace: [text: string] }>()
const t = useMessages()
const labels = computed(() => t.value.files.comparison)
const dates = computed(() => new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'medium', timeStyle: 'medium' }))
const { choice, named, id, version, reason, busy } = useComparisonBase(props)
</script>
<template>
  <ModalDialog class="modal-dialog comparison-dialog" :aria-label="labels.title" return-focus @close="emit('close')">
    <header>
      <h2>{{ labels.title }}</h2>
      <button
        type="button"
        class="button quiet square"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <p class="baseline-id">{{ path }} <bdi v-if="version">· {{ version.revision }}</bdi></p>
    <div class="selectors">
      <label
        >{{ labels.base }}
        <select class="choose-base" v-model="choice" autofocus>
          <option v-for="(label, key) in labels.choices" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <select v-if="choice === 'named' && named.length" class="choose-version" :aria-label="labels.pick" v-model="id">
        <option value="" disabled>{{ labels.pick }}</option>
        <option v-for="item in named" :key="item.id" :value="item.id">
          {{ item.name }} · {{ dates.format(item.at) }} · {{ item.id.slice(0, 8) }}
        </option>
      </select>
    </div>
    <p v-if="busy" role="status">{{ t.files.history.loading }}</p>
    <p v-else-if="reason" class="base-unavailable" role="status">{{ labels.missing[reason] }}</p>
    <ComparisonView v-else-if="version" :key="version.revision" :base="version.text" :current="text">
      <template #review="{ diff, change, locate }">
        <HandoffFeedback
          v-if="version.notes"
          :path="path"
          :base="version.text"
          :references="version.notes"
          :change="change"
          @locate="locate"
        />
        <ChangeReview
          :path="path"
          :disk-hash="diskHash"
          :diff="diff"
          :change="change"
          @replace="emit('replace', $event)"
        />
      </template>
    </ComparisonView>
  </ModalDialog>
</template>
<style scoped>
.comparison-dialog {
  width: min(1040px, calc(100vw - 32px));
  max-height: 88vh;
  overflow: auto;
  padding: 16px;
  white-space: normal;
}
header,
.selectors,
label {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
header {
  justify-content: space-between;
}
h2 {
  font-size: var(--text-l);
  margin: 0;
}
.baseline-id {
  color: var(--muted);
  overflow-wrap: anywhere;
}
.selectors {
  margin-bottom: 16px;
}
select,
label {
  min-width: 0;
  max-width: 100%;
}
</style>
