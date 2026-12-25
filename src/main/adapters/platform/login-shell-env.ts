/**
 * Die Variablen eines Aufrufs, wenn `claude` über die Login-Shell läuft (Alias oder Funktion, ADR 0007,
 * cli-aufrufe/61): Die Shell bekommt sie mit, aber ihre Startdateien laufen danach und können dieselbe Variable
 * setzen. Darum reist jeder Wert ein zweites Mal unter einem eigenen Namen mit, und das Skript setzt ihn nach den
 * Startdateien wieder ein. Im Skript, also in der Prozessliste, stehen nur Namen, nie Werte.
 */

type Variables = Readonly<Record<string, string>>

/** Namen, die eine Shell setzen kann; andere kann auch keine Startdatei setzen, sie bleiben, wie sie ankommen. */
const SHELL_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** `env`: für den Start der Shell; `script`: die Zeilen vor dem Befehl, ohne Variablen leer. */
export function afterStartupFiles(variables: Variables = {}): { env: Record<string, string>; script: string } {
  const carried = Object.entries(variables)
    .filter(([name]) => SHELL_NAME.test(name))
    .map(([name, value], index) => ({ name, value, carrier: `__minimap_env_${index}` }))
  const env = { ...variables, ...Object.fromEntries(carried.map(({ carrier, value }) => [carrier, value])) }
  if (!carried.length) return { env, script: '' }
  // Erst in einer Unter-Shell: Eine schreibgeschützte Variable (`readonly`) bräche in zsh sonst das Skript ab.
  const lines = carried.map(
    ({ name, carrier }) => `(export ${name}="$${carrier}") && export ${name}="$${carrier}"\nunset ${carrier}`
  )
  // Ohne stderr: Mit `set -x` in einer Startdatei stünden die Werte sonst in der Ausgabe.
  return { env, script: `{\n${lines.join('\n')}\n} 2>/dev/null\n` }
}
