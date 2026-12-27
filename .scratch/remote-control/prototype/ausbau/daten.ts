/** Beispieldaten des Clickdummys: drei Projekte, Sessions jeder Art und Pull Requests in mehreren Stufen. */
import type { HistoryEntry } from '@src/shared/session'
import type { RemotePr, RemoteSession } from './modell'

const you = (text: string): HistoryEntry => ({ kind: 'message', role: 'user', text })
const agent = (text: string): HistoryEntry => ({ kind: 'message', role: 'assistant', text })
const tools = (...names: string[]): HistoryEntry[] => names.map((name) => ({ kind: 'tool', name, subagent: false }))

const cachePatch = `@@ -18,7 +18,11 @@ export async function readQuota(account: AccountId) {
   const stored = await store.read(account)
-  if (stored) return stored.value
+  if (stored && stored.until > clock.now()) return stored.value
+  if (stored) await store.remove(account)
   const fresh = await provider.quota(account)
+  if ('reason' in fresh) return fresh
+  await store.write(account, { value: fresh, until: clock.now() + QUOTA_TTL })
   return fresh
 }`

const testPatch = `@@ -1,4 +1,14 @@
 import { readQuota } from '../../src/main/quota'
+
+it('liest nach Ablauf neu', async () => {
+  clock.advance(QUOTA_TTL + 1)
+  await readQuota(account)
+  expect(provider.calls).toBe(2)
+})`

const ciPatch = `@@ -31,4 +31,5 @@ jobs:
   e2e:
-    run: node tests/e2e/run.mjs
+    if: github.event.pull_request.draft == false
+    run: node tests/e2e/run.mjs --parallel
     timeout-minutes: 15`

const inboxPatch = `@@ -0,0 +1,4 @@
+const STALLED_AFTER = 20 * 60_000
+export function stalled(task: Task, now: number) {
+  return task.state === 'delivered' && now - task.lastActivity > STALLED_AFTER
+}`

const taxPatch = `@@ -8,3 +8,3 @@ export function taxFor(invoice: Invoice) {
-  return 0.19
+  return rates[invoice.customer.country] ?? 0.19
 }`

