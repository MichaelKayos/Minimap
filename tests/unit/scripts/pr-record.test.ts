// Der Datensatz eines PRs (.minimap/pull-requests/<id>.md): lokal zuerst, Stufen, Verknüpfung mit GitHub, Fassung 1.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  FIELDS,
  STAGES,
  addLine,
  blockerKind,
  blockersOf,
  claimOf,
  emptyDescription,
  findRecord,
  idFor,
  idFromBody,
  idMarker,
  migrate,
  mirrorOf,
  newMeta,
  parseRecordFile,
  renderRecord,
  replaceFrontmatter,
  triageMeta,
  stageOf,
  updateMeta
} from '../../../scripts/lib/pr-record.mjs'

const now = '2026-12-21T10:00:00.000Z'

const v1 = `---
schema_version: 1
number: 276
title: "workflows: Workflows als Skills"
url: "https://github.com/o/r/pull/276"
node_id: "PR_abc"
state: "open"
draft: true
author: "luis"
assignees: []
labels:
  - "claimed"
  - "owner:luis"
  - "contributor:kim"
  - "in-development"
milestone: null
base: "main"
head: "claude/workflows"
head_sha: "abc123"
checks:
  passing: 1
  failing: 0
  pending: 0
  skipped: 0
  failing_names: []
created_at: "2026-12-20T07:29:32Z"
updated_at: "2026-12-21T03:47:53Z"
claim:
  owner: "luis"
  status: "claimed"
  since: "2026-12-20T09:37:50.906Z"
  worktree: ".claude/worktrees/workflows"
synced_at: "2026-12-21T03:47:55.255Z"
---

# #276: workflows: Workflows als Skills

## Worum es geht

Text.

## Übergaben

### 2026-12-20 · luis

Weiter mit Ticket 31.
`

function gh(overrides: Record<string, unknown> = {}) {
  return {
    number: 301,
    title: 'PR-Lebenszyklus',
    url: 'https://github.com/o/r/pull/301',
    id: 'PR_xyz',
    state: 'OPEN',
    isDraft: true,
    labels: [{ name: 'stage:design' }, { name: 'claimed' }],
    assignees: [{ login: 'luis' }],
    headRefName: 'pr-lebenszyklus',
    baseRefName: 'main',
    createdAt: '2026-12-21T09:00:00Z',
    comments: [],
    body: 'Beschreibung',
    ...overrides
  }
}

describe('Fassung 1 wird zu Fassung 3', () => {
  const parsed = parseRecordFile(v1)

  it('gibt dem PR eine stabile ID aus der node_id und behält die Nummer unter github', () => {
    expect(parsed?.meta.id).toBe(idFor('claude/workflows', 'PR_abc'))
    expect(parsed?.meta.id).toMatch(/^pr-claude-workflows-[0-9a-f]{7}$/)
    expect(parsed?.meta.github).toMatchObject({ number: 276, node_id: 'PR_abc', head_sha: 'abc123' })
    expect(parsed?.meta.github?.['checks']).toMatchObject({ passing: 1 })
  })

  it('übernimmt Zuweisung, Mitarbeitende und Arbeitsstand', () => {
    expect(parsed?.meta).toMatchObject({
      github: { assignees: [] },
      collaborators: ['kim'],
      claim: { status: 'claimed', pending_assignees: ['luis'], since: '2026-12-20T09:37:50.906Z' },
      branch: 'claude/workflows',
      base: 'main',
      worktree: '.claude/worktrees/workflows'
    })
  })

  it('kommt in jedem Checkout auf dieselbe ID, auch mit einem älteren Titel', () => {
    const older = parseRecordFile(v1.replace('title: "workflows: Workflows als Skills"', 'title: "workflows: Entwurf"'))
    expect(older?.meta.id).toBe(parsed?.meta.id)
  })

  it('leitet die Stufe aus dem abgelösten Label ab', () => {
    expect(parsed?.meta.stage).toBe('in-development')
  })

  it('behält Beschreibung und Übergaben beim Schreiben, auch beim zweiten Mal gleich', () => {
    const text = renderRecord(parsed!.meta, parsed!.description, parsed!.sections)
    expect(text).toContain('## Worum es geht\n\nText.')
    expect(text).toContain('## Übergaben\n\n### 2026-12-20 · luis\n\nWeiter mit Ticket 31.')
    const again = parseRecordFile(text)!
    expect(renderRecord(again.meta, again.description, again.sections)).toBe(text)
  })
})

