/**
 * Links, die ein neues Fenster öffnen würden, in der gerenderten HTML-Vorschau
 * (Spec `html-vorschau` 4.3 und 5). Ohne `allow-popups` verwirft Chromium so
 * einen Link, bevor der Hauptprozess davon erfährt. Ein Klick-Wächter im Rahmen
 * öffnet ihn darum im selben Rahmen; dort hält ihn `guardPreviewFrames` auf und
 * meldet ihn der Oberfläche. Die Datei selbst bleibt unverändert. Ob ein Klick
 * ein neues Fenster öffnete, entscheidet `opensElsewhere` (`shared/preview-frame.ts`).
 */
import { opensElsewhere } from '../../shared/preview-frame'

/**
 * Das Skript für den Rahmen, als Text. In der Blasen-Phase am Fenster: Hat die
 * Seite den Klick selbst behandelt (`preventDefault`), bleibt er ihr.
 * `location.assign` löst `will-frame-navigate` aus; den Rest tut der Wächter.
 *
 * Die Seite kann `addEventListener`, `closest` oder `location.assign` vorher
 * überschreiben. Damit schaltet sie nur diesen Wächter für sich selbst ab oder
 * navigiert anders; jede Navigation hält weiter `guardPreviewFrames` auf. Damit
 * sie nichts in den Hauptprozess trägt, endet das Skript mit `void 0` (kein Wert
 * der Seite als Ergebnis von `executeJavaScript`) und fängt, was sie wirft (nichts
 * davon im Protokoll).
 */
export const LINK_GUARD_SCRIPT = `try {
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
} catch {}
void 0`
