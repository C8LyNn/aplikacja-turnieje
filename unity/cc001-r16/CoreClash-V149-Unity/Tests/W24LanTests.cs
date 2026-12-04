using System;
using System.IO;
using CoreClash.Networking;

// CC-001 W24, 2026-12-04. The owner: "now the problem is that other people's firewalls block the
// game". It was not their firewalls. Since 2026-11-24 a host listened on the address it was given
// as its own, and the menu gives 127.0.0.1 - so a game created for "the same Wi-Fi" listened on its
// own computer only and no other computer could join it. Every network test until then had both
// copies on one computer, joined by 127.0.0.1, and passed. Reproduced on the build of the day: the
// host "listens on 127.0.0.1", a guest coming by the computer's network address gets "the game did
// not respond". A game a player creates listens for the network again; only a test asks for less.
public static partial class Program
{
    static void W24LanTests()
    {
        Test("W24 same Wi-Fi: a game a player creates listens for the whole network; only a test keeps to this computer",()=>{
            Eq("0.0.0.0",LanEndpoint.ListenAddress(false));
            Eq("127.0.0.1",LanEndpoint.ListenAddress(true));
            string Read(string path)=>File.ReadAllText(Path.Combine(projectRoot,path));
            string session=Read("Assets/CoreClash/Networking/NgoGameSession.cs"),panel=Read("Assets/CoreClash/Networking/NgoLanLobby.cs"),smoke=Read("Assets/CoreClash/Testing/NgoSmokeDriver.cs");
            // The listening address no longer follows the host's own address.
            True(session.Contains("public bool Host(string hostAddress,ushort port,bool thisComputerOnly=false)"));
            True(session.Contains("transport.SetConnectionData(true,hostAddress,port,LanEndpoint.ListenAddress(thisComputerOnly));"));
            False(session.Contains("hostAddress==\"127.0.0.1\"?"));
            // The menu asks for the network in so many words; the smoke asks for this computer unless told otherwise.
            True(panel.Contains("link.Host(\"127.0.0.1\",DefaultGamePort,false);"));
            True(smoke.Contains("link.Host(address,port,!options.ContainsKey(\"lan\"))"));
        });

        Test("W24 same Wi-Fi: Player 2 can type the address the host shows, with or without the port",()=>{
            True(LanEndpoint.TryParseAddress("192.168.1.23:7777",7777,out var address,out var port));Eq("192.168.1.23",address);Eq((ushort)7777,port);
            True(LanEndpoint.TryParseAddress("  192.168.1.23  ",7777,out address,out port));Eq("192.168.1.23",address);Eq((ushort)7777,port);
            True(LanEndpoint.TryParseAddress("10.0.0.5:8000",7777,out address,out port));Eq("10.0.0.5",address);Eq((ushort)8000,port);
            foreach(string bad in new[]{"",null,"   ","abc","192.168.1.23:0","192.168.1.23:99999","192.168.1.23:77a","192.168.1.23:","255.255.255.255","0.0.0.0","http://192.168.1.2","192.168.1.2/","192.168.1","192.168.1.2:7777:1",new string('1',80)})
            {
                False(LanEndpoint.TryParseAddress(bad,7777,out address,out port));Eq((ushort)0,port);
            }
            // The screens: the host shows its address, the guest's field takes it, and both say what a firewall does.
            string panel=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Networking/NgoLanLobby.cs"));
            True(panel.Contains("\"ADRES TEJ GRY\""));True(panel.Contains("lanAddress=hostIp==null?\"\":hostIp+\":\"+GamePort();"));
            True(panel.Contains("||LanEndpoint.TryParseAddress(invitation,DefaultGamePort,out invitedHost,out invitedPort);"));
            True(panel.Contains("Zapora Windows na tym komputerze musi przepuścić grę"));True(panel.Contains("zagrajcie przez INTERNET"));
        });
    }
}