export const sessions = (): RemoteSession[] => [
  {
    id: 's-freigabe',
    title: 'Kontingent nach Ablauf neu lesen',
    project: 'Minimap',
    provider: 'claude',
    place: 'chat',
    status: 'needs-you',
    waitingFor: 'permission prompt',
    ago: 1,
    model: 'Opus 5.6 · Hoch',
    access: 'Mit Freigabe',
    branch: 'feature/konten-je-projekt',
    folder: '.claude/worktrees/konten-je-projekt',
    pr: 356,
    version: 0,
    history: [
      you('Das Kontingent in der Kontenliste bleibt nach dem Zurücksetzen auf dem alten Wert. Bitte beheben, mit Test.'),
      ...tools('Read', 'Grep', 'Read', 'Read'),
      agent(
        'Der Wert liegt ohne Ablauf im Speicher. `readQuota` gibt ihn zurück, **ohne die Zeit zu prüfen**.\n\nIch ändere zwei Stellen:\n\n1. `src/main/quota.ts`: Ablauf prüfen und den alten Eintrag entfernen\n2. `tests/unit/quota.test.ts`: ein Fall nach Ablauf'
      )
    ],
    request: { kind: 'file', subject: 'src/main/quota.ts', patch: cachePatch }
  },
  {
    id: 's-extern-frage',
    title: 'Migration der Rechnungstabelle',
    project: 'Kundenportal',
    provider: 'claude',
    place: 'external',
    status: 'needs-you',
    waitingFor: 'input needed',
    ago: 6,
    model: 'Sonnet 5.6',
    access: 'Terminal',
    branch: 'main',
    folder: '~/kundenportal',
    version: 0,
    history: [
      you('Plane die Migration von `invoices` auf die neue Steuerlogik.'),
      ...tools('Read', 'Bash', 'Bash', 'Read', 'Read', 'Grep'),
      agent(
        'Es gibt 41.208 Rechnungen, davon 312 ohne Steuersatz. Der Plan:\n\n| Schritt | Sperrt | Dauer |\n|---|---|---|\n| Spalte `tax_code` anlegen | nein | < 1 s |\n| Bestand nachtragen | nein | 4 min |\n| `NOT NULL` setzen | ja | 2 s |\n\nFür die 312 Rechnungen brauche ich eine Vorgabe.'
      )
    ],
    request: {
      kind: 'question',
      subject: 'Welchen Steuersatz bekommen Rechnungen ohne Angabe?',
      choices: ['19 % eintragen', 'Leer lassen und auflisten', 'Aus dem Kundenland ableiten']
    }
  },
  {
    id: 's-chat',
    title: 'Inbox: hängende Aufträge erkennen',
    project: 'Minimap',
    provider: 'codex',
    place: 'chat',
    status: 'running',
    ago: 0,
    model: 'GPT-5.5 · Mittel',
    access: 'Mit Freigabe',
    branch: 'feature/inbox-alltag',
    folder: '.claude/worktrees/inbox-alltag',
    pr: 352,
    version: 0,
    history: [
      you('Woran erkennt die Inbox heute, dass ein Auftrag hängt?'),
      ...tools('Read', 'Grep', 'Read'),
      agent(
        'Gar nicht. Ein Auftrag bleibt „zugestellt“, bis eine Antwort kommt. Der Zeitpunkt der Zustellung ist gespeichert, wird aber nirgends ausgewertet.'
      ),
      you('Dann melde ihn nach 20 Minuten ohne Aktivität als hängend. Tests dazu.'),
      ...tools('Edit', 'Edit', 'Bash')
    ]
  },
  {
    id: 's-extern',
    title: 'Suchindex auf Teilstrings umstellen',
    project: 'Minimap',
    provider: 'claude',
    place: 'external',
    status: 'running',
    ago: 0,
    model: 'Opus 5.6',
    access: 'Terminal',
    branch: 'feature/suche-teilstrings',
    folder: '~/Minimap',
    version: 0,
    history: [
      you('Die Suche findet „board“ nicht in „Dashboard“. Stell den Index auf Teilstrings um und miss vorher und nachher.'),
      ...tools('Read', 'Read', 'Grep', 'Bash'),
      agent(
        'Ausgangswert mit 12.400 Dateien: **38 ms** je Anfrage, Index 21 MB.\n\nEin Trigramm-Index deckt Teilstrings ab drei Zeichen ab. Ich baue ihn neben dem alten auf und vergleiche.'
      ),
      ...tools('Edit', 'Edit', 'Write', 'Bash', 'Bash'),
      agent(
        'Der neue Index steht. Erste Messung:\n\n```\nAnfrage   38 ms → 44 ms\nIndex     21 MB → 34 MB\nTreffer   „board“ 118 → 163\n```\n\nIch prüfe noch kurze Anfragen mit einem oder zwei Zeichen.'
      ),
      ...tools('Bash', 'Read')
    ]
  },
  {
    id: 's-terminal',
    title: 'E2E-Lauf für die Tab-Leiste',
    project: 'Minimap',
    provider: 'claude',
    place: 'terminal',
    status: 'running',
    ago: 2,
    model: 'Sonnet 5.6',
    access: 'Terminal',
    branch: 'claude/workspace-tabs',
    folder: '.claude/worktrees/workspace-tabs',
    version: 0,
    history: [
      you('Führe die betroffenen E2E-Tests aus und behebe, was rot ist.'),
      ...tools('Bash', 'Read', 'Edit'),
      agent('Zwei von neun Fällen waren rot: Der Tab verlor beim Verschieben den Fokus. Behoben, der zweite Lauf ist unterwegs.'),
      ...tools('Bash')
    ],
    screen: [
      '● Bash(node tests/e2e/run.mjs --affected)',
      '  ⎿  07-tabs/verschieben   ok   4,1 s',
      '     07-tabs/fokus         ok   3,8 s',
      '     07-tabs/schliessen    …',
      '',
      '✻ Running… (1m 12s · esc to interrupt)',
      '',
      '╭──────────────────────────────────────────╮',
      '│ >                                        │',
      '╰──────────────────────────────────────────╯',
      '  ? for shortcuts'
    ]
  },
  {
    id: 's-vscode',
    title: 'Barrierefreiheit der Anmeldung',
    project: 'Kundenportal',
    provider: 'claude',
    place: 'vscode',
    status: 'free',
    ago: 18,
    model: 'Sonnet 5.6',
    access: 'VS Code',
    branch: 'a11y/login',
    folder: '~/kundenportal',
    version: 0,
    history: [
      you('Prüfe das Anmeldeformular mit Tastatur und Screenreader.'),
      ...tools('Read', 'Read'),
      agent('Drei Befunde: Die Fehlermeldung wird nicht angesagt, der Fokus springt nach dem Absenden an den Anfang, und „Passwort zeigen“ hat keinen Namen. Alle drei sind behoben.')
    ]
  },
  {
    id: 's-frei',
    title: 'Release-Notizen für 0.14',
    project: 'Minimap',
    provider: 'claude',
    place: 'chat',
    status: 'free',
    ago: 34,
    model: 'Haiku 5.5',
    access: 'Nur lesen',
    branch: 'main',
    folder: '~/Minimap',
    version: 0,
    history: [
      you('Fasse die gemergten PRs seit 0.13 für die Release-Notizen zusammen.'),
      ...tools('Bash', 'Bash'),
      agent('### Neu\n\n- Whiteboard über der App zum Präsentieren\n- Remote Control im lokalen Netz\n\n### Behoben\n\n- Der Explorer behält beim Wechsel des Worktrees seine Stelle')
    ]
  },
  {
    id: 's-zu',
    title: 'Import der Messdaten beschleunigen',
    project: 'Wetterstation',
    closedProject: true,
    provider: 'claude',
    place: 'external',
    status: 'free',
    ago: 52,
    model: 'Sonnet 5.6',
    access: 'Terminal',
    branch: 'main',
    folder: '~/wetterstation',
    version: 0,
    history: [
      you('Der Import von 2 GB CSV dauert 11 Minuten. Geht das schneller?'),
      ...tools('Read', 'Bash'),
      agent('Ja. Mit einem Stream und Paketen von 5.000 Zeilen sind es 1:50 Minuten.')
    ]
  }
]

