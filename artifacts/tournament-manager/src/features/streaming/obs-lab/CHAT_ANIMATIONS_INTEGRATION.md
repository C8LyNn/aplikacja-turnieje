# Wspólne zadanie: animacje wiadomości czatu OBS / StreamElements

## Główny cel

Animować **pojedyncze wiadomości czatu** (dymki z nazwą widza i tekstem)
w Browser Source, podglądzie Camera + Chat i StreamElements Custom Widget.
Nie mylić tego z generatorem autonomicznych efektów sceny (104+ efektów).

## Dwa istniejące kierunki prac

| Źródło | Zakres | Status integracji |
| --- | --- | --- |
| PR #9 (scalony do `codex/replit-visual-polish-handoff`) | Wejście wiadomości: rise/slide/pop/fade, proste sterowanie czasem, natywny widget i moderacja | Zintegrowany |
| PR #8 (`codex/animated-effects-scene-portability-export-kit`) | Zaawansowany edytor animacji scen, trigger `chat message`, dynamiczne podpisy/awatary, kolejka, cooldowny, diagnostyka i replay | Oddzielny Draft — przenoszenie funkcji etapami |
| Ta paczka | Nowe **animacje dymków**, tryb stabilnie losowego stylu i test 4 wiadomości | PR integracyjny |

PR #8 ma inną gałąź bazową (`fix/animated-effects-obs-responsive`) i
jego kod eksportera jest rozbieżny z eksporterem już scalonym w PR #9.
**Nie należy automatycznie nadpisywać `streamElements.ts` całą wersją z PR #8.**
Przenieść logikę kolejki/zdarzeń i animacji tekstu do wspólnych, testowanych
modułów, a następnie zasilić nimi wspólny eksport bez utraty wielu reguł,
biblioteki profili czy symulatora.

## Zrealizowany etap 1 — animacje pojedynczych wiadomości

- Pozostają: `rise`, `slide`, `pop`, `fade`.
- Dodane: `bounce` (odbicie), `flip` (obrót 3D), `wipe` (odsłonięcie).
- Dodany `random`: **deterministycznie** wybiera jeden z 7 stylów dla każdej
  nowej wiadomości na podstawie `msgId` (lub tekstu/nazwy bez ID), więc
  React i StreamElements nie losują odmiennych stylów dla tego samego wpisu.
- Konfiguracja jest zapisywana w URL Browser Source, poprawnie odczytywana
  i uwzględniana w samodzielnym eksporcie SE.
- Animacja dotyczy tylko nowych wiadomości, bez powtarzania animacji
  już istniejących dymków po moderacji lub dojściu kolejnych wpisów.
- `prefers-reduced-motion` wyłączało animacje, zachowując tekst (tak było do 2026-12-08, zob. „Poprawka 2026-12-08”).
- Kontrolka `Testuj serię 4 wiadomości` pozwala ocenić zróżnicowanie
  ruchu zamiast uruchamiać niezależny efekt całej sceny.

## Zrealizowany etap 2 — opcje i wygląd czatu (2026-11-25)

Każda opcja trafia jednocześnie do podglądu, adresu Browser Source (OBS) i
natywnego widgetu StreamElements. Reguły wiadomości są w
`chat-message-format.ts`; eksport SE ma ich kopię w skrypcie, a
`chat-options.test.tsx` porównuje oba renderery na tych samych wiadomościach.

- **Układ:** nowy tryb „Sam czat” (bez ramki kamerki, własna szerokość i
  wysokość), wyrównanie do lewej/prawej, najnowsze na górze, układ wiadomości:
  w jednej linii / nick nad tekstem / dymki.
- **Tekst i nicki:** 10 czcionek systemowych + własna (zainstalowana na
  komputerze z OBS; nazwa jest oczyszczana przed wpisaniem do CSS), własny
  rozmiar w px, kolor i krycie tekstu, cień/obrys, kolory nicków (z Twitcha /
  stała paleta / jeden kolor), rozjaśnianie zbyt ciemnych nicków, dwukropek.
- **Wygląd:** kolor panelu, kolor/krycie/zaokrąglenie dymków, pasek w kolorze
  nicku, odznaki (MOD/VIP/SUB) i emotki (Twitch, BTTV, FFZ, 7TV z danych SE)
  z rozmiarem i powiększeniem wiadomości złożonych z samych emotek.
- **Filtry i wyróżnienia:** ukrywanie komend `!`, linków (`[link]`), wybranych
  użytkowników (boty), limit długości, wyróżnianie słów kolorem.
- **Czas i animacje:** znikanie po N sekundach z animacją wyjścia
  (przenikanie / wysunięcie / zmniejszenie).
- **Konfigurator:** 10 motywów, autozapis w przeglądarce, własne zapisane
  konfiguracje, wczytanie ustawień z wklejonego adresu OBS, tło podglądu i
  przyciski wiadomości testowych (emotki, moderator, komenda, link, /me, bot…).
- **Bezpieczeństwo:** treść widzów zawsze jako tekst; obrazki tylko z https
  znanych CDN czatu (Twitch, BTTV, FFZ, 7TV, YouTube, StreamElements).
- **Zgodność:** brakujący parametr w adresie oznacza dotychczasowy wygląd, więc
  nakładki już dodane do OBS działają dalej; wklejone wcześniej widgety SE są
  samodzielne i nie zmieniają się, dopóki nie wklei się nowego kodu.

## Zrealizowany etap 3 — animacje wiadomości (2026-11-26)

- **Efekt nowej wiadomości** (`fx`): poświata, błysk, puls, rozbłysk tła — jednorazowy, w kolorze nicku
  widza. Rysuje go warstwa `::after` wiersza (zmienna `--chat-fx`), więc nie zastępuje animacji wejścia.
- **Odsłanianie tekstu** (`reveal`): maszyna do pisania (litera po literze) albo słowo po słowie; emotka to
  jeden krok, start w połowie animacji wejścia, maks. 45 ms na krok, wiadomości dłuższe niż 200 znaków
  pojawiają się od razu. Słowa nie są łamane.
- **Wyróżnianie ról** (`roles`): nadawca (czerwony), moderator (zielony), VIP (różowy) — tło i pasek
  w kolorze odznaki, także przy ukrytych odznakach; wyróżnione słowo ma pierwszeństwo.
- Motywy: Neon (poświata), Bąbelki (puls), E-sport (błysk + role), Klasyczny ciemny (role),
  Terminal (maszyna do pisania).
- `prefers-reduced-motion` wyłączało efekt i odsłanianie (tak było do 2026-12-08, zob. „Poprawka 2026-12-08”); dziś robi to „Efekty: Bez ruchu”.
- `chat-options.test.tsx` porównuje podgląd i widget SE także dla ról, efektu i czasów odsłaniania.

## Zrealizowany etap 4 — położenie, ramka i ruch czatu (2026-11-26)

- **Położenie:** czat po lewej (`layout=left`) i nad kamerką (`above`); na kamerce dodatkowo środek górnej
  i dolnej krawędzi oraz środek lewej i prawej strony (`position=top-center` itd.).
- **Ramka czatu** (`frame`, `framew`, `framec`, `framec2`, `framespd`): jednolita, gradientowa, pulsująca,
  świecąca (z poświatą do środka), płynący gradient, wirujący neon (`@property`, OBS 28+; starsze wersje
  pokażą ramkę bez ruchu), tęczowa, biegnące kreski, narożniki HUD. Pierścień to `::before` panelu
  z maską, więc przezroczysty panel zostaje przezroczysty. Panel dostaje zaokrąglenie tylko przy ramce.
- **Ruch czatu** (`panelanim`): unoszenie wiadomości, oddychanie panelu, błysk co kilka sekund, wejście przy
  starcie.
- **Wygląd:** gradient panelu (`panelgrad`, `panelc2`, `gradangle`), 11 nowych czcionek systemowych,
  pogrubiony tekst (`bold`), nicki wielkimi literami (`nameupper`), palety kolorów nicków (`namepal`:
  klasyczna, pastelowa, neonowa, ciepła, chłodna), 8 szybkich zestawów kolorów, motyw „Tęczowa ramka”.
- CSS ramki i ruchu tworzy jedna funkcja (`getChatFrameCss`) dla podglądu i widgetu SE; test porównuje
  reguły obu renderów dla każdej ramki.

## Zrealizowany etap 5 — dodatki czatu i obrazek w alertach (2026-11-26)

- **Efekt w tle czatu** (`ambient`, `ambientn`, `ambientc`): śnieg, iskierki, serduszka, bąbelki, gwiazdy,
  konfetti; 4–40 drobinek. Drobinki losuje stały generator, więc podgląd, strona OBS i widget SE rysują
  dokładnie te same (warstwa `z-index: -1` w panelu, pod wiadomościami).
- **Nagłówek czatu** (`header`: pasek, plakietka, minimalny; `headertext`, `headerlive`, `headerc`)
  z pulsującą kropką „na żywo” oraz **przypięta wiadomość** (`pinned`). Teksty są czyszczone (bez znaków
  sterujących, 40/120 znaków) i zawsze wstawiane jako tekst. Długi czat jest przycinany pod nagłówkiem.
  Wybór stylu nagłówka po raz pierwszy wpisuje tytuł „Czat na żywo” i włącza kropkę.
- **Kształt wiadomości** (`shape`): zaokrąglone, dymek z ogonkiem, skośne, sam kontur, podkreślenie
  (kontur i podkreślenie w kolorze nicku).
- **Nowi widzowie** (`firsttime`): etykieta NOWY i turkusowe wyróżnienie przy pierwszej wiadomości widza
  na kanale (tag Twitcha `first-msg=1` z danych StreamElements). Kolejność: wyróżnione słowo, nowy widz, rola.
- **Wylatujące emotki** (`burst`): pierwsza emotka wiadomości kilka razy wylatuje w górę.
- **Animated Effects:** podpis alertu może mieć obrazek lub GIF nad tekstem (adres https bez loginu,
  wysokość 40–400 px), ten sam w edytorze i w wyeksportowanym widgecie.
- CSS i dane dodatków tworzy `chat-decor.ts` dla obu renderów; testy porównują drobinki, nagłówek,
  kształty, etykietę NOWY i emotki między podglądem a widgetem SE.

