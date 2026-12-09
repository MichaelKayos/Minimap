/**
 * Links, die ein neues Fenster öffnen würden, in der gerenderten HTML-Vorschau
 * (Spec `html-vorschau` 4.3 und 5). Ohne `allow-popups` verwirft Chromium so
 * einen Link, bevor der Hauptprozess davon erfährt. Ein Klick-Wächter im Rahmen
 * öffnet ihn darum im selben Rahmen; dort hält ihn `guardPreviewFrames` auf und
 * meldet ihn der Oberfläche. Die Datei selbst bleibt unverändert.
 */

/**
 * Öffnete dieser Klick ein neues Fenster? Läuft auch im Rahmen, darum ohne
 * Abhängigkeiten. Die rechte Taste öffnet keinen Link, sondern das Kontextmenü.
 */
export function opensElsewhere(
  link: { target: string },
  baseTarget: string,
  click: { button: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }
): boolean {
  if (click.button === 1) return true
  if (click.button !== 0) return false
  if (click.ctrlKey || click.metaKey || click.shiftKey) return true
  const target = (link.target || baseTarget).toLowerCase()
  return target !== '' && target !== '_self'
}

/**
 * Das Skript für den Rahmen, als Text. In der Blasen-Phase am Fenster: Hat die
 * Seite den Klick selbst behandelt (`preventDefault`), bleibt er ihr.
 * `location.assign` löst `will-frame-navigate` aus; den Rest tut der Wächter.
 */
export const LINK_GUARD_SCRIPT = `{
  const opensElsewhere = ${opensElsewhere.toString()}
  for (const type of ['click', 'auxclick']) {
    addEventListener(type, (event) => {
      if (event.defaultPrevented) return
      const link = event.target instanceof Element ? event.target.closest('a[href], area[href]') : null
      if (!link || typeof link.href !== 'string') return
      const base = document.querySelector('base[target]')?.getAttribute('target') ?? ''
      if (!opensElsewhere(link, base, event)) return
      event.preventDefault()
      location.assign(link.href)
    })
  }
}`
