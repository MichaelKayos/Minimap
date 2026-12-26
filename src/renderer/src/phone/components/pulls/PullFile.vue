<script setup lang="ts">
/** Eine geänderte Datei; sie klappt ihren Diff auf. Fehlt er oder ist er gekürzt, steht das hier. */
import { computed, ref } from 'vue'
import type { PrFileView } from '../../../../../shared/pull-request-view'
import { diffLinesOf } from '../../../../../shared/git/diff-lines'
import AppIcon from '../../../components/ui/AppIcon.vue'
import DiffTable from '../../../components/ui/DiffTable.vue'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{ file: PrFileView; open: boolean }>()
const t = useRemoteText()
const opened = ref(props.open && !!props.file.patch)
const lines = computed(() => (opened.value ? diffLinesOf(props.file.patch) : undefined))
const gap = computed(() => {
  if (props.file.gap) return t.value.pulls.gap[props.file.gap]
  return props.file.patch ? undefined : t.value.pulls.gap.same
})
</script>

<template>
  <section class="file">
    <component
      :is="file.patch ? 'button' : 'div'"
      class="head"
      v-bind="file.patch && { type: 'button', 'aria-expanded': opened }"
      @click="opened = !opened && !!file.patch"
    >
      <AppIcon v-if="file.patch" :name="opened ? 'down' : 'right'" />
      <span class="path">{{ file.path }}<small v-if="gap">{{ gap }}</small></span>
      <!-- Zu einem Bild kennt der Rechner keine Zahlen; ohne geänderte Zeilen sagt es das Wort daneben. -->
      <span v-if="file.added || file.removed" class="quiet">+{{ file.added }} −{{ file.removed }}</span>
    </component>
    <div v-if="lines" class="patch">
      <DiffTable :view="lines" :sides="['new']" wrap />
    </div>
  </section>
</template>

<style scoped>
.file {
  border-top: 1px solid var(--line);
}

.head {
  display: flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  min-height: 48px;
  padding: 6px 0;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
}

button.head {
  cursor: pointer;
}

/* Bündig mit den Pfaden, vor denen ein Pfeil steht. */
div.head {
  padding-left: 26px;
}

.path {
  flex: 1;
  min-width: 0;
  font: var(--text-m) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

small {
  display: block;
  color: var(--muted);
  font: var(--text-m) / 1.4 var(--sans);
}

.patch {
  margin: 0 -16px 12px;
  padding: 6px 0;
  font: var(--text-s) / 1.6 var(--mono);
  background: var(--inset);
}
</style>
