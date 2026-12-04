using Unity.Netcode.Transports.UTP;
using Unity.Networking.Transport;
using Unity.Networking.Transport.Relay;

namespace CoreClash.Networking
{
    // W24, 2026-12-04. The owner: "other people's firewalls block the game" - and, asked which way
    // they played, "over the Internet". A host of a game over the Internet only ever connects
    // outwards, to the relay. Unity Transport's WebSocket interface nevertheless opens a real TCP
    // listening socket for every server, and Netcode binds a relay host to 0.0.0.0: a port open to
    // the whole network that nothing ever connects to (seen on the build of fcf024f9: "listening
    // TCP 0.0.0.0:52506" on a host waiting with its game code). Windows sees a program start to
    // listen and asks its user whether the firewall should let it through - in the one way of
    // playing that needs no leave from a firewall. In a browser the same interface does not listen
    // at all and hosts through the relay all the same, so the socket serves nothing.
    // The socket cannot be left out without changing the package, but it can be kept to this
    // computer, and Windows does not ask about a socket no other computer can reach. Netcode binds
    // a *direct* server to the address the game gives it, and asks the driver constructor for the
    // driver only after it has chosen that address. So the transport is set up as a direct server
    // on 127.0.0.1 with any free port, and is turned into a relay transport at the moment its
    // driver is made - by the transport's own, unchanged construction.
    sealed class NgoRelayHostDriver:INetworkStreamDriverConstructor
    {
        readonly RelayServerData relay;
        // Did the last armed start go through this constructor? (For the log and the smoke.)
        public static bool Used {get;private set;}
        NgoRelayHostDriver(RelayServerData relay){this.relay=relay;}
        public static void Arm(UnityTransport transport,RelayServerData relay)
        {
            Used=false;
            transport.SetConnectionData(true,LanEndpoint.ThisComputerOnly,0,LanEndpoint.ThisComputerOnly);
            UnityTransport.s_DriverConstructor=new NgoRelayHostDriver(relay);
        }
        // After the start, whether it came through here or failed before: the next driver - a guest's,
        // a same-Wi-Fi game's - is made the usual way.
        public static void Disarm(){if(UnityTransport.s_DriverConstructor is NgoRelayHostDriver)UnityTransport.s_DriverConstructor=null;}
        public void CreateDriver(UnityTransport transport,out NetworkDriver driver,out NetworkPipeline unreliableFragmented,out NetworkPipeline unreliableSequencedFragmented,out NetworkPipeline reliableSequenced)
        {
            UnityTransport.s_DriverConstructor=null;Used=true;
            transport.SetRelayServerData(relay);
            transport.CreateDriver(transport,out driver,out unreliableFragmented,out unreliableSequencedFragmented,out reliableSequenced);
        }
    }
}
