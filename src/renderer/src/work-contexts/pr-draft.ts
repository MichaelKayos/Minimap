import type { PullRequest } from '../../../shared/pull-requests'
import { WORK_CONTEXT_LIMITS } from '../../../shared/work-contexts/model'

export const draftTitle = (prompt: string) =>
  prompt.trim().split(/\r?\n/, 1)[0]?.trim().slice(0, WORK_CONTEXT_LIMITS.title) ?? ''
export function draftBranch(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 70)
    .replace(/^-|-$/g, '')
  return slug ? 'feature/' + slug : ''
}
export function suggestedBase(local: { name: string; current: boolean }[], name: string | null) {
  return (
    local.find((item) => item.name === name)?.name ??
    local.find((item) => item.name === 'main')?.name ??
    local.find((item) => item.current)?.name ??
    ''
  )
}

export function fillPrPrompt(
  template: string,
  pr: Pick<PullRequest, 'title' | 'branch' | 'base' | 'github'>,
  notes: string[]
) {
  const values: Record<string, string> = {
    pr: pr.github ? '#' + pr.github.number + ' ' + pr.title : pr.title,
    branch: pr.branch ?? '',
    base: pr.base ?? '',
    comments: notes.join('\n')
  }
  return template.replace(/{{(pr|branch|base|comments)}}/g, (_match, key: string) => values[key] ?? '')
}
