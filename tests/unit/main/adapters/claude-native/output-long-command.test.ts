/** Lange Shell-Befehle in der Ausgabe (remote-control/55). */
import { expect, it } from 'vitest'
import { editInit, terminal, assistant, toolUse, toolResult, exit, line, setup } from './output-run'

// remote-control/55: Ein Agent schrieb eine Datei mit einem langen Shell-Befehl; Minimap beendete darauf den Lauf.
it.each([
  ['zeigt einen langen Befehl ganz', 'x'.repeat(20_000), 'x'.repeat(20_000)],
  ['nennt bei einem überlangen nur das Werkzeug', 'x'.repeat(70_000), 'Bash']
])('%s und läuft weiter', (_name, command, target) => {
  const { output, calls, stop } = setup('approval', true)
  output.read(line({ ...editInit, tools: [...editInit.tools, 'Bash'] }))
  output.read(line(assistant(toolUse('b', 'Bash', { command }))))
  output.read(line(toolResult('b', target === 'Bash')))
  output.read(line(terminal))
  expect(calls[0]).toMatchObject({ action: 'command', target })
  expect(stop).not.toHaveBeenCalled()
  expect(output.end(exit)).toEqual({ kind: 'completed' })
})
