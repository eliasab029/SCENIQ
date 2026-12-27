# SCENIQ – Projektstatus

> **Für die nächste Session zuerst lesen.** Dieses Dokument ist die Übergabe zwischen Sessions.
> Letzte Aktualisierung: **27.12.2026 – Bildanalyse mit Claude (API-Key) umgesetzt (Phase 4 vorgezogen)**

---

## 0. Kurzfassung

| | |
| --- | --- |
| **Aktuelle Phase** | Phase 1 ✅ · **Phase 4 (Bildanalyse) ✅ vorgezogen** – wartet auf Freigabe für die nächste Phase |
| **Name** | **SCENIQ** (bis 17.11. Arbeitstitel „STORYTUNE“) |
| **Repository** | <https://github.com/eliasab029/SCENIQ> (öffentlich, Branch `main`) |
| **App-Link** | <https://eliasab029.github.io/SCENIQ/> |
| **Plattform** | **Web-App (PWA) im Handy-Browser** – der Nutzer kann nichts installieren (Vorgabe vom 17.11.) |
| **Stack** | Expo SDK 58 (Web-Export) · React Native Web · React 19 · TypeScript 6 · Expo Router 58 |
| **Hosting** | GitHub Pages (kostenlos), automatischer Build per GitHub Actions |
| **Bild-KI** | **Claude (Anthropic)** mit eigenem API-Key des Nutzers, direkt vom Handy aufgerufen (Entscheidung 27.12., E4) |
| **Laufende Kosten** | Hosting 0 €. Pro Analyse je nach Modell ca. 0,1–3 Cent vom Prepaid-Guthaben des Nutzers bei Anthropic |

---

## 1. Projektziel

SCENIQ (Arbeitstitel bis 17.11.: STORYTUNE) ist ein persönlicher KI-Musikberater für Instagram Stories:

1. Nutzer lädt ein Foto hoch (Galerie oder Kamera).
2. Optional: gewünschte Wirkung wählen (11 Kategorien + „Überrasche mich“).
3. Eine Bild-KI analysiert Inhalt, Farben, Licht, Ästhetik, Stimmung, Emotion.
4. Ein eigenes Empfehlungssystem kombiniert Bildanalyse + Wirkung + **persönliches Musikprofil** → 5–10 Songs mit individueller Begründung.
5. Feedback (Gefällt mir / nicht / Mehr davon / Nicht mein Stil) verbessert das Profil.

**Kernversprechen:** Gleiches Foto, unterschiedliche Personen → unterschiedliche Empfehlungen.

---

## 2. Technische Architektur

```
┌──────────────────────── Handy-Browser (Safari / Chrome) ─────────────────────┐
│  SCENIQ als Web-App, optional auf dem Home-Bildschirm                        │
│                                                                              │
│  Screens (src/app, Expo Router)                                              │
│     │                                                                        │
│     ▼                                                                        │
│  Features (src/features)                                                     │
│   ├─ analysis   Foto verkleinern → Claude (JSON-Schema) → normalisieren   │
│   │             → als AnalysisRecord in IndexedDB speichern                  │
│   ├─ effects    Wirkungs-Kategorien                                          │
│   ├─ music      Song-Katalog (im Code) + Empfehlungsalgorithmus              │
│   └─ profile    Musikprofil + Feedback-Lernen                                │
│     │                                                                        │
│     ▼                                                                        │
│  Data (src/data)                                                             │
│   ├─ store      Dokumentenspeicher: IndexedDB (Web) / SQLite (spätere App)   │
│   └─ settings   kleine Einstellungen (AsyncStorage → localStorage im Web)    │
│                                                                              │
│  Spotify: nur Such-Links (open.spotify.com/search/…) – keine API             │
└───────────────┬──────────────────────────────────────────────────────────────┘
                │ verkleinertes Foto (≈1200 px) + Wirkung + Anlass, mit dem API-Key des Nutzers
                ▼
        api.anthropic.com (Claude) → strukturierte Bildanalyse
        ▲ einmaliger Abruf der App-Dateien
        │
  GitHub Pages  ◄── GitHub Actions baut bei jedem Push auf main (deploy-web.yml)
```

