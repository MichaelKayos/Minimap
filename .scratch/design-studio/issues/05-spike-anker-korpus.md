# 05: SP-03: Anker-Korpus und Schwellen

**What to build:** Einen Korpus aus mindestens 30 Änderungen an der Kundenportal-Fixture anlegen und die Reanchoring-Schwellen daran kalibrieren.

**Type:** research

**Status:** resolved

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §7, §12 SP-03, ADR-B03.

## Abnahmekriterien

- [x] Korpus mit Sollfällen unter `fixtures/design-studio/`.
- [x] Kalibrierte Schwellen und Liste der unterstützten Fälle.
- [x] 0 falsche automatische Treffer, ≥ 90 % automatische Zuordnung bei gleichbleibenden Projektankern (Q-04).

## Comments

- 2026-12-12: Spike auf Branch `spike/design-studio-05`, Bericht [05-anker-korpus.md](../research/spikes/05-anker-korpus.md), Korpus unter `fixtures/design-studio/kundenportal/` (39 Fassungen, 12 Anker, 468 Sollzellen). Mit 90 / 30 / 45 und den Regeln Namenswiderspruch und Schlüsselkonflikt: 0 falsche automatische Treffer, Q-04-Teilkorpus 202 / 202, mehrdeutig 3 / 3, fehlt 21 / 21, 0 falsche Vorschläge (Spec S3, S11).
- Grenzen: Die 100 % für Q-04 folgen aus der Rechnung (Abkürzung 95 gegen höchstens 65 ohne Schlüssel). Gelaufen in Edge 158 headless, nicht in Electron; Rolle und Name aus DOM-Regeln statt Accessibility-Baum; ein Korpus von einer Seite. Offen für Ticket 19: HMR und SPA-Routen, Iframes, große Seiten, ob ein unsichtbares Ziel als gefunden gilt. Der Spike-Code bleibt auf dem Branch.
