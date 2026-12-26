/**
 * Befehle, die nur lesen und deshalb ohne Rückfrage laufen (remote-control/66). Eine kurze Liste mit bekannten Schaltern;
 * alles andere wird gefragt. Es zählt der Text, den die Shell bekommt: Was sie selbst deuten könnte, lässt kein Teil zu.
 */

/** Ein Wort ohne jedes Zeichen, das eine Shell deutet; auch keine Anführungszeichen. */
const PLAIN_WORD = /^[\w./:=,@+-]+$/

/** Ein Pfad im Arbeitsordner: nicht absolut, ohne Laufwerk, ohne Schritt nach oben und nicht im Ordner von Git. */
const inside = (word: string): boolean =>
  !/^(?:[/~]|[a-z]:)/i.test(word) && !word.split('/').some((part) => part === '..' || /^\.git$/i.test(part))

const count = /^-(?:n?\d{1,4}|n=\d{1,4})$/

interface Reading {
  flags: readonly string[]
  /** Schalter mit einer Zahl, etwa `-5`. */
  counts?: true
  /** Weitere Wörter: Pfade und Namen von Commits. */
  words?: true
}

const LS: Reading = { flags: ['-l', '-a', '-A', '-la', '-al', '-lah', '-lh', '-1', '-R', '-t', '-lt'], words: true }
/**
 * `diff` und `show` fehlen bewusst: Sie können Programme starten, die die Einstellungen des Projekts nennen. Auch bei
 * `status` und `log` geht das (`core.fsmonitor`, `gpg.program`), aber nur aus den Einstellungen von Git selbst. Die
 * kommen aus keinem Klon, und um sie zu ändern, muss ein Agent fragen; dieses Restrisiko ist angenommen.
 */
const GIT: Readonly<Record<string, Reading>> = {
  status: { flags: ['-s', '-b', '-sb', '--short', '--branch', '--porcelain'] },
  log: {
    flags: ['--oneline', '--graph', '--decorate', '--all', '--no-merges', '--first-parent', '--name-only', '-n'],
    counts: true,
    words: true
  },
  'rev-parse': { flags: ['--abbrev-ref', '--short', '--show-toplevel', 'HEAD'] },
  branch: { flags: ['--show-current', '--list', '-a', '-r', '-v', '-vv'] }
}

function fits({ flags, counts, words }: Reading, rest: readonly string[]): boolean {
  return rest.every((word) => {
    if (flags.includes(word)) return true
    if (counts && count.test(word)) return true
    return !!words && !word.startsWith('-') && inside(word)
  })
}

/** Die Pfade, die ein lesender Befehl nennt und denen `ls` auch über Verweise folgt. Git folgt keinen. */
export function listedPaths(command: string): string[] {
  const [program, ...rest] = command.trim().split(/ +/)
  return program === 'ls' ? rest.filter((word) => !word.startsWith('-') && !/^\.\/?$/.test(word)) : []
}

/** Ob der Befehl sicher nur liest, und dem Text nach nur im Arbeitsordner. Im Zweifel nein. */
export function onlyReads(command: string): boolean {
  const text = command.trim()
  if (!/^[^\n\r\t]+$/.test(text)) return false
  const [program, ...rest] = text.split(/ +/)
  if (!program || !rest.every((word) => PLAIN_WORD.test(word))) return false
  if (program === 'pwd') return rest.length === 0
  if (program === 'ls') return fits(LS, rest)
  if (program !== 'git') return false
  const [verb = '', ...args] = rest
  const known = Object.hasOwn(GIT, verb) ? GIT[verb] : undefined
  return !!known && fits(known, args)
}
