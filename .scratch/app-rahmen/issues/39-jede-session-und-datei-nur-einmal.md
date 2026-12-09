---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 39: Jede Session und Datei nur in einem Feld

**What to build:** Eine Session oder Datei steht in höchstens einem Feld. Kachel, Session-Baum, Board, neue Session, Explorer und Cmd+P machen das bestehende Feld aktiv oder ersetzen das aktive Feld.

**Type:** task

**Blocked by:** 37, 38

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitte „Einmaligkeit“ und „Öffnen und Ersetzen“. Entscheidungen 4, 8, 9, 10 und 21 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

Heute verhindert `show()` in `stores/terminals.ts` eine Session in zwei Hälften. Der Session-Baum (`SessionTreeRow.vue`) ist heute keine Quelle zum Ziehen, und der Explorer markiert offene Dateien nicht; ausgegraut wird bisher nur im Raster-Popup (`SessionPicker.vue`). Beides kommt hier neu, auf den Randzonen und dem Kontextmenü aus 38. Für Dateien gibt es keine solche Sperre: `split.drop`, `showFileBeside` und `showFileNow` vergleichen keine Pfade. Zwei Vorschauen derselben Datei haben dann getrennte Entwürfe, und `carry` legt beide unter demselben Pfad ab.

## Was gebaut wird

1. **Eine Regel für alle Wege:**
   - Steht der Inhalt schon in einem Feld, wird dieses aktiv.
   - Sonst ersetzt er das aktive Feld; hat die Datei dort ungespeicherte Änderungen, kommt die Rückfrage.
   - Ohne Anordnung entsteht eine mit einem Feld (Vollbild).
   - Das gilt für: Session aus dem Session-Baum, Session aus dem Board (`via` bleibt), „Nächste, die dich braucht“, neue Session (Schnellstart und Dialog), normaler Klick im Explorer, Cmd+P, Randzonen und Kontextmenü.
   - Ein Klick auf eine Kachel im Raster bleibt bis 43 beim Vollbild, weil die Anordnung das Raster erst mit 43 übersteht. 43 bringt die Regel für Kacheln.
2. **Kein Teilen mit einem Doppel:**
   - Zieht man einen Inhalt, der schon in einem Feld steht, an eine Randzone, verschiebt sich das bestehende Feld dorthin (wie in 40), statt dass ein zweites Feld entsteht.
   - Bis 40 gebaut ist, wird stattdessen nur das bestehende Feld aktiv.
3. **Spezifikation:** Abschnitte 5.3, 7.2 und 9.1 der Spezifikation Session-App bekommen den Hinweis auf den Plan. „Sofort im Vollbild“ wird zu „im aktiven Feld, ohne Anordnung im Vollbild“.

## Abnahmekriterien

- [ ] Eine Datei, die schon in einem Feld steht, öffnet sich über Explorer, Cmd+P, Kontextmenü oder Randzone nicht ein zweites Mal; ihr Feld wird aktiv (Unit-Test der Regel, E2E für Explorer)
- [ ] Eine Session, die schon in einem Feld steht, wird über Baum, Board und „Nächste, die dich braucht“ aktiv statt ersetzt
- [ ] Im Session-Baum ist eine Session, die in der Anordnung steht, ausgegraut mit „· im Feld“ (Statuswort bleibt), `aria-disabled` und nicht ziehbar; ein Klick macht ihr Feld aktiv; freie Sessions lassen sich aus dem Baum an Randzonen und den äußeren Rand ziehen (E2E)
- [ ] Im Explorer gilt dasselbe für Dateien: ausgegraut mit „· im Feld“, `aria-disabled`, nicht ziehbar, Klick macht ihr Feld aktiv; im Kontextmenü „Feld aktivieren“ statt „Öffnen“, „Rechts daneben öffnen“ und „Darunter öffnen“ aus, „@pfad einfügen“ und „Pfad kopieren“ bleiben (E2E)
- [ ] Sonst ersetzt der Inhalt das aktive Feld; ungespeicherte Änderungen dort lösen die Rückfrage aus, „Abbrechen“ lässt alles, wie es war
- [ ] Eine neue Session ersetzt das aktive Feld; ohne Anordnung öffnet sie sich im Vollbild
- [ ] Eine Session aus dem Board lässt das Board darunter (`via`), Zurück führt dorthin
- [ ] Eine Session bleibt bei allem bei genau einem `claude attach` (vorhandene Sperre in `show()` und im Hauptprozess unverändert wirksam)
- [ ] Spezifikation Session-App 5.3, 7.2 und 9.1 angepasst
- [ ] `npm run check` grün

## Comments

- 2026-12-09: Ausgegraute Dateien im Explorer beim Clickdummy entschieden, wie die Sessions im Baum (`#layout=three`).
- 2026-12-09: Ausgegraute Sessions im Baum beim Clickdummy entschieden ([`prototype/felder/`](../prototype/felder/README.md), `#sessions&layout=three`).
