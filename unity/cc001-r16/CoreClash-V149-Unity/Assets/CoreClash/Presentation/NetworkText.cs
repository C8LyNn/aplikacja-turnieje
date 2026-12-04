using System;

namespace CoreClash.Presentation
{
    // What a player is told about the connection (W24, 2026-12-03). The session keeps its own status
    // in English for the logs and the tests ("HOST P1 · P2 connected · authoritative"), and that is
    // what the multiplayer panel used to print - in a game that is otherwise in Polish, and to a
    // player who has just lost the host in the middle of a match. A player reads this instead: plain
    // words, in the game's language. A status this table does not know is shown as it is.
    public static class NetworkText
    {
        struct Line
        {
            public string key,en,pl;public bool prefix;
            public Line(string key,string en,string pl,bool prefix=false){this.key=key;this.en=en;this.pl=pl;this.prefix=prefix;}
        }
        static readonly Line[] lines=
        {
            // Before and while a game is being made or joined.
            new Line("Choose Create Game or Join Game","Create a game or join one.","Załóż grę albo dołącz do gry."),
            new Line("HOST P1 · WebSocket :","Your game is open. Waiting for Player 2…","Twoja gra jest otwarta. Czekam na Gracza 2…",true),
            new Line("HOST P1 · Internet Relay · waiting for P2","Your game is open. Waiting for Player 2…","Twoja gra jest otwarta. Czekam na Gracza 2…"),
            new Line("HOST P1 · P2 connected · authoritative","Player 2 is here.","Gracz 2 dołączył."),
            new Line("Joining the game as Player 2…","Joining the game as Player 2…","Dołączasz do gry jako Gracz 2…"),
            new Line("Joining Internet Relay as Player 2…","Joining the game as Player 2…","Dołączasz do gry jako Gracz 2…"),
            new Line("Preparing your Internet game…","Preparing your Internet game…","Przygotowuję grę przez Internet…"),
            new Line("Joining the Internet game…","Joining the Internet game…","Dołączam do gry przez Internet…"),
            new Line("Connecting to Unity Gaming Services…","Connecting to the game server…","Łączę z serwerem gry…"),
            new Line("Creating a private two-player Internet game…","Creating a private game for two…","Zakładam prywatną grę dla dwóch osób…"),
            new Line("Finding the invited Internet game…","Looking for the game of your invitation…","Szukam gry z zaproszenia…"),
            new Line("P2 connected · awaiting authoritative state","Connected. Waiting for the host…","Połączono. Czekam na gospodarza…"),
            new Line("P2 · in the lobby","You are in the lobby.","Jesteś w poczekalni."),
            new Line("P2 · authoritative state received","You are in the match.","Jesteś w meczu."),
            new Line("P2 · host accepted intent ","You are in the match.","Jesteś w meczu.",true),
            new Line("Host rejected intent: ","The host did not take that shot. Try again.","Gospodarz nie przyjął tego strzału. Spróbuj jeszcze raz.",true),
            new Line("Disconnected","Disconnected.","Rozłączono."),
            // Something went wrong.
            new Line("Player 2 disconnected. Waiting for a player to rejoin.","Player 2 has lost the connection. The match waits - they can join this same game again.","Gracz 2 stracił połączenie. Mecz czeka - może dołączyć do tej samej gry jeszcze raz."),
            new Line("Connection to the host was lost. You can join again or play locally.","The connection to the host was lost. If the host still has the game open, join it again - the match waits for you.","Połączenie z gospodarzem zostało przerwane. Jeśli gospodarz ma nadal otwartą grę, dołącz do niej jeszcze raz - mecz na ciebie czeka."),
            new Line("The host has ended the game.","The host has ended the game. Create a new game or join another.","Gospodarz zakończył grę. Załóż nową grę albo dołącz do innej."),
            new Line("Could not join the game. Check that the host is still running and try again.","Could not join. Check that the host still has the game open, then try again.","Nie udało się dołączyć. Sprawdź, czy gospodarz ma otwartą grę, i spróbuj ponownie."),
            new Line("This game already has a Player 2. Choose another room.","This game already has a second player. Choose another one.","Ta gra ma już drugiego gracza. Wybierz inną."),
            new Line("This game already has two players. Ask the host to create another game.","This game already has two players. Ask the host to create another one.","Ta gra ma już dwóch graczy. Poproś gospodarza, żeby założył nową."),
            new Line("That game code is invalid. Copy the current code from the host and try again.","That game code is not valid. Copy the current code from the host and try again.","Ten kod gry jest nieprawidłowy. Skopiuj aktualny kod od gospodarza i spróbuj ponownie."),
            new Line("That game code has expired or could not be found. Ask the host for the current code.","That game code has expired or does not exist. Ask the host for the current one.","Ten kod gry wygasł albo nie istnieje. Poproś gospodarza o aktualny kod."),
            new Line("Too many connection attempts. Wait a moment, then try again.","Too many tries. Wait a moment, then try again.","Za dużo prób połączenia. Odczekaj chwilę i spróbuj ponownie."),
            new Line("Internet services are not available for this game. Check the Unity Cloud project services, or choose LAN.","Internet play is not available right now. Choose the same Wi-Fi, or try again later.","Gra przez Internet jest teraz niedostępna. Wybierz tę samą sieć Wi-Fi albo spróbuj później."),
            new Line("Could not connect to the Internet game. Check your connection and game code, then try again. LAN is also available.","Could not connect over the Internet. Check your connection and the game code, then try again. You can also play on the same Wi-Fi.","Nie udało się połączyć przez Internet. Sprawdź sieć i kod gry, potem spróbuj ponownie. Można też zagrać w tej samej sieci Wi-Fi."),
            new Line("The connection for the match could not be made. If this keeps happening, a firewall, an antivirus or the network is blocking it.","The connection for the match could not be made. If this keeps happening, a firewall, an antivirus or the network (school, company) is blocking it: let Core Clash reach the Internet (outgoing TCP 37000-37100) or use another network, such as a phone hotspot.","Nie udało się zestawić połączenia do rozgrywki. Jeśli to się powtarza, blokuje je zapora, antywirus albo sieć (szkolna, firmowa): zezwól Core Clash na Internet (wychodzące TCP 37000-37100) albo użyj innej sieci, np. hotspotu z telefonu."),
            new Line("The game server could not be reached. Check your Internet connection, and that no firewall or antivirus is blocking the game.","The game server could not be reached. Check your Internet connection. If it works, a firewall or an antivirus may be blocking Core Clash - let the game reach the Internet.","Nie udało się połączyć z serwerem gry. Sprawdź Internet. Jeśli działa, grę może blokować zapora albo antywirus - zezwól Core Clash na dostęp do Internetu."),
            new Line("This Internet game has ended. Create or join a new game, or play on LAN.","This Internet game has ended. Create a new one or join another.","Ta gra przez Internet się skończyła. Załóż nową albo dołącz do innej."),
            new Line("Internet play needs a linked Unity Cloud project.","Internet play is not set up in this version. Play on the same Wi-Fi.","Gra przez Internet nie jest ustawiona w tej wersji. Zagraj w tej samej sieci Wi-Fi.",true),
            new Line("The Internet connection stopped. Check your connection, then create or join a game again.","The Internet connection stopped. Check your connection, then create or join a game again.","Połączenie przez Internet zostało przerwane. Sprawdź sieć, potem załóż grę albo dołącz jeszcze raz."),
            new Line("The local network connection stopped. Create or join a game again.","The connection on your network stopped. Create or join a game again.","Połączenie w sieci lokalnej zostało przerwane. Załóż grę albo dołącz jeszcze raz."),
            new Line("The game did not respond. Check the invitation and try again.","The game did not answer. Check the address - and the host's Windows firewall must let the game through. Or play over the Internet, where no firewall stands in the way.","Gra nie odpowiada. Sprawdź adres - a Zapora Windows u gospodarza musi przepuścić grę. Albo zagrajcie przez Internet, tam zapora nie przeszkadza."),
            new Line("The connection could not start. Choose a game and try again.","The connection could not start. Choose a game and try again.","Nie udało się rozpocząć połączenia. Wybierz grę i spróbuj ponownie."),
            new Line("The game could not be created. Try Create Game again.","The game could not be created. Try again.","Nie udało się założyć gry. Spróbuj jeszcze raz."),
            new Line("The game could not send its state. Create a new game and try again.","The game could not reach Player 2. Create a new game and try again.","Gra nie mogła połączyć się z Graczem 2. Załóż nową grę i spróbuj ponownie."),
            new Line("The host sent unusable game state. Try joining again.","The host's game could not be read. Join again - both players need the same version of the game.","Nie udało się odczytać gry gospodarza. Dołącz jeszcze raz - obaj gracze muszą mieć tę samą wersję gry."),
            new Line("Host state rejected by adapter.","The host's game could not be read. Both players need the same version of the game.","Nie udało się odczytać gry gospodarza. Obaj gracze muszą mieć tę samą wersję gry."),
            new Line("Create the game on Windows; this device can join as Player 2.","The game is created on a Windows computer; this device can join as Player 2.","Grę zakłada komputer z Windows; to urządzenie może dołączyć jako Gracz 2."),
            new Line("Use a valid host IP or paste an invitation.","Type the host's address or paste an invitation.","Wpisz adres gospodarza albo wklej zaproszenie."),
            new Line("Use a valid host address and gameplay port.","Type a valid address and game port.","Wpisz poprawny adres i port gry."),
        };
        static bool Find(string status,out Line found)
        {
            found=default;
            if(string.IsNullOrEmpty(status))return false;
            foreach(var line in lines)
                if(line.prefix?status.StartsWith(line.key,StringComparison.Ordinal):string.Equals(status,line.key,StringComparison.Ordinal)){found=line;return true;}
            return false;
        }
        public static bool Known(string status)=>Find(status,out _);
        public static string Show(string status)=>string.IsNullOrEmpty(status)?"":Find(status,out var line)?Lang.T(line.en,line.pl):status;
    }
}
