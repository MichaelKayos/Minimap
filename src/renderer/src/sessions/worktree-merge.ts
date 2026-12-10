/**
 * „Zusammenführen …“ an einem Worktree (worktree-management/10, Spec Q4 und
 * Q16) ohne Vue: wofür die Vorlage gefüllt wird und was der Start verlangt.
 * Die Session startet im vorhandenen Worktree (`existing`), legt keinen neuen
 * an; Minimap selbst merged nie, das tut die Session.
 */
import { worktreeName, type WorktreeView } from '../../../shared/git/worktrees'
import type { NewSessionChoices, NewSessionRequest } from '../../../shared/new-session'
import type { PromptSubject } from '../../../shared/workflow/prompt'

/**
 * Der Worktree als Gegenstand der Vorlage: Name wie im Reiter, Branch und
 * Basis; ohne Branch (detached) oder unbekannte Basis leer. Kennt der Reiter
 * ihn nicht mehr, bleibt der Name aus dem Pfad.
 */
export function mergeSubject(
  path: string,
  worktree: Pick<WorktreeView, 'branch' | 'base'> | undefined
): Extract<PromptSubject, { kind: 'worktree' }> {
  return {
    kind: 'worktree',
    worktree: { name: worktreeName(path), branch: worktree?.branch ?? '', base: worktree?.base ?? '' }
  }
}

/**
 * Der Start: die gemerkte Wahl, der Name der Vorlage als Name der Session,
 * der Auftrag aus der Auswahl und der vorhandene Worktree als Ort. Der
 * Absatz aus worktree-management/07 („merge nicht selbst“) kommt nicht dazu:
 * Diese Session soll gerade zusammenführen.
 */
export function mergeRequest(
  choices: NewSessionChoices,
  path: string,
  name: string,
  prompt: string
): NewSessionRequest {
  return { ...choices, name, prompt, worktree: { kind: 'existing', path } }
}
