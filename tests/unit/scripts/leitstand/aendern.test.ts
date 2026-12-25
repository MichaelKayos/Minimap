// Die Befehle, die lauf.json ändern: was in der Datei steht, was sie dazu sagen und was sie nicht anfassen.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { leitstand } from '@scripts/leitstand/befehle.ts'
import { NOW, tempFolder, workshop } from './leitstand.testutil.ts'

const now = '2026-01-05T12:00:00Z'
const RUN = {
  eigenes: { bleibt: [1] },
  title: 'Kasse',
  questions: [{ id: 'dauer', notiz: 'bleibt', text: 'Wie lange?' }, { text: 'Welcher Drucker?' }],
  strands: [{ id: 'bau', title: 'Bau', milestones: [{ title: 'Eins', total: 4, built: 1 }] }],
  recent: ['a', 'b', 'c', 'd', 'e', 'f']
}

interface Case {
  args: string[]
  says: string
  leaves: object
}
const cases: Case[] = [
  {
    args: ['vorhaben', '--ziel', 'Läuft ohne Netz.', '--seite', 'https://x.y/z'],
    says: 'Vorhaben geändert: Ziel, Adresse der Seite.',
    leaves: { goal: 'Läuft ohne Netz.', page: 'https://x.y/z' }
  },
  {
    args: ['kurz', '--schlagzeile', 'Fast fertig.', '--wo', 'Eins steht.', '--wo', 'Zwei, drei auch.', '--hakt', ''],
    says: 'Kurzfassung geändert: Schlagzeile, wo wir stehen, wo es hakt.',
    leaves: {
      summary: { updated: now, headline: 'Fast fertig.', where: ['Eins steht.', 'Zwei, drei auch.'], stuck: [] }
    }
  },
  {
    args: ['frage', 'dauer', '--empfehlung', '30 Tage', '--haelt-auf', 'zwei Tickets'],
    says: 'Frage „dauer“ geändert: Empfehlung, Hält auf.',
    leaves: {
      questions: [
        { id: 'dauer', notiz: 'bleibt', text: 'Wie lange?', recommendation: '30 Tage', blocks: 'zwei Tickets' },
        { text: 'Welcher Drucker?' }
      ]
    }
  },
  {
    args: ['frage', 'Welcher Drucker?', '--antwort', 'Der alte', '--zuerst'],
    says: 'Frage „welcher-drucker-“ geändert: Antwort, steht jetzt vorn.',
    leaves: { questions: [{ text: 'Welcher Drucker?', answer: 'Der alte' }, { id: 'dauer' }] }
  },
  {
    args: ['frage', 'Bon Papier', '--text', 'Welches Papier?', '--kurz', 'Papier', '--warum', 'Es klemmt.'],
    says: 'Frage „bon-papier“ angelegt: Text, Kurzform, Warum.',
    leaves: { questions: [{}, {}, { id: 'bon-papier', text: 'Welches Papier?', short: 'Papier', why: 'Es klemmt.' }] }
  },
  {
    args: ['frage', 'dauer', '--entfernen'],
    says: 'Frage „dauer“ entfernt.',
    leaves: { questions: [{ text: 'Welcher Drucker?' }] }
  },
  {
    args: ['strang', 'lager', '--titel', 'Lager', '--nutzen', 'Nichts fehlt.'],
    says: 'Strang „lager“ angelegt: Titel, Nutzen.',
    leaves: { strands: [{ id: 'bau' }, { id: 'lager', title: 'Lager', benefit: 'Nichts fehlt.' }] }
  },
  {
    args: ['strang', 'bau', '--stand', 'origin/s', '--tickets', 'k/1', '--metriken', '{"next":"zwei, sobald frei"}'],
    says: 'Strang „bau“ geändert: eigener Stand-Branch, Tickets, Metriken.',
    leaves: { strands: [{ stand: 'origin/s', tickets: ['k/1'], metrics: { next: 'zwei, sobald frei' } }] }
  },
  {
    args: ['vorhaben', '--tempo', 'abschliessen'],
    says: 'Vorhaben geändert: Tempo.',
    leaves: { pace: 'abschliessen' }
  },
  {
    args: ['meilenstein', 'bau/1', '--titel', 'Erstens', '--gebaut', '4', '--tickets', 'k/1,k/2', '--tickets', 'k/3'],
    says: 'Meilenstein „bau/1“ geändert: Titel, gebaut 1 → 4, Tickets.',
    leaves: { strands: [{ milestones: [{ title: 'Erstens', total: 4, built: 4, tickets: ['k/1', 'k/2', 'k/3'] }] }] }
  },
  {
    args: ['meilenstein', 'bau/2', '--titel', 'Zwei', '--gesamt', '9'],
    says: 'Meilenstein „bau/2“ angelegt: Titel, gesamt leer → 9.',
    leaves: { strands: [{ milestones: [{ title: 'Eins' }, { title: 'Zwei', total: 9 }] }] }
  },
  {
    args: ['fachbereich', 'review', '--titel', 'Review', '--branch', 'origin/r', '--datei', 'r.json'],
    says: 'Fachbereich „review“ angelegt: Titel, Branch, Laufdatei.',
    leaves: { departments: [{ id: 'review', title: 'Review', branch: 'origin/r', file: 'r.json' }] }
  },
  {
    args: ['fachbereich', 'bau', '--zustand', 'arbeitet', '--tut', 'baut'],
    says: 'Fachbereich „bau“ angelegt: Zustand, was er tut.',
    leaves: { departments: [{ id: 'bau', state: 'arbeitet', doing: 'baut', updated: now }] }
  },
  {
    args: ['paket', 'bon', '--titel', 'Bon', '--begonnen'],
    says: 'Paket „bon“ angelegt: Titel, begonnen.',
    leaves: { packages: [{ id: 'bon', title: 'Bon', started: true }] }
  },
  {
    args: [
      'paket',
      'bon',
      '--titel',
      'Bon',
      '--pruefung',
      '{"verdict":"frei","commit":"abc1234"}',
      '--uebertragen',
      'abc1234'
    ],
    says: 'Paket „bon“ angelegt: Titel, Prüfung, übertragener Commit.',
    leaves: { packages: [{ review: { verdict: 'frei', commit: 'abc1234' }, delivered: 'abc1234' }] }
  },
  {
    args: ['befund', 'K1', '--titel', 'Bon fehlt', '--schwere', 'P1', '--wer', 'bau', '--zustand', 'in Arbeit'],
    says: 'Befund „K1“ angelegt: Titel, Schwere, zuständiger Fachbereich, Zustand.',
    leaves: { findings: [{ id: 'K1', title: 'Bon fehlt', severity: 'P1', owner: 'bau', state: 'in Arbeit' }] }
  },
  {
    args: ['vorhaben', '--veraltet-nach', '24', '--ungeprueft', '9', '--tempo', 'anhalten'],
    says: 'Vorhaben geändert: Stunden bis zur Warnung vor altem Stand leer → 24, so viele Pakete dürfen auf Prüfung warten leer → 9, Tempo.',
    leaves: { staleHours: 24, maxUnreviewed: 9, pace: 'anhalten' }
  },
  {
    args: ['fachbereich', 'bau', '--branch', 'origin/b', '--datei', '.scratch\\k\\bau.json'],
    says: 'Fachbereich „bau“ angelegt: Branch, Laufdatei.',
    leaves: { departments: [{ file: '.scratch/k/bau.json' }] }
  },
  {
    args: ['kosten', '1.118,40'],
    says: 'Kosten geändert: USD leer → 1118.4.',
    leaves: { cost: { usd: 1118.4 } }
  },
  {
    args: ['geschafft', 'neu', 'c'],
    says: 'Zuletzt geschafft: 2 vorn angefügt.',
    leaves: { recent: ['neu', 'c', 'a', 'b', 'd', 'e'] }
  },
  {
    args: ['kosten', '12.5', '--hinweis', 'bisher'],
    says: 'Kosten geändert: USD leer → 12.5, Hinweis.',
    leaves: { cost: { usd: 12.5, note: 'bisher' } }
  }
]

