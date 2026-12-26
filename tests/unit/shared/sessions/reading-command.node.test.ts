/** Welche Befehle ohne Rückfrage laufen (remote-control/66); im Zweifel keiner. */
import { expect, it } from 'vitest'
import { listedPaths, onlyReads } from '@src/shared/sessions/reading-command'

it.each([
  'git status',
  ' git status -sb ',
  'git log --oneline -20',
  'git log -n 5 src/main',
  'git rev-parse --abbrev-ref HEAD',
  'git branch --show-current',
  'ls',
  'ls -la src',
  'pwd'
])('läuft ohne Rückfrage: %s', (command) => expect(onlyReads(command)).toBe(true))

it.each([
  '',
  'git',
  'git push',
  'git status; rm -rf .',
  'git status && rm a',
  'git status\nrm a',
  'git status | sh',
  'git status > a',
  'git log $(rm a)',
  'git log `rm a`',
  'ls $HOME',
  'ls %USERPROFILE%',
  'ls "a b"',
  'ls ..',
  'ls src/../..',
  'ls /etc',
  'ls ~',
  'ls C:/Users',
  'ls .git/hooks',
  'git log --output=a',
  'git log -p --ext-diff',
  'git diff',
  'git show HEAD',
  'git -c core.fsmonitor=./a status',
  'git -C .. status',
  'git branch neu',
  'git branch -D main',
  'git constructor',
  './ls',
  'env ls',
  'cat .env',
  'pwd -P a'
])('wird gefragt: %s', (command) => expect(onlyReads(command)).toBe(false))

it('nennt die Pfade, denen `ls` folgt; Git folgt keinem Verweis', () => {
  expect(listedPaths(' ls -la src ./ docs/howto ')).toEqual(['src', 'docs/howto'])
  expect(listedPaths('git log src')).toEqual([])
})
