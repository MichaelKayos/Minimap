# 12: Projekt- und Ticketkontext in schmalen Feldern erhalten

**What to build:** Seitennavigation nach Textbreite verteilen. Kurze Ticketnummer priorisieren und vollständigen Bezug per Tastatur zugänglich halten.

**Type:** task

**Status:** needs-triage

[IR-12](../specs/befunde.md) · P2 · Navigation · Designinkonsistenz · 1–2 PT · Sicherheit hoch · Vor Merge nein

## Auswirkung

Work und Work… sind schwer auseinanderzuhalten. Im engen Chat fehlen Ticket und Anbieter.

## Ziel

Seitennavigation nach Textbreite verteilen. Kurze Ticketnummer priorisieren und vollständigen Bezug per Tastatur zugänglich halten.

## Schritte zum Nachstellen

Projekt in beiden Sprachen öffnen und zwischen 380 und 440 CSS-Pixel breitem Chat wechseln. Siehe electron.png und freigabe1.png.

src/renderer/src/components/frame/SidePanel.vue und sessions/NativeChatIdentity.vue, Regel unter 421 px. NativeSubmitted.vue kürzt lange Bezüge am Ende.

## Abnahmekriterien

- [ ] Bei Standardbreite sind Work und Worktrees in DE und EN unterscheidbar. Bei 380 px bleiben Statuswort und Ticketbezug erreichbar.
- [ ] Anbieter und vollständiger Dateiname sind ohne Maus abrufbar. Freigabebefehl und kompakter Composer bleiben erhalten.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).
