<script setup lang="ts">
/** Der Kopf der Ansicht „Releases“: Titel, Features | Releases, Offen | Abgeschlossen und „Neues Release …“. */
import { computed } from 'vue'
import type { ReleaseList } from '../../../frame/pages'
import { useMessages } from '../../../composables/use-i18n'
import { useReleasesStore } from '../../../stores/releases'
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'
import BacklogViewSwitch from './BacklogViewSwitch.vue'

defineProps<{
  list: ReleaseList
  /** Der Ordner ist gelesen und hat Release-Dateien; sonst steht hier nur der Titel mit dem Umschalter. */
  filled: boolean
}>()
const emit = defineEmits<{ create: [] }>()

const releases = useReleasesStore()
const navigation = useWorkflowNavigationStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)
</script>

<template>
  <header>
    <div class="title-row">
      <div class="title-line">
        <h1 id="features-title" tabindex="-1" class="page-title">{{ t.workflow.features.title }}</h1>
        <BacklogViewSwitch />
      </div>
      <div v-if="filled" class="actions">
        <div class="segmented lists" role="group" :aria-label="words.view.listLabel">
          <button type="button" :aria-pressed="list === 'open'" @click="navigation.showReleases('open')">
            {{ words.view.open }} <span class="count">{{ releases.lists.open.length }}</span>
          </button>
          <button type="button" :aria-pressed="list === 'closed'" @click="navigation.showReleases('closed')">
            {{ words.view.closed }} <span class="count">{{ releases.lists.closed.length }}</span>
          </button>
        </div>
        <button type="button" class="button" @click="emit('create')">{{ words.create.open }}</button>
      </div>
    </div>
  </header>
</template>

<style scoped src="../feature-list-heading.css"></style>

<style scoped>
.actions {
  align-items: center;
}

.lists button {
  padding: 2px 14px;
  font-size: var(--text-m);
}

.count {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
</style>