it.each(cases)('$args: sagt, was sich änderte, und lässt den Rest', async ({ args, says, leaves }) => {
  const { root, call, text, read } = workshop(RUN)
  expect(await call(args)).toEqual({ out: says, err: '', exitCode: 0 })
  expect(read()).toMatchObject({ eigenes: { bleibt: [1] }, ...leaves })
  // Was schon da war, steht noch in derselben Reihenfolge vorn; neben der Datei bleibt nichts liegen.
  expect(Object.keys(read()).slice(0, 5)).toEqual(Object.keys(RUN))
  expect(text().endsWith('}\n')).toBe(true)
  expect(readdirSync(root)).toEqual(['lauf.json'])
})

it('nimmt mit einem leeren Text eine Angabe heraus und meldet, wenn sich nichts änderte', async () => {
  const { call, read } = workshop({ ...RUN, goal: 'Alt' })
  expect((await call(['vorhaben', '--ziel', ''])).out).toBe('Vorhaben geändert: Ziel.')
  expect(read()).not.toHaveProperty('goal')
  expect((await call(['frage', 'dauer', '--text', 'Wie lange?'])).out).toBe('Frage „dauer“ unverändert.')
})

describe('JSON von der Eingabe', () => {
  it('ändert mit „aendern“ mehrere Dinge auf einmal, Anführungszeichen bleiben', async () => {
    const { call, read } = workshop(RUN)
    const changes = {
      geschafft: ['Der „Bon“ druckt "wieder".'],
      meilenstein: { id: 'lager/1', titel: 'Regal', gesamt: 2 },
      strang: [{ id: 'lager', titel: 'Lager' }],
      frage: [
        { id: 'dauer', entfernen: true },
        { id: 'farbe', text: `Gelb's "Ton"?`, recommendation: 'Ja' }
      ],
      kosten: { usd: 3 }
    }
    const { out, exitCode } = await call(['aendern'], JSON.stringify(changes))
    expect([out.split('\n').length, exitCode]).toEqual([6, 0])
    expect(read()).toMatchObject({
      recent: ['Der „Bon“ druckt "wieder".', 'a', 'b', 'c', 'd', 'e'],
      strands: [{}, { id: 'lager', milestones: [{ title: 'Regal', total: 2 }] }],
      questions: [{ text: 'Welcher Drucker?' }, { id: 'farbe', text: `Gelb's "Ton"?`, recommendation: 'Ja' }],
      cost: { usd: 3 }
    })
  })

  it('ergänzt mit „-“ die Optionen eines einzelnen Befehls', async () => {
    const { call, read } = workshop(RUN)
    await call(['frage', 'dauer', '-', '--kurz', 'Dauer'], '{"warum":"Länger braucht \\"Platz\\"."}')
    expect(read().questions[0]).toMatchObject({ why: 'Länger braucht "Platz".', short: 'Dauer' })
  })
})