describe('Stufe aus Labels', () => {
  it('kennt die fünf Stufen in ihrer Reihenfolge', () => {
    expect(STAGES).toEqual(['ideation', 'design', 'refinement', 'in-development', 'in-review'])
  })

  it('nimmt stage:<stufe> vor einem abgelösten Label', () => {
    expect(stageOf(['ready-for-review', 'stage:in-development'])).toBe('in-development')
    expect(stageOf(['ready-for-review'])).toBe('in-review')
  })

  it('kennt nur die fünf Stufen', () => {
    expect(stageOf(['stage:shipping', 'claimed'])).toBeNull()
  })
})

describe('lokal zuerst', () => {
  const local = newMeta({ title: 'PR-Lebenszyklus', branch: 'pr-lebenszyklus', assignee: 'luis', now })

  it('legt den PR ohne GitHub an, Stufe ideation, beansprucht durch die Zuweisung', () => {
    expect(local).toMatchObject({
      stage: 'ideation',
      assignees: ['luis'],
      claim: { status: 'claimed', since: now },
      github: null
    })
    expect(local.id).toMatch(/^pr-pr-lebenszyklus-[0-9a-f]{7}$/)
    expect(local).toMatchObject({ branch: 'pr-lebenszyklus', base: 'main', arbeitsstand: null })
  })

  it('verknüpft GitHub später, behält ID und Erstellzeit und nimmt die Stufe vom Label', () => {
    const linked = updateMeta(local, gh(), { now: '2026-12-21T11:00:00.000Z' })
    expect(linked).toMatchObject({ id: local.id, created_at: now, stage: 'design', github: { assignees: ['luis'] } })
    expect(linked.github).toMatchObject({ number: 301, url: 'https://github.com/o/r/pull/301' })
    expect(linked.claim.since).toBe(now)
  })

  it('findet den Datensatz über ID, Nummer, Branch eines unverknüpften PRs und Markierung, in dieser Folge', () => {
    const linked = { meta: updateMeta(local, gh(), { now }) }
    const loose = { meta: newMeta({ title: 'Anderes', branch: 'pr-lebenszyklus', now }) }
    expect(findRecord([loose, linked], { number: 301, branch: 'pr-lebenszyklus' })).toBe(linked)
    expect(findRecord([linked, loose], { branch: 'pr-lebenszyklus' })).toBe(loose)
    expect(findRecord([linked], { marker: local.id })).toBe(linked)
    expect(findRecord([linked], { number: 999 })).toBeNull()
  })

  it('liest die ID aus ihrer Markierung, sonst keine', () => {
    expect(idFromBody(`Text\n\n${idMarker(local.id)}`)).toBe(local.id)
    expect(idFromBody('Text')).toBeNull()
  })

  it('übernimmt die ID aus der Markierung, wenn ein anderer Checkout den PR zuerst von GitHub liest', () => {
    const fresh = updateMeta(null, gh({ body: `Text\n\n${idMarker(local.id)}` }), { now })
    expect(fresh.id).toBe(local.id)
  })

  it('ändert die Stufe ohne GitHub', () => {
    expect(updateMeta(local, null, { now, stage: 'refinement' }).stage).toBe('refinement')
  })
})

