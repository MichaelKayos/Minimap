import { expect, it } from 'vitest'
import { report } from '@src/shared/import-report'
it('trennt Fehler, offene und fertige Dateien von Ordnern', () => {
  expect(
    report([
      { status: 'copied', directory: false, size: 5 },
      { status: 'skipped', directory: true, size: 0 },
      { status: 'pending', directory: false, size: 8 },
      { status: 'failed', directory: false, size: 3 }
    ])
  ).toMatchObject({ copied: 1, skipped: 0, pending: 1, failed: 1, files: 3, bytes: 16 })
})