## Zrealizowany etap 6 — łatwiejsze ustawianie (2026-11-26)

- Konfigurator otwiera się w trybie **Szybkie ustawienie** (przełącznik „Szybkie ustawienie / Wszystkie
  opcje”, zapamiętywany w przeglądarce). Pięć kroków: 1) gdzie czat — kafelki z rysunkiem układu, a dla
  czatu na kamerce siatka 3 × 3 z wyborem rogu; 2) styl — gotowy wygląd **bez zmiany położenia** czatu,
  plus „Losuj wygląd”; 3) kolory; 4) dodatki jednym kliknięciem (śnieg, serduszka, iskierki, nagłówek na
  żywo, etykieta NOWY, wylatujące emotki, animowana ramka, znikanie po 30 s); 5) dodanie do OBS —
  ponumerowana instrukcja z wymiarami i przycisk kopiowania adresu.
- **Cofnij / Ponów** (do 50 kroków; przeciąganie suwaka to jeden krok).
- **Ożyw podgląd:** co 2,5 s przychodzi wiadomość testowa, więc animacje i dodatki widać bez klikania.
- Ta sama instrukcja OBS jest też w panelu Browser Source.
- Logika jest w `chat-quick-setup.ts` (czyste funkcje), testy w `chat-quick-setup.test.tsx`.

## Zrealizowany etap 7 — zdarzenia na czacie, odpowiedzi i spokojny czat (2026-11-26)

- **Zdarzenia na czacie** (`events`, `eventkinds`, `eventstyle`, `eventbits`): obserwacje, suby (z liczbą miesięcy
  i plakietką T2/T3/Prime), suby w prezencie, bitsy, raidy i napiwki ze zdarzeń StreamElements (`follower-latest`,
  `subscriber-latest`, `cheer-latest`, `raid-latest`, `tip-latest`) jako wyróżnione wiersze czatu z ikoną.
  Trzy wyglądy: baner z błyskiem, świecąca ramka, jedna linia. Gift bomb to jeden wiersz (pojedyncze suby
  z `isCommunityGift` są pomijane), cheermotki („Cheer100”) znikają z tekstu, bitsy poniżej progu nie dostają
  wiersza, powtórzone zdarzenie (to samo `_id`) pojawia się raz. Waluta napiwków pochodzi z `onWidgetLoad`.
- **Odpowiedzi** (`replies`): nad odpowiedzią krótka linia „↪ @nick: …” z tagów `reply-parent-*` (zdejmowane są
  znaki ucieczki IRC i powtórzone „@nick” z początku wiadomości).
- **Wiadomości za punkty** (`points`): fioletowe wyróżnienie dla `msg-id=highlighted-message`. Kolejność wyróżnień:
  słowo, punkty, nowy widz, rola.
- **Spokojny czat** (`flood`, 0–20 wiadomości na sekundę): przy zalewie wiadomości trafiają na ekran po kolei,
  reszta czeka w kolejce (najwyżej 30, najstarsza wypada); moderacja usuwa też wiadomości z kolejki; zdarzenia
  nie czekają. Czas życia wiadomości liczy się od pokazania.
- Konfigurator: sekcja „Zdarzenia i spokojny czat”, przyciski testowych zdarzeń (włączają zdarzenia, jeśli są
  wyłączone), „Zalew czatu (20)”, testy odpowiedzi i punktów, dodatki „Zdarzenia na czacie” i „Spokojny czat”
  w szybkim ustawieniu; „Ożyw podgląd” co trzecią wiadomość wysyła zdarzenie.
- Wspólne reguły są w `chat-events.ts` (odczyt zdarzeń, szablony, kolejka `ChatPacer`, CSS); widget SE ma ich kopię.
  Szablony zdarzeń pochodzą z katalogu tłumaczeń i są dzielone na tekst i imiona — nigdy nie są HTML.
  `chat-events.test.tsx` porównuje stronę OBS i natywny widget na tym samym strumieniu zdarzeń.

## Zrealizowany etap 8 — bajery i prostsze ustawianie (2026-11-26)

- **Pasek celu** (`goal`: obserwujący / suby / bitsy / napiwki, `goaltarget`, `goalstart`, `goaltext`): pasek pod
  nagłówkiem napełnia się ze zdarzeń StreamElements, także gdy wiersze zdarzeń są wyłączone. Gift bomb liczy każdy
  sub, powtórzone zdarzenie liczy się raz. Widget SE zaczyna od licznika sesji z `onWidgetLoad`
  (`follower-session`, `subscriber-session`, `cheer-session`, `tip-session`), jeśli StreamElements go poda.
- **Pasek hype** (`hype`, `hypemax`): napełnia się, gdy czat się rozkręca (ostatnie 20 s; wiadomość = 1,
  zdarzenie = 5); pełny pasek pulsuje.
- **Konfetti przy zdarzeniach** (`confetti`): 14 drobinek przelatuje przez nowy wiersz zdarzenia (stały układ,
  ten sam w obu renderach; wyłączone przy „Efekty: Delikatne” i „Bez ruchu”).
- **Dźwięki** (`sound`: bez / zdarzenia / zdarzenia i wiadomości, `soundstyle`: dzwonek, pyknięcie, automat,
  cymbałki, `soundvol`): tworzone przez Web Audio z krótkich nut — bez plików, więc widget SE zostaje samodzielny.
  Historia na ekranie przy starcie nie gra; przy zalewie wiadomości „tik” najwyżej co 150 ms.
- **Motywy sezonowe:** Zima, Święta, Halloween, Walentynki.
- **Gotowe zestawy** (krok „Na start” w szybkim ustawieniu): Gry, Rozmowy, Turniej, Podcast, Pionowy stream,
  Spokojny wieczór — układ, wygląd i dodatki jednym kliknięciem; własna lista botów, słowa i teksty zostają
  (pusta lista botów dostaje popularne boty).
- **Styl nie kasuje zachowania:** wybór stylu zmienia tylko wygląd; filtry, boty, zdarzenia, cel, hype i dźwięki
  zostają (`CHAT_BEHAVIOUR_FIELDS`).
- **Sprawdzenie ustawień:** panel pod podglądem wykrywa typowe problemy (słaby kontrast, przezroczysty czat bez cienia,
  bardzo mały tekst, pusty nagłówek, zdarzenia bez rodzajów, konfetti bez zdarzeń, zbyt szybkie znikanie, cisza przy
  głośności 0, cel osiągnięty na starcie, czat zasłaniający kamerkę, widoczne boty) i naprawia każdy jednym kliknięciem
  albo wszystkie naraz.
- **Szukaj opcji** w trybie „Wszystkie opcje”: zostają i otwierają się tylko sekcje z pasującym tekstem (bez polskich
  znaków, np. „dzwiek”); wyczyszczenie przywraca listę.
- Logika: `chat-events.ts` (cel, hype, konfetti), `chat-sound.ts`, `chat-setup-check.ts`, `chat-quick-setup.ts`
  (zestawy); testy w `chat-gadgets.test.tsx`.

## Zrealizowany etap 9 — więcej motywów i bajery wyglądu (2026-11-26)

- **35 motywów w pięciu grupach** (wybór grupy nad siatką motywów w obu trybach): Klasyczne (m.in. Papier
  w kratkę, Noir, Złoto), Neon i gry (Cyberpunk, Synthwave, Retro 8-bit, Taktyczny FPS), Słodkie (Kawaii, Cukierki,
  Mięta, Kawiarnia), Natura (Głębia oceanu, Las nocą, Kosmos, Zachód słońca, Sakura), Sezonowe (Zima, Święta,
  Halloween, Walentynki, Jesień, Sylwester, Wielkanoc, Lato). Każdy motyw przechodzi sprawdzenie czytelności
  (test); „Minimal” dostał miękki cień tekstu, bo na przezroczystym panelu bywał nieczytelny.
- **16 zestawów kolorów** (nowe: mięta, złoto, wiśnia, północ, lawenda, kawa, limonka, czerń i biel).
- **Styl nicków** (`namestyle`): świecące, gradient, tęczowe (ruchome), z połyskiem; kolor bierze z nicku widza.
- **Wzór na tle czatu** (`pattern`, `patternc`, `patterno`): kropki, kratka, paski, karbon, fale, linie starego
  monitora — osobna warstwa panelu (ramka zajmuje `::before`/`::after`).
- **Nowe drobinki w tle:** deszcz, świetliki, płatki sakury, jesienne liście, piksele 8-bit.
- **Nowe animacje wejścia:** spadnięcie z góry, najazd (zoom), wahadło, glitch. Tryb „losowo” losuje dalej tylko
  z 7 dawnych animacji, więc nakładki z losowym stylem wyglądają jak wcześniej.
- **Kombo wiadomości** (`combo`): ta sama krótka wiadomość (do 40 znaków, bez względu na wielkość liter) wysłana
  kilka razy z rzędu to jeden wiersz z licznikiem „×N” (od ×5 ognisty); kombo przedłuża czas życia wiersza,
  moderacja zdejmuje usuniętą wiadomość z licznika. Działa tak samo na stronie OBS i w widgecie SE.
- Testy w `chat-themes.test.tsx`.

## Zrealizowany etap 10 — podgląd zawsze widoczny, pasy na kamerce, kolejne motywy (2026-11-26)

- **Podgląd nie znika przy ustawianiu:** na szerokim ekranie opcje są po lewej, a podgląd z przyciskami testowymi
  stoi po prawej (przyklejony przy przewijaniu); na wąskim ekranie podgląd jest przyklejonym paskiem u góry, a opcje
  przewijają się pod nim. Nakładka jest pomniejszana, żeby zmieściła się w całości (`FitPreview`, nigdy
  powiększana). W nagłówku podglądu jest licznik uwag ze sprawdzenia ustawień (klik przewija do listy).
- **Pasy na kamerce** (`position=dock-left|dock-right|dock-top|dock-bottom`): czat jako kolumna przez całą wysokość
  kamerki po lewej lub prawej albo pas przez całą szerokość u góry lub na dole (wysokość pasa = suwak rozmiaru
  czatu, 15–70%). Okienko w 9 miejscach kamerki działa jak dotąd; w szybkim ustawieniu pod siatką są 4 kafelki
  pasów i suwak rozmiaru.