**Prinzipien**

- Bildschirme kennen nur Schnittstellen, nie konkrete KI-Anbieter oder Speicher-Technik → beides austauschbar.
- Die Empfehlung liest nur das strukturierte `ImageAnalysis`-Objekt, nie Rohtext einer KI.
- Jede Analyse speichert Quelle (`cloud` | `demo`) und das Modell, das sie erstellt hat → nichts wird als KI ausgegeben, was keine ist.
- **Claude nennt keine Songs oder Künstler** (Vorgabe im Prompt). Songs kommen ausschließlich aus dem geprüften Katalog (Phase 5) – so werden keine Songs erfunden.
- Der API-Key steht nie im Code oder im Repository (das Repository ist öffentlich). Er liegt nur im Speicher des Handys.
- Der Code bleibt Expo/React Native: Eine echte App für App Store / Play Store ist später ohne Neuschreiben möglich.

---

## 3. Projektstruktur

```
SCENIQ/
├─ PROJECT_STATUS.md            ← dieses Dokument
├─ README.md                    ← App öffnen, GitHub-Einrichtung, Befehle
├─ AGENTS.md                    ← Hinweise für KI-Assistenten (verweist hierher)
├─ app.json / app.config.js     ← Expo-Konfiguration; app.config.js setzt baseUrl aus EXPO_BASE_URL
├─ .github/workflows/deploy-web.yml ← Build + Veröffentlichung auf GitHub Pages
├─ public/                      ← wird unverändert ausgeliefert: Manifest, App-Icons
├─ scripts/build-web.mjs        ← Web-Build + PWA-/iOS-Meta-Tags + 404.html + .nojekyll
└─ src/
   ├─ app/                      ← NUR Routen (jede Datei = ein Bildschirm)
   │  ├─ _layout.tsx            ← Root: Fonts, Splash, Provider, Stack
   │  ├─ (tabs)/_layout.tsx     ← Tab-Navigation mit eigener Tab-Leiste
   │  ├─ (tabs)/index.tsx       ← Start
   │  ├─ (tabs)/history.tsx     ← Verlauf
   │  ├─ (tabs)/favorites.tsx   ← Favoriten
   │  ├─ (tabs)/profile.tsx     ← Profil
   │  ├─ upload.tsx             ← Foto wählen / aufnehmen / Vorschau
   │  ├─ effect.tsx             ← Gewünschte Wirkung + optionaler Anlass
   │  ├─ analyze.tsx            ← läuft die Analyse (Ladeanimation, Fehler, erneut versuchen)
   │  ├─ analysis/[id].tsx      ← Ergebnis: alle erkannten Merkmale, korrigierbar, löschbar
   │  ├─ settings.tsx           ← API-Key, Modellwahl, Home-Bildschirm-Hinweis, Speicher, Löschen
   │  └─ taste-profile.tsx      ← Musikprofil (Vorschau, Editor folgt Phase 3)
   ├─ components/
   │  ├─ ui/                    ← Designsystem-Bausteine (siehe 4.)
   │  ├─ brand/Logo.tsx         ← Logo-Zeichen + Schriftzug
   │  ├─ analysis/AnalysisRow.tsx ← Eintrag im Verlauf / „Letzte Analysen“
   │  └─ navigation/TabBar.tsx  ← schwebende Tab-Leiste mit zentralem „+“
   ├─ features/
   │  ├─ analysis/types.ts      ← ImageAnalysis (Schema v2) + deutsche Anzeigetexte
   │  ├─ analysis/schema.ts     ← JSON-Schema für Claude + normalizeAnalysis (Bereiche, Längen, Enums)
   │  ├─ analysis/prompt.ts     ← System-Prompt + Nutzertext (Wirkung, Anlass)
   │  ├─ analysis/claude.ts     ← Modelle/Preise, Aufruf, Key-Prüfung, deutsche Fehlermeldungen
   │  ├─ analysis/prepareImage.ts ← verkleinert das Foto (expo-image-manipulator, Web + nativ)
   │  ├─ analysis/repository.ts ← gespeicherte Analysen (IndexedDB) + Hooks
   │  ├─ analysis/draft.ts      ← Foto/Wirkung/Anlass der laufenden Analyse (nur im Speicher)
   │  ├─ music/vocabulary.ts    ← feste Schlagwörter (Brücke Bildanalyse ↔ Song-Katalog)
   │  ├─ effects/effects.ts     ← 11 Wirkungen + „Überrasche mich“ (stabile IDs)
   │  ├─ music/types.ts         ← Song, Recommendation, Spotify-Link
   │  └─ profile/types.ts       ← MusicProfile, FeedbackKind
   ├─ data/
   │  ├─ store/types.ts         ← DocumentStore-Schnittstelle
   │  ├─ store/index.web.ts     ← IndexedDB (Browser)
   │  ├─ store/index.ts         ← SQLite (nur für eine spätere native App)
   │  └─ settings.tsx           ← Einstellungen (React Context)
   ├─ lib/haptics.ts, lib/pwa.ts ← absturzsichere Haptik; Home-Bildschirm-/OS-Erkennung
   ├─ lib/confirm.ts            ← Ja/Nein-Abfrage + Meldung, die auch im Browser funktioniert
   └─ theme/tokens.ts           ← alle Farben, Abstände, Schriften, Radien, Schatten, Animationen
```