describe('Fragen', () => {
  it('verlieren ihre Antwort, wenn sie anders lauten, und behalten sie sonst', async () => {
    const { call, read } = workshop({ title: 'K', questions: [{ id: 'dauer', text: 'Wie lange?', answer: '30 Tage' }] })
    await call(['frage', 'dauer', '--warum', 'Es klemmt.'])
    expect(read().questions[0].answer).toBe('30 Tage')
    const { out } = await call(['frage', 'dauer', '--text', 'Welcher Drucker?', '--haelt-auf', 'alles'])
    expect(out).toBe('Frage „dauer“ geändert: Text, Hält auf, alte Antwort entfernt.')
    expect(read().questions[0]).not.toHaveProperty('answer')
    expect((await call(['zeigen'])).out).toContain('Braucht dich')
    await call(['frage', 'dauer', '--text', 'Und jetzt?', '--antwort', 'ja'])
    expect(read().questions[0]).toMatchObject({ text: 'Und jetzt?', answer: 'ja' })
  })

  it('verlieren mit der Antwort den Wortlaut des Fachbereichs, sonst erbten sie dessen alte Antwort', async () => {
    const theirs = { id: 'dauer', text: 'Kriterium 8?', answer: '30 Tage' }
    const departments = [{ id: 'bau', updated: now, questions: [theirs] }]
    const held = { id: 'dauer', text: 'Wie lange?', asks: 'Kriterium 8?', answer: '30 Tage' }
    const { call, read } = workshop({ title: 'K', departments, questions: [held] })
    const { out } = await call(['frage', 'dauer', '--text', 'Im Netzwerk?', '--haelt-auf', 'alles'])
    expect(out).toBe('Frage „dauer“ geändert: Text, Hält auf, alte Antwort und Wortlaut des Fachbereichs entfernt.')
    expect(read().questions).toEqual([{ id: 'dauer', text: 'Im Netzwerk?', blocks: 'alles' }])
    expect((await call(['zeigen'])).out).toContain('- Im Netzwerk? [dauer]')
    // Eine offene Frage behält ihn, und wer ihn selbst nennt, auch.
    await call(['frage', 'dauer', '--wortlaut', 'Alt?'])
    await call(['frage', 'dauer', '--text', 'Anders?'])
    expect(read().questions[0].asks).toBe('Alt?')
    await call(['frage', 'dauer', '--antwort', 'ja'])
    await call(['frage', 'dauer', '--text', 'Noch anders?', '--wortlaut', 'Neu?'])
    expect(read().questions).toEqual([{ id: 'dauer', text: 'Noch anders?', blocks: 'alles', asks: 'Neu?' }])
  })

  it('verlieren den Wortlaut auch, wenn der Aufruf die alte Antwort selbst leert', async () => {
    const departments = [{ id: 'bau', updated: now, questions: [{ id: 'dauer', text: 'Alt?', answer: '30 Tage' }] }]
    const questions = [{ id: 'dauer', text: 'Wie lange?', asks: 'Alt?', answer: '30 Tage' }]
    const { call, read } = workshop({ title: 'K', departments, questions })
    const { out } = await call(['frage', 'dauer', '--text', 'Im Netz?', '--antwort', '', '--haelt-auf', 'alles'])
    expect(out).toBe('Frage „dauer“ geändert: Text, Antwort, Hält auf, Wortlaut des Fachbereichs entfernt.')
    expect(read().questions).toEqual([{ id: 'dauer', text: 'Im Netz?', blocks: 'alles' }])
    expect((await call(['zeigen'])).out).toContain('Braucht dich')
  })

  it('mit Zeichen, die aus der Kennung fallen, überschreiben einander nicht', async () => {
    const { call, read } = workshop({ title: 'K' })
    const ids = ['质量', '价格', 'größe', 'grüße', 'c++', 'c#', 'temp-5', 'temp.5']
    for (const id of ids) await call(['frage', id, '--text', id])
    expect(read().questions.map(({ text }: { text: string }) => text)).toEqual(ids)
    expect((await call(['frage', 'c#', '--antwort', 'nein'])).out).toMatch(/^Frage „c-[0-9a-f]{8}“ geändert: Antwort/u)
    expect(read().questions[5]).toMatchObject({ text: 'c#', answer: 'nein' })
  })
})

