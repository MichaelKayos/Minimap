const { appendFileSync, existsSync, readFileSync, writeFileSync } = require('node:fs')

const [file, attachId] = process.argv.slice(2)
// Beim Start der nächsten Test-PTY die vorige PID unabhängig vom Hauptprozess prüfen.
if (/^helfer[0-2]$/.test(attachId)) {
  const marker = file + '.spawns'
  const previous = existsSync(marker) && JSON.parse(readFileSync(marker, 'utf8').trim().split('\n').at(-1)).pid
  let state = 'erstes'
  if (previous) {
    try {
      process.kill(previous, 0)
      state = 'lebt'
    } catch (error) {
      state = error.code
    }
  }
  appendFileSync(marker, JSON.stringify({ pid: process.pid, state, time: Date.now() }) + '\n')
}
writeFileSync(file, '')
// Je Start eine Zeile: So zählt eine Journey, wie oft die App `attach` für diese Session startete (app-rahmen/94).
appendFileSync(file + '.starts', `${process.pid}\n`)

if (attachId.startsWith('scheitert')) {
  // Wie ein `claude attach`, das vor dem ersten Bild mit einem Grund aufgibt. Alles in einem Stück, und
  // so, dass die App es noch für einen Zwischentext hält (src/shared/screen-settle.ts: eine kurze Zeile
  // mit „…“ am Ende, „Attaching“ ohne „…“): Sonst gälte das Bild nach 150 ms Ruhe als stehend, und kommt
  // das Ende über ConPTY später, meldete die App „beendet (Code 2)“ statt des Grundes.
  setTimeout(() => {
    process.stdout.write(
      '\x1b[?1049h\x1b[2J\x1b[H\r\n  \x1b[2mAttaching\x1b[0m\r\nFehler: keine Verbindung, später erneut versuchen…\r\n',
      () => process.exit(2)
    )
  }, 800)
} else if (attachId.startsWith('kaputt')) {
  // Scheitert erst, wenn der Test die Datei löscht.
  process.stdout.write('Gleich Schluss.')
  const timer = setInterval(() => {
    if (existsSync(file)) return
    clearInterval(timer)
    process.exitCode = 1
  }, 50)
} else if (attachId.startsWith('flut')) {
  // Viel Ausgabe auf einmal (Feinschliff 08): sobald es `<file>-los` gibt, 5 MB in farbigen Zeilen.
  process.stdout.write('Bereit für die Flut.\r\n')
  const timer = setInterval(() => {
    if (!existsSync(`${file}-los`)) return
    clearInterval(timer)
    const line = (n) => `\x1b[38;2;215;119;87m${String(n).padStart(6, '0')}\x1b[0m ${'Ausgabe einer langen Liste mit Text '.repeat(2)}\r\n`
    let written = 0
    let n = 0
    const pump = () => {
      while (written < 5 * 1024 * 1024) {
        const chunk = Array.from({ length: 50 }, () => line(++n)).join('')
        written += Buffer.byteLength(chunk)
        if (!process.stdout.write(chunk)) return process.stdout.once('drain', pump)
      }
      process.stdout.write(`ENDE ${n}\r\n`)
    }
    pump()
  }, 20)
  process.stdin.setRawMode(true)
  process.stdin.resume()
} else if (attachId.startsWith('echt')) {
  // Näher am echten `claude attach` (Feinschliff 21): erst die Platzhalter-Zeilen
  // aus Ticket 04 im zweiten Bildschirm, dann jedes Bild als synchronisierte
  // Ausgabe (`ESC[?2026h` … `ESC[?2026l`), nach jeder Größenänderung neu.
  process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => appendFileSync(file, data))
  const frame = () => {
    const { columns, rows } = process.stdout
    process.stdout.write(`\x1b[?2026h\x1b[2J\x1b[H\x1b[38;2;215;119;87mRahmen\x1b[0m\r\nGröße ${columns}x${rows}\r\n${'─'.repeat(columns)}\r\nBereit.\x1b[?2026l`)
  }
  process.stdout.write('\x1b[?1049h\x1b[2J\x1b[H\r\n  \x1b[2mStarting background service…\x1b[0m\r\n')
  setTimeout(() => {
    process.stdout.write('\x1b[2J\x1b[H\r\n  \x1b[2mAttaching…\x1b[0m\r\n')
    setTimeout(() => {
      frame()
      process.stdout.on('resize', frame)
    }, 400)
  }, 400)
} else if (attachId.startsWith('zoegert')) {
  // Hält seinen Platz beim Anhängen (Feinschliff 21): kein Bild, bis es `<file>-los` gibt.
  process.stdin.setRawMode(true)
  process.stdin.resume()
  const timer = setInterval(() => {
    if (!existsSync(`${file}-los`)) return
    clearInterval(timer)
    process.stdout.write('Endlich dran.\r\n')
  }, 50)
} else if (attachId.startsWith('link')) {
  // Links wie mit FORCE_HYPERLINK (OSC 8): einer, dessen Text ein anderes Ziel nennt, und einer, dessen Text das Ziel ist.
  const link = (target, text) => `\x1b]8;;${target}\x1b\\${text}\x1b]8;;\x1b\\`
  process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => appendFileSync(file, data))
  process.stdout.write(`Hilfe: ${link('https://evil.example.net/x', 'docs.example.com/hilfe')}\r\n`)
  process.stdout.write(`Gleich: ${link('https://example.com/gleich', 'https://example.com/gleich')}\r\n`)
} else if (attachId.startsWith('verweis')) {
  // Verweise auf Interaktionen (agent-driven-interactions/34): einer als Link des Programms (OSC 8) mit dem Titel,
  // einer als sichtbarer Text und einer auf die Frage einer anderen Session.
  const link = (target, text) => `\x1b]8;;${target}\x1b\\${text}\x1b]8;;\x1b\\`
  process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => appendFileSync(file, data))
  process.stdout.write(`Bitte entscheiden: ${link('minimap://interaction/navigation', 'Navigation vergleichen')}\r\n`)
  process.stdout.write('Danach das Quiz: minimap://interaction/quiz-1\r\n')
  process.stdout.write(`Andere Session: ${link('minimap://interaction/fremd', 'Fremde Frage')}\r\n`)
} else if (attachId.startsWith('datei')) {
  // Dateipfade wie in der Ausgabe von Claude Code (terminal/59): in Update(…), mit Zeile und Backslash, dazu einer, den es nicht gibt.
  process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => appendFileSync(file, data))
  process.stdout.write('● Update(src/navigation.ts)\r\n')
  process.stdout.write('Siehe docs\\Konzept.md:3 und fehlt/weg.ts.\r\n')
} else if (attachId.startsWith('zeile')) {
  // Ein Pfad mit Zeile und Spalte und einer nur mit Zeile (terminal/60); die Datei legt der Test an.
  process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => appendFileSync(file, data))
  process.stdout.write('Fehler in src/zeilen.ts:42:7 beim Bauen\r\n')
  process.stdout.write('Siehe auch src/zeilen.ts:20 davor\r\n')
} else if (attachId.startsWith('echo')) {
  // Gibt jede Eingabe sofort zurück, wie ein Prompt: für die Zeit vom Tastendruck bis zum Echo.
  process.stdin.setRawMode(true)
  process.stdout.write('Echo bereit.\r\n')
  process.stdin.on('data', (data) => process.stdout.write(data))
} else {
  process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => appendFileSync(file, data))
  const draw = () => {
    // Eine farbige Zeile wie bei Claude Code: Truecolor für den Vordergrund.
    process.stdout.write('\x1b[38;2;215;119;87mFarbe\x1b[0m\r\n')
    // Wie Claude markiert das Terminal eingefügten Text als Bracketed Paste.
    process.stdout.write('\x1b[?2004hBereit.')
    // Wie Claude Code im Vollbild: jede Mausbewegung melden, SGR-Koordinaten.
    if (attachId.startsWith('maus')) process.stdout.write('\x1b[?1003h\x1b[?1006h')
  }
  if (attachId.startsWith('langsam')) {
    // Wie `claude attach`: erst „Attaching…“ im zweiten Bildschirm, das Bild später.
    process.stdout.write('\x1b[?1049h\x1b[2J\x1b[H\r\n  \x1b[2mAttaching…\x1b[0m\r\n')
    setTimeout(() => {
      process.stdout.write('\x1b[2J\x1b[H')
      draw()
    }, 1500)
  } else draw()
}
