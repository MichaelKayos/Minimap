# 117: Ein Format für Definitionen von Einstellungen

**What to build:** Eine Definition einer Einstellung als reine Daten in `src/shared`: Schlüssel, Art, Vorgabe, Grenzen, Geltung mit dem Merkmal „lokal“, Merkmal „trägt Rechte“ mit strengstem Wert, Titel und Suchwörter aus dem Textkatalog; Typ und Schema des Werts leiten sich daraus ab.

**Type:** task

**Blocked by:** workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 10, 82, 88, 97, 101, 132, 133, 135

**Anforderungen:** A14, A15

Hängt an workflow-board/68, weil die Schritte 5 bis 11 nach der Stopp-Regel erst nach dem Test der Hypothese beginnen (E97). app-rahmen/50 (ein Schema für Einstellungen) ist gebaut (Stufe `verify`); die Definition löst dessen Valibot-Schema als Quelle ab. E135 löst den Satz „eine persönliche Einstellung je Ordner ohne Rechte gibt es nicht“ ab; nach E132 gilt das Merkmal „trägt Rechte“ bei jeder Geltung.

## Abnahmekriterien

- [ ] Die Arten sind Schalter, Text, mehrzeiliger Text, Zahl, Regler, Auswahl, Datei, Ordner, Farbe und `secret`, dazu Gruppen, Listen und Unterseiten.
  - Prüfung: standard · Unit-Test je Art: Schema aus Definition, gültiger und ungültiger Wert · manual
- [ ] Eine Definition enthält keine Funktion; Sichtbarkeit und Sperre stehen als `when: { key, equals }`.
  - Prüfung: standard · Typtest: eine Funktion im Feld lässt der Typ nicht zu · manual
- [ ] Jede Definition nennt genau eine Geltung, `app` oder `folder`. `folder` kann das Merkmal „lokal“ tragen: Der Wert liegt dann im Profil je Ordner und wird nie geteilt. Mit dem Merkmal „trägt Rechte“ lässt der Typ `folder` nur zusammen mit „lokal“ zu.
  - Prüfung: critical · Typtest und Unit-Test · manual
- [ ] Titel und Suchwörter sind Schlüssel des Katalogs `src/shared/i18n/`; eine Beschreibung dient nur `settings.describe` und der Suche.
  - Prüfung: review · Test: jeder Titel einer Definition hat einen Eintrag in beiden Sprachen · manual
- [ ] Eine Definition mit dem Merkmal „trägt Rechte“ nennt ihren strengsten Wert als eigenes Feld neben der Vorgabe; ohne das Feld lässt der Typ das Merkmal nicht zu.
  - Prüfung: critical · Typtest; Unit-Test mit einer Definition, deren Vorgabe nicht der strengste Wert ist · manual

## Comments