describe('Meilensteine nach Nummer', () => {
  const three = ['Finden', 'Filtern', 'Vorschlagen'].map((title) => ({ title }))
  const suche = () => workshop({ title: 'K', strands: [{ id: 'suche', title: 'Suche', milestones: three }] })
  const titles = (read: () => { strands: { milestones: { title: string }[] }[] }) =>
    read().strands[0]?.milestones.map(({ title }) => title)

  it('meinen in einem „aendern“ den Stand davor', async () => {
    const { call, read } = suche()
    const drop = ['suche/1', 'suche/2'].map((id) => ({ id, entfernen: true }))
    await call(['aendern'], JSON.stringify({ meilenstein: [...drop, { id: 'suche/3', titel: 'Drei' }] }))
    expect(titles(read)).toEqual(['Drei'])
    const twice = {
      meilenstein: [
        { id: 'suche/1', entfernen: true },
        { id: 'suche/1', titel: 'x' }
      ]
    }
    expect((await call(['aendern'], JSON.stringify(twice))).err).toContain('ist schon entfernt')
  })

  it('legen nur an der nächsten freien Stelle an', async () => {
    const { call, text } = suche()
    const before = text()
    for (const number of [0, 5, 9])
      expect((await call(['meilenstein', `suche/${number}`, '--titel', 'Lücke'])).err).toBe(
        `Meilenstein „suche/${number}“ gibt es nicht. Der nächste freie ist suche/4.`
      )
    expect(text()).toBe(before)
  })

  it('lassen sich hinter einen anderen stellen', async () => {
    const { call, read } = suche()
    const { out } = await call(['meilenstein', 'suche/4', '--titel', 'Sortieren', '--nach', '1'])
    expect(out).toBe('Meilenstein „suche/4“ angelegt: Titel, steht jetzt hinter „1“.')
    expect(titles(read)).toEqual(['Finden', 'Sortieren', 'Filtern', 'Vorschlagen'])
    expect((await call(['strang', 'suche', '--nach', 'weg'])).err).toBe('nach: „weg“ gibt es nicht.')
  })
})

