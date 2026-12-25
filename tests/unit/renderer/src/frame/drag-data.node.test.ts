import { beforeEach, describe, expect, it } from 'vitest'
import {
  createDragMarks,
  isEdgeDrag,
  isFileDrag,
  shellTakesDrop,
  terminalTakesDrop
} from '@src/renderer/src/frame/drag-data'
import { sid } from '@tests/fakes/session-id'

let {
  droppedEntry,
  droppedMention,
  droppedPath,
  droppedTarget,
  forget,
  startFileDrag,
  startNewDrag,
  startPaneDrag,
  startSessionDrag,
  startShellDrag
} = createDragMarks()

// Jeder Fall beginnt mit eigenen Marken, wie ein frisches Fenster.
beforeEach(() => {
  ;({
    droppedEntry,
    droppedMention,
    droppedPath,
    droppedTarget,
    forget,
    startFileDrag,
    startNewDrag,
    startPaneDrag,
    startSessionDrag,
    startShellDrag
  } = createDragMarks())
})

/** So viel von `DataTransfer`, wie ein Zug aus dem Baum braucht. */
function transfer(initial: Record<string, string> = {}): DataTransfer {
  const data = new Map(Object.entries(initial))
  return {
    get types() {
      return [...data.keys()]
    },
    getData: (type: string) => data.get(type) ?? '',
    setData: (type: string, value: string) => void data.set(type, value)
  } as unknown as DataTransfer
}

const asObject = (data: DataTransfer): Record<string, string> =>
  Object.fromEntries(data.types.map((type) => [type, data.getData(type)]))

describe('Datei aus dem Baum ziehen', () => {
  it('gibt beim Loslassen die Erwähnung der gezogenen Datei zurück', () => {
    const data = transfer()
    startFileDrag(data, '@docs/Konzept.md', 'docs/Konzept.md')
    expect(isFileDrag(data)).toBe(true)
    expect(droppedMention(data)).toBe('@docs/Konzept.md')
  })

  it('gibt beim Loslassen auch den Pfad der gezogenen Datei zurück', () => {
    const data = transfer()
    startFileDrag(data, '@"docs/Mein Konzept.md"', 'docs/Mein Konzept.md')
    expect(droppedPath(data)).toBe('docs/Mein Konzept.md')
    expect(droppedPath(transfer({ 'text/plain': 'x' }))).toBeUndefined()
    expect(droppedPath(null)).toBeUndefined()
  })

  // Andere Programme dürfen beim Loslassen darauf nichts einfügen, etwa in ein
  // Textfeld.
  it('legt den Pfad nicht in den gezogenen Daten ab', () => {
    const data = transfer()
    startFileDrag(data, '@geheim.txt', 'geheim.txt')
    expect(data.types).not.toContain('text/plain')
    expect(JSON.stringify(asObject(data))).not.toContain('geheim')
  })

  it('erkennt Fremdes nicht als Zug aus dem Baum', () => {
    for (const data of [
      transfer({ 'text/plain': 'rm -rf x\n' }),
      transfer({ Files: '' }),
      transfer({ 'text/uri-list': 'file:///etc/passwd' })
    ]) {
      expect(isFileDrag(data)).toBe(false)
      expect(droppedMention(data)).toBeUndefined()
    }
    expect(isFileDrag(null)).toBe(false)
    expect(droppedMention(null)).toBeUndefined()
  })

  // Eine Webseite oder ein anderes Fenster der App kann denselben Typ benutzen.
  it('glaubt nicht allein dem Typ der Daten', () => {
    const own = transfer()
    startFileDrag(own, '@README.md', 'README.md')
    const [type] = own.types
    for (const value of ['', 'README.md', '@README.md', 'ende\r']) {
      expect(droppedMention(transfer({ [type!]: value }))).toBeUndefined()
    }
  })

  // Scrollt die gezogene Zeile aus dem Baum, meldet der Browser kein Ende.
  it('kennt nur den neuesten Zug', () => {
    const first = transfer()
    const second = transfer()
    startFileDrag(first, '@eins.txt', 'eins.txt')
    startFileDrag(second, '@zwei.txt', 'zwei.txt')
    expect(droppedMention(first)).toBeUndefined()
    expect(droppedMention(second)).toBe('@zwei.txt')
  })
})

