// Die Kommandos für Diagramme ohne laufende App: types, docs, questions, check, render, story. Ein Agent ruft sie über das Bündel
// neben dem Skill `explain-system` auf, der Skill `eli5` dasselbe; sie lesen das Projekt nur und schreiben nur, was `--out` nennt.
// Die Ausgabe ist immer ein JSON-Objekt. Exit 0: gut, 1: die Diagrammdatei hat einen Fehler, 2: der Aufruf hat einen, 3 (aus dem Einstieg): unerwartet.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { DIAGRAM_FORMAT, readDiagramDocument, targetOf } from '../../src/shared/diagrams/document.ts'
import { drawPicture } from '../../src/shared/diagrams/picture.ts'
import { DIAGRAM_QUESTIONS } from '../../src/shared/diagrams/questions/index.ts'
import { sceneHints } from '../../src/shared/diagrams/scene-hints.ts'
import { storyPage } from '../../src/shared/diagrams/story-page.ts'
import { DIAGRAM_THEMES } from '../../src/shared/diagrams/theme.ts'
import { DIAGRAM_TYPES } from '../../src/shared/diagrams/types/index.ts'
import { DIAGRAM_WORDS } from '../../src/shared/diagrams/words.ts'
import { findBrowser, writePng } from './browser.mjs'
import { changedSince, checkSources } from './sources.mjs'

const USAGE = [
  'types',
  'docs <type>',
  'questions [<id>]',
  'check <file> [--root <project>]',
  'render <file> --out <picture.png|picture.svg> [--diagram <id>] [--view <id>] [--focus <id,id>] [--theme light|dark]',
  'story <file> --out <folder> [--theme light|dark]'
]

const good = (result) => ({ exitCode: 0, result })
const bad = (problem) => ({ exitCode: 1, result: { ok: false, problem } })
const misuse = (error) => ({ exitCode: 2, result: { ok: false, error, usage: USAGE } })

/** Ein ganzes Beispiel: so sieht die Datei um einen Inhalt dieses Typs herum aus. */
const exampleOf = (type) => ({
  format: DIAGRAM_FORMAT,
  title: 'Web shop',
  revision: 'abc1234',
  language: 'en',
  diagrams: { main: { type: type.id, ...type.example } },
  story: [
    { title: 'The big picture', text: 'What the reader should see here.', diagram: 'main' },
    ...(type.exampleStep
      ? [{ title: 'One thought about a detail', text: 'Why it matters.', diagram: 'main', ...type.exampleStep }]
      : [])
  ]
})

function docs(id) {
  const type = DIAGRAM_TYPES.find((each) => each.id === id)
  if (!type) return misuse(`unknown type; known: ${DIAGRAM_TYPES.map((each) => each.id).join(', ')}`)
  return good({ type: type.id, purpose: type.purpose, rules: type.rules, example: exampleOf(type) })
}

/** Die häufigen Fragen; zu einer das Rezept und eine ganze Datei, die sie beantwortet. */
function questions(id) {
  if (id === undefined)
    return good({ questions: DIAGRAM_QUESTIONS.map(({ id: each, area, question }) => ({ id: each, area, question })) })
  const found = DIAGRAM_QUESTIONS.find((each) => each.id === id)
  if (!found) return misuse(`unknown question; known: ${DIAGRAM_QUESTIONS.map((each) => each.id).join(', ')}`)
  const { question, read, show, example } = found
  const { diagram, ...step } = example
  return good({
    question,
    read,
    show,
    example: {
      format: DIAGRAM_FORMAT,
      title: question,
      revision: 'abc1234',
      language: 'en',
      diagrams: { answer: diagram },
      story: [{ ...step, diagram: 'answer' }]
    }
  })
}

async function readDocument(file) {
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch {
    return misuse('file not readable')
  }
  let value
  try {
    value = JSON.parse(text)
  } catch (error) {
    return bad({ path: '', rule: 'json', message: String(error) })
  }
  const document = readDiagramDocument(value)
  return 'reason' in document ? bad(document) : { document }
}

/**
 * Zeichnet jede Sicht einmal: Erst dabei fällt auf, wenn der Quelltext eines Mermaid-Diagramms nicht stimmt oder Text
 * nicht in seinen Kasten passt.
 */
async function drawingHints(document) {
  const { picture: words } = DIAGRAM_WORDS[document.language]
  const hints = []
  for (const [diagram, { views, draw }] of document.diagrams)
    for (const { id: view } of views) {
      const drawn = await draw(view, { words, theme: 'light' })
      if ('reason' in drawn) return { ...drawn, path: `/diagrams/${diagram}${drawn.path}` }
      if ('scene' in drawn) hints.push(...sceneHints(drawn.scene).map((hint) => ({ diagram, view, ...hint })))
    }
  return hints
}

async function check(document, root, changesOf) {
  const pictureHints = await drawingHints(document)
  if ('reason' in pictureHints) return bad(pictureHints)
  const evidence = await checkSources(document, root, changesOf)
  const diagrams = [...document.diagrams].map(([id, { views, hints, sources }]) => ({
    id,
    views: views.map((view) => view.id),
    assumptions: sources.filter(({ source }) => source === undefined).map((part) => part.id),
    hints
  }))
  // Ein veralteter Beleg ist ein Hinweis: Eine geänderte Datei macht das Diagramm nicht falsch, nur prüfenswert.
  const ok = evidence.missingSources.length === 0
  return { exitCode: ok ? 0 : 1, result: { ok, diagrams, steps: document.story.length, pictureHints, ...evidence } }
}

