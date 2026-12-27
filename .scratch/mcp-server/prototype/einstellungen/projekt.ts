/**
 * Der Hauptprozess der Einrichtung im Projekt im Clickdummy (seit mcp-server/08, drei Dateien seit 10 und 11): beantwortet `mcp-project.status` und
 * `mcp-project.apply` über den falschen Transport, wie der echte Kern. So zeigt der Clickdummy den echten Abschnitt
 * *Im Projekt* (`McpProject.vue`, `McpProjectDiff.vue`) mit dem echten Store. Ein Zustand des Panels setzt die Datei
 * über `apply`; „Einrichten“, „Ersetzen“ und „Entfernen“ im Diff laufen danach durch die echte Anfrage (im Protokoll).
 */
import { contract } from '@src/shared/contract'
import type { SampleTransport } from '@clickdummy/workbench'
import { allAs, everyFile, projectStatus, type ProjectFile, type ProjectFiles } from './daten'

/** Der Clickdummy des Kerns; ohne Dateien ist kein Ordner offen. */
function fakeProject(sample: SampleTransport) {
  let files: ProjectFiles | undefined

  sample.answer(contract.mcpProject.status, () =>
    files ? { files: projectStatus(files) } : { reason: 'folder-not-open' as const }
  )
  sample.answer(contract.mcpProject.apply, ({ file, action }) => {
    if (!files) return { reason: 'folder-not-open' as const }
    files = { ...files, [file]: { exists: true, entries: allAs(action === 'set-up' ? 'configured' : 'missing') } }
    return { ok: true as const }
  })

  return {
    /** Setzt alle Dateien auf den Stand des Zustands; danach liest der Rahmen den Abschnitt neu (`Einstellungen.vue`). */
    apply(next: ProjectFile | undefined): void {
      files = next && everyFile(next)
    }
  }
}

type FakeProject = ReturnType<typeof fakeProject>
let installed: FakeProject | undefined

/** Aus `data` in main.ts. */
export function installProject(sample: SampleTransport): void {
  installed = fakeProject(sample)
}

/** Der eingerichtete Kern, für den Rahmen (`Einstellungen.vue`). */
export function clickdummyProject(): FakeProject {
  if (!installed) throw new Error('installProject(sample) fehlt in main.ts.')
  return installed
}
