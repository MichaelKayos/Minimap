import * as v from 'valibot'
import { externalSchema } from '../external'
import { gitAction } from '../git'
import type { WorkflowNode } from '../model'
import { serviceAction, workflowCall, type ServiceAction } from '../service'
import { skillLine } from './phrases'
import type { SkillTaskSettings } from './read'
import { code, exact, inline, quote } from './text'
import type { Render } from './types'

/** Ein langer Text steht hier oder in seiner Referenzdatei (eine Ebene tief, S9). */
export function longText(r: Render, node: WorkflowNode, text: string, kind: 'quote' | 'exact'): string {
  const path = r.references.get(node.id)
  if (path) return r.t.instructionIn('[' + path + '](' + path + ')')
  return kind === 'quote' ? quote(text) : exact(text)
}

/** Ein Text mit Platzhaltern in spitzen Klammern, etwa `<Installationsbefehl>` (S23). */
const placeholder = /<[^<>\s][^<>]*>/

function calledSkill(r: Render, node: WorkflowNode, workflowId: string): string {
  const skill = r.skillOf(workflowId)
  r.note({ kind: 'call', elementId: node.id, workflowId, skill: skill.name, resolved: skill.resolved })
  return skillLine(r, skill.name)
}

function messageLines(r: Render, node: WorkflowNode, target: string, text: string) {
  const role = target.replace(/^agent:/, '')
  const intro = target === 'human:local' ? r.t.messageUser : r.t.messageRole(code(role))
  return [intro, longText(r, node, text, 'quote')]
}

function shellLines(r: Render, node: WorkflowNode, action: Extract<ServiceAction, { kind: 'command' | 'script' }>) {
  const command = action.kind === 'script' ? 'node ' + action.target : action.target
  const lines = [action.kind === 'script' ? r.t.script : r.t.command, exact(command)]
  if (action.cwd) lines.push(r.t.cwd(code(action.cwd)))
  if (placeholder.test(action.target)) {
    lines.push(r.t.placeholder)
    r.note({ kind: 'placeholder', elementId: node.id, command: action.target })
  }
  return lines
}

function actionLines(r: Render, node: WorkflowNode, action: ServiceAction): string[] {
  switch (action.kind) {
    case 'command':
    case 'script':
      return shellLines(r, node, action)
    case 'file':
      return [
        action.decision ? r.t.row(code(action.target), code(action.decision.heading)) : r.t.file(code(action.target)),
        longText(r, node, action.text, 'exact')
      ]
    case 'ticket':
      return [r.t.ticket(code(action.target)), longText(r, node, action.text, 'exact')]
    case 'message':
      return messageLines(r, node, action.target, action.text)
    case 'workflow':
      return [calledSkill(r, node, workflowCall(node)?.id ?? '')]
  }
}

function gitLines(r: Render, node: WorkflowNode): string[] | undefined {
  const git = gitAction(node)
  if (!git) return undefined
  const line = r.t.git[git.operation](code(git.branch))
  return git.message ? [line, quote(git.message)] : [line]
}

/** HTTP nur mit Methode und Namen des Schritts, nie mit Adresse oder Nutzdaten (S7, Q68). */
function httpLines(r: Render, node: WorkflowNode): string[] | undefined {
  const read = v.safeParse(externalSchema, node.settings?.['action'])
  if (!read.success) return undefined
  const action = read.output
  if (action.mode === 'pull') return [r.t.pull(code(action.head), code(action.base), inline(action.title))]
  return [r.t.http(action.method, inline(node.name || node.id))]
}

/** Dienst und Aufruf: was der Agent unter seinen eigenen Rechten tut (S7). */
export function serviceLines(r: Render, node: WorkflowNode, settings: SkillTaskSettings): string[] {
  if (node.kind === 'call') return [calledSkill(r, node, node.calledWorkflowId ?? '')]
  const action = serviceAction(node)
  const lines = gitLines(r, node) ?? httpLines(r, node) ?? (action ? actionLines(r, node, action) : [])
  if (settings.secretRefs.length) lines.push(r.t.secrets(r.t.and(settings.secretRefs.map(code))))
  return lines
}

/** Der lange Text eines Knotens, der in eine Referenzdatei wandern kann, und wie er steht. */
export function mainText(
  node: WorkflowNode,
  settings: SkillTaskSettings
): { text: string; kind: 'quote' | 'exact' } | undefined {
  if (node.kind === 'prompt' || node.kind === 'agent' || node.kind === 'human')
    return settings.prompt ? { text: settings.prompt, kind: 'quote' } : undefined
  const action = node.kind === 'service' ? serviceAction(node) : undefined
  if (action?.kind === 'file' || action?.kind === 'ticket') return { text: action.text, kind: 'exact' }
  if (action?.kind === 'message') return { text: action.text, kind: 'quote' }
  return undefined
}
