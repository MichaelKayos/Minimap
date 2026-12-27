/** Zeichnen auf einem Whiteboard: Haftnotiz, Stift, Pinsel, Textmarker und Radierer (whiteboard-canvas/03). */
export const whiteboardInk = {
  sticky: 'Haftnotiz',
  stickyTitle: 'Haftnotiz (N)',
  draw: 'Zeichnen',
  drawTitle: 'Zeichnen (P)',
  palette: 'Stift einstellen',
  bar: 'Zeichnen',
  tools: { pen: 'Stift', brush: 'Pinsel', marker: 'Textmarker', eraser: 'Radierer', move: 'Verschieben' },
  eraserTitle: 'Ganze Striche radieren (E)',
  moveTitle: 'Striche verschieben (M)',
  status: (tool: string, width: number) => `${tool} · ${width} px`,
  color: 'Farbe',
  customColor: 'Eigene Farbe',
  colors: ['Weiß', 'Schwarz', 'Blau', 'Türkis', 'Grün', 'Gelb', 'Orange', 'Rot', 'Rosa', 'Violett'],
  width: 'Dicke',
  widthValue: (width: number) => `${width} px`,
  opacity: 'Deckkraft',
  tip: 'Spitze',
  tips: { round: 'Rund', flat: 'Flach', taper: 'Auslaufend', chisel: 'Schräg' },
  reset: 'Zurücksetzen',
  done: 'Fertig',
  /** Ein Strich für Vorleser und zum Wählen mit der Tastatur. */
  stroke: (at: number, count: number, tool?: string) => `Strich ${at} von ${count}${tool ? ` · ${tool}` : ''}`,
  newerFormat: 'Neueres Format, nur Ansicht'
}

export type WhiteboardInkMessages = typeof whiteboardInk
