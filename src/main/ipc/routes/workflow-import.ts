/**
 * „Anforderungen importieren“ (workflow-board/60): Quelle wählen, Übersicht,
 * Vorschau und Import. Die Route hält nur die Wahl je Fenster (das Fenster
 * kennt nur das Token) und „ein Lauf je Umgebung“; die Schritte stehen in
 * `src/main/workflow/import-steps.ts`, gerechnet wird im Import-Planer.
 */
import { randomUUID } from 'node:crypto'
import { basename } from 'node:path'
import type { AbsolutePath } from '../../../shared/brands'
import { workflowImport } from '../../../shared/contract/workflow-import'
import { processLanguage } from '../../../shared/i18n/current'
import { pathPlatformFor } from '../../../shared/path-containment'
import { disposeAll } from '../../lifecycle'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { Connection } from '../../ports/connection'
import type { DialogHost } from '../../ports/host-dialog'
import type { Disposable } from '../../ports/disposable'
import type { HostPlatform } from '../../ports/host-platform'
import type { ImportPlanner, PlannerSource } from '../../ports/import-planner'
import type { MarkdownSource } from '../../ports/markdown-source'
import { openImportSource, previewImport, recountImportSource, runImport } from '../../workflow'
import type { WorkflowParts } from './workflow'
import type { AppRouter } from '../sender'

/** Die Quelle eines Imports von Anforderungen und der Planer außerhalb der Ereignisschleife (workflow-board/60). */
export interface ImportSources {
  markdownSource: MarkdownSource
  importPlanner: ImportPlanner
}

/** Was die Routen des Imports brauchen; der Rest wie beim Board. */
interface WorkflowImportParts
  extends
    Pick<WorkflowParts, 'files' | 'board' | 'reviewProfile' | 'boardConfig' | 'appFiles' | 'registry' | 'log'>,
    ImportSources {
  system: { dialog: Pick<DialogHost, 'chooseFolder'> }
  scopes: { scopeOf: ScopeOf }
  platform: Pick<HostPlatform, 'id'>
}

/** Die gewählte Quelle eines Fensters. */
interface Selection {
  token: string
  environment: AbsolutePath
  /** Der volle Pfad der Quelle; bleibt im Hauptprozess, für die Prüfung vor dem Schreiben. */
  source: string
  /** Die gelesenen Dateien im Worker des Planers. */
  planned: PlannerSource
}

export function routeWorkflowImport(router: AppRouter, parts: WorkflowImportParts): Disposable {
  const { scopeOf } = parts.scopes
  const platform = pathPlatformFor(parts.platform.id)
  /** Umgebungen, in die gerade ein Import schreibt. */
  const running = new Set<AbsolutePath>()
  const selections = new WindowPart<{ current?: Selection | undefined; dispose(): void }>()
  const holder = (sender: Connection) =>
    selections.of(scopeOf(sender), () => ({
      current: undefined as Selection | undefined,
      dispose() {
        this.current?.planned.release()
        this.current = undefined
      }
    }))
  /** Die Wahl des Fensters zum Token, solange es noch denselben Ordner zeigt. */
  const selected = (sender: Connection, token: string): Selection | undefined => {
    const current = selections.find(scopeOf(sender))?.current
    const environment = parts.registry.environmentOf(sender)?.path
    return current?.token === token && current.environment === environment ? current : undefined
  }
  const area = router.area(workflowImport, {
    choose: async (_input, sender) => {
      const environment = parts.registry.environmentOf(sender)?.path
      if (!environment) return { reason: 'no-environment' as const }
      const chosen = await parts.system.dialog.chooseFolder(sender)
      if (chosen === null) return { reason: 'cancelled' as const }
      const opened = await openImportSource(parts, environment, chosen, platform)
      if ('reason' in opened) return opened
      const selection: Selection = { token: randomUUID(), environment, source: chosen, planned: opened.planned }
      const window = holder(sender)
      window.current?.planned.release()
      window.current = selection
      return {
        token: selection.token,
        name: basename(chosen),
        files: opened.read.files.length,
        skipped: opened.read.skipped,
        survey: opened.survey,
        mapping: opened.mapping
      }
    },
    survey: async ({ token, fields }, sender) => {
      const selection = selected(sender, token)
      return selection ? recountImportSource(selection.planned, fields) : { reason: 'unknown-token' as const }
    },
    preview: async ({ token, mapping }, sender) => {
      const selection = selected(sender, token)
      if (!selection) return { reason: 'unknown-token' as const }
      return previewImport(parts, selection.environment, selection.planned, mapping, processLanguage())
    },
    release: ({ token }, sender) => {
      const window = selections.find(scopeOf(sender))
      if (window?.current?.token !== token) return
      window.current.planned.release()
      window.current = undefined
    },
    run: async ({ token, mapping }, sender) => {
      const selection = selected(sender, token)
      if (!selection) return { reason: 'unknown-token' as const }
      // Je Umgebung ein Lauf, auch über Fenster und Token hinweg (ein neu geladenes Fenster wählt neu).
      if (running.has(selection.environment)) return { reason: 'busy' as const }
      running.add(selection.environment)
      try {
        const ran = await runImport(parts, selection, mapping, {
          platform,
          language: processLanguage(),
          progress: (done, total) => publish(sender, workflowImport.progress, { token, done, total })
        })
        if ('reason' in ran) return ran
        // Ein eben angelegter Basisordner braucht einen Wächter.
        parts.board.watch.showWorkflow(selection.environment, ran.root, sender)
        parts.board.watch.refreshWorkflow(sender)
        return ran.result
      } finally {
        running.delete(selection.environment)
      }
    }
  })
  return disposeAll([area, selections], parts.log)
}
