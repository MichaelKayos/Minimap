# 42: Screenshot am Bug

**Früher:** `ai-workflow/42`

**What to build:** Ein Bild aus der Zwischenablage oder per Ziehen landet im Bug-Ticket.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Einfügen oder Ziehen eines Bildes in „Was passiert“ (Dialog „Neuer Bug“) zeigt eine Vorschau mit ✕; beim Anlegen wird es als `issues/assets/NN-<slug>-1.png` gespeichert und als Markdown-Bild in „Was passiert“ verlinkt.
- [x] Die Ticket-Details zeigen das Bild im Abschnitt „Was passiert“.
- [x] Größe und Typ sind begrenzt (PNG, JPEG, WebP, GIF; höchstens z. B. 10 MB) mit verständlicher Meldung.
- [x] `docs/agents/issue-tracker.md` nennt den Ordner `issues/assets/`.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 zurückgestellt.
- Entschieden mit dem Nutzer: Einfügen und Ziehen ins Bug-Ticket (empfohlen). (7. Dezember 2026)
- Grundlage (7. Dezember 2026): `workflow.createTicket` nimmt bei einem Bug `images` (bis 5, je PNG/JPEG/WebP/GIF bis 10 MB, Bytes als `Uint8Array`); der Hauptprozess prüft den Inhalt (`sniffImageType`), schreibt `issues/assets/NN-<slug>-<i>.<ext>` mit `wx`, nimmt keine Nummer mit vorhandenen Bildern und verlinkt `![Screenshot i](assets/…)` unter „Was passiert“ nach dem Text. `workflow.ticketImage` liest ein verlinktes Bild für die Details (nur in der Umgebung, Typ am Inhalt geprüft); `src/renderer/src/workflow-images.ts` macht daraus eine `blob:`-Adresse (`loadTicketImage`) und prüft Eingefügtes vorab (`ticketImageOf`). Offen: Einfügen/Ziehen mit Vorschau im Dialog und die Anzeige in den Details (Kriterien 1–3). Tests in `images.test.ts`, `markdown.test.ts`, `workflow.test.ts`.
- Dialog (7. Dezember 2026): `NewTicketImages.vue` umschließt „Was passiert“ in „Neuer Bug“. Bilder kommen per Einfügen (Strg/Cmd+V überall im Dialog, solange keine Text-Zwischenablage dabei ist; Text fügt sich wie gewohnt ein), per Ziehen auf das Feld (gestrichelter Akzentrahmen, „Loslassen, um das Bild anzuhängen“) oder über „Bild auswählen …“. Vorschau als Reihe (Rahmen 1px, Ecken 7px, Alt „Bild i“) mit ✕ („Bild i entfernen“, Fokus bleibt in der Reihe, Ansage „Bild i entfernt.“). Zu groß, falscher Typ, zu viele: Meldung mit `role="alert"` unter der Reihe; lehnt der Hauptprozess den Inhalt ab, steht `images.invalid` im Dialog. Die `blob:`-Adressen werden beim Entfernen und Schließen freigegeben. Noch nicht im Fenster geprüft; Kriterium 2 (Details) gehört zur Gegenseite.
- Details umgesetzt (7. Dezember 2026): `TicketBrief.vue` zeigt verlinkte Bilder unter dem Text ihres Abschnitts (alle Abschnitte und die Beschreibung, also auch „Was passiert“) und entfernt die `![…](…)`-Zeilen aus dem Text; `TicketImageView.vue` lädt über `loadTicketImage`, gibt die `blob:`-Adresse beim Wechsel und Ausblenden frei, zeigt „Bild wird geladen …“ oder den Grund (fehlt, nicht anzeigbar, zu groß) und öffnet das Bild per Klick groß in der Vorschau. Nicht im Fenster geprüft. Offen bleibt der Dialog „Neuer Bug“ (Kriterien 1 und 3).
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests und E2E in der Stufe `fake` (ganze Stufe: alle Fälle außer den bekannten Linux-Ausfällen), Screenshots angesehen. Nicht unter macOS und Windows geprüft. Grenzen für Typ und Größe sind über Unit-Tests geprüft.