---

## 4. Designsystem

Alle Werte in `src/theme/tokens.ts`. Komponenten verwenden **niemals** feste Farb-/Größenwerte.

| Bereich | Festlegung |
| --- | --- |
| Hintergrund | `#0A0A0C` (tiefes Schwarz) → Flächen `#131316` / `#1B1B20` (Anthrazit) |
| Akzent | `#9D8CFF` gedämpftes Lavendel-Violett, sparsam eingesetzt |
| Schrift | **Instrument Serif** (Überschriften, editorial) + **Inter** (UI, Fließtext) – im App-Paket enthalten |
| Typo-Skala | hero 44 · display 34 · title 22 · heading 17 · body 15 · callout 13 · caption 12 · overline 11 |
| Abstände | 4-pt-Raster (4, 8, 12, 16, 20, 24, 32, 48), Seitenrand 20 |
| Radien | 10 · 14 · 20 · 28 · Pill |
| Tiefe | weiche Schatten (`card`), Akzent-Leuchten (`glow`) für die Hauptaktion |
| Bewegung | 150/250/420 ms, Feder-Animation beim Antippen (0,97), gestaffeltes Einblenden (60 ms) |
| App-Icon | Equalizer-Zeichen (5 Balken, einer violett) auf dunklem Verlauf – `public/icon-*.png` |

**Komponenten** (`src/components/ui`): `AppText`, `Button`, `IconButton`, `PressableScale`, `Card`, `Chip`, `TextField`, `ListRow` (mit `plannedPhase`), `StatusPill`, `EmptyState`, `SectionHeader`, `Screen`, `ScreenHeader`.

**Regel:** Noch nicht gebaute Funktionen tragen eine violette „Phase X“-Plakette und sind nicht antippbar.

---

## 5. Datenmodell

**Dokumentenspeicher** (`src/data/store`): Sammlungen `analyses`, `favorites`, `feedback`, `profile`; jedes Dokument ist ein JSON-Objekt mit einer ID.

- Web: IndexedDB-Datenbank `sceniq` (Version 1, ein Object Store pro Sammlung). Beim Start wird der Browser gebeten, die Daten dauerhaft zu behalten (`navigator.storage.persist`).
- Native (später): SQLite-Tabelle `documents(collection, id, value_json, updated_at)`.
- `analyses` ist in Benutzung: ein `AnalysisRecord` pro Analyse = `{ id, createdAt, thumbnail (kleines JPEG als data-URI, 360 px), aspect, effect, context, analysis, edited, usage { model, inputTokens, outputTokens, costUsd } }`.
- Die übrigen Repositories (Feedback, Profil) entstehen in Phase 3 auf dieser Schnittstelle.