- **Sam czat jest domyślny i pierwszy** (kafelki, pasek układów, lista). Adresy z `layout=…` zachowują swój układ.
- **14 nowych motywów (49 w 7 grupach):** Matrix (spadający zielony kod), Fantasy, Steampunk, Gotycki, Smok;
  Księżniczka, Wata cukrowa, Liliowy sen, Jednorożec (grupa „Słodkie i dziewczęce”); Zorza polarna, Hologram,
  Memphis, Lampa lava, Vaporwave (grupa „Abstrakcyjne”). Nowe drobinki: spadający kod i żarzące się iskry.
- Testy w `chat-layout.test.tsx` (domyślny układ, pasy w obu renderach, przyklejony i skalowany podgląd, Matrix).

## Zrealizowany etap 11 — 72 motywy, które naprawdę się różnią (2026-11-26)

- **23 nowe motywy** we wszystkich grupach: Tablica kredowa, Plan techniczny, Gazeta; Terminal bursztynowy, Neonowe
  miasto, Salon gier, Wyścigi; Piracki, Samuraj, Horror, Dziki Zachód; Guma balonowa, Pastel goth, Y2K, Brzoskwinia;
  Chrom, Neonowe fale, Rytm muzyki; Pustynia, Wulkan, Dżungla; Wiosna, Karnawał. Nowe efekty: nuty, mgła, wzór
  „kratka szachowa”.
- **Motywy różnią się nie tylko kolorami:** każdy opisuje 12 widocznych cech (czcionka, układ wiadomości, kształt
  dymka, ramka, drobinki, wzór, styl nicków, animacja wejścia, rodzina koloru panelu, rogi, akcent, efekt —
  `chat-look-distance.ts`). Test wymaga, żeby każde dwa motywy różniły się co najmniej 5 cechami (średnio ok. 9).
  Starsze motywy, które były zbyt podobne (np. Glass, Minimal, Compact, Jasny, Zima, Lato), dostały własny charakter
  (`LOOK_TRAITS` w `chat-presets.ts`), a ich kolory zostały.
- Na wąskim ekranie opcje, do których przewija przeglądarka (np. klawiszem Tab), zatrzymują się pod przyklejonym
  podglądem, a nie za nim.

## Zrealizowany etap 12 — motywy z charakterem (2026-11-26)

- **Ozdoby motywu** (`ornament`, `ornac`, `chat-ornaments.ts`): symbol przed każdym nickiem, duży blady emblemat
  w rogu panelu i ozdobna linia u góry — 30 symboli (kotwica, czaszka, zębatka, miecze, korona, śnieżynka, nuty…),
  zawsze w wersji tekstowej (U+FE0E), żeby OBS nie zamieniał ich na kolorowe emoji.
- **Karty wiadomości** (`shape`): dymek komiksowy (gruby kontur i cień), karteczka z taśmą (lekko przekrzywiona),
  matowe szkło, ramka pikselowa 8-bit w kolorze ramki. Wiersze zdarzeń zachowują swój wygląd; wyróżnione słowo
  pokazuje przerywany obrys (`data-highlight` w obu renderach).
- **Oprawa nicku** (`nametag`): kolorowa plakietka (czytelny kolor tła), ramka, [nawiasy], `> nick` jak w terminalu,
  podkreślenie.
- **Tekstury:** drewniane deski, przyciemnione brzegi (stara mapa), raster komiksowy.
- **Przegląd wszystkich motywów** (`THEME_IDENTITY` w `chat-presets.ts`): każdy dostał symbol i — gdzie pasuje —
  kartę, oprawę nicku lub teksturę. Piracki to teraz stara mapa skarbów (pergamin z przypalonymi brzegami, ramka jak
  lina, brązowe pismo odręczne, ☠ przy nickach); Steampunk ma mosiężne nicki w ramkach, ⚙ i drewno; Retro — ramki
  pikselowe i serca; Memphis i Guma balonowa — dymki komiksowe; Papier w kratkę — karteczki. Nowe motywy: Komiks,
  Tablica korkowa (74 motywy).
- Test różnic liczy teraz 14 cech (doszły oprawa nicku i symbol); test czytelności obejmuje karty komiksowe
  i karteczki (tekst na tle karty). Testy w `chat-identity.test.tsx`.

## Zrealizowany etap 13 — własna skórka każdego motywu (2026-11-26)

- **Skórki** (`skin`, `chat-skins.ts`): każdy motyw (74 w tym etapie, 94 od etapu 16) ma własny, ręcznie napisany zestaw reguł CSS, który
  nakłada się na wspólne części (kolory, ramka, karty, symbole) i wygrywa z nimi, bo idzie na końcu
  `getChatDecorCss`. Skórka zmienia kształt wierszy, obramowania, typografię i drobne detale, np.:
  Terminal — mrugający kursor po ostatniej wiadomości; Gazeta — inicjał (duża pierwsza litera) i justowanie;
  Tablica korkowa — karteczki w trzech kolorach na zmianę; Memphis — wiersze ułożone zygzakiem; Cukierki, Jednorożec,
  Święta — malowane paski na obramowaniu; Cyberpunk — ścięte rogi; FPS i Smok — wiersze jak strzałka i proporzec;
  Lampa lava — wiersze jak bąble wosku; Chrom — metaliczny gradient w tekście; Piracki — przerywane linie jak
  na mapie.
- Skórka dotyczy tylko wiadomości (`:not(.chat-event)`), więc wiersze zdarzeń zachowują swój wygląd;
  miała blok `prefers-reduced-motion` dla animowanych detali (tak było do 2026-12-08, zob. „Poprawka 2026-12-08”). Tekst wiadomości ma wspólną klasę `chat-text` w podglądzie,
  na stronie OBS i w natywnym widżecie StreamElements.
- Wybór skórki w konfiguratorze (lista pogrupowana według kategorii motywów, opcja „bez skórki”); motyw ustawia
  swoją skórkę sam. Stare adresy bez parametru `skin` wyglądają jak dotąd; nieznana wartość daje „bez skórki”.
- Test różnic liczy 15 cech (doszła skórka); test w `chat-identity.test.tsx` sprawdza, że każdy motyw ma własną,
  niepowtarzalną skórkę bez `url()`/`@import`, z domkniętymi nawiasami, i że trafia ona do podglądu i do widżetu.

## Zrealizowany etap 14 — sceny w tle (2026-11-26)

- **Sceny** (`scene`, `chat-scenes.ts`): animowany obrazek za wiadomościami dla 60 motywów, zbudowany ze wspólnych
  klocków: fale (nieregularne, każda warstwa płynie, faluje i kołysze się we własnym tempie), rzędy drzew, góry, miasto
  z oknami, spadające i unoszące się rzeczy (liście klonu, dębu i brzozy, pisanki, cukierki, lód, płatki), obiekty
  przelatujące co jakiś czas (ryby, statek kosmiczny, smok, ptaki, bolid, nietoperze, latające auta), fajerwerki,
  zębatki, ogień, zorza.
- Zgłoszone przez właściciela: Cyberpunk (żółte tabliczki z czarnymi etykietami nicków, ścięte rogi, megamiasto
  z neonami i latającymi autami, ramki HUD, glitch — bez nazw i znaków z gry), Cukierki (girlanda cukierków, lizaki,
  spadające słodycze), Mięta (świeża mięta: gałązka, liście, kostki lodu, bąbelki, jasne tło), Kawiarnia (markiza,
  tablica z menu, filiżanka z parą, ziarna, deski, kremowe karty), Głębia oceanu (fale na górze, promienie światła,
  ryby, wodorosty i koral, coraz ciemniej w głąb), Las nocą (sosny po bokach i w trzech planach, księżyc, mgła),
  Kosmos (komety, statek co jakiś czas, planeta z pierścieniem, gwiazdy bez pulsowania), Zachód słońca (słońce na
  horyzoncie, odblaski na wodzie, chmury, wyspa, ptaki), Jesień (klon, dąb, brzoza w kolorach jesieni, gałąź),
  Sylwester (fajerwerki nad miastem), Wielkanoc (spadające pisanki), Lato (morze z falami i żaglówką, palma, słońce),
  Matrix (deszcz kodu w tle, każda wiadomość na ciemnej płytce, bez przyciemniania starszych), Magia (krąg magiczny,
  księżyc, świetliste kule), Steampunk (zębatki, rura z parą, manometr), Smok (ogień z boku z płomieni i iskier, smok
  w oddali), Zorza polarna (falujące kurtyny z promieniami, góry), Gazeta (stary papier: plamy, zagięcie, przypalone
  brzegi), Wyścigi (asfalt, krawężniki, szachownica, ślady opon, bolid, światła startowe).
- Dalsze motywy z tematem dostały swoje sceny (zima, święta, Halloween, walentynki, wiosna, karnawał, sakura,
  pustynia, wulkan, dżungla, piracki, samuraj, horror, Dziki Zachód, gotycki, księżniczka, jednorożec, wata cukrowa,
  liliowy sen, kawaii, bąbelki, pastel goth, Y2K, brzoskwinia, synthwave, vaporwave, neonowe miasto, salon gier,
  retro 8-bit, rytm muzyki, neonowe fale, e-sport, FPS, noir, hologram, Memphis, lampa lava, złoto, tablica kredowa,
  plan techniczny, komiks, tablica korkowa). Proste style (Glass, Minimal, Klasyczny…) zostają bez sceny.
- Każda scena to cały obrazek od góry do dołu, bo wiadomości mogą być na dole, u góry albo na całej wysokości:
  miasta (Cyberpunk, Neonowe miasto) stoją na ziemi w trzech planach z ulicą na dole, a sceny, którym brakowało dołu,
  dostały go (zaspy i bałwan, prezenty, cmentarz, łąka, staw, rzeka lawy, paprocie, wyspa, martwe drzewo, łuki,
  wzgórza, chmury, statek i cegły w grach, korektor na podłodze, projektor hologramu, grzyby, zębatki i rura, skały
  pod smokiem, lada z słojami kawy, fajerwerki niżej). Test pilnuje, żeby każda scena miała coś w dolnej połowie.
