// ADR 0048: wo ein Pfad nach dem Behalten einer Sandbox liegt, in der Schreibweise des alten.
import { expect, it } from 'vitest'
import { movedPath } from '@src/shared/moved-path'
import type { PathPlatform } from '@src/shared/path-containment'

const windows = {
  from: ['C:\\Box\\sandbox-a', 'C:\\Box\\sandbox-a.worktrees'],
  to: ['D:\\Neu\\sandbox-a', 'D:\\Neu\\W']
}
const posix = { from: ['/box/sandbox-a'], to: ['/neu/sandbox-a'] }

it.each<[string, PathPlatform, typeof windows, string, string | undefined]>([
  ['den Ordner selbst', 'win32', windows, 'C:\\Box\\sandbox-a', 'D:\\Neu\\sandbox-a'],
  ['einen darin', 'win32', windows, 'c:\\box\\Sandbox-a\\Src\\A.md', 'D:\\Neu\\sandbox-a\\Src\\A.md'],
  ['einen Worktree', 'win32', windows, 'C:\\Box\\sandbox-a.worktrees\\Ast', 'D:\\Neu\\W\\Ast'],
  ['mit Schrägstrichen', 'win32', windows, 'C:/Box/sandbox-a/Src', 'D:/Neu/sandbox-a/Src'],
  ['als `folderKey`', 'win32', windows, 'c:/box/sandbox-a/src', 'd:/neu/sandbox-a/src'],
  ['keinen daneben', 'win32', windows, 'C:\\Box\\sandbox-ab', undefined],
  ['unter posix', 'posix', posix, '/box/sandbox-a/src', '/neu/sandbox-a/src'],
  ['keinen Text', 'posix', posix, 'notiz.md', undefined]
])('nennt %s', (_name, platform, move, path, expected) => {
  expect(movedPath(path, move, platform)).toBe(expected)
})