**Einstellungen**: `sceniq.settings.v2` → `{ claudeApiKey, claudeModel }` (localStorage, nur auf dem Gerät).

**Song-Katalog**: TypeScript-Datei im Code – überprüfbar, versionierbar. Unsichere Angaben stehen in `unverifiedFields`.

**Bildanalyse-Schema v2** (`src/features/analysis/types.ts`):
- `content`: Zusammenfassung, Art des Fotos, Ort, Tageszeit, Wetter, Situation, Personen (Anzahl + Haltung/Stil, ohne Aussehen zu bewerten), Motive
- `visual`: 3–5 Farben (Name + Hex), Farbtemperatur, Helligkeit, Sättigung, Licht, Bildaufbau, Ästhetik-Begriffe, Zeitgefühl
- `mood`: Atmosphäre, ausgelöste Gefühle, Energie 0–1, Grundstimmung (Valenz) 0–1, „Story“-Satz
- `music`: Genres, Tempo + BPM-Bereich, Klang/Instrumente, Gesang, Epochen, Kontrast-Ideen, Begründung, Hinweis zur gewünschten Wirkung
- `tags`: nur Begriffe aus `music/vocabulary.ts` (per Schema erzwungen) – darüber wird in Phase 5 mit dem Song-Katalog verglichen
- `uncertainties`: was Claude nicht sicher erkannt hat

---

## 6. Wichtige technische Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| E1 | Expo SDK 58 | Aktuelle stabile Version (seit 29.09.2026). |
| E2 | **Web-App (PWA) statt Expo Go** – *geändert 17.11.* | Der Nutzer kann auf seinem PC nichts installieren. Die Web-App braucht weder auf dem PC noch auf dem Handy eine Installation. Gleicher Code; eine native App bleibt später möglich. |
| E3 | **GitHub Pages** als Hosting | Kostenlos, eigene HTTPS-Adresse, automatischer Build. claude.ai-Artifacts wurden geprüft und verworfen: Sie blockieren Downloads von anderen Servern (KI-Modell), Kamera und Unterseiten-Navigation und gelten für Daten als unzuverlässig. |
| E4 | **Bild-KI: Claude mit eigenem API-Key** – *geändert 27.12., ersetzt „KI im Browser“ (und davor Ollama)* | Wunsch des Nutzers: kein Herunterladen eines Modells, möglichst einfach, beste Analyse. Verglichen wurden Claude (kostenpflichtig, Prepaid) und Gemini (Gratis-Stufe, Daten dürfen dort zur Produktverbesserung genutzt werden); **der Nutzer hat Claude gewählt** und damit die ursprüngliche Regel „keine kostenpflichtigen APIs“ bewusst aufgehoben. Umsetzung: Aufruf direkt aus dem Browser (`@anthropic-ai/sdk` mit `dangerouslyAllowBrowser`, vertretbar, weil nur der eigene Key des Nutzers auf seinem eigenen Gerät benutzt wird); strukturierte Ausgabe per JSON-Schema; Modell wählbar (Opus 5.6 Standard · Sonnet 5.6 · Haiku 5.5); Aufwand `effort: medium`; bei Opus/Sonnet ist der serverseitige Ersatz bei Ablehnungen aktiv (`fallbacks: "default"`). Anthropic speichert Anfragen bis zu 30 Tage; Fotos werden nicht zum Training benutzt. |
| E14 | Foto vor dem Senden auf ≈1200 px verkleinern | Reicht für alle Details, spart Bild-Tokens (Kosten) und Upload-Zeit. |
| E15 | Claude liefert Analyse, **keine Songs** | Eine KI kann Songs erfinden; die Regel „keine erfundenen Songs“ wird so sicher eingehalten. Die Songauswahl bleibt beim eigenen Algorithmus (Phase 5). |
| E16 | Ergebnisse korrigierbar | Nutzer kann Begriffe entfernen und Energie/Stimmung anpassen; die Analyse wird dann als „von dir korrigiert“ markiert. |
| E5 | **IndexedDB** statt SQLite im Browser – *geändert 17.11.* | SQLite läuft im Browser nur mit speziellen Server-Headern (SharedArrayBuffer), die GitHub Pages nicht setzen kann. IndexedDB ist in allen Browsern eingebaut. |
| E6 | Song-Katalog im Code | Überprüfbar, keine erfundenen Daten. |
| E7 | Eigene Tab-Leiste (`expo-router/js-tabs`) | Volle gestalterische Kontrolle; zentrales „+“. |
| E8 | Eigene Kopfzeilen (`ScreenHeader`) | Einheitliches Design. |
| E9 | Foto-Entwurf im Speicher (`draft.ts`), nicht in der URL | Bild-Adressen sind im Browser sehr lang (blob/data). |
| E10 | Spotify nur über Such-Links | Kein Konto, kein Premium, keine API. |
| E11 | Reanimated-Werte über `.get()`/`.set()` | Pflicht für den aktivierten React Compiler. |
| E12 | `baseUrl` aus `EXPO_BASE_URL` + `404.html`-Kopie | Die App läuft unter `/<repository>/`; Direktlinks wie `/settings` funktionieren trotz statischem Hosting. |
| E13 | App-Name **SCENIQ** – *17.11.* | Entscheidung des Nutzers; Repository heißt gleich. Interne Namen (IndexedDB `sceniq`, Einstellungen `sceniq.settings.v2`) wurden mit umbenannt, da es noch keine Nutzerdaten gab. |