- Czytelność: wiadomość rozmywa
  to, co jest tuż za nią, i przyciemnia to za jasnym tekstem albo rozjaśnia za ciemnym (`CHAT_SCENE_BACKDROP`,
  `backdrop-filter`); jasny tekst dostaje lekki cień. Motywy z jasną sceną mają jasne karty i ciemny tekst.
  Animacje zatrzymywały się przy `prefers-reduced-motion` (tak było do 2026-12-08, zob. „Poprawka 2026-12-08”).
- Czat ma pierwszeństwo: pusty czat pokazuje scenę i cząsteczki w pełni, a w miarę przybywania wiadomości ustępują
  (`data-chat-level` 0–3 na panelu, liczony z liczby widocznych wiadomości względem `maxMessages`; scena 100% → 80% →
  62% → 48%, cząsteczki 85% → 42%, płynne przejście 1,4 s). Tak samo w podglądzie, na stronie OBS i w widżecie
  StreamElements (test w `chat-scenes.test.tsx`). Wiadomości, które zniknęły po czasie, przywracają scenę.
- Pomiar (Edge bez okna, 60 motywów, 6 chwil animacji): tekst ukryty, zrzut i kontrast koloru tekstu z prawdziwymi
  pikselami za każdą linią (10. percentyl). Przed poprawką sceny psuły kontrast m.in. w motywach Lampa lava (5,5 → 1,8),
  Zima (8,4 → 2,7), Liliowy sen, Zorza, Vaporwave i Pustynia. Po poprawce żadna scena nie obniża kontrastu tekstu poniżej
  poziomu tego samego motywu bez sceny o więcej niż 10% (Zima 8,8, Zorza 7,5, Vaporwave 9,3, Lampa lava 5,6 = bez sceny).
  Po dodaniu dolnych części pomiar powtórzony dla czatu na dole i u góry (`chatAnchor: top`): tak samo, żaden motyw
  poniżej progu (po przygaszeniu blasku w motywie Złoto i poświaty słońca w Zachodzie słońca).
- Bezpieczeństwo: znaczniki sceny są stałe (tylko stałe z pliku, bez tekstu od kogokolwiek), bez `url()`, skryptów
  i obrazków z sieci. Test sprawdza też poprawność każdej ścieżki SVG i to, że każda użyta animacja ma swoje
  `@keyframes`, oraz zgodność sceny w podglądzie, na stronie OBS i w widżecie StreamElements (`chat-scenes.test.tsx`).
- Wybór sceny w konfiguratorze („Scena w tle”); motyw ustawia swoją scenę sam. Stare adresy bez `scene` wyglądają jak
  dotąd. Test różnic liczy 16 cech (doszła scena).

## Zrealizowany etap 15 — emotki 7TV nakładane i emotki kanału w podglądzie (2026-11-27)

- Sprawdzone na żywo (konto SE właściciela, nakładka „Test emotek 7TV i FFZ”): StreamElements dołącza do wiadomości
  emotki Twitcha, 7TV, FFZ i BTTV, a widżet rysuje je wszystkie jako obrazki. SE nie podaje jednak, które emotki 7TV
  są „zero-width”, i pomija niepubliczne emotki 7TV.
- **Emotki nakładane** (`chat-emote-sources.ts`): strona OBS i widżet StreamElements pytają raz 7TV o listę kanału
  (numer kanału z tagu `room-id` wiadomości) i globalną, ponownie po 15 minutach. Emotka zero-width zaraz po emotce
  (same spacje między) leży na niej, wyśrodkowana, tej samej wysokości (do 4 warstw); w innym miejscu stoi sama.
  Niepubliczne emotki 7TV ze słów wiadomości są dodawane; emotki od SE zostają przy swoim obrazku. Bez emotek nic nie
  idzie do 7TV.
- Pierwsza wiadomość też nakłada (poprawka 27.11 po teście na żywo): widżet pyta 7TV już przy `onWidgetLoad`, gdy SE
  poda `channel.providerId`, a wiadomości, które przyjdą przed pierwszą odpowiedzią 7TV dla kanału, czekają na nią
  najwyżej 1,5 s (strona OBS tak samo, `SevenTvCache.ready`). Moderacja usuwa też czekające wiadomości, powtórzone
  `msgId` liczy się raz.
- Widżet SE ma kopię reguł; jedyne adresy w jego kodzie to dwa adresy API 7TV (testy osłonowe dopuszczają tylko
  `https://7tv.io/v3/`). Obrazki dalej tylko z CDN emotek.
- **Emotki kanału w podglądzie:** w „Emotki” pole z nazwą kanału na Twitchu i „Wczytaj”. FFZ znajduje kanał po nazwie
  i podaje numer, 7TV znajduje swoich użytkowników (GraphQL v4); potem 7TV, BTTV i FFZ kanału oraz globalne 7TV.
  „Z emotkami”, „Ożyw podgląd” i zalew używają wtedy emotek kanału (z nakładaną, gdy kanał ją ma). Zapamiętywana jest
  tylko nazwa kanału. Bez kanału próbka „swarmRain” pokazuje nakładanie na rysowanej emotce.
- Testy: `chat-emote-sources.test.tsx` (odczyt list, nakładanie, odświeżanie, wczytywanie kanału, zgodność podglądu,
  strony OBS i widżetu SE na tej samej wiadomości).

## Zrealizowany etap 16 — spokojne czaty: „Efekty”, „Tło czatu” i grupa Stonowane (2026-12-03)

- Prośba właściciela: nie każdy streamer chce tło i mnóstwo efektów, więc dużo łagodnych, uboższych w efekty
  możliwości dla każdego.
- **Dwa ustawienia działające z każdym motywem** (`effects`, `backdrop`; `chat-display.ts`), przyciski w szybkim
  ustawianiu (krok „Styl”) i w panelu „Presety”. Zostają przy zmianie motywu, losowaniu i gotowych zestawach;
  „Reset” wraca do pełnych efektów i tła z motywu.
  - **Efekty:** Pełne (jak dotąd) / Delikatne (nic nie krąży w tle: bez cząsteczek, efektu nowej wiadomości, wybuchu
    emotek i konfetti, ramka i nicki stoją, scena zatrzymana; nowa wiadomość wjeżdża spokojnie, najwyżej 450 ms) /
    Bez ruchu (wiadomości pojawiają się i znikają od razu; ruszają się tylko animowane emotki).
  - **Tło czatu:** Z motywu (jak dotąd) / Gładkie (panel w kolorze motywu, bez sceny i wzoru) / Bez tła (same
    wiadomości na obrazie z gry: bez panelu, ramki, sceny i cząsteczek; jasny tekst dostaje mocny cień, średnio jasny
    (pomarańczowy, szary) czarny kontur, nicki w stylach poświata/gradient/tęcza/połysk ciemną krawędź, a ciemny tekst
    kartę w kolorze panelu motywu).
- Zapisane ustawienia zostają takie, jak je wybrał streamer; podgląd, strona OBS i widżet StreamElements rysują
  `chatDisplayConfig(config)` i dokładają `getChatDisplayCss`, więc wyglądają tak samo. Sprawdzenie ustawień patrzy na
  to, co widać. Przy pełnych efektach i tle z motywu nic się nie zmienia, a parametry `effects` i `backdrop` trafiają do
  adresu tylko wtedy, gdy różnią się od domyślnych — stare adresy i adresy motywów są identyczne jak przedtem.
- Notatki z przyciskiem powrotu tam, gdzie ustawienie coś chowa (wygląd, ramka i ruch, dodatki, animacje, krok
  „Dodatki” w szybkim ustawianiu). Nic nie przełącza się samo.
- **Nowa grupa „Stonowane”** (pierwsza po „Wszystkie”, 20 motywów dopisanych na końcu, więc stara kolejność siatki
  zostaje): Sam tekst, Napisy filmowe, Kontury, Killfeed (FPS), Belka TV, SMS-y, Bilet, Szkic ołówkiem, Cytaty, Tryb
  nocny, Lo-fi wieczorem, Edytor kodu, Wysoki kontrast, Telegazeta, Ogród zen, Plakat szwajcarski, Czytnik e-booków,
  Paragon, Poczta lotnicza, Stary pulpit. Bez scen, cząsteczek i zapętlonych animacji — charakter niesie krój pisma,
  kształt i kolor (19 różnych krojów, trzy układy wiadomości, 9 przezroczystych i 11 z panelem, 4 bez animacji wejścia).
  Każdy ma własną skórkę (np. zębaty dół paragonu, numery linii w edytorze, wycięcia biletu, paski poczty lotniczej).
- Razem 94 motywy w ośmiu grupach. Losowanie w szybkim ustawianiu zostaje w wybranej grupie i odrzuca kolory, które
  psułyby kontrast. Wybór sceny nie pokazuje grup bez scen.
- Testy: `chat-display.test.tsx` (adresy, 94 motywy × 3 × 3 bez ostrzeżeń, zachowanie Delikatnych / Bez ruchu /
  Gładkiego / Bez tła, ten sam CSS i te same dodatki w podglądzie, na stronie OBS i w widżecie, zachowanie ustawień,
  notatki), `chat-subtle.test.tsx` (reguły spokoju, czytelność na grze, skórki w obu rendererach, pierwsza grupa)
  oraz dwie nowe pary w porównaniu podglądu z widżetem (`chat-options.test.tsx`).
- Przegląd wizualny (Edge bez okna, strona OBS z próbnym czatem): 20 nowych motywów i wszystkie 94 z „Bez tła” na
  jaskrawym obrazie z gry, 60 scen w „Delikatnych” obok pełnych. Zatrzymane sceny stoją w poprawnym kadrze (najwyżej
  brakuje chwilowych rzeczy, np. fajerwerku), więc żadna nie jest ukrywana (`SCENES_HIDDEN_WHEN_PAUSED` pusty). Na
  obrazie z gry ginęły nicki w ozdobnych stylach i pomarańczowy tekst Edytora kodu — stąd krawędź nicków i kontur.