it('ergänzt die Metriken eines Strangs, statt sie zu ersetzen', async () => {
  const { call, read } = workshop(RUN)
  await call(['strang', 'bau', '--metriken', '{"ready":3,"yours":1}'])
  await call(['aendern'], '{"strang":{"id":"bau","metriken":{"ready":2,"yours":null}}}')
  expect(read().strands[0].metrics).toEqual({ ready: 2 })
})

it('nimmt für einen Fachbereich ohne Branch alles, was sonst in seiner Datei stünde, und mit Branch nichts davon', async () => {
  const { call, read } = workshop(RUN)
  const item = { id: 'alt', progress: { M1: { built: 2 } }, fragen: [{ text: 'Was?' }], findings: [{ id: 'K1' }] }
  expect((await call(['aendern'], JSON.stringify({ fachbereich: item }))).exitCode).toBe(0)
  expect(read().departments[0]).toMatchObject({ progress: item.progress, questions: item.fragen, updated: now })
  expect((await call(['fachbereich', 'alt', '--branch', 'origin/x', '--tut', 'baut'])).err).toContain(
    'gehört in die Laufdatei von „alt“'
  )
})

it('nimmt die Kosten auch in „aendern“ als Zahl und stempelt eine leere Kurzfassung nicht als aktuell', async () => {
  const { call, read } = workshop({ title: 'K', summary: { updated: '2026-01-01T08:00:00Z' } })
  expect((await call(['aendern'], '{"kosten":"88,20","kurz":{}}')).out).toContain('USD leer → 88.2')
  expect(read()).toMatchObject({ cost: { usd: 88.2 }, summary: { updated: '2026-01-01T08:00:00Z' } })
})

it('liest eine Datei und eine Eingabe, die mit dem unsichtbaren Zeichen von Windows beginnen', async () => {
  const { root, call, read } = workshop(RUN)
  writeFileSync(join(root, 'lauf.json'), `\uFEFF${JSON.stringify(RUN)}`)
  expect((await call(['aendern'], '\uFEFF{"kosten":3}')).exitCode).toBe(0)
  expect(read().cost.usd).toBe(3)
})

it('verliert nichts, wenn mehrere Befehle zugleich ändern', async () => {
  const { root, read } = workshop({ title: 'K' })
  const command = resolve('scripts/dev/leitstand.mjs')
  const ask = (id: string) =>
    promisify(execFile)(process.execPath, [command, 'frage', id, '--text', 'x', '--lauf', join(root, 'lauf.json')])
  const ids = Array.from({ length: 6 }, (_, i) => `neu${i}`)
  await Promise.all(ids.map(ask))
  expect(
    read()
      .questions.map(({ id }: { id: string }) => id)
      .toSorted()
  ).toEqual(ids)
}, 90_000)

it('räumt die Sperre eines abgebrochenen Befehls weg', async () => {
  const { root, call } = workshop(RUN)
  // Diese Nummer vergibt kein System.
  writeFileSync(join(root, 'lauf.json.lock'), `${2 ** 31 - 1}`)
  expect((await call(['kosten', '1'])).exitCode).toBe(0)
  expect(readdirSync(root)).toEqual(['lauf.json'])
})

