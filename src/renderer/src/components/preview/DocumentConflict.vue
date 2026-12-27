<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { toLf } from '../../../../shared/text-shape'
import type { PaneId } from '../../../../shared/pane'
import type { createEditModel } from '../../composables/use-edit-model'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { mergeMarkdown } from '../../preview/markdown-merge'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ model: ReturnType<typeof createEditModel>; pane: PaneId }>()
const t = useMessages()
const labels = computed(() => t.value.files.merge)
const { latest, base, draft, notice, saving } = props.model
const versions = shallowRef<{
  mine: string
  theirs: string
  base: string | undefined
  hash: string
  conflicts: number
}>()
const result = ref('')
const failed = ref(false)
defineExpose({ open: computed(() => !!versions.value) })
const remote = computed(() => {
  const current = latest.value
  return current?.kind === 'text' && !current.truncated && !current.markdownMode ? current : undefined
})
const renamed = computed(() => (latest.value?.kind === 'unavailable' ? latest.value.movedTo : undefined))
const stale = computed(
  () =>
    versions.value?.hash !== remote.value?.hash || versions.value?.mine !== draft.value || notice.value !== 'changed'
)

const hasAction = computed(() => !!renamed.value || (notice.value === 'changed' && !!remote.value))
const description = computed(() =>
  versions.value?.conflicts ? labels.value.overlap(versions.value.conflicts) : labels.value.combined
)
const problem = computed(() => (stale.value ? labels.value.stale : failed.value ? labels.value.failed : ''))

function compare() {
  if (!remote.value) return
  const mine = draft.value
  const theirs = toLf(remote.value.text)
  const original = base.value?.text
  const merged = mergeMarkdown(original, mine, theirs)
  versions.value = { mine, theirs, base: original, hash: remote.value.hash, conflicts: merged.conflicts }
  result.value = merged.text
  failed.value = false
}

async function save() {
  if (stale.value || saving.value || !versions.value) return
  const { mine, hash } = versions.value
  const ok = await props.model.save({ merge: { mine, hash, text: result.value } })
  if (ok) versions.value = undefined
  else failed.value = true
}

function openRenamed() {
  if (renamed.value) void useOpenFile()(renamed.value, undefined, props.pane, 'beside')
}
</script>

<template>
  <div v-if="hasAction" class="conflict-actions">
    <button v-if="renamed" class="button open-renamed" type="button" @click="openRenamed">
      {{ labels.renamed(renamed) }}
    </button>
    <button v-else class="button compare-versions" type="button" :disabled="saving" @click="compare">
      {{ labels.compare }}
    </button>
  </div>
  <ModalDialog
    v-if="versions"
    class="modal-dialog merge-dialog"
    :aria-label="labels.compare"
    :busy="saving"
    return-focus
    @close="versions = undefined"
  >
    <h2>{{ labels.compare }}</h2>
    <div class="versions">
      <section>
        <strong>{{ labels.base }}</strong>
        <pre tabindex="0">{{ versions.base ?? labels.unknown }}</pre>
      </section>
      <section>
        <strong>{{ labels.mine }}</strong>
        <pre tabindex="0">{{ versions.mine }}</pre>
      </section>
      <section>
        <strong>{{ labels.theirs }}</strong>
        <pre class="merge-theirs" tabindex="0">{{ versions.theirs }}</pre>
      </section>
    </div>
    <p>{{ description }}</p>
    <label
      >{{ labels.result }}
      <textarea class="merge-result" v-model="result" spellcheck="false" :disabled="saving"></textarea>
    </label>
    <p v-if="problem" class="merge-error" role="alert">{{ problem }}</p>
    <footer>
      <button type="button" class="button merge-cancel" :disabled="saving" @click="versions = undefined">
        {{ t.files.editing.cancel }}
      </button>
      <button type="button" class="button primary merge-save" :disabled="saving || stale" @click="save">
        {{ labels.save }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.conflict-actions {
  padding: 0 12px 8px;
}
.conflict-actions .button {
  white-space: normal;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.merge-dialog {
  padding: 16px;
  max-height: 85vh;
  width: min(1040px, calc(100vw - 32px));
  overflow: auto;
  white-space: normal;
}
h2 {
  margin-top: 0;
  font-size: var(--text-l);
}
.versions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 10px;
}
.versions section {
  min-width: 0;
}
pre,
.merge-result {
  background: var(--base);
  color: var(--text);
  padding: 10px;
  font: var(--text-s)/1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  border-radius: var(--radius-m);
}
pre {
  height: 20vh;
  overflow: auto;
}
.merge-result {
  display: block;
  width: 100%;
  height: 24vh;
  resize: vertical;
  margin-top: 8px;
  box-sizing: border-box;
}
.merge-error {
  color: var(--red);
}
footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
  flex-wrap: wrap;
}
</style>
