---
stage: verify
---

# 18: Zurück-Geste und Neuladen behalten die Stelle

**What to build:** Die Zurück-Geste des Handys geht in der Handyseite eine Ansicht zurück, und nach dem Neuladen steht dieselbe Ansicht mit dem angefangenen Text wieder da.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 5, 10

**Anforderungen:** A1

## Abnahmekriterien

- [x] Zurück im Browser führt von einer geöffneten Session, Idee oder einem Pull Request zu ihrer Herkunft, erst dann aus der Seite.
  - Prüfung: standard · Komponententest mit `popstate` · studio
  - Beleg: test · tests/unit/renderer/src/phone/Place.test.ts („schließt mit der Zurück-Geste die Session und setzt den Fokus auf ihre Zeile“, „steht nach dem Neuladen im Entwurf und kommt aus dem Pull Request der Idee dorthin zurück“) · c932bac28
- [x] Nach dem Neuladen stehen Ansicht und nicht gesendete Texte wieder da; nach „Trennen“ sind sie weg.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Place.test.ts („steht nach dem Neuladen in derselben Session mit dem angefangenen Text“, „steht nach dem Neuladen im neuen Chat mit dem angefangenen Auftrag“, „steht nach dem Neuladen im selben Reiter des Pull Requests“, „vergisst alles, sobald der Zugang nicht mehr gilt, und liest nichts Fremdes“) · c932bac28
- [x] Die Reiter eines Pull Requests sind mit ihrem Inhalt verknüpft (`aria-controls`).
  - Prüfung: review · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Place.test.ts („steht nach dem Neuladen im selben Reiter des Pull Requests“) · c932bac28

## Comments

- Entwurf: [Clickdummy](../prototype/ausbau/README.md)
- Gebaut am 24.12.2026 in PR #372; Kriterien werden nach dem CI-Lauf abgehakt. Belege: `Place.test.ts`.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Die Zurück-Geste ist in Safari ungeprüft.
