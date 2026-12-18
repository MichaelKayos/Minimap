// Die Argumente von `npm run check:fast` (infrastructure/15): welche Änderungen vitest prüfen soll.

/**
 * Die Argumente für `vitest run`, die die geänderten Tests wählen.
 * `argv`: die Argumente nach `--` (`<ref>` oder `--changed <ref>`); `env`: Umgebung, `CHECK_FAST_REF` als Ersatz.
 * Ohne Ref: `--changed` allein (nicht committete Änderungen). Mit Ref: `--changed <ref>`.
 * Mehr als ein Ref oder ein unbekannter Schalter ist ein Fehler (`{ error }`).
 */
export function changedArgs(argv, env = {}) {
  const rest = argv[0] === '--changed' ? argv.slice(1) : argv
  if (rest.length > 1) return { error: `check:fast nimmt höchstens einen Ref, bekommen: ${rest.join(' ')}` }
  const ref = rest[0] ?? env.CHECK_FAST_REF
  if (ref?.startsWith('-')) return { error: `check:fast: „${ref}“ ist kein Ref` }
  return { args: ref ? ['--changed', ref] : ['--changed'] }
}
