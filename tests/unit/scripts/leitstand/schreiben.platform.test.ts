// `lauf.json` hinter einem symbolischen Link: Geschrieben wird die Datei, der Link bleibt einer.
import { lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { workshop } from './leitstand.testutil.ts'

// Unter Windows braucht ein Link auf eine Datei besondere Rechte.
it.skipIf(process.platform === 'win32')('ändert die Datei hinter dem Link und lässt den Link stehen', async () => {
  const { root, call } = workshop({ title: 'Kasse' })
  const [link, real] = [join(root, 'lauf.json'), join(root, 'echt', 'lauf.json')]
  mkdirSync(join(root, 'echt'))
  renameSync(link, real)
  symlinkSync(join('echt', 'lauf.json'), link)
  expect((await call(['kosten', '5'])).exitCode).toBe(0)
  expect(lstatSync(link).isSymbolicLink()).toBe(true)
  expect(JSON.parse(readFileSync(real, 'utf8'))).toMatchObject({ title: 'Kasse', cost: { usd: 5 } })
  expect([readdirSync(root).toSorted(), readdirSync(join(root, 'echt'))]).toEqual([
    ['echt', 'lauf.json'],
    ['lauf.json']
  ])
})
