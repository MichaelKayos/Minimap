import { expect, it } from 'vitest'
import NativeSessionWords from '@src/renderer/src/components/sessions/NativeSessionWords.vue'
import { mountWithApp } from '@tests/unit/mount'

const words = (...commands: string[]): string => {
  const grants = commands.map((command) => ({ kind: 'command' as const, command }))
  return mountWithApp(NativeSessionWords, { props: { grants: [{ kind: 'file' }, ...grants] } }).wrapper.text()
}

it('nennt einen erlaubten Befehl, kürzt einen langen und zählt mehrere', () => {
  expect(words('npm test')).toContain('„npm test“ erlaubt')
  expect(words('npm test\nrm -rf build')).toContain('„npm test …“ erlaubt')
  expect(words('x'.repeat(60))).toContain('„' + 'x'.repeat(40) + ' …“ erlaubt')
  const several = words('npm test', 'git status')
  expect(several).toContain('Bearbeiten erlaubt')
  expect(several).toContain('2 Befehle erlaubt')
  expect(several).not.toContain('npm test')
})
