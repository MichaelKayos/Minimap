# Ein Modul für alle Prompts und ein Verzeichnis der Vorlagenvariablen

21. Dezember 2026 · Angenommen am 21. Dezember 2026 (Q15), nach den Antworten des Nutzers P1–P4 in der [Spec](../../.scratch/cli-aufrufe/spec.md) und Q12, Q13, Q17 zu Vorlagenvariablen und Ort ([cli-aufrufe/33](../../.scratch/cli-aufrufe/issues/33-grilling-vorlagenvariablen.md)). Ergänzt [ADR 0045](0045-ein-modul-fuer-alle-cli-aufrufe.md), der festlegt, dass der Startdienst die Eingabe fertig bekommt. Ticket: [cli-aufrufe/01](../../.scratch/cli-aufrufe/issues/01-adr-ein-modul-fuer-alle-cli-aufrufe.md).

**Ausgangslage.** Prompts entstehen an rund 18 Stellen ([Prompt-Inventar](../../.scratch/cli-aufrufe/research/prompt-inventar.md)): Wortlaute inline im Code, teils nur Englisch, teils im Katalog der UI; der Schutz vor eingebetteten Anweisungen fünfmal leicht anders; Verweise und Skills je Anbieter anders kodiert; sechs Arten zu kürzen, eine teilt Zeichen (`formatTurnPrompt`). Kein Test prüft den ganzen Text, der ans Modell geht. Daneben ersetzen fünf Mechanismen Platzhalter mit eigenem Muster ([Variablen-Inventar](../../.scratch/cli-aufrufe/research/variablen-inventar.md)). Der Nutzer will, dass Minimap einheitlich promptet, dass alle Vorlagenvariablen in einem erweiterbaren Katalog in den Einstellungen stehen, und neue wie Branch und Feature.

**Entscheidung.**

- **Ein Prompt-Modul** in `src/shared/prompts/`: Eingabemodell, Schutzsatz, Katalog der Prompttexte, Zusammensetzung und Kodierer je Anbieter, alles rein; ein Dienst in `src/main/prompts/` liest Abweichungen und Sprache. Der Startdienst aus ADR 0045 bekommt `ComposedInput` und baut keinen Text.
- **Ein Katalog der Prompttexte** in de und en in der App. Jeder Text ist lokal überschreibbar und zurücksetzbar, in `userData/prompts.json`, gelesen mit Valibot, nur aus dem Fenster geschrieben. Platzhalter, Ausgabeschemas und geparste Marker sind gesperrt. Sitzungs- und Setup-Vorlagen behalten ihren Weg und nehmen Bausteine aus dem Katalog.
- **Sprache:** die Sprache der App wählt den Text; das Modell antwortet in der Sprache des Nutzers; Marker bleiben fest.
- **Ein Eingabemodell** (Text, Verweise, Bilder, Skills) und kleine Kodierer nur für das, was der Draht verlangt (Claude stream-json, Codex-Elemente mit `skill` und `$name`, Ollama-Nachrichten, `agy`-Argument, `@pfad`-Zeilen der PTY).
- **Ein Schutzsatz** für jeden Prompt: Steuerzeichen und NUL, `--`, Einzelwort, Grenzen je Weg; Kürzen immer an Zeichengrenzen, Kopf und Ende mit `[…]`; Gründe aus einer geschlossenen Menge.
- **Wörtliche Tests** je Weg auf den genauen Text, zuerst mit dem heutigen Wortlaut; jede gewollte Änderung ist ein sichtbarer Unterschied.
- **Ein Verzeichnis der Vorlagenvariablen** in `src/shared/template-variables/` und eine Ersetzung für Sitzungs-, Setup- und Prompttexte, mit Namen in de und en, Beschreibung, Kontext, Verfügbarkeit und Resolver je Variable. Unbekanntes bleibt stehen wie heute. Eine Variable kommt mit einem Eintrag dazu; ein Test prüft jeden. Neu kommen `branch` und `base` (auch außerhalb von Worktrees), `feature`, `feature-ordner`, `epic-titel`, `projekt`, `umgebung`, `datum`, `sprache`, `anbieter`, `modell`, `ticket-titel`, `ticket-status`, `ticket-typ`, `spalte`. Erweiterungen tragen in der ersten Fassung keine Variablen ein. Zusatzargumente und Zusatzvariablen eines Aufrufs (ADR 0045) nehmen nur Variablen ohne Ticketinhalt (`projekt`, `umgebung`, `branch`, `base`, `anbieter`, `modell`, `datum`, `sprache`).
- **Ort:** Einstellungen › Workflow › Vorlagen mit den Reitern „Vorlagen“, „Prompt-Texte“ und „Variablen“; der Variablenkatalog ist lesend, mit Beispielwerten der aktuellen Umgebung.

**Warum.** Ein Ort für jeden Wortlaut macht sichtbar, was Minimap einem Modell sagt, und lässt es ändern, ohne Code zu ändern. Gesperrte Platzhalter und Marker halten die Teile fest, die Minimap parst. Ein Schutzsatz statt sechs schließt Lücken wie `agy -i` ohne Schutz. Ein Verzeichnis der Variablen gibt den Vorlagen eine Liste, die der Nutzer sehen kann, und einen Ort für neue.

**Verworfen.**

- **Prompttexte als Dateien im Repository oder je Umgebung:** würde Anweisungen an Agenten über ein geteiltes Repository änderbar machen; app-weit wie die Aufrufe.
- **Prompttexte im Katalog der UI:** dort gelten Regeln für Oberflächentexte, nicht für gesperrte Platzhalter und Marker; die Texte, die heute dort stehen, ziehen um.
- **Nur Englisch für Modelle:** widerspricht P2.
- **Ein gemeinsames Format für alle Anbieter ohne Kodierer:** die Drähte verlangen verschiedene Formen.
- **Alles kürzen am Ende:** verliert den Auftrag am Ende und teilte heute Zeichen.
- **Variablen je Vorlage im Code wie heute:** keine Liste für den Nutzer, fünf Muster.
- **Prompttexte neben „Aufruf“ in Einstellungen › Anbieter:** die Texte gelten für alle Anbieter und stehen neben den Vorlagen, die sie einbinden.
- **Variablen aus Erweiterungen in der ersten Fassung:** Code fremder Herkunft im Hauptprozess für jede Vorschau.

**Folgen.**

- Mit App-Sprache `de` ändern sich Texte, die heute nur Englisch sind, als sichtbarer Unterschied der wörtlichen Tests.
- Überschriebene Texte folgen keiner neuen Vorgabe; die Oberfläche zeigt das als Wort.
- `reviewPrompt`, `nativeMail.summaryPrompt`, `workflow.delivery.explainChanges` und `reworkPrompt` verlassen den Katalog der UI.
- `docs/architecture.md` nennt `src/shared/prompts/` und `src/shared/template-variables/`; ein Rezept sagt, wie ein Prompttext und eine Variable dazukommen.
