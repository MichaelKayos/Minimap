import { expect, it } from 'vitest'
import { claudeLoginOptions } from '@src/shared/claude/auth-help'
import { authHelp, GENERAL_HELP, loginHelp } from '@tests/fakes/claude-auth-help'

it.each([
  ['Abo und Console', authHelp(), loginHelp(), { methods: ['subscription', 'console'], signOut: true }],
  ['nur Abo ohne `--console`', authHelp(), loginHelp(false), { methods: ['subscription'], signOut: true }],
  ['ohne lesbare Hilfe der Anmeldung', authHelp(), '', { methods: ['subscription'], signOut: true }],
  ['ohne `login`', authHelp(['logout', 'status']), loginHelp(), { methods: [], signOut: true }],
  ['ohne `logout`', authHelp(['login']), loginHelp(false), { methods: ['subscription'], signOut: false }],
  ['ohne `auth`: allgemeine Hilfe', GENERAL_HELP, GENERAL_HELP, { methods: [], signOut: false }]
])('liest aus der Hilfe der CLI, was sie anbietet: %s', (_case, auth, login, expected) => {
  expect(claudeLoginOptions(auth, login)).toEqual(expected)
})
