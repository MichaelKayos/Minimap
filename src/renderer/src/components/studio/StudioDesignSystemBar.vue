<script setup lang="ts">
/**
 * Die Leiste über der Musterseite (design-systems/07, D22, D33, wie im
 * Clickdummy, neben CompareBar): Name, „Standard“, „n nicht übernommen“
 * (zeigt „Prototypen“), „Tokens ungültig · Grund“, „Im Worktree geändert ·
 * Name“, rechts „DESIGN.md öffnen“ und „Standard für neue Prototypen“.
 * Am Prototyp steht statt ihrer StudioPrototypeDesignSystemBar (design-systems/09).
 */
import { computed } from 'vue'
import { childEntry, ROOT_ENTRY } from '../../../../shared/brands'
import { designFileOf } from '../../../../shared/studio/design-system-link'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import { designSystemNotice } from '../../studio/design-system-rows'
import AppIcon from '../ui/AppIcon.vue'
import StudioPrototypeDesignSystemBar from './StudioPrototypeDesignSystemBar.vue'
import './studio-design-system-bar.css'

const store = useStudioDesignSystemTabStore()
const designSystems = useStudioDesignSystemsStore()
const openFile = useOpenFile()
const t = useMessages()
const words = computed(() => t.value.studio.designSystems)
const system = computed(() => store.system)
const name = computed(() => system.value?.name ?? system.value?.id)
const file = computed(() => (system.value ? designFileOf(system.value) : ''))
const notice = computed(() => designSystemNotice(system.value?.invalid))

function openDesign(): void {
  const entry = childEntry(ROOT_ENTRY, ...file.value.split('/'))
  if (entry) void openFile(entry)
}
</script>

<template>
  <div v-if="system" class="ds-bar" data-design-system-bar>
    <AppIcon name="layers" />
    <strong class="name" :title="name">{{ name }}</strong>
    <span v-if="store.isDefault" class="word" data-default>{{ words.isDefault }}</span>
    <button v-if="store.pending" type="button" class="button quiet strong" data-pending @click="store.showPrototypes()">
      {{ words.bar.pending(store.pending) }}
    </button>
    <span v-if="notice.invalid" class="word problem" :title="notice.invalid" data-invalid>
      {{ words.invalid }} · {{ notice.invalid }}
    </span>
    <span v-if="notice.calm" class="word" data-calm>{{ notice.calm }}</span>
    <span v-if="system.worktree" class="word" :title="system.worktree" data-worktree>
      {{ words.inWorktree }} · {{ system.worktree }}
    </span>
    <span class="actions">
      <button type="button" class="button quiet" :title="file" data-open-design @click="openDesign">
        {{ words.bar.openFile }}
      </button>
      <button
        v-if="!store.isDefault"
        type="button"
        class="button quiet"
        data-make-default
        @click="designSystems.makeDefault(system.id)"
      >
        {{ words.menu.makeDefault }}
      </button>
    </span>
  </div>
  <StudioPrototypeDesignSystemBar v-else />
</template>
