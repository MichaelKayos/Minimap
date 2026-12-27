---
stage: verify
---

# 02: Fehlende Sicherung einer Chatantwort sichtbar machen

**What to build:** Eine als fertig dargestellte Antwort fehlt nach Neustart im lokalen Verlauf.

**Type:** bug

**Status:** claimed

[IR-02](../specs/befunde.md) · P0 · Native Sessions · Fehler · 2–4 PT · Sicherheit hoch · Vor Merge ja

## Was passiert

Eine als fertig dargestellte Antwort fehlt nach Neustart im lokalen Verlauf.

## Was passieren sollte

Ungesicherten Stand im Chat kennzeichnen, erneutes Sichern und sichere Textrettung anbieten.

## Schritte zum Nachstellen

Nach erfolgreichem Auftrag das Schreiben verweigern. Text und Abschluss melden, vor dem nächsten erfolgreichen Speichern neu öffnen. Probe B ergab completed → unknown ohne Text.

src/main/sessions/native-conversation.ts:67–82, native-sessions.ts:74–85,382–385, native-store.ts:91–101. save(transient) liefert einen Fehler, advance publiziert trotzdem. Ein späterer erfolgreicher Schreibvorgang kann den Stand retten.

## Abnahmekriterien

- [x] Ein Regressionstest reproduziert den Fehler vor der Korrektur. Danach bestehen Test und Nachstellfolge.
- [x] Letztes Schreiben und zeitversetztes Schreiben separat ablehnen. Der offene Chat meldet ungesichert und bietet eine lokale Rettung.
- [x] Nach Wegfall des Fehlers bleiben Text und Abschluss über Neustart erhalten. Der Anbieter erhält genau einen Auftrag.
- [x] Die Zustimmung zum Schließen gilt genau einmal für dieselbe ungesicherte Fassung beim unmittelbar folgenden Beenden. Nach Änderungen oder bei anderem Ordner wird neu gefragt.
- [x] Ein fehlgeschlagener erster Speichervorgang bei der Session-Erstellung hinterlässt keine Verlustwarnung für eine zurückgerollte Session.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).

13.12.2026 · Welle A, erster gemeinsamer Lauf von `npm run check` am Zwischenstand bei `npm run lint` angehalten. Fensterabschluss und Composer-Stile wurden anschließend ausgelagert. Die Regeln bleiben unverändert.

```text
src/main/app/compose.ts
  484:1  error  File has too many lines (411). Maximum allowed is 400  max-lines
src/renderer/src/components/sessions/NativeComposer.vue
  402:1  error  File has too many lines (410). Maximum allowed is 400  max-lines
✖ 2 problems (2 errors, 0 warnings)
```

14.12.2026 · Zweiter gemeinsamer Lauf von `npm run check` bei `npm test` fehlgeschlagen. Die Chat-Vorschau schrieb beim Wechsel der Ansichtsgröße einen Studio-Stand. In `65d70b130` wurden flüchtige Prüftabs auch bei Navigation und Größenwechsel ausgenommen. Die 35 gezielten Tests für Tabs und Vorschau bestanden danach mit unveränderter Erwartung.

```text
FAIL |dom| tests/unit/renderer/src/components/sessions/NativePreview.test.ts:97:20
sperrt fremde Adressen, merkt den Prüftab und schreibt keine Studio-Tabs
AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times
Tests  1 failed | 12570 passed | 40 skipped (12611)
```

14.12.2026 · Dritter gemeinsamer Lauf von `npm run check` nach 12.571 bestandenen Tests, 40 übersprungenen Tests, Build und Einstiegsbudget in `npm run quality` angehalten. Die Namen des nativen Vertrags sind in `b7a5d0ecf` eindeutig. Der separate Qualitätslauf meldete danach keine Überschreitung.

```text
> fallow dead-code
Duplicate exports (2)
  src/shared/markdown-draft.ts
    ↔ sessions/native-draft.ts (2 exports)
    DraftWrite, draftWrite
✗ 1 duplicate pair (7.93s)
```

14.12.2026 · Zur Prüfung. Fehler beim letzten Ereignis und beim zeitversetzten Schreiben werden gemeldet. Die erneute Sicherung führt im Test nach Neustart zu vollständigem Text und Abschluss bei einem Anbieteraufruf. Auch das Schließen nach einem erst beim Stopp eingetroffenen Ereignis ist geprüft. Tests in `native-checkpoints.test.ts`, `native-lifecycle.test.ts` und `NativeChat.test.ts`. Commit `5e7d08fd8`.

`npm run check` und `npm run quality:change -- --base 601145ea9` am Stand `b7a5d0ecf` bestanden. [Prüfprotokoll der Welle A](../specs/welle-a-pruefung.md) mit Umfang, Grenzen und den Nachstellfolgen für die gemeinsame Abnahme.

14.12.2026 · Zur Nachbesserung nach der gemeinsamen Prüfung. Die ergänzten Kriterien sind bis zur erneuten Gesamtprüfung offen.

14.12.2026 · Erster gemeinsamer Korrekturlauf von `npm run check` bei `npm run typecheck` angehalten. Der Wiederherstellungstest prüft die gespeicherte Nachricht nun vor dem Einlesen mit dem echten Valibot-Schema `savedDraft`.

```text
tests/unit/renderer/src/components/preview/NativeReviewLeave.test.ts(63,69): error TS2719
Types of property 'entry' are incompatible.
Type 'string' is not assignable to type 'string & Brand<"EntryPath">'.
```

14.12.2026 · Wieder zur Prüfung. `2285d33b2` · A-F2/A-F3. Die Bestätigung gilt einmalig beim sofortigen Beenden nach Schließen des letzten Fensters für genau dieselbe Fassung. Neue Ereignisse, weitere Ordner und späteres Beenden brauchen eine neue Entscheidung. Die Rücknahme einer fehlgeschlagenen Registrierung lässt keine Verlustwarnung zurück. Andere ungesicherte Chats bleiben geschützt.

`npm run check` und `npm run quality:change -- --base 12e8b69dc` bestanden. [Korrekturlauf und Nachweise](../specs/welle-a-nachpruefung.md).
