import { mkdir, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const projectName = 'Nordlicht'
export const sessionTitles = {
  review: 'Navigation abstimmen',
  active: 'Dateiliste überarbeiten',
  finished: 'Startseite entwerfen',
  archived: 'Erstes Konzept skizzieren'
}
export const lastReply =
  'Die Startseite ist fertig. Zuletzt geöffnete Projekte stehen jetzt direkt im Überblick.'
/** Eine Zwischenantwort mit Markdown in der beendeten Session. */
export const markdownReply = [
  '## Plan für die Startseite',
  '',
  '- Zuletzt geöffnete Projekte',
  '- Angeheftete Projekte',
  '',
  '```ts',
  'export const recent = []',
  'export const pinned = []',
  '```',
  '',
  '```',
  'npm start',
  '```',
  '',
  'Mehr dazu in der [Doku](https://example.invalid/startseite).'
].join('\n')
export const liveFilename = 'Live-Notiz.md'

const firstMessageAt = Date.UTC(2026, 10, 18, 13, 20)
const sessions = [
  {
    title: sessionTitles.review,
    prompt: 'Prüfe, wie wir die zuletzt geöffneten Projekte gruppieren können.',
    reply: 'Die Gruppierung steht. Sollen angeheftete Projekte zuerst erscheinen?',
    status: 'waiting'
  },
  {
    title: sessionTitles.active,
    prompt: 'Überarbeite die Dateiliste und prüfe die Tastaturnavigation.',
    reply: 'Ich prüfe gerade, ob sich Unterordner auch mit der Tastatur öffnen lassen.',
    status: 'busy'
  },
  {
    title: sessionTitles.finished,
    prompt: 'Entwirf eine Startseite mit den **zuletzt geöffneten** Projekten.',
    between: markdownReply,
    reply: lastReply
  },
  {
    title: sessionTitles.archived,
    prompt: 'Skizziere das erste Konzept für Nordlicht.',
    reply: 'Die Skizze hält die Ansichten für Startseite und Projektübersicht fest.',
    archived: true
  }
]

// Canvas im Obsidian-Layout: Tabs, ein Knoten und eine Kante je Zeile.
export const canvasPlan = `{
\t"nodes":[
\t\t{"id":"n1","type":"text","text":"Eins","x":0,"y":0,"width":200,"height":80},
\t\t{"id":"n2","type":"text","text":"Zwei","x":400,"y":0,"width":200,"height":80},
\t\t{"id":"n3","type":"text","text":"Drei","x":200,"y":400,"width":200,"height":80}
\t],
\t"edges":[]
}`

const writeJson = (path, data) => writeFile(path, JSON.stringify(data))

export async function seedFixtures(root) {
  const cwd = join(root, projectName)
  const profile = join(root, 'profile')
  // Claude Code legt je Projekt einen Ordner mit dem bereinigten Pfad an.
  const transcripts = join(root, 'claude', 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'))
  const archive = join(root, 'desktop-sessions', 'demo-account', 'demo-project')

  await Promise.all([
    mkdir(join(cwd, 'docs'), { recursive: true }),
    mkdir(join(cwd, 'src'), { recursive: true }),
    mkdir(profile),
    mkdir(transcripts, { recursive: true }),
    mkdir(archive, { recursive: true })
  ])
  await Promise.all([
    writeFile(join(cwd, 'README.md'), '# Nordlicht\n\nBeispielprojekt für Minimap.\n'),
    writeFile(join(cwd, 'docs', 'Konzept.md'), '# Konzept\n\nEntwurf für die Startseite.\n'),
    writeFile(join(cwd, 'src', 'navigation.ts'), 'export const views = ["Start", "Projekt"]\n'),
    writeFile(join(cwd, 'plan.canvas'), canvasPlan),
    writeJson(join(profile, 'environments.json'), [{ path: cwd, openedAt: firstMessageAt }]),
    // Der Dialog „Projekt einrichten“ geht hier nicht von selbst auf; die Fälle dazu schalten es ein.
    writeJson(join(profile, 'settings.json'), { setupAutoOffer: false })
  ])

  const agents = []
  for (const [index, { title, prompt, between, reply, status, archived }] of sessions.entries()) {
    const sessionId = `00000000-0000-4000-8000-00000000000${index + 1}`
    const startedAt = firstMessageAt + index * 60_000
    const origin = { sessionId, cwd, timestamp: new Date(startedAt).toISOString() }
    const answer = (text) => ({
      ...origin,
      type: 'assistant',
      message: { role: 'assistant', model: 'claude-sonnet-5-5', content: [{ type: 'text', text }] }
    })
    const lines = [
      { ...origin, type: 'user', message: { role: 'user', content: prompt } },
      ...(between ? [answer(between)] : []),
      answer(reply),
      { type: 'custom-title', sessionId, customTitle: title }
    ]
    const file = join(transcripts, `${sessionId}.jsonl`)
    await writeFile(file, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
    await utimes(file, new Date(startedAt), new Date(startedAt))
    if (status) agents.push({ sessionId, kind: 'interactive', status, cwd, startedAt })
    if (archived) {
      await writeJson(join(archive, 'local_demo.json'), { cliSessionId: sessionId, isArchived: true })
    }
  }
  await writeJson(join(root, 'agents.json'), agents)
  // Der erste Fall prüft die Seite „claude fehlt“ und entfernt die Datei (tests/fakes/platform.ts).
  await writeFile(join(root, 'claude-fehlt'), '')
}