const checks = (failed?: string, running?: string): RemotePr['checks'] =>
  (
    [
      ['Typprüfung', '2:41'],
      ['Unit-Tests', '4:05'],
      ['E2E Linux', '7:52'],
      ['Qualität', '1:36']
    ] as const
  ).map(([name, duration]) => ({
    name,
    duration: name === running ? '' : duration,
    state: name === failed ? 'failed' : name === running ? 'running' : 'passed'
  }))

const byAutopilot = (
  number: number,
  title: string,
  states: string[],
  more: Partial<RemotePr>
): RemotePr => ({
  number,
  title,
  project: 'Minimap',
  stage: 'in-development',
  draft: true,
  mine: true,
  assignee: 'Luis85',
  branch: `idea/${number}`,
  base: 'main',
  ago: 2,
  commits: 9,
  description: 'Aus dem Gespräch vom Vormittag. Die Entscheidungen stehen im Plan auf diesem Branch.',
  tickets: states.map((state, index) => ({ name: `${title}, Teil ${index + 1}`, state })),
  checks: checks(),
  files: [],
  comments: [],
  ...more
})

export const pullRequests = (): RemotePr[] => [
  byAutopilot(355, 'Suche mit Teilwörtern', ['In Prüfung', 'In Prüfung', 'In Prüfung', 'In Arbeit', 'Offen', 'Offen', 'Offen'], {
    autopilot: 'running',
    checks: checks(undefined, 'E2E Linux')
  }),
  byAutopilot(349, 'Vorlagen zwischen Projekten teilen', ['In Prüfung', 'Offen', 'Offen'], {
    autopilot: 'question',
    ago: 22,
    question: {
      subject: 'Zwei Projekte haben eine Vorlage gleichen Namens. Welche gilt?',
      choices: ['Die des Projekts', 'Nachfragen beim Teilen']
    }
  }),
  byAutopilot(357, 'Export der Kosten als CSV', ['Offen', 'Offen', 'Offen', 'Offen'], {
    autopilot: 'queued',
    stage: 'refinement',
    ago: 35,
    checks: []
  }),
  {
    number: 340,
    title: 'Teststufen: billig im Entwurf, teurer bis zum Merge',
    project: 'Minimap',
    stage: 'in-review',
    draft: false,
    mine: true,
    assignee: 'Luis85',
    branch: 'feature/teststufen',
    base: 'main',
    ago: 41,
    commits: 14,
    description:
      'Entwürfe prüfen nur, was die Änderung betrifft. Die volle Suite läuft, sobald ein PR bereit ist.\n\n- Entwurf: betroffene Specs, rund 3 min\n- Bereit: ganze Suite, rund 8 min\n\nmacOS und Windows bleiben im Nachtlauf.',
    tickets: [
      { name: 'testarchitektur/88 Stufen in der CI', state: 'In Prüfung' },
      { name: 'testarchitektur/89 Auswahl nach Änderung', state: 'In Prüfung' }
    ],
    checks: checks(),
    files: [{ path: '.github/workflows/ci.yml', added: 2, removed: 1, patch: ciPatch }],
    comments: [{ author: 'MichaelKayos', ago: 48, text: 'Die Zeiten im Entwurf stimmen bei mir, 2:50 min.', resolved: true }]
  },
  {
    number: 356,
    title: 'Konten je Projekt wählen',
    project: 'Minimap',
    stage: 'in-development',
    draft: true,
    mine: true,
    assignee: 'Luis85',
    branch: 'feature/konten-je-projekt',
    base: 'main',
    ago: 4,
    commits: 6,
    description:
      'Jedes Projekt merkt sich, mit welchem Konto neue Sessions starten. Bisher galt eine Wahl für alle Projekte.',
    tickets: [
      { name: 'mehrere-konten/21 Konto je Projekt', state: 'In Arbeit' },
      { name: 'mehrere-konten/22 Kontingent nach Ablauf', state: 'In Arbeit' },
      { name: 'mehrere-konten/23 Hinweis bei fehlendem Konto', state: 'Offen' }
    ],
    checks: checks('Unit-Tests'),
    files: [
      { path: 'src/main/quota.ts', added: 5, removed: 1, patch: cachePatch },
      { path: 'tests/unit/quota.test.ts', added: 6, removed: 0, patch: testPatch }
    ],
    comments: [
      {
        author: 'MichaelKayos',
        ago: 55,
        place: 'src/main/quota.ts:20',
        text: 'Reicht hier nicht ein Überschreiben? Das Entfernen vorher kostet einen Schreibzugriff.',
        resolved: false
      },
      { author: 'Luis85', ago: 12, text: 'Stimmt, der Test ist rot, weil die Uhr im Test nicht weiterläuft. Kommt mit dem nächsten Commit.', resolved: false }
    ]
  },
  {
    number: 352,
    title: 'Inbox: hängende Aufträge, Bündeln, Bedienung und Codex',
    project: 'Minimap',
    stage: 'in-development',
    draft: true,
    mine: true,
    assignee: 'Luis85',
    branch: 'feature/inbox-alltag',
    base: 'main',
    ago: 9,
    commits: 11,
    description: 'Die Inbox meldet hängende Aufträge und bündelt Nachrichten derselben Session.',
    tickets: [{ name: 'agent-inbox/31 Hängende Aufträge', state: 'In Arbeit' }],
    checks: checks(undefined, 'E2E Linux'),
    files: [{ path: 'src/main/inbox/stalled.ts', added: 4, removed: 0, patch: inboxPatch }],
    comments: []
  },
  {
    number: 297,
    title: 'Workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft',
    project: 'Minimap',
    stage: 'ideation',
    draft: true,
    mine: false,
    assignee: 'MichaelKayos',
    branch: 'feature/workflows-skill-agenten-api',
    base: 'main',
    blocked: 'Wartet auf #351',
    ago: 1500,
    commits: 2,
    description: 'Der Skill fragt zuerst, ob Minimap läuft, und meldet Fortschritt dann direkt.',
    tickets: [],
    checks: checks(),
    files: [],
    comments: []
  },
  {
    number: 58,
    title: 'Steuersätze je Land',
    project: 'Kundenportal',
    stage: 'in-review',
    draft: false,
    mine: false,
    assignee: 'jana-b',
    branch: 'feature/steuersaetze',
    base: 'main',
    ago: 130,
    commits: 5,
    description: 'Rechnungen bekommen den Steuersatz aus dem Land des Kunden.',
    tickets: [],
    checks: checks(),
    files: [{ path: 'app/billing/tax.ts', added: 1, removed: 1, patch: taxPatch }],
    comments: []
  }
]

