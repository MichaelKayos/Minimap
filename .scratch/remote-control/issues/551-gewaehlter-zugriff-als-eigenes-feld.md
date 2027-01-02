---
stage: backlog
---

# 551: Der gewählte Zugriff steht im Entwurf in einem eigenen Feld

**What to build:** Der gespeicherte Entwurf eines Chats trägt den gewählten Zugriff in einem eigenen Feld statt vor der Kennung der Fassung.

**Type:** task

**Blocked by:** None

**Status:** needs-triage

Verwandt: 546

## Anlass

Projektleitung am 02.01.2027 zu #476: Der Nutzer will saubere Datenstrukturen.

**Nutzen:** Wer die Daten liest, versteht sie ohne Sonderregel.

## Befund

Nachgestellt am 02.01.2027 mit dem Speicher der Chats und einem Entwurf, der ein unbekanntes Feld trägt:

- Eine Fassung, die das Feld nicht kennt, zeigt keinen Entwurf. Solange sie den Chat nicht sichert oder nur umbenennt, bleibt der Text in der Datei.
- Sichert sie einen neuen Entwurf, ist der alte Text weg.
- Am Code gelesen: Fasst sie den Chat neu zusammen (`wholeParts` in `chat-text.ts`), fehlt der Entwurf ebenfalls.

Darum steht die Wahl vorerst als Vorsatz in `revision`, geschrieben von `draftRevision` und gelesen von `draftAccess` in `src/shared/sessions/native-draft.ts`.

Vorschlag: in zwei Schritten. Erst liest eine Fassung das Feld, ohne es zu schreiben; eine spätere schreibt es.

## Abnahmekriterien

- [ ] Der gewählte Zugriff steht in einem eigenen Feld, und neue Kennungen tragen keinen Vorsatz.
  - Prüfung: critical · Test über echtes Sichern und Laden
- [ ] Entwürfe mit Vorsatz behalten ihre Wahl.
  - Prüfung: critical · Test
- [ ] Die Fassung davor liest den Entwurf samt Text weiter.
  - Prüfung: critical · Test mit ihrem eigenen Leseweg

## Comments
