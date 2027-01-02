// Die nativen Chats, wie sie im Profil der Testapp stehen: je Chat eigene Dateien (remote-control/375).
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { loadBundled } from '../../../scripts/lib/bundled-command.mjs'
import { e2eRoot } from './harness.mjs'

/** `account`: das Kürzel des Ersatzkontos vor dem Ordnernamen, etwa `mail-` (tests/e2e/build/main.ts). */
const folderOf = (account) => join(e2eRoot, 'profile', account + 'native-chats')
let reader

/** Alle Einträge mit ihrem ganzen Verlauf; ohne den Ordner scheitert der Aufruf. */
export async function nativeChats(account = '') {
  reader ??= loadBundled(join(import.meta.dirname, 'native-chats-reader.ts'))
  return (await reader).chatsIn(folderOf(account))
}

const draftsOf = (account) => join(e2eRoot, 'profile', account + 'native-drafts.json')

/** Die tatsächlich gespeicherte Fassung, unabhängig vom alten Stand im Chat. */
export async function nativeDraftOf(entry, account = '') {
  const saved = JSON.parse(await readFile(draftsOf(account), 'utf8'))
  return saved[entry.conversation.snapshot.sessionId]?.draft
}

export async function removeNativeChats(account = '') {
  await rm(draftsOf(account), { force: true })
  await rm(folderOf(account), { recursive: true, force: true })
}
