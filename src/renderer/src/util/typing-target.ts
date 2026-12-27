/**
 * Wann eine Taste ohne Zusatztaste dem Feld gehört, in dem getippt wird: Textfeld,
 * Editor (CodeMirror, `contenteditable`) und Terminal (die Textarea von xterm.js).
 * Rein und klein, auch für den Einstieg (`App.vue`).
 */

/** Tippt der Nutzer gerade in ein Feld? Dann gehören ihm die Tasten. */
export function isTypingTarget(target: { isContentEditable?: boolean; tagName?: string } | null): boolean {
  return !!target && (!!target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName ?? ''))
}

/**
 * Das Attribut einer Fläche, die getippte Zeichen selbst nimmt, ohne Textfeld zu
 * sein: die Aufbauschritte einer Session (`StartSteps.vue`) schreiben sie in den
 * Vorab-Puffer des Terminals. Ein Attribut statt einer Liste von Komponenten: Eine
 * neue solche Fläche markiert sich selbst, und dieses Modul kennt keine.
 */
const TAKES_TYPING_ATTRIBUTE = 'data-takes-typing'

/** Nimmt das Element getippte Zeichen: ein Feld, ein Editor, ein Terminal oder eine Fläche mit `data-takes-typing`? */
export function takesTyping(target: EventTarget | null): boolean {
  const element = target instanceof Element ? target : null
  return isTypingTarget(element) || !!element?.hasAttribute(TAKES_TYPING_ATTRIBUTE)
}

/**
 * `?` öffnet die Übersicht der Tastenkürzel nur, wenn der Fokus nicht in einem
 * Textfeld, Editor oder Terminal liegt (hotkeys-anzeigen/04, Spec „Öffnen“); dort
 * bleibt es ein Zeichen, im Terminal für `claude`. Dasselbe gilt auf einer Fläche
 * mit `data-takes-typing`, deren Zeichen später ans Terminal gehen.
 */
export function questionMarkOpens(target: EventTarget | null): boolean {
  return !takesTyping(target)
}
