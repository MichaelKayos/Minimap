/** Je eine Eingabe für den Vergleich der Zugänge und die Prüfung der Stufen (dateien/93, 97). */
export const fileExamples = (path: string, version: string) => ({
  'files.link-target': { path },
  'files.existing-files': { paths: [path] },
  'files.review-source': { path, version },
  'files.review-current': { path, version },
  'files.markdown-current': { path, expectedHash: 'a'.repeat(40) },
  'files.external-image': { address: 'https://example.org/a.png', once: false },
  'files.document-image': { path: '.scratch/alpha/issues/assets/01-a-1.png' },
  'files.review-notes': { path },
  'files.link-excerpt': { path },
  'files.markdown-links': { path },
  'files.markdown-suggestions': {},
  'files.read': { path },
  'files.watch': { path },
  'files.watch-folder': { path: '' },
  'files.search': {},
  'files.search-text': { query: 'finde' },
  'files.show-preview': { slot: 'p1', path }
})
