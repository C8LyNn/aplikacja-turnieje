using System;
using System.IO;
using CoreClash.Networking;
using CoreClash.Presentation;

// CC-001 W24, 2026-12-04. The owner: "other people's firewalls block the game" - played over the
// Internet. Found on the build of fcf024f9: a host waiting with its game code had a TCP socket
// listening on 0.0.0.0 (Unity Transport opens one for every WebSocket server, and Netcode binds a
// relay host to every address) - nothing ever connects to it, but Windows asks its user about the
// firewall the moment a program listens. And a host whose network lets nothing out to the relay
// still showed a game code nobody could join; whoever failed was told only "could not connect".
// The transport itself is Unity's and runs only in the player: these tests hold the wiring in the
// source and the words; the sockets are looked at on the build (net_sockets.ps1).
public static partial class Program
{
    static void W24InternetFirewallTests()
    {
        Test("W24 Internet: a host only connects outwards - its one listening socket stays on this computer",()=>{
            Eq("127.0.0.1",LanEndpoint.ThisComputerOnly);
            string Read(string path)=>File.ReadAllText(Path.Combine(projectRoot,path));
            string session=Read("Assets/CoreClash/Networking/NgoGameSession.cs"),driver=Read("Assets/CoreClash/Networking/NgoRelayHostDriver.cs");
            // The host goes through the constructor; a guest, who never listens, is set up as before.
            True(session.Contains("if(hosting)NgoRelayHostDriver.Arm(transport,relay);else transport.SetRelayServerData(relay);"));
            // Whatever the start does, the next driver is made the usual way.
            True(session.Contains("try{started=hosting?manager.StartHost():manager.StartClient();}finally{NgoRelayHostDriver.Disarm();}"));
            // Armed: a direct server on this computer, any free port. When the driver is made: a relay transport, built by the transport itself.
            True(driver.Contains("transport.SetConnectionData(true,LanEndpoint.ThisComputerOnly,0,LanEndpoint.ThisComputerOnly);"));
            int becomesRelay=driver.IndexOf("transport.SetRelayServerData(relay);",StringComparison.Ordinal),built=driver.IndexOf("transport.CreateDriver(transport,out driver,",StringComparison.Ordinal),oneUse=driver.IndexOf("UnityTransport.s_DriverConstructor=null;Used=true;",StringComparison.Ordinal);
            True(oneUse>0&&becomesRelay>oneUse&&built>becomesRelay,"one use, then relay data, then the transport's own construction");
            // A same-Wi-Fi game is not touched by any of this: it still asks for the network in so many words.
            True(session.Contains("transport.SetConnectionData(true,hostAddress,port,LanEndpoint.ListenAddress(thisComputerOnly));"));
        });

        Test("W24 Internet: a game code is shown only when the relay has answered, and a blocked connection is called by its name",()=>{
            string internet=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Networking/NgoInternetSession.cs"));
            True(internet.Contains("if(hosting?relayUp:link.TransportConnected)break;"));
            True(internet.Contains("if(!relayUp)throw new RelayUnreachableException();"));
            False(internet.Contains("hosting?!link.TransportRunning"));
            string blocked="The connection for the match could not be made. If this keeps happening, a firewall, an antivirus or the network is blocking it.";
            string unreachable="The game server could not be reached. Check your Internet connection, and that no firewall or antivirus is blocking the game.";
            True(internet.Contains("return \""+blocked+"\";"));True(internet.Contains("return \""+unreachable+"\";"));
            bool polish=Lang.Polish;
            try
            {
                Lang.Polish=true;
                string told=NetworkText.Show(blocked);
                True(told.Contains("zapora")&&told.Contains("antywirus")&&told.Contains("37000-37100")&&told.Contains("hotspot"),told);
                told=NetworkText.Show(unreachable);
                True(told.Contains("Sprawdź Internet")&&told.Contains("zapora")&&told.Contains("antywirus"),told);
                Lang.Polish=false;
                True(NetworkText.Show(blocked).Contains("37000-37100"));True(NetworkText.Show(unreachable).Contains("firewall"));
            }
            finally{Lang.Polish=polish;}
        });
    }
}
