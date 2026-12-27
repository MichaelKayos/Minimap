# 118: Lokaler Socket mit Token

**Früher:** `architecture/118`

**What to build:** Ein lokaler Listener für Clients der Art `local`: Unix-Socket in einem Ordner `0700` unter den App-Daten (Datei `0600`), unter Windows eine Named Pipe nur für den angemeldeten Nutzer, dazu ein Token je Start, geprüft im `hello`.

**Type:** task

**Blocked by:** 114, 116

**Status:** needs-triage

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [ ] Kein TCP im ausgelieferten Build; der Listener entsteht nur, wenn eine Einstellung ihn einschaltet (Vorgabe aus).
- [ ] Token: 32 Byte zufällig, Datei `0600`, je Start neu, Vergleich in konstanter Zeit; ohne gültiges `hello` innerhalb einer Frist schließt der Kern.
- [ ] Liegt ein Client zu weit zurück (Grenze im Code), schließt der Kern die Verbindung, statt Ereignisse auszulassen.
- [ ] Tests: falsches und fehlendes Token, Frist, Rechte von Ordner und Socket (Unix), Pipe-DACL (Windows, ready-for-human); beide Konformitätssuiten.
- [ ] Freigeschaltet ist nur, was 241 entschieden hat.

## Comments

Risiko: Sicherheit. Ein Socket unter den App-Daten erreichen auch Agenten desselben Nutzers; darum Token zusätzlich zu den Dateirechten. Vor dem Bau `security-review`.

2026-12-16: Auf dem Muster des Gateways des Studios aufbauen (`src/main/studio/tool-gateway.ts`, ADR 0024 Nachtrag, Q45): Token je Start mit Grant, einmal eingelöst, danach die Verbindung als Berechtigung.
