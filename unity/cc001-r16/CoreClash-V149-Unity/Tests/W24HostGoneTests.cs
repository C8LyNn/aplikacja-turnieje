using System;
using System.IO;
using CoreClash.Networking;
using CoreClash.Presentation;

// CC-001 W24, 2026-12-04. The host gone for good in the middle of a match, tried on a live
// connection for the first time (nethostgone.ps1). Found: a guest whose host had left on purpose
// was told the link had broken and that "the match waits for you" - nothing waited; and when the
// host's program died in a game over the Internet the guest's board said "waiting for Player 1"
// for 30 seconds before anything happened.
public static partial class Program
{
    static void W24HostGoneTests()
    {
        Test("W24 host gone: a host that says nothing for five seconds is not called connected; its first word ends that",()=>{
            var silence=new LinkSilence();
            False(silence.Silent(100f));                 // nothing heard yet: nothing missed
            silence.Heard(10f);
            False(silence.Silent(10f));False(silence.Silent(12f));False(silence.Silent(10f+LinkSilence.Seconds));
            True(silence.Silent(10.1f+LinkSilence.Seconds));True(silence.Silent(40f));
            Near(30f,silence.For(40f),.001f);
            silence.Heard(40f);False(silence.Silent(41f));
            silence.Reset();False(silence.Silent(999f));Near(0f,silence.For(999f),.001f);
            // The host's beat is two seconds at the slowest, so one late beat is not silence.
            True(LinkSilence.Seconds>=4f&&LinkSilence.Seconds<=8f);
            string session=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Networking/NgoGameSession.cs"));
            True(session.Contains("manager.IsConnectedClient&&(lobbyKnown||ReceivedSnapshots>0)&&!silence.Silent(Time.unscaledTime));"));
            // Everything the host sends its guest counts as a word: the room, the state, the frames of motion.
            Eq(3,session.Split(new[]{"silence.Heard(Time.unscaledTime);"},StringSplitOptions.None).Length-1);
            True(session.Contains("silence.Reset();"));
        });

        Test("W24 host gone: a link with nothing on it is given up after 12 seconds, wherever the transport is set up",()=>{
            string session=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Networking/NgoGameSession.cs"));
            True(session.Contains("public const int LinkTimeoutMs=12000;"));
            // The scene's transport, a same-Wi-Fi host, a same-Wi-Fi guest, and both sides of a game over the Internet.
            Eq(4,session.Split(new[]{"DisconnectTimeoutMS=LinkTimeoutMs;"},StringSplitOptions.None).Length-1);
        });

        Test("W24 host gone: a host that leaves says so, and the guest is not promised a match that waits",()=>{
            string session=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Networking/NgoGameSession.cs"));
            const string ended="The host has ended the game.";
            True(session.Contains("public const string HostEndedReason=\""+ended+"\";"));
            True(session.Contains("manager.DisconnectClient(seat.Connected.Value,HostEndedReason);"));
            True(session.Contains("public void Disconnect(){intentionalDisconnect=true;TellGuestTheHostEnded();"));
            // Also when the host simply closes the window.
            True(session.Contains("void OnEnable(){Application.wantsToQuit+=Quitting;}")&&session.Contains("void OnDisable(){Application.wantsToQuit-=Quitting;}"));
            // The quit is held once, for a moment, and only for a host with a guest; never twice.
            True(session.Contains("if(quitHeld||!hostRole||intentionalDisconnect||manager==null||!manager.IsServer||!manager.IsListening||!seat.Connected.HasValue)return true;"));
            True(session.Contains("quitHeld=true;Disconnect();StartCoroutine(QuitWhenTold());return false;"));
            True(session.Contains("Time.realtimeSinceStartup+.3f;while(Time.realtimeSinceStartup<until)yield return null;Application.Quit();"));
            True(session.Contains("if(HostEnded(manager.DisconnectReason))message=HostEndedReason;"));
            bool polish=Lang.Polish;
            try
            {
                Lang.Polish=true;
                True(NetworkText.Known(ended));Eq("Gospodarz zakończył grę. Załóż nową grę albo dołącz do innej.",NetworkText.Show(ended));
                string lost=NetworkText.Show("Connection to the host was lost. You can join again or play locally.");
                True(lost.Contains("Jeśli gospodarz ma nadal otwartą grę")&&lost.Contains("mecz na ciebie czeka"),lost);
                Lang.Polish=false;
                True(NetworkText.Show(ended).StartsWith("The host has ended the game."));
                True(NetworkText.Show("Connection to the host was lost. You can join again or play locally.").Contains("If the host still has the game open"));
            }
            finally{Lang.Polish=polish;}
        });
    }
}
