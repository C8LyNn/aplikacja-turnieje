using System;
using System.Net;
using System.Net.Sockets;
namespace CoreClash.Networking
{
    public static class LanEndpoint
    {
        // Where a host listens. A game made for "the same Wi-Fi" must be reachable by the other
        // computers of the network: every address of this one. Only a test that keeps both players
        // on one computer listens on the loopback address alone.
        //   2026-12-04: since 2026-11-24 the listening address had followed the host's OWN address,
        //   and the menu passes 127.0.0.1 for that - so every game created from the menu listened
        //   on this computer only and no other computer could join it ("the game did not respond").
        //   The owner's team took it for their firewalls. Every network test until then had both
        //   copies on one computer, joined by 127.0.0.1.
        public const string EveryAddress="0.0.0.0",ThisComputerOnly="127.0.0.1";
        public static string ListenAddress(bool thisComputerOnly)=>thisComputerOnly?ThisComputerOnly:EveryAddress;
        // "192.168.1.23" or "192.168.1.23:7777", as a player may type or paste it (the port is the game's own when left out).
        public static bool TryParseAddress(string text,ushort defaultPort,out string address,out ushort port)
        {
            address=null;port=0;if(string.IsNullOrWhiteSpace(text)||text.Length>64)return false;
            text=text.Trim();int colon=text.LastIndexOf(':');string host=colon<0?text:text.Substring(0,colon);
            port=defaultPort;
            if(colon>=0&&!ushort.TryParse(text.Substring(colon+1),System.Globalization.NumberStyles.None,System.Globalization.CultureInfo.InvariantCulture,out port)){port=0;return false;}
            if(!TryNormalize(host,port,out address)){port=0;return false;}
            return true;
        }
        public static bool TryNormalize(string host,ushort port,out string address)
        {
            address=null;if(port==0||string.IsNullOrWhiteSpace(host)||host.Length>64)return false;
            host=host.Trim();if(host.Equals("localhost",StringComparison.OrdinalIgnoreCase))host="127.0.0.1";
            if(!IPAddress.TryParse(host,out var ip)||ip.AddressFamily!=AddressFamily.InterNetwork||ip.ToString()!=host)return false;
            byte first=ip.GetAddressBytes()[0];if(first==0||first>=224||IPAddress.Broadcast.Equals(ip))return false;
            address=ip.ToString();return true;
        }
    }
}
