export const imageViewer = {
  title: 'Bildbetrachter',
  open: (label: string) => `Bild vergrößern · ${label}`,
  position: (at: number, count: number) => `${at} von ${count}`,
  previous: 'Vorheriges Bild',
  next: 'Nächstes Bild',
  in: 'Vergrößern',
  out: 'Verkleinern',
  fit: 'Einpassen',
  original: 'Originalgröße',
  copy: 'Bild kopieren',
  reveal: 'Im Explorer zeigen',
  pan: 'Bild mit der Maus oder Umschalt und Pfeiltasten verschieben',
  copied: 'Bild kopiert',
  failed: 'Bild konnte nicht kopiert werden.'
}