describe('Anspruch', () => {
  const owned = newMeta({ title: 'T', branch: 'b', assignee: 'luis', now })

  it('gibt lokal frei und behält bei einem Stufenwechsel die Zuweisung', () => {
    expect(updateMeta(owned, null, { event: 'released', now })).toMatchObject({
      assignees: [],
      claim: { status: 'released', since: null }
    })
    expect(updateMeta(owned, null, { stage: 'design', now }).assignees).toEqual(['luis'])
  })

  it('übernimmt alle GitHub-Zuweisungen und auch die leere Liste', () => {
    const linked = updateMeta(owned, gh({ assignees: [{ login: 'kim' }, { login: 'luis' }] }), { now })
    expect(linked.github?.assignees).toEqual(['kim', 'luis'])
    expect(linked).not.toHaveProperty('assignees')
    expect(claimOf(linked, { assignees: ['luis', 'kim'], now }).status).toBe('claimed')
    const free = updateMeta(linked, gh({ assignees: [], labels: [{ name: 'owner:luis' }] }), { now })
    expect(free.claim.status).toBe('open')
    expect(free.github?.assignees).toEqual([])
  })

  it('übernimmt lokale Ansprüche und erkennt bereits zugewiesene Logins unabhängig von Großschreibung', () => {
    const local = { schema_version: 2, owner: 'Luis', github: null }
    expect(migrate(local).assignees).toEqual(['Luis'])
    expect(migrate({ ...local, owner: null }).assignees).toEqual([])
    const linked = migrate({ ...local, github: { assignees: ['luis'] }, claim: owned.claim })
    expect(linked.claim).toEqual(owned.claim)
    expect(claimOf(linked, { assignees: ['Luis'], now: 'später' }).since).toBe(now)
    expect(updateMeta(null, gh(), { assignee: 'luis', now }).claim.since).toBe(now)
  })

  it('bewahrt alte Ansprüche bis zur bestätigten Übernahme und trennt sie vom Spiegel', () => {
    const legacy = migrate({
      schema_version: 2,
      owner: 'luis',
      claim: owned.claim,
      github: { number: 301, url: gh().url, assignees: [] }
    })
    expect(legacy).not.toHaveProperty('owner')
    expect(legacy.github?.assignees).toEqual([])
    expect(legacy.claim.pending_assignees).toEqual(['luis'])
    expect(updateMeta(legacy, gh(), { now: 'später' }).claim).toEqual(owned.claim)
  })

  it('gleicht nur passende PRs ab und lässt den Text und unveränderte Daten stehen', () => {
    const linked = updateMeta(owned, gh(), { now })
    const row = {
      number: 301,
      html_url: gh().url,
      state: 'open',
      labels: [{ name: 'priority:P1' }],
      assignees: [{ login: 'kim' }]
    }
    expect(triageMeta(linked, { ...row, html_url: 'anders' }, now)).toBeNull()
    expect(triageMeta(linked, { ...row, assignees: undefined }, now)).toBeNull()
    const changed = triageMeta(linked, row, 'später')!
    expect(changed.github).toMatchObject({ labels: ['priority:P1'], assignees: ['kim'], synced_at: now })
    expect(triageMeta(changed, row, 'noch später')).toBe(changed)
    const text = renderRecord(linked, 'Beschreibung', '## Übergaben', '## Kommentare auf GitHub')
    expect(replaceFrontmatter(text, changed).split('---').at(-1)).toBe(text.split('---').at(-1))
  })
})

describe('Kommentare', () => {
  it('liest die Kommentare von GitHub mit', () => {
    expect(FIELDS.split(',')).toContain('comments')
  })

  it('fügt eine Mitarbeit einmal an und legt den Abschnitt an', () => {
    const once = addLine('## Übergaben', 'Mitarbeit', '- 2026-12-21 · kim')
    expect(once).toBe('## Übergaben\n\n## Mitarbeit\n- 2026-12-21 · kim')
    expect(addLine(once, 'Mitarbeit', '- 2026-12-21 · kim')).toBe(once)
  })

  it('spiegelt GitHub-Kommentare neu und lässt den Spiegel beim Lesen weg', () => {
    const mirror = mirrorOf([{ author: { login: 'kim' }, body: 'Sieht gut aus\nDetails', createdAt: now, url: 'u' }])
    expect(mirror).toBe('## Kommentare auf GitHub\n\n- 2026-12-21 · kim · Sieht gut aus ([Link](u))')
    const meta = newMeta({ title: 'T', branch: 'b', now })
    const parsed = parseRecordFile(renderRecord(meta, 'Text', '## Kommentare\n\n- lokal', mirror))
    expect(parsed?.sections).toBe('## Kommentare\n\n- lokal')
    expect(parsed?.description).toBe('Text')
  })
})