---

## 7. Empfehlungsalgorithmus – Entwurf (umgesetzt in Phase 5)

| Faktor | Gewicht | Quelle |
| --- | --- | --- |
| Bildstimmung (Atmosphäre/Mood-Tags, Energie, Valenz) | 0,30 | ImageAnalysis |
| Gewünschte Wirkung | 0,20 | Nutzerauswahl (bei „Überrasche mich“/keine Auswahl: auf Bild + Profil verteilt) |
| Persönlicher Geschmack (Genres, Künstler, Stimmungen, gelernte Affinitäten) | 0,25 | MusicProfile |
| Musikalische Eigenschaften (Energie, Tempo, Jahrzehnt) | 0,10 | Song vs. Analyse/Profil |
| Bekanntheit vs. Entdeckerlust | 0,10 | Profil |
| Neuheit (nicht kürzlich gezeigt) | 0,05 | Verlauf |

- **Harte Filter:** abgelehnte Songs, „Nicht mein Stil“-Genres.
- **Abwechslung:** max. 1 Song pro Künstler, Abzug für kürzlich gezeigte Songs, leichte Zufallsstreuung.
- **5 Ansätze:** Perfekter Match · Ästhetischer Match · Emotionaler Match · Unerwarteter Match (bewusster **Kontrast**, innerhalb des Geschmacks) · Geheimtipp (Nische mit hohem Geschmacks-Score).

---

## 8. Stand der Funktionen

### Fertig (Phase 1)

- [x] Expo + TypeScript + Expo Router, Web-Export als PWA (Manifest, App-Icons, iOS-Meta-Tags, Vollbild auf dem Home-Bildschirm)
- [x] Designsystem (Tokens + 13 UI-Komponenten + Logo + Tab-Leiste), Dark Mode, eigene Schriften
- [x] Navigation: 4 Tabs + zentrale „+“-Aktion, Stack-Bildschirme; Direktlinks funktionieren
- [x] **Start:** Logo, Begrüßung, großer Foto-Bereich, Schnellzugriffe, leerer Zustand „Letzte Analysen“
- [x] **Foto-Upload:** Galerie, Kamera (im Handy-Browser öffnet sich direkt die Kamera), große Vorschau, Foto tauschen
- [x] **Wirkung:** 11 Kategorien + „Überrasche mich“, optional
- [x] **Einstellungen:** Anleitung „Zum Home-Bildschirm“ (passend für iPhone/Android, ausgeblendet wenn schon installiert), Status des lokalen Speichers, Bild-KI als „Phase 4“ gekennzeichnet
- [x] Lokaler Dokumentenspeicher (IndexedDB) mit Persistenz-Anfrage
- [x] Automatische Veröffentlichung auf GitHub Pages (Workflow fertig, wartet auf Repository)

