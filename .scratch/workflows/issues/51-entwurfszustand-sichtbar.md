# 51: Entwurfszustand sichtbar und Varianten

**What to build:** Der Zustand eines Workflows folgt aus seinen Dateien und steht überall als Wort: *Entwurf* (nie veröffentlicht) oder *Entwurf seit v1.2* (Arbeitsdatei weicht von der letzten Fassung ab). „Als Variante kopieren“ legt einen zweiten Entwurf mit Verweis `derivedFrom` an.

**Type:** task

**Status:** ready-for-agent

Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md) · W1, W2 · Einstieg `src/main/workflows/library.ts`, `publications.ts`, `WorkflowLibrary.vue`, `WorkflowCard.vue`

## Abnahmekriterien

- [ ] Die Bibliothek leitet den Zustand aus Arbeitsdatei und Fassungen ab, ohne neues Dateifeld; Karte, Editor und Liste zeigen dasselbe Wort.
  - Prüfung: standard · Unit-Test mit Fake-Dateien je Zustand · manual
- [ ] Ein Entwurf lässt sich simulieren, aber nicht live starten und an keinen Auslöser binden; der Start nennt den Grund.
  - Prüfung: standard · Komponententest · manual
- [ ] „Als Variante kopieren“ legt einen Entwurf mit eigener Kennung und `derivedFrom` an; der Vergleich zeigt beide nebeneinander.
  - Prüfung: standard · Unit- und Komponententest · manual
- [ ] Ein Entwurf ohne Fassung lässt sich verwerfen; eine veröffentlichte Fassung nie.
  - Prüfung: standard · Unit-Test · manual

## Comments

20.12.2026 · Aus dem Wunsch „Workflows mit Agenten entwerfen“; abgestimmt mit agenten-zugriff (Session „Agent access to Minimap“). Offen vor dem Bau: O4 (Varianten als Dateien oder nur als Vorschau), O5 (darf ein Agent einen Entwurf aus einer Fassung anlegen). Prüftiefen sind Vorschläge.

20.12.2026 · Grilling: Empfehlungen O1–O5 angenommen. O4 und O5 entschieden: Varianten als eigene Dateien mit `derivedFrom`; ein Agent darf einen Entwurf aus einer Fassung anlegen.

20.12.2026 · Übergabe an den Autopilot.
