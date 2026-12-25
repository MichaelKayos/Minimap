/** `version` und `hilfe`: über das Kit selbst, ohne das Projekt zu lesen. */
import { createHash } from 'node:crypto'
import { KIT_FILE, readKitHead } from '../../../src/shared/project-kit/head'
import { callOf, type Command } from '../command'
import { wrapped } from '../text'

/** Die Hilfe für ein Terminal mit 80 Spalten: je Befehl der Aufruf und darunter, was er tut. */
const helpText = (commands: readonly Command[]): string =>
  [
    `Aufruf: node ${KIT_FILE} <befehl> [--json]`,
    '',
    ...commands.flatMap((command) => [`  ${callOf(command)}`, ...wrapped(command.purpose, '      ')]),
    '',
    ...wrapped('Exit-Code: 0, 1 bei unlesbaren Dateien oder nach --streng, 2 bei falschem Aufruf. Das Kit liest nur.')
  ].join('\n')

export const helpCommand: Command = {
  name: 'hilfe',
  usage: '',
  purpose: 'Diese Übersicht',
  arguments: [0, 0],
  options: {},
  run: (_call, { commands }) => ({
    data: { commands: commands.map(({ name, usage, purpose }) => ({ name, usage, purpose })) },
    text: helpText(commands),
    showsNeeds: true
  })
}

export const versionCommand: Command = {
  name: 'version',
  usage: '',
  purpose: 'Fassung und Prüfsumme des Kits',
  arguments: [0, 0],
  options: {},
  run(_call, { kit }) {
    const head = readKitHead(kit)
    if (!head) return { data: { state: 'changed' }, text: 'Der Kopf der Datei fehlt: Sie ist geändert.' }
    const unchanged = createHash('sha256').update(head.content).digest('hex') === head.checksum
    return {
      data: { version: head.version, checksum: head.checksum, state: unchanged ? 'unchanged' : 'changed' },
      text: [
        `Projekt-Kit, Fassung ${head.version}`,
        `SHA-256 ab Zeile 2: ${head.checksum}`,
        `Inhalt: ${unchanged ? 'unverändert' : 'geändert, passt nicht zur Prüfsumme'}`
      ].join('\n')
    }
  }
}