### Fertig (27.12. – Phase 4 Bildanalyse, vorgezogen)

- [x] **Einstellungen:** API-Key eintragen (Schritt-für-Schritt-Anleitung, Link zu platform.claude.com), wird beim Speichern kostenlos geprüft; maskierte Anzeige, erneut prüfen, entfernen; Modellwahl mit Kostenhinweis
- [x] **Wirkung:** optionales Feld „Anlass“; „Analyse starten“ funktioniert (ohne Key: Knopf „API-Key einrichten“)
- [x] **Analyse:** Foto verkleinern → Claude → Prüfung/Normalisierung der Antwort → speichern; Ladeanimation; verständliche Fehler (Key ungültig, kein Guthaben, keine Verbindung, überlastet, abgelehnt) mit „Erneut versuchen“
- [x] **Ergebnis-Bildschirm:** Zusammenfassung, Story-Satz, Energie/Stimmung, Atmosphäre, Gefühle, Ort/Zeit/Wetter/Personen/Motive, Farbpalette, Licht, Bildaufbau, Ästhetik, Genres, Tempo/BPM, Klang, Gesang, Epoche, Begründung, Wirkung, Kontraste, Schlagwörter, Unsicherheiten, Modell + geschätzte Kosten; **korrigieren** und **löschen**
- [x] **Verlauf** und „Letzte Analysen“ auf der Startseite zeigen gespeicherte Analysen; „Alle Analysen löschen“ in den Einstellungen funktioniert
- [x] Texte angepasst: Die App sagt jetzt ehrlich, dass eine verkleinerte Kopie des Fotos zur Analyse an Anthropic geht

### Geprüft (27.12.)

- `tsc` ✅ · `expo lint` ✅ · Web-Build ✅
- Kompletter Ablauf im Browser im Handyformat mit **simulierter** Claude-Antwort (Playwright): Key speichern + prüfen → Foto → Wirkung + Anlass → Analyse → Ergebnis → korrigieren → Verlauf; Daten überstehen ein Neuladen; Fehlerfall „Key ungültig“. Die gesendete Anfrage wurde kontrolliert (Modell, Schema, Bild als JPEG, Wirkung/Anlass, Browser-Header, Fallback). Die Normalisierung fängt falsche Werte ab (Energie > 1, vertauschte BPM, unbekannte Schlagwörter, ungültige Farben). Keine Laufzeitfehler.
- **Echter Test durch den Nutzer (27.12., Sonnet 5.6):** funktioniert, Analyse stimmt, ca. 1,5–2 Cent pro Foto. Ein Fall von Überinterpretation („Rave“) → Prompt angepasst.

### Geprüft (17.11.)

- `tsc` ✅ · `expo lint` ✅ · Export für Web, Android und iOS ✅
- Web-Build unter einer Unterseite (`/storytune/`, damaliger Name) mit GitHub-Pages-Verhalten (unbekannte Pfade → `404.html`) im Handyformat getestet: Tabs, Direktlink `/settings`, Manifest, Icons – keine fehlgeschlagenen Dateien, keine Laufzeitfehler.
- IndexedDB: Testeintrag übersteht ein Neuladen der Seite.
- Upload-Ablauf (Galerie → Vorschau → Wirkung) am 16.11. durchgeklickt.

### Bewusst noch nicht gebaut (in der App gekennzeichnet)

- „Songs finden“ auf dem Ergebnis-Bildschirm deaktiviert → „Song-Empfehlungen folgen in Phase 5“
- „Musikprofil zurücksetzen“, Musikprofil-Editor → „Phase 3“

---

## 9. Bekannte Einschränkungen / offene Punkte

