/** Entwürfe dürfen ausschließlich für den Besitzer lesbar sein. */
import { statSync } from 'node:fs'
import { expect, it, onTestFinished } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { profileFolder } from '@tests/support/profile-folder'

it.skipIf(process.platform === 'win32')('schreibt Entwürfe auch beim Ersetzen nur für den Besitzer', () => {
  // Auch eine sonst strenge Maske des Rechners darf einen fehlenden Schutz nicht verdecken.
  const mask = process.umask(0o022)
  onTestFinished(() => {
    process.umask(mask)
  })
  const { file } = profileFolder()
  const data = createAppData(file)
  for (const text of ['A', 'B']) {
    expect(data.update(APP_FILES.nativeDrafts, () => ({ text }))).toEqual({ ok: true })
    expect(statSync(file(APP_FILES.nativeDrafts)).mode & 0o777).toBe(0o600)
  }
})
