// Eingriffe des Gerüsts im Nachtlauf (testarchitektur/96): Ein wiederholter Start der App macht keinen Fall rot und bliebe
// sonst nur als Warnung am Job stehen. „Nachtlauf melden“ (scripts/nachtlauf/melden.mjs) liest sie darum aus den Urteilen
// der E2E-Teile und des Flake-Laufs: Jeder steht im Bericht; derselbe Eingriff mehrfach unter einem System wird wie ein
// wackelnder Fall ein Issue.
import * as v from 'valibot'
import { caseKey, messageSignature, stageOf, systemOf } from './nachtlauf.mjs'

/** Ab so vielen gleichen Eingriffen je Lauf und System entsteht ein Issue, wie bei der Quarantäne ab zwei Fehlern. */
const INTERVENTION_MIN = 2

/**
 * @typedef {{ system: string, detail: string, kind: string, message: string, during: string }} Intervention
 * `detail`: Stufe oder Durchgang; `kind`: die Meldung ohne ihren wechselnden Teil (nach dem Doppelpunkt, Zahlen), an ihr
 * erkennt man denselben Eingriff; `during`: der Fall, bei dem er geschah, sonst leer.
 */

const Interventions = v.object({ interventions: v.array(v.string()) })

/**
 * Eine Zeile von `reportIntervention` (tests/e2e/support/interventions.mjs).
 * @param {string} line
 */
function readLine(line) {
  const [, message = line, during = ''] = /^(.*?) \(bei: (.*)\)$/.exec(line) ?? []
  return { kind: messageSignature(message.split(': ', 1)[0] ?? ''), message, during }
}

/**
 * Stufe oder Durchgang aus dem Namen eines Urteils: `fake-3-verdict.json` der E2E, `fake-3-eingriffe.json` des Flake-Laufs.
 * @param {string} name
 */
function detailOf(name) {
  const repeat = /^([a-z]+)-(\d+)-eingriffe\.json$/.exec(name)
  if (repeat) return `Stufe ${repeat[1]}, Durchgang ${repeat[2]}`
  return name.endsWith('-verdict.json') && stageOf(name) ? `Stufe ${stageOf(name)}` : undefined
}

/**
 * Alle Eingriffe aus den Berichten eines Laufs (wie `findingsFromReports`); Urteile ohne das Feld haben keine.
 * @param {readonly { path: string, data: unknown }[]} reports
 * @returns {Intervention[]}
 */
export function interventionsFromReports(reports) {
  return reports.flatMap(({ path, data }) => {
    const parts = path.split('/')
    const detail = detailOf(parts.at(-1) ?? '')
    const parsed = v.safeParse(Interventions, data)
    if (!detail || !parsed.success) return []
    const system = systemOf(parts[0] ?? '')
    return parsed.output.interventions.map((line) => ({ system, detail, ...readLine(line) }))
  })
}

/**
 * Die Eingriffe, die sich in diesem Lauf unter einem System häufen, als Fälle für `planIssues`. Der Schlüssel kommt aus der
 * Art des Eingriffs, nicht aus dem Fall: Ein hängender Start trifft jedes Mal einen anderen.
 * @param {readonly Intervention[]} interventions
 * @param {string} workflow
 * @returns {import('./nachtlauf.mjs').Finding[]}
 */
export function findingsFromInterventions(interventions, workflow) {
  /** @type {Map<string, Intervention[]>} */
  const groups = new Map()
  for (const one of interventions) {
    const id = `${one.system}\n${one.kind}`
    groups.set(id, [...(groups.get(id) ?? []), one])
  }
  return [...groups.values()].flatMap((group) => {
    const [first] = group
    if (!first || group.length < INTERVENTION_MIN) return []
    return [
      {
        key: caseKey('nachtlauf-eingriff', first.kind),
        label: first.kind,
        short: first.kind,
        workflow,
        system: first.system,
        detail: `${group.length} Eingriffe des Gerüsts`,
        message: `bei ${[...new Set(group.map(({ during }) => during || 'keinem Fall'))].join('; ')}`,
        intervention: true
      }
    ]
  })
}

/**
 * Der Bericht für die Zusammenfassung des Workflows: je Eingriff eine Zeile mit System und Fall; ohne Eingriff leer.
 * @param {readonly Intervention[]} interventions
 */
export function interventionMarkdown(interventions) {
  if (!interventions.length) return ''
  return [
    '## Eingriffe des Gerüsts',
    '',
    ...interventions.map(
      ({ system, detail, message, during }) =>
        `- ${[system, detail].filter(Boolean).join(', ')}: ${message}${during ? ` (bei: ${during})` : ''}`
    ),
    ''
  ].join('\n')
}