| # | Punkt | Auswirkung | Lösung / wann |
| --- | --- | --- | --- |
| O1 | Erste Veröffentlichung auf GitHub Pages muss bestätigt werden. | Link funktioniert erst, wenn „Settings → Pages → Source: GitHub Actions“ gesetzt ist und der Build im Reiter „Actions“ grün ist. | Beim Start der nächsten Session prüfen. |
| O2 | **Noch nicht auf einem echten Handy getestet**, nur im Browser im Handyformat. | Safe Areas, Kamera, Home-Bildschirm-Modus ungeprüft. | Sobald der Link steht. |
| O3 | **iPhone/Safari löscht Website-Daten nach 7 Tagen ohne Nutzung**, wenn die App nicht auf dem Home-Bildschirm liegt. | Verlauf/Profil könnten verloren gehen. | Hinweis in den Einstellungen; in Phase 3 zusätzlich Export/Import des Profils prüfen. |
| O4 | ~~Fotos nur als temporäre `blob:`-Adressen~~ | Gelöst 27.12.: Ein kleines Vorschaubild (360 px) wird mit der Analyse gespeichert. | – |
| O5 | ~~Echter Claude-Aufruf ungetestet~~ | Gelöst 27.12.: Nutzer hat mit eigenem Key getestet (Sonnet 5.6): Key-Prüfung ok, Analyse stimmt, Kosten ca. 1,5–2 Cent pro Foto (passt zur Schätzung). Einmal zu viel hineininterpretiert („Rave“, war keiner) → Prompt-Regel gegen Überinterpretation ergänzt; Anlass-Feld hat Vorrang. | Beobachten. |
| O8 | Der API-Key liegt im localStorage des Browsers. Wer das entsperrte Handy hat, könnte ihn auslesen. | Schaden begrenzt auf das Prepaid-Guthaben. | Nur kleines Guthaben aufladen; Key bei Verlust auf platform.claude.com sperren. |
| O9 | Die Anleitung in den Einstellungen nennt Menüpunkte von platform.claude.com („Billing“, „API Keys“) aus dem Gedächtnis. | Bezeichnungen können leicht abweichen. | Nutzer meldet, falls etwas anders heißt. |
| O6 | Native App-Icons/Splash (für eine spätere Store-App) sind noch Expo-Standard. | Betrifft nur native Builds. | Phase 6. |
| O7 | `npm install` meldet 3 „moderate“ Hinweise in Entwicklungs-Abhängigkeiten. | Betrifft nicht die App. | Nicht mit `--force` beheben. |

---

## 10. Nächste Schritte

### Jetzt (Nutzer)

1. Nach dem automatischen Build <https://eliasab029.github.io/SCENIQ/> öffnen (vom Home-Bildschirm aus).
2. Auf platform.claude.com Konto anlegen, kleines Guthaben aufladen, API-Key erstellen.
3. In SCENIQ: **Einstellungen → API-Key** einfügen → „Speichern & prüfen“.
4. Zwei, drei echte Story-Fotos analysieren und zurückmelden: Stimmt die Analyse? Wie lange dauert sie? Was steht unten als Kosten?

### Danach (wartet auf Freigabe)

- **Phase 5 – Song-Empfehlungen** wäre der logische nächste Schritt, damit „Songs finden“ funktioniert: geprüfter Song-Katalog mit denselben Schlagwörtern, Algorithmus nach Abschnitt 7, Song-Karten mit Spotify-Such-Link und Feedback. Dafür braucht es vorher das **Musikprofil (Phase 3)** zumindest in einfacher Form.
- Offene Frage an den Nutzer: Soll Claude später zusätzlich aus dem *geprüften Katalog* passende Songs auswählen und begründen (kostet etwas mehr pro Analyse), oder macht das nur der eigene Algorithmus?
- Phase 2 (UI-Feinschliff) ist durch die Analyse-Bildschirme teilweise erledigt; der Rest (Song-Karten, Onboarding) ergibt erst mit Phase 3/5 Sinn.

---

## 11. Arbeitsweise über mehrere Sessions

- Claudes Arbeitsumgebung ist ein Cloud-Container, der nach der Session gelöscht wird. Der Code liegt deshalb im GitHub-Repository `eliasab029/SCENIQ`; jede Änderung wird dorthin gepusht und automatisch veröffentlicht.
- Das Projekt ist ein Git-Repository (Branch `main`); jede Phase endet mit einem Commit.
- Zu Beginn jeder Session: dieses Dokument lesen, `npm install`, `npm run check`.
