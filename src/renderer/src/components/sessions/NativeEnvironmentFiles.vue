<script setup lang="ts">
// Abschnitt „Dateien“ des Reiters „Umgebung“: was die Session angelegt, geändert oder gelöscht hat, aus derselben
// Abfrage wie der Umfang „Session“ der Änderungsprüfung; unter 420 px ohne Zeilenzahlen (native-agent-sessions/57).
import { computed, ref, useId } from 'vue'
import { File, FileMinus, FilePlus, FileQuestion } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import type { NativeEnvironmentView } from '../../composables/use-native-environment'
import { limited } from '../../sessions/native-environment'
import NativeEnvironmentMore from './NativeEnvironmentMore.vue'

const props = defineProps<{ view: NativeEnvironmentView }>()
const { actions } = props.view
const messages = useMessages()
const t = computed(() => messages.value.nativeEnvironment)
const heading = useId()
const allFiles = ref(false)
const shown = computed(() => limited(props.view.files.value, allFiles.value))
const fileIcons = { added: FilePlus, modified: File, deleted: FileMinus, unavailable: FileQuestion }
</script>

<template>
  <section :aria-labelledby="heading" data-section="files">
    <h3 :id="heading">{{ t.files }}</h3>
    <ul>
      <li v-for="file of shown.shown" :key="file.entry">
        <button
          type="button"
          class="row file"
          :data-state="file.state"
          :disabled="!file.open"
          :title="file.entry"
          @click="actions.openProduced(file)"
        >
          <component :is="fileIcons[file.state]" :size="15" aria-hidden="true" />
          <span class="name truncate" dir="auto"
            >{{ file.name }}<span v-if="file.folder" class="parent"> · {{ file.folder }}</span></span
          >
          <span class="end truncate">{{ messages.nativeChanges.state[file.state] }}</span>
          <span class="end truncate count">+{{ file.added }} −{{ file.removed }}</span>
        </button>
      </li>
      <NativeEnvironmentMore v-if="shown.more" v-model="allFiles" :more="shown.more" />
      <li>
        <button type="button" class="row more" data-row="review" @click="actions.review()">
          {{ messages.nativeChanges.open }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped src="./native-environment.css"></style>
<style scoped>
@container environment (max-width: 420px) {
  .count {
    display: none;
  }
}
.count {
  font-variant-numeric: tabular-nums;
  min-width: 56px;
  text-align: end;
}
.file[data-state='deleted'] .name {
  color: var(--muted);
  text-decoration: line-through;
}
</style>
