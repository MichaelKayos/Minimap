---
stage: verify
---

# 09: PR-Dienst und Oberfläche kennen eine Plattform statt GitHub

**What to build:** Der PR-Teil arbeitet mit einem gemeinsamen Modell und Port; GitHub ist die erste Plattform und verhält sich wie bisher.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 26 · [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md)

**Anforderungen:** A8, A12

Reiner Umbau ohne sichtbare Änderung und ohne Azure-Teile. Er beginnt erst, wenn der Nutzer ADR 0058 angenommen hat.

## Abnahmekriterien

- [x] Vertrag, PR-Dienst und PR-Oberfläche kennen `platform` statt `github`; nur Adapter, GitHub-Kontrollzentrum und das Lesen alter Daten nennen GitHub noch.
  - Prüfung: review · Suche nach `.github` findet nur begründete Stellen · manual
  - Beleg: manuell · Suche nach `.github` und `githubOf`, Einteilung in der Tabelle unter Comments · 80ef5e2df
- [x] Gespeicherte Zustände und Datensätze von vor diesem Ticket bleiben mit Sternen, Rang, Befunden und Freigaben erhalten.
  - Prüfung: critical · Test mit altem Zustand und altem Datensatz · manual
  - Beleg: test · stored-format.test.ts: alter Zustand und alter Datensatz, vor dem Umbau auf dem alten Code grün (9dfab9bd8) und danach unverändert grün · 80ef5e2df
- [x] Ein Datensatz mit GitHub hat nach dem Speichern dieselben Felder wie vorher.
  - Prüfung: critical · Vergleich der Datei vor und nach dem Ticket · manual
  - Beleg: test · stored-format.test.ts vergleicht die geschriebene Datei · 80ef5e2df
- [x] Liste, Details, Kommentieren, Koppeln, Beschreibung, Push, Veröffentlichen und Merge mit GitHub verhalten sich wie vorher.
  - Prüfung: critical · Bestehende Tests und Journeys grün; geändert sind nur Namen von Feldern · manual
  - Beleg: test · CI grün auf diesem Commit mit den betroffenen Journeys; in den bestehenden Tests sind nur Feldnamen geändert · 80ef5e2df
- [x] Die vorige Fassung liest ein Profil, das diese geschrieben hat.
  - Prüfung: critical · Mit dem Schema von `main` gelesen · manual
  - Beleg: test · stored-format.test.ts liest das geschriebene Profil mit dem Schema von `main` · 80ef5e2df
- [x] Der Port nennt auch das Konto und die Branch-Spitzen, die Push und Veröffentlichen vorher prüfen.
  - Prüfung: review · Ticket 11 braucht keine neue Methode · manual
  - Beleg: manuell · `account` und `tip` in src/main/ports/pull-request-platform.ts, Test github-cli/platform.test.ts · 80ef5e2df

## Comments

2026-12-24 · Neu gefasst nach den Entscheidungen 26 bis 30.

2026-12-24 · Vom Nutzer zum Bau freigegeben, in der Reihenfolge 09, 12, 06, 07.

2026-12-24 · Gebaut in 9dfab9bd8 (Festhalten der Formate) und 80ef5e2df (Umbau). CI grün auf 80ef5e2df. Wo noch GitHub steht:

| Stelle | Warum |
|---|---|
| `adapters/github-cli`, `git-cli/native-index.ts`, `src/main/app/*` | Der GitHub-Adapter und sein Zusammenbau |
| `pull-requests/records.ts`, `stored-remote.ts` | Gespeicherte Formate behalten den Schlüssel `github` |
| `components/github-center/*`, Filter `github` in `attention.ts` | Das GitHub-Kontrollzentrum zeigt nur GitHub |
| `PrRemotePreview.vue` | Nur beim Koppeln: Ein PR ohne Plattform gilt bis Ticket 10 als GitHub. Sonst nennt die Vorschau die Plattform |

Alle übrigen Stellen in Vertrag, Dienst und Oberfläche lesen `platform`.