- Poprawki po przeglądzie kodu (11 potwierdzonych uwag):
  - „Bez tła” z ciemnym tekstem: wiersze w kolorze roli, pierwszej wiadomości, punktów kanału i wyróżnionego słowa
    kładą swój odcień na karcie (ta sama kolejność co w rendererach), a wiersze zdarzeń, przypięta notka, cel i hype
    dostają kartę; przy jasnym tekście te ramki dostają ten sam cień co wiadomości (`getChatDisplayCss`).
  - Sprawdzenie ustawień ocenia narysowany wygląd (`checkChatSetup(config, tytuł, chatDisplayConfig)`), a „Napraw”
    przy kontraście wybiera kolor, który przechodzi na tym, co naprawdę widać (gradient panelu przy „Bez tła” już
    nie blokuje poprawki).
  - Notka `obsLab.bez_tla_ukryte` z przyciskiem powrotu: w kroku „Dodatki” szybkiej konfiguracji (gdy włączona ramka
    albo cząsteczki) oraz w sekcjach „Ramka i ruch czatu” i „Dodatki czatu”. Wyszukiwarka opcji znajduje „Efekty”
    i „Tło czatu” (`chatDisplaySearchText`) i pokazuje je pod polem wyszukiwania.
  - Skórki Stonowanych malują kartę i papier kolorami z ustawień (dymek, a w Poczcie lotniczej panel), więc motyw
    kolorów i „Napraw” trafiają w to, co narysowane; domyślne wyglądy są te same. Jednokolorowy nick, który ginąłby
    na karcie (Napisy, Killfeed, SMS, Bilet, Szkic, Poczta), bierze kolor tekstu. Teletekst kładzie pasek na panelu
    (gradient zostaje). Znaczki skórek przy nicku ustępują nawiasom i znakowi zachęty, numery linii Edytora mają
    rozmiar i wysokość linii czatu, małe litery Lo-fi i Zen tylko bez „Nicki wielkimi literami”, margines Biletu jest
    taki sam w podglądzie i w widżecie.

## Zrealizowany etap 17 — to, co naprawdę narysowane, i nicki dopasowane do tła (2026-12-04)

- Prośba właściciela: dalsze ulepszenia i poprawki spokojnych czatów. Przegląd 94 motywów × 10 motywów kolorów × 3
  rodzaje tła pokazał, że sprawdzenie ustawień, „Bez tła” i kolory nicków patrzyły na ustawienia, a nie na to, co
  maluje skórka (np. biała karta Jasnego, zielony tekst Matrixa, przezroczyste Bąbelki).
- **Narysowana powierzchnia** (`chatSkinSurface` w `chat-skins.ts`): każda skórka mówi, co kładzie pod tekstem —
  przezroczystą poświatę (liczy się jak brak karty), własne kolory karty albo panelu, dymek z ustawień, własny kolor
  tekstu (Matrix, Ocean) i własną tabliczkę nicka. `chatTextBackdrop`, „Bez tła”, kontrast i „Napraw” korzystają z niej
  we wszystkich trzech rendererach. Test pilnuje, żeby tabela zgadzała się z CSS skórek.
- **„Dopasuj kolory nicków do tła”** (`nameFit`, w sekcji nicków obok „Czytelne kolory nicków”): na jasnej karcie za
  jasny nick ciemnieje, na ciemnej za ciemny jaśnieje (kroki po 1/20 aż do kontrastu 3, odcień zostaje), a gdy pod
  jasnym tekstem nie ma nic stałego (Bąbelki, przezroczysty panel), nick dostaje ciemną obwódkę. Włączone w nowych
  ustawieniach i motywach; w adresie `namefit=1` tylko gdy włączone, brak parametru = wyłączone, więc stare adresy OBS
  i zapisane ustawienia wyglądają jak dotąd. Widżet StreamElements ma tę samą funkcję (`fitNick`, `nickBehind`).
- Nowa uwaga sprawdzenia: „Nicki słabo widać na tle wiadomości” (gdy co najmniej co czwarty typowy kolor nicka ma
  kontrast poniżej 3), „Napraw” włącza dopasowanie. Losowanie wyglądu odrzuca też takie zestawy.
- Poprawki:
  - „Bez tła”: ciemny tekst dostaje kartę w kolorze, na którym się czyta (panel, dymek albo biel), także przy kształcie
    szkła; skórka z przezroczystą poświatą nie zostawia ciemnego tekstu na grze; każdy nick ma ciemną krawędź; tytuł
    nagłówka „Minimalny” dostaje cień albo kartę według swojego koloru.
  - Belka TV, SMS-y, Bilet i Szkic kładą wiersze zdarzeń, przypiętą notkę, cel, hype i nagłówek na swojej karcie;
    nicki Biletu i Szkicu zachowują gradient, tęczę i połysk; Edytor kodu przy ogonku i skosie dymka trzyma numery
    linii w rynnie.
  - Odpowiedź (linia „w odpowiedzi do”) ma kolor tekstu także w widżecie. Bąbelki mają miękki cień tekstu.
  - Notki: „Bez tła” przy cieniu tekstu, wyciszone konfetti przy „Efektach”; tekst o stylu mówi, że „Efekty” i „Tło
    czatu” zostają.
- Poprawki po przeglądzie kodu (5 potwierdzonych uwag i 6 kolejnych z dowodami z sond):
  - Dopasowanie nicków widzi grę przez półprzezroczystą kartę lub panel (karta nałożona na czarną i na białą grę;
    `CHAT_NICK_SOLID_OPACITY`, po trzeciej rundzie każde krycie poniżej 100%). Wcześniej karta Killfeedu 60% po motywie kolorów liczyła się jak pełna
    i nicki ciemniały, co na ciemnej grze dawało gorszy wynik niż bez dopasowania (sonda: 341 takich przypadków → 0).
    Sprawdzenie tekstu i uwaga o nickach dalej oceniają samą kartę (od 50% jak pełna), więc nie ostrzegają przy
    zwykłym ciemnym panelu.
  - Nick w ramce („box”) stoi na swojej ciemnej płytce 28% (`CHAT_BOX_TAG_PLATE`), więc dopasowuje się do niej (Bilet
    i Szkic płytkę zdejmują).
  - „Bez tła” z ciemnym tekstem na skórce z przezroczystą poświatą: karta, którą rysuje ekran, liczy się też dla nicków
    i sprawdzenia (`chatForcedCard`, koniec fałszywego „brak tła”). Reguły karty i odcieni wierszy mają
    `:nth-child(n)`, więc wygrywają z poświatą nieparzystych wierszy Klasycznego, który ma teraz w tabeli i poświatę,
    i dymek.
  - Kosmos maluje wiersze na 55%, więc liczy się jak poświata: „Bez tła” znów daje cień i obwódkę nicków (jak w etapie
    16). Test tabeli wymaga co najmniej 85% krycia od skórki opisanej jako pełna karta.
  - Linia odpowiedzi ma kolor tekstu w pełnym kryciu: domyślny wygląd zostaje (prawie biały), a na jasnych kartach
    przestaje być biała na białym.
  - Stonowane: tytuł nagłówka „Minimalny” i nazwy zdarzeń na karcie zachowują swój kolor, dopasowany do karty
    (także przy „Bez tła” z ciemnym tekstem).
  - Uwaga „Nicki słabo widać” nie zgłasza tęczowych nicków (stałe kolory) ani nicków, które skórka już maluje kolorem
    tekstu (`chatSkinRepaintsNick`, jedno źródło dla tej reguły).
- Poprawki po drugiej rundzie przeglądu (5 ważnych uwag i drobiazg):
  - Przezroczyste poświaty skórek (`wash` w tabeli, np. granat Kosmosu 55%, Ocean, Y2K) liczą się dla nicków jako
    przyciemnienie albo rozjaśnienie panelu pod wierszami. Sprawdzenie tekstu ocenia sam panel jak dotąd, bo z poświatą
    gotowe motywy Ocean i Y2K dostawałyby fałszywą uwagę o kontraście (4,0–4,1).
  - Skórki Stonowane z ramkami na karcie (`boxesOnCard`) dopasowują kolor tytułu nagłówka do swojej karty, a ekran
    „Bez tła” nie dokłada mu wtedy cienia ani drugiej karty.
  - Skórka maluje nick kolorem tekstu tylko tam, gdzie dopasowanie nie sięga (dymek poniżej 50%); od 50% nick
    dopasowuje się sam.
  - Nazwy zdarzeń czytają się także na 34% odcieniu koloru zdarzenia w stylu „Baner”.
  - Płytka ramki leży tylko pod nickiem zwykłym i świecącym (gradient, tęcza i połysk malują nick tłem); Papier ją
    zdejmuje; Chrom maluje nick swoim metalem, więc nie ma czego dopasować ani o czym ostrzegać.
