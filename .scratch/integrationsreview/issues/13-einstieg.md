# 13: Erste Schritte an tatsächlich verfügbare Ziele anpassen

**What to build:** Einen kurzen Einstieg je verfügbarem Ziel mit Vertrauensgrenze, Konto, Arbeitsordner, Stoppen und Wiederaufnahme schreiben.

**Type:** task

**Status:** needs-triage

[IR-13](../specs/befunde.md) · P2 · Einstieg · Fehlende Dokumentation · 1–2 PT · Sicherheit hoch · Vor Merge nein

## Auswirkung

Neue Nutzer können aus der Anleitung nicht ableiten, wann sie Chat, Terminal oder einen automatischen Start wählen können.

## Ziel

Einen kurzen Einstieg je verfügbarem Ziel mit Vertrauensgrenze, Konto, Arbeitsordner, Stoppen und Wiederaufnahme schreiben.

## Schritte zum Nachstellen

README und PRODUCT mit Anbieterwahl und einer nicht unterstützten Plattform vergleichen. Die Einführung beschreibt vorrangig Claude im Terminal.

README.md Abschnitte Product vision und Running locally, PRODUCT.md Product Purpose, docs/adr/0020-agent-provider.md und src/main/adapters/codex/process.ts:83.

## Abnahmekriterien

- [ ] Ein frisches Profil findet den Weg vom Ordner zum ersten geeigneten Auftrag und zurück. Fehlende Laufzeit und nicht unterstützte Plattform sind getrennt erklärt.
- [ ] Eine Tabelle nennt je Startart Konto, Rechte, Status, Stopp und Rückkehr. Offene Inbox- und Paketgrenzen stehen beim jeweiligen Weg.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).