/** Lastdaten (`#last`): 43 Sessions, davon zwölf, die warten, und 35 Pull Requests. */
export function manySessions(): RemoteSession[] {
  const base = sessions()
  const more = Array.from({ length: 35 }, (_unused, index): RemoteSession => {
    const source = base[index % base.length]!
    const waiting = index < 10
    const { request: _request, waitingFor: _waitingFor, ...rest } = source
    return {
      ...rest,
      id: `last-${index}`,
      title:
        index % 5 === 0
          ? `Umstellung der Abrechnungsschnittstelle auf Mehrwährungsfähigkeit einschließlich Rundungsregeln (${index + 1})`
          : `${source.title} (${index + 1})`,
      ago: index * 3,
      ...(waiting
        ? { status: 'needs-you' as const, waitingFor: 'input needed' as const }
        : { status: index % 3 ? ('running' as const) : ('free' as const) })
    }
  })
  return [...base, ...more]
}
export function manyPullRequests(): RemotePr[] {
  const base = pullRequests()
  const more = Array.from({ length: 30 }, (_unused, index): RemotePr => {
    const source = base[index % base.length]!
    return { ...source, number: 200 + index, title: `${source.title} (${index + 1})`, ago: 60 + index * 90 }
  })
  return [...base, ...more]
}