describe('migrate', () => {
  it('lässt Fassung 3 unverändert', () => {
    const meta = newMeta({ title: 'T', branch: 'b', now })
    expect(migrate(meta as unknown as Record<string, unknown>)).toBe(meta)
  })
})

describe('Blocker', () => {
  it('erkennt die Art eines Verweises', () => {
    expect(blockerKind('pr-claude-x-1234567')).toBe('pr')
    expect(blockerKind('#281')).toBe('pr')
    expect(blockerKind('https://github.com/o/r/pull/9')).toBe('pr')
    expect(blockerKind('.scratch/workflows/issues/35-x.md')).toBe('ticket')
    expect(blockerKind('https://github.com/o/r/issues/4')).toBe('issue')
    expect(blockerKind('Freigabe der Rechtsabteilung')).toBe('other')
  })

  it('fügt hinzu, behält das Datum beim neuen Grund und löst einzeln oder alle', () => {
    const one = blockersOf([], { block: '#281', reason: 'braucht die API', now })
    expect(one).toEqual([{ ref: '#281', kind: 'pr', reason: 'braucht die API', since: now }])
    const later = '2026-12-22T10:00:00.000Z'
    const two = blockersOf(one, { block: '#281', reason: 'braucht API v2', now: later })
    expect(two).toEqual([{ ref: '#281', kind: 'pr', reason: 'braucht API v2', since: now }])
    const three = blockersOf(two, { block: '.scratch/a/issues/01-x.md', now: later })
    expect(blockersOf(three, { unblock: '#281', now }).map((b) => b.ref)).toEqual(['.scratch/a/issues/01-x.md'])
    expect(blockersOf(three, { unblock: 'all', now })).toEqual([])
  })

  it('übersteht einen Abgleich mit GitHub und das Schreiben', () => {
    const meta = updateMeta(newMeta({ title: 'T', branch: 'b', now }), null, { now, block: '#7', reason: 'wartet' })
    const reread = parseRecordFile(renderRecord(meta, 'Beschreibung', ''))
    expect(reread?.meta.blocked_by).toEqual([{ ref: '#7', kind: 'pr', reason: 'wartet', since: now }])
    expect(updateMeta(reread!.meta, null, { now }).blocked_by).toHaveLength(1)
  })
})

describe('Vorlage der Beschreibung', () => {
  const description = emptyDescription(readFileSync('PULL_REQUEST_TEMPLATE.md', 'utf8'))

  it('beginnt mit Was, Nutzen und Outcome und lässt für das Bild keinen Platzhalter', () => {
    expect(description).toMatch(
      /^## Worum es geht\n\n\*\*Was:\*\*\n\n\*\*Nutzen:\*\*\n\n\*\*Outcome:\*\*\n\n\*\*Vorhaben:\*\*\n\n## Tickets\n/
    )
    expect(description).not.toContain('<!--')
  })

  it('öffnet und schließt eingeklappte Teile im selben Abschnitt', () => {
    for (const section of description.split(/^## /m))
      expect(section.split('<details>').length).toBe(section.split('</details>').length)
  })

  it('bleibt beim Schreiben und Lesen des Datensatzes gleich', () => {
    const meta = newMeta({ title: 'T', branch: 'b', now })
    expect(parseRecordFile(renderRecord(meta, description, ''))?.description).toBe(description)
  })
})
