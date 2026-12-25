# 115: Randzonen über dem aktiven Chat beim Ziehen einer Datei

**What to build:** Eine Datei lässt sich auch an den Rand eines aktiven Chats ziehen und öffnet sich dort im neuen Feld; der Composer nimmt sie weiter als Bezug an.

**Type:** task

**Status:** needs-triage

## Befund

- Zieht man eine Datei, bekommt der Chat im aktiven Feld die Klasse `receiving` (`src/renderer/src/components/sessions/NativeChat.vue`) und damit `z-index: 21` (`native-chat.css`). Die Randzonen des Feldes liegen auf 20 (`src/renderer/src/components/frame/PaneDropZones.vue`), also unter dem ganzen Chat.
- **Wirkung:** Über Kopf und Verlauf des Chats zeigt sich keine Vorschau, und Loslassen bewirkt nichts. Neben den Chat kommt die Datei nur über den äußeren Rand des Hauptbereichs (`EdgeDropZones.vue`, 25), dann als Spalte oder Zeile über die ganze Fläche, oder über „Rechts daneben öffnen“ im Kontextmenü.
- **Nicht betroffen:** ein Chat, der nicht aktiv ist (dort liegen die Zonen oben, auch über dem Composer), und Züge von Sessions, Shells und Feldern, denn `receiving` gilt nur für Dateien.
- **Warum es die Anhebung gibt:** Ohne sie läge die untere Randzone über dem Composer, und er bekäme die Datei nie. Nötig ist sie nur für ihn, nicht für den Verlauf.

## Frage an den Nutzer

**Entschieden am 25.12.2026: A** (Luis, „ja“ zur Empfehlung).

Sollen die Randzonen über dem aktiven Chat verdeckt sein?

- **A, empfohlen:** Nein. Nur der Composer liegt über den Zonen; über dem übrigen Chat wirken sie wie an jedem Feld.
- **B:** Ja. Dann hält `.scratch/app-rahmen/specs/felder.md` die Ausnahme fest, und der Verlauf sagt beim Ziehen, wohin die Datei kann.

**Was für A spricht:** Der Plan der Felder sagt „hat jedes Feld vier Randzonen“ und in der Tabelle der Ablösungen „Randzonen an jedem Feld, immer“. Ticket 11 verlangt, dass die vorhandenen Wege zu Dateivorschau und Terminal bedienbar bleiben. Eine Absicht, den ganzen Chat auszunehmen, steht weder in Plänen noch in Tickets noch in der Nachricht von `7c581d8e6`, mit dem die Regel kam.

**Was dagegen spricht:** Der Composer liegt am unteren Rand, unter ihm bleibt von der unteren Zone wenig; oberhalb des Composers teilte sie weiter nach unten. Wer knapp daneben loslässt, öffnet ein Feld statt anzuhängen. Darum gehört die Marke aus [114](114-bug-composer-ohne-zielmarke.md) dazu.

## Abnahmekriterien

- [ ] Die Antwort auf die Frage steht unter „Comments“; bei B ist `felder.md` ergänzt.
  - Prüfung: standard · Entscheidung mit Datum · manual
- [ ] Bei A: Eine Datei über dem linken, rechten, oberen und unteren Rand des aktiven Chats zeigt die Vorschau und öffnet sich beim Loslassen im neuen Feld.
  - Prüfung: standard · Browser mit echtem Layout, je Rand ein Zug; ein Komponententest sieht die Stapelung nicht · manual
- [ ] Eine Datei auf dem Composer wird weiter zum Bezug, über seiner ganzen Fläche und ohne neues Feld.
  - Prüfung: standard · Zug auf Mitte und Ränder des Composers · manual
- [ ] Ebenso geprüft: zwei Felder nebeneinander, der Chat aktiv und nicht aktiv; dazu ein schmales Feld.
  - Prüfung: standard · Weg und Ergebnis im Kommentar · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-82, P2, hält nicht auf), dort auf `cda558bca` im E2E-Bau gesehen und schon auf `f7e1724df` so. Ob es gewollt ist, ließ sie offen.
- 2026-12-25, bestätigt auf `24bb78bbf`: im Chromium mit `npm run dev:web`, Randzonen mit denselben Maßen über den Chat gelegt. Ohne `receiving` liegt an allen vier Rändern und auf dem Composer die Zone oben, mit `receiving` überall der Chat. Kein Zug in der App, die Zonen waren nachgebaut.
- Andere Ursache als [114](114-bug-composer-ohne-zielmarke.md), siehe dort. Die Tickets lassen sich einzeln bauen; bei A zuerst 114.
- 2026-12-25, Antwort auf die Frage: A (Luis im Chat, „ja“ auf „Soll man eine Datei auch an den Rand eines aktiven Chats ziehen können, um sie daneben zu öffnen?“). `felder.md` bleibt, wie es ist. Zuerst [114](114-bug-composer-ohne-zielmarke.md) bauen.
