import { describe, expect, it } from 'vitest'
import { CALL_REFUSALS } from '@src/shared/cli-calls/types'
import { messagesFor } from '@src/shared/i18n'
import { startReasonWord } from '@src/renderer/src/sessions/native-start-reason'

const de = messagesFor('de')
const native = de.sessionDialogs.newSession.native

describe('startReasonWord: der Grund im Dialog „Neue Session“ als Wort', () => {
  it.each([
    ['missing-folder', native.folderUnavailable],
    ['permission-required', 'Für diesen Ordner nicht freigegeben'],
    ['unclear', de.nativeChat.lost],
    ['incompatible', de.providerSettings.protocol],
    ['unsupported-version', de.providerSettings.protocol],
    ['invalid-result', de.providerSettings.protocol]
  ] as const)('%s gilt für jeden Anbieter gleich', (reason, word) => {
    expect(startReasonWord(reason, de, false)).toBe(word)
    expect(startReasonWord(reason, de, true)).toBe(word)
  })

  it.each([
    ['not-entitled', native.noAccess],
    ['rate-limited', native.quota],
    ['expired', native.expired],
    ['revoked', native.revoked]
  ] as const)('%s nennt bei anderen Anbietern das Konto', (reason, word) => {
    expect(startReasonWord(reason, de, false)).toBe(word)
  })

  it.each([
    ['rate-limited', native.claude.quota],
    ['unsupported', native.claude.incompatible],
    ['expired', native.claude.login],
    ['revoked', native.claude.login],
    ['signed-out', native.claude.login],
    ['wrong-account', native.claude.login],
    ['not-entitled', native.claude.login]
  ] as const)('%s nennt bei Claude Code die Worte von Claude', (reason, word) => {
    expect(startReasonWord(reason, de, true)).toBe(word)
  })

  it('ohne Grund oder bei einem Grund ohne Wort nichts', () => {
    expect(startReasonWord(undefined, de, false)).toBeUndefined()
    expect(startReasonWord('busy', de, false)).toBeUndefined()
    expect(startReasonWord('unsupported', de, false)).toBeUndefined()
  })

  it.each([
    ['too-old', 'Git zu alt · erforderlich ab 2.45'],
    ['missing', 'Git nicht gefunden · erforderlich ab 2.45'],
    ['unusable', 'Git nicht ausführbar · erforderlich ab 2.45']
  ] as const)('verweigerte Freigabe mit Git %s nennt Git als Ursache', (git, word) => {
    expect(startReasonWord('permission-required', de, false, git)).toBe(word)
    expect(startReasonWord('permission-required', de, true, git)).toBe(word)
  })

  it('mit bereitem Git bleibt es bei der Freigabe; Git zählt nur bei verweigerter Freigabe', () => {
    expect(startReasonWord('permission-required', de, false, 'ready')).toBe(native.notPermitted)
    expect(startReasonWord('expired', de, false, 'too-old')).toBe(native.expired)
  })

  it('Englisch aus dem Katalog', () => {
    expect(startReasonWord('permission-required', messagesFor('en'), false, 'too-old')).toBe(
      'Git too old · requires 2.45 or later'
    )
  })
})

it.each(CALL_REFUSALS.filter((reason) => reason !== 'not-installed'))(
  'nennt %s im Dialog mit seinem Wort (cli-aufrufe/53)',
  (reason) => {
    const texts = messagesFor('de')
    for (const claude of [true, false])
      expect(startReasonWord(reason, texts, claude)).toBe(texts.failures.refusals[reason])
  }
)
