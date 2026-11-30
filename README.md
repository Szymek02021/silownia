# REDUKCJA & RZEŹBA PRO

Kompletna, mobilna aplikacja webowa **PWA (Mobile-First)** zaprojektowana i zoptymalizowana pod **Samsung Galaxy S25 Ultra** oraz wdrożenie bezserwerowe na **Netlify**.

## Główne moduły aplikacji

1. **Pulpit „DZIŚ” + Tygodniowy Raport KPI + Alert Meal Prep**
   - Automatyczne rozpoznanie trybu dnia z grafiku (`DZIEŃ WOLNY — ODPAL TRENING PRO` vs `ZMIANA 11,5H — TRZYMAJ PUDEŁKA I BIAŁKO`) oraz badge `LIVE MR JOKER`.
   - **Alert Meal Prep** z interaktywną listą zakupów wyświetlany w przeddzień maratonu 2–3+ zmian z rzędu (np. 6 XII przed 7–9 XII, 10 XII przed 11–12 XII, 14 XII przed 15–16 XII, 18 XII przed 19–20 XII).
   - 4 animowane pierścienie SVG: Kalorie (`kcal`), Białko (`g`), Woda (`L`), Kroki.
   - **Tygodniowy Raport Formy (KPI)** w stylu tabeli sprzedażowej: łączna skuteczność tygodnia (%), treningi (`X/3`), dni z dowiezionym białkiem (`X/7`), średnia kroków oraz szacowany deficyt tygodniowy (`kcal` i `kg`).

2. **Trening PRO + Ghost Stats + Timery & Narzędzia Siłowe**
   - Pełny 3-dniowy plan: **Dzień A (Mocna Góra)**, **Dzień B (Ciężki Dół + Korpus)**, **Dzień C (Full Body pod rzeźbę)**.
   - **Ghost Stats (Podwójna Progresja)**: automatyczny podgląd wyniku z ostatniej sesji oraz wyliczenie celu na dziś (`+1 powt.` lub `+2.5 kg`) z przyciskiem *Wstaw cel* (1 klik).
   - **Auto-Stoper Przerwy** (pływający dok `90s` / `60s`, `-15s`, `+15s`, `Pomiń`) z sygnałem Web Audio API i wibracją `navigator.vibrate`.
   - **Timery Finiszowe**: pełny timer **HIIT 40s / 20s × 8 rund** ze zmianą koloru tła, interaktywny **Licznik Drop-Set 20-15-10** z wyliczaniem przeskoków hantli, stoper **Plank 60s** oraz **Metronom Tempa 3-0-1-0**.
   - **Rozbudowane funkcje PRO**: Kalkulator Talerzy Olimpijskich (gryf 20 kg) + generator serii rozgrzewkowych, wskaźnik RIR i estymowany `1RM` z detekcją rekordów (`PR!`), szybka podmiana zajętych maszyn, mapa objętości i regeneracji partii mięśniowych, blokada wygaszania ekranu (`Wake Lock`) oraz **AI Trener Siłowy**.

3. **Micha PRO + Skanery EAN/AI + Ratunek 11,5h**
   - Przełącznik pór posiłków: `Dzień w pracy 11,5h` (`08:00 / 13:30 / 17:30 / 21:45`) vs `Dzień wolny / treningowy`.
   - **Skaner Kodów Kreskowych EAN** (`html5-qrcode` + darmowe API **Open Food Facts**) z obsługą ręcznego dodania i zapamiętania nieznanego produktu.
   - **Skaner Zdjęcia Talerza (AI Vision — domyślnie topowy darmowy `gemini-4-hydrogen` z automatyczną kaskadą na `gemini-3.8-flash` / `3.6-flash`)**.
   - **Ratunek na zmianie 11,5h**: gotowe zestawy wysokobiałkowe z Żabki, Biedronki i galerii dodawane jednym kliknięciem.
   - **Co zjeść za resztę makro? (AI)**: 3 przepisy w 5 minut wygenerowane dokładnie pod pozostałe kalorie i białko.
   - **Tracker wody**: 7 klikalnych butelek po `0,5 L` (`3,5 L`).

4. **Grafik Pracy (Grudzień 2026 — 160h + Edytor kolejnych miesięcy)**
   - Domyślnie załadowany pełny grafik na **Grudzień 2026 (160h)** z transmisjami `LIVE MR JOKER` i przypisanym cyklem treningów `A / B / C`.
   - Szybki edytor „pędzla” do układania grafiku na **Styczeń 2027** i kolejne miesiące w kilkanaście sekund.

5. **Progres, Samsung Watch Ultra (BIA) i Suwak Przed / Po**
   - **AI OCR Zrzutów BIA z Samsung Health** (`gemini-4-hydrogen` • 0 zł w Google AI Studio).
   - **Importer CSV / JSON z Samsung Health** (`body_composition`, `pedometer_day_summary`).
   - **Auto-Sync przez URL** (`?sync=1&weight=106.5&muscle=44.2&fat=26.4&bmr=2180&steps=8400`) z instrukcją pod MacroDroid / Tryby i Procedury Samsung na S25 Ultra.
   - Interaktywne wykresy `Chart.js` (waga, mięśnie szkieletowe, % tłuszczu, obwód pasa).
   - **Porównywarka zdjęć sylwetki (Suwak Przed / Po)** z kompresją na `<canvas>` i lokalnym zapisem w `IndexedDB`.

## Uruchomienie lokalne i wdrożenie na Netlify

```bash
npm install
npm run dev
npm run build
```

Plik `netlify.toml` jest już skonfigurowany (`npm run build`, katalog `dist`, Node 22, przekierowania SPA oraz nagłówek `Permissions-Policy` dla kamery).