describe('Fehler', () => {
  it.each([
    ['{"kosten":120,"vorhaben":"Neu"}', 'vorhaben: erwartet ein Objekt'],
    ['{"kurz":"Alles steht"}', 'kurz: erwartet ein Objekt'],
    ['{"frage":["dauer"]}', 'frage: erwartet ein Objekt'],
    ['{"geschafft":["a",7]}', 'geschafft: erwartet nur Sätze'],
    ['{"frage":{"id":"dauer","constructor":"x"}}', '„constructor“ gibt es hier nicht'],
    ['{"frage":{"id":"dauer","__proto__":"x"}}', '„__proto__“ gibt es hier nicht'],
    ['{"vorhaben":{"entfernen":true}}', '„entfernen“ gibt es hier nicht'],
    ['{"befund":{"id":"K1","schwere":"p1"}}', 'schwere: möglich sind P0, P1, P2, P3'],
    ['{"fachbereich":{"id":"x","branch":"--output=x"}}', 'ist als Name in Git nicht erlaubt'],
    ['{"fachbereich":{"id":"x","datei":"../x"}}', 'ist als Name in Git nicht erlaubt'],
    ['['.repeat(200) + ']'.repeat(200), 'tiefer geschachtelt als 50 Ebenen']
  ])('aendern %s sagt, was falsch ist, und schreibt nichts', async (input, says) => {
    const { call, text } = workshop(RUN)
    const { err, exitCode } = await call(['aendern'], input)
    expect([err, exitCode]).toEqual([expect.stringContaining(says), 1])
    expect(text()).toBe(JSON.stringify(RUN))
  })

  it('nennt einen falschen Pfad beim Namen, ohne Stapel', async () => {
    const { root, call } = workshop(RUN)
    expect(await call(['bauen', 'lauf.json'])).toMatchObject({
      err: `${join(root, 'lauf.json')} ist eine Datei, kein Ordner.`,
      exitCode: 1
    })
    mkdirSync(join(root, 'ordner'))
    expect(await call(['antworten', 'ordner'])).toMatchObject({
      err: 'ordner ist ein Ordner, keine Datei.',
      exitCode: 1
    })
  })

  it.each([
    [['frage', 'neu', '--kurz', 'x'], 1, 'lauf.json: questions[2].text: fehlt, ist aber nötig'],
    [['meilenstein', 'weg/1', '--titel', 'x'], 1, 'Den Strang „weg“ gibt es nicht'],
    [['frage', 'weg', '--entfernen'], 1, 'Frage „weg“ gibt es nicht.'],
    [['meilenstein', 'bau/1', '--gebaut', 'viele'], 1, 'gebaut: erwartet eine Zahl'],
    [['vorhaben', '--tempo', 'schnell'], 1, 'tempo: möglich sind weiter, abschliessen, anhalten'],
    [['aendern'], 1, 'Die Eingabe ist kein gültiges JSON.'],
    [['geschafft'], 1, 'Es fehlt ein Satz'],
    [['frage'], 1, 'Die Kennung (id) fehlt'],
    [['frage', 'dauer', '--farbe', 'rot'], 2, 'Mit „--farbe“ stimmt etwas nicht.'],
    [['kurz', 'zu', 'viel'], 2, 'Zu viel im Aufruf']
  ])('%j sagt, was falsch ist, und schreibt nichts', async (args, code, says) => {
    const { call, text } = workshop(RUN)
    const { err, exitCode } = await call(args)
    expect(exitCode).toBe(code)
    expect(err).toContain(says)
    expect(text()).toBe(JSON.stringify(RUN))
  })

  it('nennt in „aendern“ ein unbekanntes Feld und ändert auch das Übrige nicht', async () => {
    const { call, text } = workshop(RUN)
    const { err } = await call(['aendern'], '{"kosten":{"usd":3},"frage":{"id":"dauer","farbe":"rot"}}')
    expect(err).toContain('„farbe“ gibt es hier nicht. Möglich: text, kurz')
    expect(text()).toBe(JSON.stringify(RUN))
  })
})

