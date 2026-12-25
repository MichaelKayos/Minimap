/** Zustände, Randfälle und Beispielzeichnungen des Clickdummys. */
import { entryPath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import type { ClickdummyData, EdgeCase } from '@clickdummy/kit'
import { INKS, newId, type Board, type Note, type Stroke } from './board'
import { pageKey, type SavedBoard } from './seite'

/** Beschriftung im Panel; der erste gilt ohne Hash. */
export const states: Record<string, string> = {
  app: 'App ohne Whiteboard',
  'ueber-app': 'Über der App gezeichnet',
  laser: 'Laserpointer über der App',
  'seite-geladen': 'Gespeichertes Whiteboard einer Seite',
  leer: 'Leeres Whiteboard',
  skizze: 'Whiteboard mit Skizze',
  speichern: 'Whiteboard speichern',
  verlassen: 'Schließen mit ungespeicherter Skizze',
  oeffnen: 'Whiteboard öffnen',
  speicherort: 'Speicherort in den Einstellungen'
}

export const data: ClickdummyData = ({ answer, emit }) => {
  answer(contract.whiteboards.save, () => ({
    path: entryPath('Whiteboards/Whiteboard.canvas'),
    name: 'Whiteboard',
    version: 'clickdummy'
  }))
  let revision = 0
  answer(contract.environmentFile.watch, () => {
    const fields = { name: 'Minimap', docs: { glossary: 'GLOSSARY.md' }, backlog: '.scratch', setup: ['npm install'] }
    // Nach dem Anmelden, wie der Hauptprozess.
    queueMicrotask(() =>
      emit(contract.environmentFile.state, {
        revision: ++revision,
        state: { state: 'valid', fields, invalid: [], version: 'clickdummy' }
      })
    )
  })
}

export const edgeCases: Record<string, EdgeCase> = {
  startseite: {
    label: 'Fenster der Startseite',
    data: ({ answer }) => answer(contract.app.environment, () => null)
  },
  'nichts-gespeichert': { label: 'Noch nichts gespeichert' }
}

export const hint =
  'Zwei Knöpfe in der Titelzeile, links neben der Lupe. Mit dem Laserpointer bleibt die App bedienbar; wer die Seite ' +
  'wechselt, sieht deren Whiteboard. Mit Stift oder Pfeil legt ein Doppelklick eine Notiz an, ein Doppelklick ' +
  'auf eine Notiz ändert sie, Ziehen verschiebt sie. L, P, A wählen das Werkzeug, Strg+Z nimmt zurück, Strg+S ' +
  'speichert, Esc schließt.'

const stroke = (tool: Stroke['tool'], color: string, points: number[]): Stroke => ({ id: newId(), tool, color, points })
const note = (x: number, y: number, text: string): Note => ({ id: newId(), x, y, text })

/** Eine Ellipse als Freihandstrich. */
const ring = (cx: number, cy: number, rx: number, ry: number): number[] =>
  Array.from({ length: 41 }, (_, i) => [
    cx + rx * Math.cos(i / 6.2) + i / 8,
    cy + ry * Math.sin(i / 6.2) - i / 10
  ]).flat()

export const overAppBoard = (): Board => ({
  strokes: [
    stroke('pen', INKS[3], ring(885, 256, 118, 44)),
    stroke('arrow', INKS[2], [690, 455, 800, 310])
  ],
  notes: [note(500, 460, 'Hier zuerst weitermachen')]
})

export const sketchBoard = (): Board => ({
  strokes: [
    stroke('pen', INKS[1], ring(240, 230, 140, 90)),
    stroke('pen', INKS[1], ring(620, 230, 140, 90)),
    stroke('arrow', INKS[0], [395, 230, 465, 230]),
    stroke('arrow', INKS[2], [620, 330, 540, 405])
  ],
  notes: [
    note(140, 170, 'Idee'),
    note(520, 170, 'Clickdummy'),
    note(400, 415, 'Offen: Wer nimmt den Entwurf ab?')
  ]
})

/** Last: viele Striche und Notizen, eine davon sehr lang. */
export const crowdedBoard = (): Board => ({
  strokes: Array.from({ length: 60 }, (_, i) =>
    stroke(
      i % 3 === 0 ? 'arrow' : 'pen',
      INKS[i % 4] ?? INKS[0],
      i % 3 === 0
        ? [40 + (i % 10) * 120, 60 + Math.floor(i / 10) * 115, 130 + (i % 10) * 120, 120 + Math.floor(i / 10) * 115]
        : ring(90 + (i % 10) * 120, 90 + Math.floor(i / 10) * 115, 48, 34)
    )
  ),
  notes: Array.from({ length: 24 }, (_, i) =>
    note(
      30 + (i % 6) * 205,
      30 + Math.floor(i / 6) * 180,
      i === 7 ? 'Eine sehr lange Notiz, die jemand beim Reden mitgeschrieben hat. '.repeat(5) : `Punkt ${i + 1}`
    )
  )
})

/** Was im Ordner schon liegt: das Whiteboard der Seite „Archiv“ und zwei leere; mit Last viele. */
export function savedBoards(many: boolean): SavedBoard[] {
  const file = (name: string, board: Board, page?: SavedBoard['page']): SavedBoard => ({
    path: `Whiteboards/${name}.canvas`,
    name,
    board,
    page
  })
  const view = { kind: 'archive' } as const
  const archive = { key: pageKey({ view }), title: 'Archiv', view }
  const more = Array.from({ length: many ? 40 : 0 }, (_, i) =>
    file(i === 3 ? 'Ein sehr langer Name für ein Whiteboard aus der Runde mit allen Teams' : `Runde ${i + 1}`, sketchBoard())
  )
  return [
    file('Archiv', { strokes: [stroke('arrow', INKS[2], [760, 420, 620, 300])], notes: [note(770, 400, 'Vor dem Release aufräumen')] }, archive),
    file('Architektur', sketchBoard()),
    file('Retro Dezember', overAppBoard()),
    ...more
  ]
}