- Poprawki po trzeciej rundzie (sonda wiersz po wierszu: 8 gier × motywy × kolory nicków z Twitcha):
  - Tylko w pełni kryjąca karta zasłania grę (`CHAT_NICK_SOLID_OPACITY` = 100): przy karcie 90% ciemna gra
    przyciemnia jasną kartę na tyle, że nick dopasowany do samej karty czytał się gorzej niż bez dopasowania (np. Ocean
    z nickiem w ramce: 3,6 → 2,5). Karta „Bez tła” liczy się tak samo z kryciem dymka.
  - Wiersze wyróżnione (słowo, punkty kanału, pierwsza wiadomość, rola) zamieniają dymek na delikatny odcień, więc ich
    nick dopasowuje się do tego, co tam naprawdę jest (`chatTintedNickBackdrop`, `nickBehindTinted` w widżecie): panelu
    albo gry. Komiks i karteczka, skórki z własną kartą i „Bez tła” zachowują kartę; Klasyczny zachowuje poświatę, ale
    traci dymek. Przykład: Matrix + Fiolet, moderator z czerwonym nickiem — wcześniej ciemnoczerwony na granatowym
    panelu (1,1), teraz jasny (≥ 3).
  - Dopasowanie nigdy nie czyta się gorzej niż sam kolor: gdy kierunek do czerni albo bieli nie daje kontrastu 3 na
    wszystkim, co może być za nickiem (np. karta 60% nad ciemną i nad jasną grą), próbuje drugiego kierunku (kolor
    pośredni, np. niebieski #0000ff → #3333ff czyta się i na czarnym, i na białym), a gdy i to nie wystarcza, bierze
    krok o najlepszym najgorszym kontraście. Wcześniej kończył na czerni albo bieli, co potrafiło pogorszyć wynik.
    Widżet ma te same kroki (test porównuje 400 losowych par).
  - Po przeglądzie tej rundy (3 potwierdzone uwagi, 1 odrzucona):
    - Nazwy zdarzeń i tytuł nagłówka na karcie Stonowanych oraz na karcie „Bez tła” dopasowują się do karty tak, jak
      jest rysowana: poniżej 100% przez nią prześwituje gra (`chatCardOverGame`, wspólne dla nicków, nazw i tytułu).
      Wcześniej np. Kawaii bez tła miało nazwy zdarzeń z kontrastem 2,5–2,9 na karcie 90% nad ciemną grą (sonda:
      1326 nazw, teraz 0 poniżej 3).
    - „Bez tła”: wiersz wyróżniony ma odcień na karcie, którą rysuje ekran (`chatBareCard`, wspólne z
      `getChatDisplayCss`), także tam, gdzie skórka ma swój wzór wierszy (karteczki Korkowej tablicy). Nick dopasowuje
      się do tej karty z odcieniem i płytką ramki, a nie do karteczek, których tam nie ma.
    - Odcienie wierszy (14% ról, pierwszej wiadomości i punktów, 18% wyróżnienia; tylko włączone) liczą się w tle nicka
      na wierszach wyróżnionych. Szkło, komiks, karteczka i karta skórki rysują się nad odcieniem, więc tam nick widzi to
      samo co w zwykłym wierszu.
    - Odrzucona: jasny nick na średniej karcie idzie w stronę czerni, choć krok w stronę bieli też by wystarczył — tak
      działa przyjęta reguła kierunku, a oba wyniki mają kontrast co najmniej 3.
  - Wynik sondy: przypadki „dopasowanie pogarsza nick” na danej grze spadły z ok. 22 400 do 69. Wszystkie to Killfeed
    (karta 60%, np. z motywem Las i nickiem w ramce albo z motywem Zachód i rolami): karta jest tam ciemna na czarnej
    grze i jasna na białej i żaden kolor nie czyta się na obu. Licząc najgorszy przypadek przez wszystkie gry naraz, dopasowanie w podstawowych zestawach nigdy
    nie jest gorsze.
- Zostaje otwarte (sprzed etapu 17): sprawdzenie tekstu liczy kartę od 50% jak pełną, więc Miętowy po motywach
  Ocean, Las, Cukierki, Wiśnia i Północ ma na czarnej grze ciemny tekst na karcie 72% z kontrastem 2,4–2,9 (9 przypadków
  w sondzie). Pomogłoby mocniejsze krycie karty w tych zestawach — do decyzji właściciela.
- Wiersz wyróżniony traci dymek (od LIVE). Gdy przez to tekst nie czyta się wcale (kontrast < 3, a na dymku czyta się
  lepiej), odcień kładzie się na dymek zamiast go zastąpić (`chatTintKeepsBubble`, sam CSS w `getChatDisplayCss`, oba
  renderery). Ocena osobno na czarnej i na białej grze, z panelem takim, jak jest rysowany (także poniżej 50%): dymek
  musi podnieść najgorszy z nich i nie może pogorszyć żadnego, chyba że tekst nadal się tam czyta (≥ 3). Sondy: gotowe
  zestawy — 32 z 4794 (Miętowy po motywach kolorów z włączonymi rolami), kontrast ok. 1,0 → 2,2–4,5, żaden gotowy motyw
  w ustawieniach fabrycznych się nie zmienia; słabe panele 0–60% × dymek 50–100% — 3570 z 15 504 wyglądów zmienionych,
  żaden z wyróżnionymi wierszami czytelnymi wcześniej (≥ 3 na obu grach), żaden gorszy, CSS zgodny z modelem.
- Dymek skośny rysuje się tylko w `::before` z `--chat-bubble` (wiersz zostaje przezroczysty), więc tam odcień z dymkiem
  idzie do tej zmiennej, a nie w tło wiersza — bez prostokąta pod skosem (`cardRule`; to samo w „Bez tła” i przy
  wymuszonej karcie). Skórki, które chowają tę warstwę (Halloween, Muzyka), nie rysują skośnego dymka wcale: model to
  wie (`chatSkinHidesShapeLayer`), więc test tekstu i nicki nie liczą na dymek, którego nie ma, a wyróżnione wiersze tam
  się nie zmieniają. Kosmetyka do wiadomości: przy skosie i zachowanym dymku pasek roli w większości chowa się pod
  skośną kartą (odcień zostaje widoczny); pasek rysują renderery, więc to zostało bez zmian.
- Testy: nowy `chat-drawn.test.tsx` (tabela skórek a CSS z kryciem, jasne skórki × motywy kolorów, wymuszony tekst,
  szkło, każdy motyw bez tła, nicki dopasowane w TS i w widżecie, prześwitująca karta, płytka ramki, Kosmos, ramki
  Stonowanych, uwaga o nickach, notki, dopasowanie nigdy gorsze od koloru, ten sam `fitNick` w widżecie, wiersze
  wyróżnione z odcieniami, Korkowa tablica bez tła, nazwy zdarzeń i tytuł na prześwitującej karcie, odcień na dymku
  tylko tam, gdzie tekst bez niego się nie czyta: słaby panel, osobno czarna i biała gra, skos, Halloween i Muzyka) i
  cztery nowe pary podglądu z widżetem w `chat-options.test.tsx`.
- Przegląd wizualny (Edge bez okna, strona OBS z próbnym czatem na jaskrawym obrazie z gry): Jasny + Fiolet i Killfeed
  + Mięta z dopasowaniem i bez, Bąbelki, ramki zdarzeń SMS-ów i Belki TV, Bilet z gradientem, Szkic z tęczą, Edytor
  z ogonkiem i skosem, szkło i Neon bez tła, Matrix po „Napraw”; po przeglądzie: Killfeed + Fiolet po „Napraw”
  z dopasowaniem i bez, Klasyczny i Bąbelki bez tła z ciemnym tekstem, SMS-y + Fiolet z nagłówkiem, Jasny z nickiem
  w ramce, Kosmos bez tła; po trzeciej rundzie: Matrix + Fiolet i Miętowy + Fiolet z wyróżnionymi rolami (z
  dopasowaniem i bez), Korkowa tablica + Grafit bez tła z rolami i nickiem w ramce.

### Poprawka 2026-12-08 — efekt w tle przy ograniczonym ruchu (błąd z LIVE)

- Zgłoszenie streamera: „Śnieg” w tle czatu nic nie pokazuje, „Iskierki” dają gwiazdki, reszta nic. Przyczyna: przy
  `prefers-reduced-motion: reduce` (w Windows wyłączone „Efekty animacji” albo „Dopasuj dla uzyskania najlepszej
  wydajności”; Edge, Chrome i źródło przeglądarki OBS biorą to z systemu) oba renderery zatrzymują cząsteczki,
  a śnieg, serduszka, bąbelki, konfetti, deszcz, płatki, liście, piksele, kod, iskry i nuty startują poza panelem —
  zostawały tam (0 z 16 widocznych). Iskierki, gwiazdy, świetliki i mgła startują w panelu.
- Pierwsza naprawa (3f6e2029) tylko rozkładała nieruchome cząsteczki po panelu. Źródło przeglądarki OBS (CEF) bierze
  to ustawienie z Windows i nie da się go wyłączyć w OBS, więc u takiego streamera stał cały czat (wejścia wiadomości,
  emotki, sceny, efekty, ramki, nicki).
- Decyzja właściciela 2026-12-08: czat **nie słucha** ustawienia systemu. Usunięte wszystkie reguły
  `prefers-reduced-motion` czatu: w `chat-decor.ts` (cząsteczki, kombo, nicki, cel, pasek hype), `chat-events.ts`,
  `chat-scenes.ts`, `chat-skins.ts`, w stylu `CameraChatWidget.tsx` i w widżecie SE. Podgląd też, żeby wyglądał jak
  stream. Kto chce spokojny czat, wybiera „Efekty: Delikatne” albo „Bez ruchu” (`chat-display.ts`) — to działa tak
  samo w podglądzie, na stronie OBS i w widżecie SE. Nieruchome cząsteczki (`chatAmbientStillTops`) usunięte.
- Przy zwykłym ruchu nic się nie zmienia (stare adresy OBS wyglądają tak samo). Sprawdzone w Edge bez okna przy
  `reducedMotion: reduce` i bez niego: śnieg, iskierki i serduszka ruszają się (16 z 16, 0 zatrzymanych) na stronie OBS,
  w wyeksportowanym widżecie SE i w podglądzie konfiguratora. Test `chat-motion.test.tsx`: żaden renderer (podgląd
  i widżet SE) nie ma `prefers-reduced-motion` dla każdego efektu w tle, sceny, skórki, stylu nicka i każdego
  gotowca; przypięte pierwsze cząsteczki śniegu, kodu i mgły (stare adresy).
- Dla gałęzi z emotkami (`chat-emotes`, oparta na f986daa5): jej zmiany w linii reduced-motion `CameraChatWidget.tsx`
  i w bloku `@media (prefers-reduced-motion)` widżetu SE dadzą konflikt — rozwiązanie: usunąć regułę/blok w całości.

## Zrealizowany etap świąteczny — „Święta i zima” (2026-12-09)

- Prośba właściciela (2026-12-08): więcej efektów świątecznych i bardziej dopracowanych. Projekt: trzy propozycje
  (dopracowanie, rozmach, praktyka streamera) ocenione przez sędziego; budowa według jednej specyfikacji.
- **Nowa grupa „Święta i zima”** (druga, zaraz po Stonowanych): Święta, Wigilia, Girlanda świateł, Kominek, Pierniki,
  Jemioła i ostrokrzew, Cukrowa laska, Świąteczny sweter, Zima, Sylwester. „Sezonowe” zostają bez nich. Razem 101 motywów
  w dziewięciu grupach.
- **Przerysowane:** Święta (aksamitny wieczór: choinka z warstwami igieł, bombkami, światełkami i złotą gwiazdą,
  girlanda z kokardą i szklanymi lampkami, wiszące bombki, zaspa z prezentami; karta z aksamitu w złotej ramce) i Zima
  (las świerków w świetle księżyca; ciemna oszroniona karta naprawiła stary spadek kontrastu 24% → ok. 0%).
- **Nowe motywy** (każdy z własną sceną i skórką): Wigilia (granatowa noc, pierwsza gwiazda, wioska z ciepłymi oknami,
  rzadko przelatujące sanie), Girlanda świateł (spokojna: ciepłe lampki wokół panelu), Kominek (półka ze skarpetami
  i świecami, ogień w dole, cegły), Pierniki (lukier na okapie, wiszące lukrowane pierniki, piernikowy domek), Jemioła
  i ostrokrzew (ciemna zieleń i złoto, karty z obrysem), Cukrowa laska (jedyny jasny motyw: białe karty, ciemny tekst,
  wiszące laski i miętówki), Świąteczny sweter (dzianina z norweskim wzorem i pomponami, prawie bez ruchu).
- **Nowe efekty w tle dla każdego motywu:** Śnieżynki (prawdziwe sześcioramienne płatki w trzech głębiach, bliskie
  tylko przy bokach; dalekie płatki tylko spadają, bez kołysania, co odciąża OBS), Lampki choinkowe (girlanda
  szklanych żarówek na kablu; biały kolor = kolorowe lampki; przy kotwicy u góry jeden płytki łuk przypięty do obu
  bocznych krawędzi tuż nad dolną), Złote błyski. Rysowane w CSS, ruch tylko przez transform i krycie. Szybki wybór
  „Śnieg” liczy Śnieżynki jako śnieg (Zima i Wigilia pokazują go jako włączony, klik wyłącza).
- **Nowy ozdobnik:** bałwan (⛄︎ jako znak tekstowy, nie kolorowa emotka).
- **Czytelność starszych wiadomości:** Święta, Wigilia, Kominek, Pierniki, Cukrowa laska i Sweter nie wygaszają
  starszych wiadomości (półprzezroczysta karta odsłaniała ostry rysunek pod tekstem). Stare adresy OBS zachowują
  swoje `fade` — żeby to zobaczyć na żywo, trzeba wybrać motyw ponownie albo wyłączyć „Wygaszanie starszych”.
- **Scena zna kotwicę czatu** (`HolidayLook.topCss` / `bottomCss`, tylko dla motywów świątecznych): przy kotwicy u góry
  wiszące części (bombki, skarpety i wieniec, pierniki ze sznurkami, pompony swetra, bliskie lampki, jemioła) gasną,
  gdy przybywa wiadomości, więc nic nie wystaje spomiędzy wierszy; przy kotwicy u dołu ściągacz swetra cofa się na
  poziomach 2–3. Przy pustym czacie kreska oddzielająca jest ukryta (nie przecina prezentów, kominka ani domku).
- **Dopracowania po przeglądzie:** girlanda Świąt rysowana na szerszym płótnie (4 łuki z kokardą pośrodku) zachowuje
  grubość do ok. 960 px szerokości, a bombki wiszą na kablu przy każdej szerokości; tylna żyłka Girlandy świateł wisi
  na przedniej, a nie w powietrzu; sanie i miętówka przesuwają się przez `transform` (bez pracy układu strony).
- Kod: wspólne narzędzia scen w `chat-scene-kit.ts` (przeniesione z `chat-scenes.ts` bez zmiany wyniku: 58 pozostałych
  scen i wszystkie stare efekty w tle bajt w bajt takie same), każdy motyw świąteczny ma swój plik w `holiday-scenes/`.
  Skórki świąteczne chowają duży symbol w rogu, gdy rysują scenę (leżał na rysunku); z „Tło: zwykłe” symbol zostaje.
  „Efekty: Delikatne / Bez ruchu” zatrzymują teraz także części sceny rysowane w `::before` / `::after`.
- Lekkość dla OBS: test „holiday scenes stay light” (≤ 36 000 znaków i ≤ 400 elementów na scenę, nic się nie porusza
  przez właściwości układu, żaden ruchomy element ani jego rodzic nie ma filtra, brak animacji SMIL). Na pełnym czacie
  migotanie, kołysanie i płatki z przodu się zatrzymują: reguły poziomów mają `!important`, bo styl wpisany w element
  inaczej je wygrywał (sprawdzone w przeglądarce: 0 ruchomych części tam, gdzie scena ma stać).
- Strażnicy: `chat-scene-pins.test.tsx` trzyma sumy sha256 58 starych scen (obie kotwice), `chat-motion.test.tsx`
  sumy 15 starych efektów w tle — zmiana wspólnego narzędzia, która ruszy stary adres OBS, wywala test. Sumy
  generuje się na nowo tylko celowo.
- Przegląd adwersaryjny (poprawność, wygląd, wydajność, testy; każde znalezisko sprawdzone przez sceptyka): 29
  potwierdzonych uwag, wszystkie poprawione (dwie ostatnie w kolejnej rundzie, zob. niżej). Testy mutacyjne łapią
  39/39 celowo wprowadzonych błędów.
- **Lżej dla OBS (2026-12-09, „zrób poprawki”):** pomiar głównego wątku (CDP, 6 wiadomości) we wszystkich dziewięciu
  motywach znalazł wartości, które kazały OBS przeliczać stronę w każdej klatce; zastąpione odpowiednikami ruszanymi
  tylko przez `transform` / krycie:
  - Święta: ramka „gradient” (złoto `#e9c46a` → stare złoto obrysu kart `#b8860b`) zamiast oddychającej „glow”;
    Śnieżynki (gęstość 8) zamiast klasycznego śniegu spadającego przez `top` — razem ok. 85% mniej pracy (projekt
    trzymał klasyczny śnieg tylko dla starych adresów i testu; stare adresy i tak niosą swoje `ambient`).
  - Zima: ramka „gradient” (błękit `#7dd3fc` → głębszy lód `#38bdf8`, widoczny także na jasnych grach) zamiast
    „glow” — ok. 80% mniej.
  - Wigilia: cienka złota ramka „solid” 1 px zamiast oddychających narożników (animowały `inset`) — ok. 80% mniej.
  - Kominek: Świetliki (gęstość 8, ciepłe drobiny; w edytorze widnieją jako „Świetliki”) zamiast żarzących się iskier
    wznoszących się przez `top` — ok. 75% mniej; iskry nad ogniem rysuje dalej sama scena.
  - Pozostałe pięć motywów nie miało takiego źródła. Stare adresy OBS zachowują swoje `frame` / `ambient` (wartości
    są zawsze w adresie; test to sprawdza). Pilnuje tego test „no holiday look gives OBS main-thread work in every
    frame” (ramka, drobiny i ruch panelu tylko przez transform / krycie).
  - Zostało: przy pustym czacie promienie gwiazdy i 3 iskry Świąt obracają się jako elementy SVG (ok. 80 ms na 4 s);
    przenieść je na owijki HTML przy następnym przejściu sceny (scena ma 35,8 tys. z 36 tys. znaków limitu).
- Testy konfiguratora (`chat-layout.test.tsx`): lista efektów w tle w kolejności i z własnymi nazwami, podpowiedź
  o białych lampkach tylko przy lampkach i obok pola koloru, nowe efekty w podglądzie tak jak na stronie OBS (także po
  zmianie ilości), bałwan na liście symboli, grupa „Święta i zima” druga z 10 motywami; 24/24 mutacji złapanych.
- Kontrast (`measure-contrast.mjs`, kotwica u dołu i u góry): żaden z dziewięciu motywów nie traci więcej niż 1%;
  Jemioła i Girlanda poprawiają kontrast. Podgląd, strona OBS i widżet SE — ta sama scena i te same efekty w tle przy
  obu kotwicach (test parzystości).

## Zrealizowany etap 18 — emotki: odporność, długie wiadomości, Power-upy i nakładki BTTV (2026-12-04)

- Prośba właściciela: „ulepsz” emotki po wydaniu V6.3.1 (etap 15 jest na żywo). Podgląd, strona OBS i widżet
  StreamElements robią to samo; testy porównują je na tych samych wiadomościach.
- **Odporność:**
  - Obrazek, który się nie wczytał (emotka usunięta z zestawu, chwilowy błąd CDN): emotka pokazuje swoją nazwę,
    a warstwa, odznaka i kopia wybuchu emotek po prostu znikają, nigdy ikona zepsutego obrazka. Nowe wiadomości
    pomijają taki adres przez 3 minuty, potem próbują znowu (`CHAT_IMAGE_RETRY_MS`, najwyżej 500 adresów); wiersze
    już na ekranie zostają, jakie są.
  - Nieudana odpowiedź 7TV nie kasuje znanych emotek; kanał jest pytany znowu po minucie, nie po 15 minutach.
    404 znaczy, że kanał nie ma konta 7TV. Zawieszone zapytanie poddaje się po 10 s.
- **Nakładanie:** warstwy dzielą jedną komórkę siatki (stos jest szeroki jak najszersza warstwa, wszystko wyśrodkowane,
  jak w 7TV), więc szeroka nakładka nie zasłania słów obok. Bardzo szerokie emotki zmniejszają się do szerokości
  wiersza bez spłaszczania — pojedyncze i w stosie z nakładką (każda warstwa zachowuje swoje proporcje).
- **Nakładki BTTV:** cvMask, cvHazmat i świąteczne czapki (SoSnowy, IceCold, CandyCane, ReinDeer, TopHat, SantaHat)
  leżą na emotce przed nimi, jak w BTTV. API BTTV nie ma na to flagi, więc są rozpoznawane po numerze emotki
  (`BTTV_ZERO_WIDTH_IDS`). Modyfikatory BTTV (`w!`, `h!` itd.) nie trafiają na listę emotek.
- **Power-up „Gigantify an Emote”** (tag `msg-id=gigantified-emote-message`): ostatnia emotka wiadomości jest duża,
  4 × wysokość emotki, najwyżej 112 px jak na Twitchu, nigdy mniej niż w wierszu z samych emotek
  (`chatGiantEmotePx`). Taka wiadomość nie dołącza do „×2” poprzedniej (jak zdarzenia, a przy włączonym wyróżnieniu
  także wiadomości za punkty kanału i pierwsze wiadomości nowych widzów z „NOWY”), więc nie chowa się w cudzym wierszu.
- **Ostre duże emotki:** powyżej 56 px (wiersz z samych emotek przy dużym rozmiarze, emotka gigant) brany jest większy
  plik, gdy jest znany (Twitch 3.0, 7TV 4x/3x, FFZ 4, BTTV 3x). Gdy większy plik się nie wczyta, emotka bierze zwykły;
  nazwa pokazuje się dopiero, gdy nie wczyta się żaden. W podglądzie emotki FFZ kanału są animowane, gdy kanał ma ich
  animowane wersje.
- **„Maks. długość” tnie po znalezieniu emotek:** emotka razem z warstwami mieści się cała albo wypada, nigdy nie
  zostaje ucięta w tekst („KEK…”). Wiadomość, która zaczyna się od emotki (spacje przed nią się nie liczą), zachowuje
  ją, więc nie kurczy się do samego „…”. Tekst tnie się po całych znakach.
- **Znak powtórzonej wiadomości:** Chatterino i rozszerzenie 7TV dopisują do powtórzonej wiadomości niewidoczny znak
  (U+034F, U+E0000), żeby Twitch jej nie odrzucił. Znika już przy przyjęciu wiadomości (strona OBS i widżet tak samo),
  więc nie jest tekstem: wiadomość z samych emotek zostaje duża, „×2” łączy powtórki, a wyróżnione słowa, filtr komend
  i losowy ruch widzą ten sam tekst. Wiadomość, w której są tylko takie znaki (także rozdzielone spacjami), nie robi
  pustego wiersza. Znak znika też
  z tekstu zdarzenia: powtórzony „Cheer100” nie zostawia pustej linii pod cheerem, a losowy ruch wiersza zdarzenia jest
  ten sam na stronie OBS i w widżecie.
- **Strona OBS robi to co widżet:** komendy i ignorowani użytkownicy odpadają od razu, więc nie zajmują miejsca
  w spokojnym czacie i nie czekają na 7TV. Moderacja w czasie czekania na pierwszą odpowiedź 7TV usuwa tylko
  wiadomości, które wtedy czekały; późniejsze wiadomości tego samego widza pokazują się normalnie.
- **Moderacja „×N” w widżecie:** gdy moderator usunie pierwszą wiadomość wiersza z powtórkami, wiersz pokazuje
  następną powtórkę (jej autora, odznaki, emotki) i mniejszą liczbę, jak strona OBS; zostaje na swoim miejscu. Wiersz,
  który już znika, znika od razu. Wiersz „×N”, który po moderacji wraca na ekran, ma swoją liczbę, a usunięte
  wiadomości przestają się liczyć do paska hype (jak na stronie OBS). Wiersz, który już znikał i wraca na ekran, bo
  moderacja zabrała nowszą wiadomość, dalej znika (jak na stronie OBS), zamiast wjeżdżać od nowa.
- Widżet SE pyta 7TV przy wczytaniu tylko o kanał na Twitchu (numer kanału z innej platformy nie idzie do 7TV).
- Wiadomość ma najwyżej 100 różnych emotek (powtórzona liczy się raz): tak liczone są emotki podane przez
  StreamElements (jedna pozycja na każde wystąpienie) i dopisywane niepubliczne emotki 7TV — tak samo w podglądzie, na
  stronie OBS i w widżecie, więc ściana jednej emotki nie blokuje emotki za nią.
- **Emotki kanału w podglądzie:** pole przyjmuje nazwę, `@nazwę`, `#nazwę` albo adres kanału (`twitch.tv/…`, popout,
  moderator, embed, subs), do 100 znaków. Zła nazwa, samo `@`/`#`, adres bez nazwy kanału (`twitch.tv/`) i adres
  strony Twitcha, która nie jest kanałem (`twitch.tv/videos/…`, `directory` itd.), dostają komunikat od razu, bez
  zapytań; przy pustym polu „Wczytaj” jest nieaktywne. Zapamiętana jest tylko poprawna nazwa kanału (adres ucięty
  przez starszą wersję nie wraca do pola). Gdy BTTV, FFZ albo 7TV kanału nie
  odpowie, zamiast liczby jest „?” i „Nie odpowiedziało: …. Spróbuj ponownie.”; gdy nie odpowie tylko globalna lista
  7TV, liczby zostają, a komunikat wymienia „7TV (emotki globalne)”. Gdy przy szukaniu kanału nie odpowiada FFZ ani
  7TV, komunikat mówi o błędzie zamiast „nie ma takiego kanału”.
- Opisy w panelu transmisji mówią, że emotki Twitcha, BTTV, FFZ i 7TV są sprawdzone na żywo.
- Bez zmian: wiersze zdarzeń (suby, raidy, cheery) pokazują tekst bez emotek; wiersze „×N” w widżecie po moderacji
  tylko tracą usunięte wiadomości (strona OBS układa je od nowa, zob. niżej).
- Poprawki po przeglądzie kodu (12 potwierdzonych uwag, opisane wyżej): moderacja „×N” w widżecie, znak powtórki
  zdejmowany przy przyjęciu (wyróżnienia, losowy ruch, pusty wiersz), limit 100 różnych emotek liczony tak samo, emotka
  po spacjach przy cięciu, adresy stron Twitcha oraz adres i `#`/`@` bez nazwy w polu kanału, `#nazwa`, embed i subs,
  osobny komunikat o globalnej liście 7TV, Power-up (i wiadomość za punkty) poza „×2”, kurczenie stosów, zapasowy plik
  emotki, opis pierwszej emotki.
- Drugi przegląd (samych poprawek; 14 potwierdzonych uwag): poprawione tu — zdania o pustym polu i o znikającym
  wierszu, losowy ruch zdarzeń ze znakiem powtórki, pusta linia po powtórzonym „Cheer100”, „×N” wiersza, który wraca
  na ekran, pasek hype po moderacji (widżet), „NOWY” poza „×2”, limit 100 różnych emotek od StreamElements, ucięty
  adres zapamiętany przez starszą wersję. Zostawione na osobny etap (starsze, tylko przy włączonych „×N”, dźwiękach
  albo pasku hype): strona OBS trzyma 100 ostatnich wiadomości, a widżet 100 wierszy, więc przy ponad 100 powtórkach
  wiersz „×N” na stronie OBS zaczyna się odświeżać, starsze wiersze znikają, a pasek hype nie liczy powyżej 100
  wiadomości; po moderacji strona OBS układa „×N” od nowa (może połączyć lub rozdzielić wiersze), a widżet tylko
  odejmuje; strona OBS gra dźwięk nowej wiadomości, gdy moderacja zmienia pierwszą wiadomość wiersza „×N”.
- Trzecie sprawdzenie (poprawek drugiego przeglądu; cztery niezależne przeglądy, każda uwaga odtworzona przez osobnego
  sprawdzającego, losowe przebiegi widżetu i strony OBS na setkach ziaren): poprawione — wiersz, który już znikał,
  a po moderacji wraca na ekran (starsza różnica widżetu), i test paska hype z powtórkami „×N” (żaden test nie łączył
  ich wcześniej, więc powrót starego wywołania, np. przy łączeniu gałęzi, wywracałby widżet przy każdej powtórce bez
  czerwonego testu). Zostawione: nazwa kanału zapamiętana przez
  starszą wersję z „@” na początku (wpisane „@@nazwa”) nie wraca do pola; wystarczy wpisać ją raz.
- Testy: `chat-emote-sources.test.tsx` (27 nowych, razem 37: odporność 7TV, zepsute obrazki i zapasowy plik, długość
  i emotka po spacjach, znak powtórki (też w tekście zdarzenia), Power-upy, „×N”, jego moderacja i powrót na ekran,
  znikający wiersz po moderacji, pasek hype po moderacji (też z „×N”), „NOWY” i wiadomości za punkty poza „×2”,
  nakładki BTTV, limit 100 różnych emotek (też od StreamElements), filtry i moderacja na stronie OBS, szerokie emotki
  i stosy, platforma przy wczytaniu, pole kanału i zapamiętana nazwa; zgodność podglądu, strony OBS i widżetu SE).
  Sprawdzenie mutacjami: 19 celowo zepsutych zmian etapu i 43 zepsute poprawki po trzech sprawdzeniach — każdą wykrywa
  co najmniej jeden test.
- Pomysły na dalej: zmiany zestawu 7TV na żywo (EventAPI, bez czekania 15 minut), modyfikatory BTTV i FFZ (odbicie,
  poszerzenie), osobiste emotki i kosmetyki 7TV, Shared Chat (emotki kanału, z którego przyszła wiadomość), emotki
  w wierszach zdarzeń.

## Kierunek następnych etapów

1. **Animacja tekstu wiadomości:** wejście znakami/słowami, maska reveal,
   podkreślenia i wyróżnienie nowej wiadomości (bez migotania starych).
2. **Opcjonalne dodatki wizualne:** iskry, konfetti, elektryczne obramowanie,
   niewielki glow wokół nowej wiadomości. Efekty ze 104-elementowej galerii
   są inspiracją lub przyszłym źródłem warstw, nie globalnym tłem czatu.
3. **Kolejka i priorytety z PR #8:** kolejka czatu i pierwszeństwo zdarzeń są w etapie 7;
   zostają testy rAF, awatary i dynamiczne podpisy.
4. **Wspólny panel diagnostyki:** zapis/replay anonimowej sekwencji zdarzeń
   i porównania A/B, bez ściągania prywatnych danych widzów.
5. **Ręczne OBS/StreamElements QA** i dopiero po nim publikacja.

## Granice prac

- Nie zmieniamy backendu, API turniejów ani danych turniejowych.
- Nie dokonujemy automatycznego merge `main` lub PR #8 bez
  rozwiązania nakładających się zmian.
- Nie uruchamiamy produkcyjnego wdrożenia Replit.