it('legt mit „neu“ ein Vorhaben an, das sofort eine Seite ergibt, und überschreibt keines', async () => {
  const root = tempFolder()
  const path = '.scratch/kasse/factory/lauf.json'
  const around = { now: () => NOW, browser: () => undefined }
  const made = await leitstand(['neu', path, '--titel', 'Kasse', '--ziel', 'Läuft.'], root, around)
  expect(made).toMatchObject({ out: `${path} angelegt.`, exitCode: 0 })
  expect(JSON.parse(readFileSync(join(root, path), 'utf8'))).toMatchObject({ title: 'Kasse', goal: 'Läuft.' })
  expect((await leitstand(['neu', path, '--titel', 'X'], root, around)).err).toContain('gibt es schon')
  expect((await leitstand(['neu', '.scratch/x.json'], root, around)).err).toContain('title: erwartet Text, nicht leer')
  const built = await leitstand(['bauen', 'seite'], root, around)
  expect(built.out).toContain('Kein PDF: Auf diesem Rechner ist kein Chrome')
  expect(built.out).toContain('Adresse: noch keine.')
  expect(existsSync(join(root, 'seite/index.html'))).toBe(true)
})

it('erklärt jeden Befehl und kennt keinen anderen', async () => {
  const { out } = await leitstand([], '.')
  const names = [...out.matchAll(/^ {2}(\w+)/gmu)].map(([, name]) => name ?? '')
  expect(names).toContain('zaehlen')
  const { out: many } = await leitstand(['aendern', '--hilfe'], '.')
  expect(many).toContain('kosten: usd, hinweis')
  expect(many).toContain('"schlagzeile"')
  for (const name of names)
    expect(await leitstand([name, '--hilfe'], '.')).toMatchObject({ out: expect.stringContaining(name), exitCode: 0 })
  expect(await leitstand(['toString'], '.')).toMatchObject({ exitCode: 2 })
})

it('prüft alle Dateien und endet mit 1, wenn ein Fachbereich nicht lesbar ist', async () => {
  const fine = workshop({ title: 'K', summary: { updated: now } })
  expect(await fine.call(['pruefen'])).toMatchObject({ out: 'Alles lesbar, nichts auffällig.', exitCode: 0 })
  const broken = workshop({ title: 'K', departments: [{ id: 'bau', branch: 'origin/x', file: 'b.json' }] })
  expect(await broken.call(['pruefen'])).toMatchObject({ exitCode: 1 })
})

describe('Zwei Befunde unter einer Kennung', () => {
  const findings = [
    { id: 'K1', package: 'offline', severity: 'P0' },
    { id: 'K1', package: 'kasse', severity: 'P0' }
  ]

  it('trifft der Befehl nach dem Paket, statt den ersten zu überschreiben', async () => {
    const { call, read } = workshop({ title: 'K', findings })
    await call(['befund', 'K1', '--paket', 'kasse', '--zustand', 'erledigt'])
    expect(read().findings).toEqual([findings[0], { ...findings[1], state: 'erledigt' }])
  })

  it('legt er in einem anderen Paket neu an, statt den offenen des ersten zu schließen', async () => {
    const { call, read } = workshop({ title: 'K', findings: [findings[0]] })
    await call(['befund', 'K1', '--paket', 'kasse', '--zustand', 'erledigt'])
    expect(read().findings).toEqual([findings[0], { id: 'K1', package: 'kasse', state: 'erledigt' }])
  })

  it('gibt er einem Befund ohne Paket seines dazu', async () => {
    const { call, read } = workshop({ title: 'K', findings: [{ id: 'K1', severity: 'P0' }] })
    await call(['befund', 'K1', '--paket', 'kasse'])
    expect(read().findings).toEqual([findings[1]])
  })

  it('ändert er nicht, solange offen ist, welcher gemeint ist', async () => {
    const { call, read } = workshop({ title: 'K', findings })
    for (const more of [[], ['--paket', 'lager']])
      expect(await call(['befund', 'K1', '--zustand', 'erledigt', ...more])).toMatchObject({
        err: 'befund: „K1“ steht mehrfach da (offline, kasse). Nenne mit paket, welcher gemeint ist.',
        exitCode: 1
      })
    expect(read().findings).toEqual(findings)
  })
})

it('hält Leerraum nicht für eine Antwort: Die alte fällt mit dem geänderten Text trotzdem', async () => {
  const { call, read } = workshop({ title: 'K', questions: [{ id: 'd', text: 'Alt?', answer: 'ja' }] })
  await call(['frage', 'd', '--text', 'Neu?', '--antwort', ' '])
  expect(read().questions).toEqual([{ id: 'd', text: 'Neu?' }])
})