describe('Session aus dem Popup ziehen', () => {
  it('gibt beim Loslassen die Session zurück und gilt als Zug an den Rand, nicht fürs Terminal', () => {
    const data = transfer()
    startSessionDrag(data, sid('abc'))
    expect(isEdgeDrag(data)).toBe(true)
    expect(isFileDrag(data)).toBe(false)
    expect(droppedTarget(data)).toEqual({ sessionId: 'abc' })
    expect(droppedPath(data)).toBeUndefined()
  })

  it('gibt bei einer Datei den Pfad zurück', () => {
    const data = transfer()
    startFileDrag(data, '@a.md', 'a.md')
    expect(isEdgeDrag(data)).toBe(true)
    expect(droppedTarget(data)).toEqual({ path: 'a.md' })
  })

  it('nimmt keine Session von außen an, auch mit gleichem Typ', () => {
    const fake = transfer({ 'application/x-minimap-session': 'erfunden' })
    expect(isEdgeDrag(fake)).toBe(true)
    expect(droppedTarget(fake)).toBeUndefined()
    expect(droppedTarget(null)).toBeUndefined()
  })
})

describe('Was das Terminal annehmen darf', () => {
  const running = { fullscreen: true, attachState: 'running', windowsDrops: true }
  const own = () => {
    const data = transfer()
    startFileDrag(data, '@a.md', 'a.md')
    return data
  }

  it('nimmt eine Datei aus dem Baum nur im Vollbild und bei laufendem attach an', () => {
    expect(terminalTakesDrop(running, own())).toBe(true)
    expect(terminalTakesDrop({ ...running, fullscreen: false }, own())).toBe(false)
  })

  it('nimmt nach gescheitertem oder beendetem attach nichts an', () => {
    for (const attachState of ['starting', 'ended', 'failed']) {
      expect(terminalTakesDrop({ ...running, attachState }, own())).toBe(false)
      expect(terminalTakesDrop({ ...running, attachState }, transfer({ Files: '' }))).toBe(false)
    }
  })

  it('nimmt Dateien aus dem Explorer nur an, wo Pfade eingefügt werden (Windows)', () => {
    expect(terminalTakesDrop(running, transfer({ Files: '' }))).toBe(true)
    expect(terminalTakesDrop({ ...running, windowsDrops: false }, transfer({ Files: '' }))).toBe(false)
  })

  it('nimmt Fremdes und nichts nicht an', () => {
    expect(terminalTakesDrop(running, transfer({ 'text/plain': 'x' }))).toBe(false)
    expect(terminalTakesDrop(running, null)).toBe(false)
  })
})

describe('Feld an der Kopfzeile ziehen (app-rahmen/40)', () => {
  it('gibt beim Loslassen das Feld zurück und gilt als Zug an den Rand, nicht fürs Terminal', () => {
    const data = transfer()
    startPaneDrag(data, 'p3')
    expect(isEdgeDrag(data)).toBe(true)
    expect(isFileDrag(data)).toBe(false)
    expect(droppedTarget(data)).toEqual({ pane: 'p3' })
    expect(droppedPath(data)).toBeUndefined()
    expect(droppedMention(data)).toBeUndefined()
  })

  it('nimmt kein Feld von außen an, auch mit gleichem Typ, und keinen älteren Zug', () => {
    expect(droppedTarget(transfer({ 'application/x-minimap-pane': 'erfunden' }))).toBeUndefined()
    const stale = transfer()
    startPaneDrag(stale, 'p1')
    startPaneDrag(transfer(), 'p2')
    expect(droppedTarget(stale)).toBeUndefined()
  })
})

describe('„Neue Session“ und „Neues Terminal“ aus dem Popup ziehen (terminal/56)', () => {
  it.each(['session', 'shell'] as const)('gibt beim Loslassen „%s“ als Neues zurück, nur an den Rand', (what) => {
    const data = transfer()
    startNewDrag(data, what)
    expect(isEdgeDrag(data)).toBe(true)
    expect(isFileDrag(data)).toBe(false)
    expect(droppedTarget(data)).toEqual({ fresh: what })
    expect(droppedMention(data)).toBeUndefined()
  })

  it('nimmt nichts Neues von außen an, auch mit gleichem Typ, und keinen älteren Zug', () => {
    expect(droppedTarget(transfer({ 'application/x-minimap-new': 'erfunden' }))).toBeUndefined()
    const stale = transfer()
    startNewDrag(stale, 'session')
    startNewDrag(transfer(), 'shell')
    expect(droppedTarget(stale)).toBeUndefined()
  })
})