/** Schreibt das Bild als PNG, ohne Browser als SVG daneben. */
async function writePicture(picture, out, browser) {
  await mkdir(dirname(out), { recursive: true })
  if (extname(out).toLowerCase() === '.png') {
    if (browser && (await writePng(browser, picture, out))) return { file: out }
    const file = out.replace(/\.png$/i, '.svg')
    await writeFile(file, picture.svg)
    return { file, png: browser ? 'browser_failed' : 'no_browser' }
  }
  await writeFile(out, picture.svg)
  return { file: out }
}

async function render(document, values, theme, browser) {
  const [first = ''] = document.diagrams.keys()
  const focus = values.focus?.split(',').filter(Boolean)
  const target = targetOf(document.diagrams, { diagram: values.diagram ?? first, view: values.view, focus })
  if ('reason' in target) return bad(target)
  const { picture: words } = DIAGRAM_WORDS[document.language]
  const picture = await drawPicture(target, { words, theme, revision: document.revision })
  if ('reason' in picture) return bad(picture)
  return good({ ok: true, ...(await writePicture(picture, resolve(values.out), browser)) })
}

/** Die Belege der Teile, die ein Schritt hervorhebt; hebt er nichts hervor, die aller Teile. */
const sourcesOf = ({ diagram }, { parts }) =>
  diagram.sources.flatMap(({ id, label, source }) => (source && parts.includes(id) ? [{ label, source }] : []))

/** Die Bilder eines Schritts: ohne Überschrift für die Seite, je Farbschema eines, und eines mit Text für den Chat. */
async function drawStep(step, themes, options) {
  const pictures = {}
  for (const theme of themes) {
    const picture = await drawPicture(step, { ...options, theme, bare: true })
    if ('reason' in picture) return picture
    pictures[theme] = picture
  }
  const [theme = 'light'] = themes
  const told = await drawPicture(step, { ...options, theme, title: step.title, text: step.text })
  return 'reason' in told ? told : { pictures, told }
}

async function story(document, out, wanted, browser) {
  if (!document.story.length) return bad({ path: '/story', rule: 'required' })
  const words = DIAGRAM_WORDS[document.language]
  // Ohne Wahl trägt die Seite beide Farbschemata, das System des Lesers wählt; die Bilder für den Chat sind hell.
  const themes = wanted ? [wanted] : DIAGRAM_THEMES
  const steps = []
  for (const [index, step] of document.story.entries()) {
    const drawn = await drawStep(step, themes, { words: words.picture, revision: document.revision })
    if ('reason' in drawn) return bad({ ...drawn, path: `/story/${index}` })
    steps.push({ step, ...drawn })
  }
  await mkdir(out, { recursive: true })
  const page = join(out, 'index.html')
  const { title, language } = document
  const shown = steps.map(({ step, pictures, told }) => ({
    title: step.title,
    text: step.text,
    pictures,
    sources: sourcesOf(step, told)
  }))
  await writeFile(page, storyPage({ title, language, steps: shown }, words.story, wanted))
  const written = []
  // Drei Browser zugleich: schneller als nacheinander, ohne den Rechner zu füllen.
  for (let at = 0; at < steps.length; at += 3)
    written.push(
      ...(await Promise.all(
        steps.slice(at, at + 3).map(async ({ step, told }, index) => {
          const name = `step-${String(at + index + 1).padStart(2, '0')}.png`
          return { title: step.title, text: step.text, ...(await writePicture(told, join(out, name), browser)) }
        })
      ))
    )
  return good({ ok: true, page, steps: written })
}

const OPTIONS = /** @type {const} */ ({
  root: { type: 'string' },
  out: { type: 'string' },
  diagram: { type: 'string' },
  view: { type: 'string' },
  focus: { type: 'string' },
  theme: { type: 'string' }
})

/** Der gelesene Aufruf oder, was an ihm falsch ist. */
function readArgs(argv) {
  try {
    return parseArgs({ args: argv, options: OPTIONS, allowPositionals: true })
  } catch (error) {
    return String(error)
  }
}

/** Die Kommandos, die eine Diagrammdatei lesen: prüfen, ein Bild, die Story. */
async function withFile(command, subject, values, { browser, changesOf }) {
  const theme = DIAGRAM_THEMES.find((each) => each === values.theme)
  if (values.theme !== undefined && !theme) return misuse('theme is light or dark')
  if (!subject) return misuse('file missing')
  const out = String(values.out ?? '')
  if (command !== 'check' && !out) return misuse('--out missing')
  const read = await readDocument(subject)
  if (!('document' in read)) return read
  if (command === 'check') return check(read.document, resolve(String(values.root ?? '.')), changesOf)
  if (command === 'render') return render(read.document, { ...values, out }, theme ?? 'light', browser)
  return story(read.document, resolve(out), theme, browser)
}

/** Führt ein Kommando aus; `argv` ohne `node` und Skript, `browser` macht die PNGs, `changesOf` nennt geänderte Dateien. */
export async function runDiagrams(argv, browser = findBrowser(), changesOf = changedSince) {
  const parsed = readArgs(argv)
  if (typeof parsed === 'string') return misuse(parsed)
  const { values, positionals } = parsed
  const [command, subject] = positionals
  if (command === 'types') return good({ types: DIAGRAM_TYPES.map(({ id, purpose }) => ({ id, purpose })) })
  if (command === 'docs') return docs(subject)
  if (command === 'questions') return questions(subject)
  if (command === 'check' || command === 'render' || command === 'story')
    return withFile(command, subject, values, { browser, changesOf })
  return misuse('unknown command')
}
