<script setup lang="ts">
/**
 * „Abgeschlossen“: veröffentlichte und abgesagte Releases als Liste; die Version öffnet die Seite. Schmal bricht jede
 * Zeile um; die Rollen stehen darum ausdrücklich da, sonst wäre es dann für Screenreader keine Tabelle mehr.
 */
import { computed } from 'vue'
import { releaseProgress } from '../../../../../shared/releases/scope'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'
import { dayText, emptyWord, type ReleaseSource, type ShownRelease } from '../../../workflow/releases-view'
import ReleaseProblems from './ReleaseProblems.vue'
import ReleaseProgress from './ReleaseProgress.vue'

const props = defineProps<{ releases: readonly ShownRelease[]; source: ReleaseSource }>()

const navigation = useWorkflowNavigationStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

const rows = computed(() =>
  props.releases.map(({ fileName, release, problems }) => ({
    fileName,
    release,
    problems,
    progress: releaseProgress(release, props.source),
    empty: emptyWord(release)
  }))
)
</script>

<template>
  <table class="closed-releases" role="table">
    <thead role="rowgroup">
      <tr role="row">
        <th scope="col" role="columnheader">{{ words.fields.version }}</th>
        <th scope="col" role="columnheader">{{ words.fields.name }}</th>
        <th scope="col" role="columnheader">{{ words.fields.status }}</th>
        <th scope="col" role="columnheader">{{ words.fields.planned_release_date }}</th>
        <th scope="col" role="columnheader">{{ words.fields.release_date }}</th>
        <th scope="col" role="columnheader">{{ words.progress.label }}</th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      <tr role="row" v-for="row in rows" :key="row.fileName">
        <td role="cell">
          <button type="button" class="text-button version" @click="navigation.showRelease(row.fileName)">
            {{ row.release.version }}
          </button>
        </td>
        <td class="name" role="cell">{{ row.release.name }}<ReleaseProblems :problems="row.problems" /></td>
        <td role="cell">{{ words.common.status[row.release.status] }}</td>
        <td role="cell" :data-label="words.fields.planned_release_date">
          {{ dayText(row.release.plannedReleaseDate) }}
        </td>
        <td role="cell" :data-label="words.fields.release_date">
          {{ row.release.status === 'released' ? dayText(row.release.releaseDate) : '' }}
        </td>
        <td role="cell"><ReleaseProgress :progress="row.progress" :empty="row.empty" /></td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.closed-releases {
  width: 100%;
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
  background: var(--surface);
  border: 1px solid var(--line);
  border-spacing: 0;
  border-radius: var(--radius-l);
}

th,
td {
  padding: 10px 14px;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--line);
}

tbody tr:last-child td {
  border-bottom: 0;
}

th {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.version {
  font-weight: 700;
}

.name {
  overflow-wrap: anywhere;
}

@container workflow (max-width: 760px) {
  .closed-releases,
  tbody {
    display: block;
  }

  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  tr {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 14px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--line);
  }

  tbody tr:last-child {
    border-bottom: 0;
  }

  td {
    padding: 0;
    border: 0;
  }

  td:empty {
    display: none;
  }

  .name {
    flex: 1 1 200px;
  }

  /* Ohne Kopfzeile nennt sich jedes Datum selbst; Fortschritt steht in einer eigenen Zeile. */
  td[data-label]::before {
    margin-right: 6px;
    color: var(--muted);
    font-size: var(--text-s);
    content: attr(data-label);
  }

  td:last-child {
    margin-top: 4px;
    flex: 1 0 100%;
  }
}
</style>
