export const imageInsert = {
  title: 'Bild einfügen',
  fallback: 'Bild',
  name: 'Dateiname ohne Endung',
  folder: 'Ordner neben der Markdown-Datei',
  hint: 'Das Bild wird als Kopie gespeichert. Bei gleichem Namen wird eine Nummer angehängt. Wenn du den Link entfernst, bleibt die Kopie erhalten.',
  invalid: 'Bitte verwende einen gültigen Dateinamen und einen relativen Unterordner.',
  type: 'Bitte wähle ein PNG-, JPEG-, GIF- oder WebP-Bild.',
  changed: 'Der Entwurf hat sich geändert. Bitte füge das Bild erneut ein.',
  saved: (path: string) =>
    `Der Entwurf hat sich geändert. Das Bild liegt unter „${path}“. Der Link wurde nicht eingefügt.`,
  insert: 'Speichern und einfügen'
}