describe('Ziehen auf eine Shell (terminal/61)', () => {
  it('gibt beim Loslassen den Eintrag aus dem Baum zurück, Datei wie Ordner', () => {
    const file = transfer()
    startFileDrag(file, '@"docs/Mein Konzept.md"', 'docs/Mein Konzept.md')
    expect(droppedEntry(file)).toBe('docs/Mein Konzept.md')
    const folder = transfer()
    startFileDrag(folder, '@docs', 'docs', 'folder')
    expect(droppedEntry(folder)).toBe('docs')
  })

  it('gibt nichts für einen nachgemachten oder älteren Zug', () => {
    expect(droppedEntry(transfer({ 'application/x-minimap-file': 'erfunden' }))).toBeUndefined()
    expect(droppedEntry(transfer({ 'text/plain': '/etc/hosts' }))).toBeUndefined()
    expect(droppedEntry(null)).toBeUndefined()
    const stale = transfer()
    startFileDrag(stale, '@a', 'a')
    startFileDrag(transfer(), '@b', 'b')
    expect(droppedEntry(stale)).toBeUndefined()
  })

  it('nimmt in einer offenen Shell Einträge aus dem Baum und Dateien von außen an, auf jedem System', () => {
    const own = transfer()
    startFileDrag(own, '@docs', 'docs', 'folder')
    expect(shellTakesDrop({ open: true }, own)).toBe(true)
    expect(shellTakesDrop({ open: true }, transfer({ Files: '' }))).toBe(true)
  })

  it('nimmt in einer Shell, die nicht offen ist, nichts an', () => {
    const own = transfer()
    startFileDrag(own, '@a', 'a')
    expect(shellTakesDrop({ open: false }, own)).toBe(false)
    expect(shellTakesDrop({ open: false }, transfer({ Files: '' }))).toBe(false)
  })

  it('nimmt Fremdes, Sessions, Felder und nichts nicht an', () => {
    expect(shellTakesDrop({ open: true }, transfer({ 'text/plain': 'echo fremd\r' }))).toBe(false)
    const session = transfer()
    startSessionDrag(session, sid('abc'))
    expect(shellTakesDrop({ open: true }, session)).toBe(false)
    const pane = transfer()
    startPaneDrag(pane, 'p1')
    expect(shellTakesDrop({ open: true }, pane)).toBe(false)
    expect(shellTakesDrop({ open: true }, null)).toBe(false)
  })
})

describe('Lebensdauer der Marken (oberflaechen-architektur/07)', () => {
  it('ein neuer Zug ersetzt nur die Marke derselben Art', () => {
    const shell = transfer()
    startShellDrag(shell, 't1')
    const file = transfer()
    startFileDrag(file, '@a', 'a')
    startSessionDrag(transfer(), sid('abc'))
    expect(droppedTarget(shell)).toEqual({ shellId: 't1' })
    expect(droppedTarget(file)).toEqual({ path: 'a' })
    startShellDrag(transfer(), 't2')
    expect(droppedTarget(shell)).toBeUndefined()
  })

  it('vergisst auf Wunsch die Züge jeder Art', () => {
    const drags = [transfer(), transfer(), transfer(), transfer(), transfer()] as const
    startFileDrag(drags[0], '@a', 'a')
    startSessionDrag(drags[1], sid('abc'))
    startShellDrag(drags[2], 't1')
    startPaneDrag(drags[3], 'p1')
    startNewDrag(drags[4], 'shell')
    expect(drags.map(droppedTarget)).not.toContain(undefined)
    forget()
    expect(drags.map(droppedTarget)).toEqual(drags.map(() => undefined))
  })

  it('kennt keinen Zug aus anderen Marken', () => {
    const data = transfer()
    createDragMarks().startFileDrag(data, '@a', 'a')
    expect(isFileDrag(data)).toBe(true)
    expect(droppedMention(data)).toBeUndefined()
  })
})
