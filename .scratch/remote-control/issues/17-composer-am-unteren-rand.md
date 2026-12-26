---
stage: verify
---

# 17: Der Composer der App an jedem unteren Rand der Handyseite

**What to build:** Chat, neue Session, Frage und Terminal nutzen auf dem Handy denselben Composer wie die App, immer am unteren Rand.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 10, 11

**Anforderungen:** A1, A2

## Abnahmekriterien

- [x] Chat, neue Session, Frage ohne Auswahl und Terminal zeigen denselben Rahmen mit Feld, Leiste und rundem Sendeknopf; das Stylesheet ist das der App.
  - Prüfung: standard · Komponententests der Handyseite · studio
  - Beleg: test · tests/unit/renderer/src/phone/PhoneComposer.test.ts („sendet mit dem Knopf, nicht solange nichts bereit oder etwas unterwegs ist“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/NewSession.test.ts · c932bac28
- [x] Alle Knöpfe und Auswahlen darin sind mindestens 44 px hoch, und bei 320 px rollt nichts seitlich.
  - Prüfung: standard · Messung bei 320 und 390 px · studio
  - Beleg: manuell · gebaute Seite mit nachgestelltem Rechner gemessen: acht Ansichten bei 320×640, 360×640, 390×844 und 320×300, nichts unter 44 px, nichts unerreichbar, nichts rollt seitlich · c932bac28
- [x] Enter beginnt eine neue Zeile; während ein Auftrag unterwegs ist, bleibt der Text stehen und der Knopf gesperrt.
  - Prüfung: standard · `PhoneComposer.test.ts` · studio
  - Beleg: test · tests/unit/renderer/src/phone/PhoneComposer.test.ts („lässt die Eingabetaste eine neue Zeile beginnen“, „sendet mit dem Knopf, nicht solange nichts bereit oder etwas unterwegs ist“) · c932bac28
- [x] Ersetzt eine Anfrage das Eingabefeld, liegt der Fokus danach auf der Anfrage.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/ViewFocus.test.ts („geht vom Eingabefeld auf die Anfrage, die es ersetzt (remote-control/17)“) · c932bac28
- [x] Bei geringer Höhe (Querformat mit Tastatur) bleibt jeder Knopf am unteren Rand erreichbar.
  - Prüfung: review · Bild bei 320 × 300 px · studio
  - Beleg: manuell · gebaute Seite mit nachgestelltem Rechner gemessen: acht Ansichten bei 320×640, 360×640, 390×844 und 320×300, nichts unter 44 px, nichts unerreichbar, nichts rollt seitlich · c932bac28

## Comments

- Gebaut am 24.12.2026 in PR #372, `Entwurf grün` für `a9446fee3` ([CI-Lauf 51668726405](https://github.com/MichaelKayos/Minimap/actions/runs/51668726405)). Kriterien 1 und 3: `PhoneComposer.test.ts`, `NewSession.test.ts`, `PhoneApp.test.ts`.
- Am 25.12.2026 die gebaute Seite mit nachgestelltem Rechner gemessen, acht Ansichten bei 320×640, 360×640, 390×844 und 320×300: kein Knopf und kein Feld unter 44 px, nichts rollt seitlich. Bei 320×300 fielen am Pull Request Feld und Sendeknopf aus dem Bild; der untere Rand wird jetzt kleiner und rollt. Bei 320 px war der Reiter „Gerät“ angeschnitten; Zeichen und Wort stehen dort jetzt untereinander.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Tastatur und Screenreader eines echten iPhones sind ungeprüft.
