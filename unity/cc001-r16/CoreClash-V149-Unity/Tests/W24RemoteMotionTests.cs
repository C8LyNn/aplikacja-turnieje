using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using CoreClash.Core;
using CoreClash.Networking;
using CoreClash.Presentation;

// CC-001 W24, 2026-12-03 (owner: "make it so there are no lags"). Network play, measured first:
// the host sent the whole state of the match (about 60 KB of text, 4-12 KB packed) 20 times a second
// while balls rolled, and the guest drew every ball in eased glides timed by packet arrivals - a
// rolling ball was drawn standing still in 8% of the frames on a perfect link and in 14% on a link
// late by 80 ms give or take 50. Now the host sends frames of motion (MotionWire) between whole
// states (NetworkSendPlan), and the guest draws by the host's clock, a steady moment late
// (RemoteMotion). These tests replace the ones of the old RemoteBallSmoother.
public static partial class Program
{
    static GameState RmState(float time,float x,float y,float vx=0,float vy=0)
        =>new GameState{time=time,phase=MatchPhase.Moving,balls=new List<BallRuntime>{new BallRuntime{id=12,x=x,y=y,vx=vx,vy=vy,type="normal"}}};
    static MotionFrame RmFrame(float time,float x,float y,float vx=0,float vy=0)
    {
        var frame=new MotionFrame{time=time,count=1,serial=1};
        frame.id[0]=12;frame.x[0]=x;frame.y[0]=y;frame.vx[0]=vx;frame.vy[0]=vy;
        return frame;
    }
    // A ball rolling to the right at `speed`, sampled by the host 30 times a second; each sample
    // reaches the guest `latency(k)` seconds later (in order, as on the game's link). The guest
    // draws 60 frames a second. Returns how far the ball was drawn to move in each frame from `from`.
    static List<float> RmRoll(RemoteMotion motion,float speed,Func<int,float> latency,float from,float until,float lastSample=float.MaxValue)
    {
        var arrivals=new List<(float at,float time)>();float order=0;
        for(int k=0;k<=300;k++){float time=k/30f;if(time>lastSample)break;order=Math.Max(order,time+latency(k));arrivals.Add((order,time));}
        var moved=new List<float>();int next=0;float lastX=float.NaN;
        for(int frame=0;frame/60f<=until;frame++)
        {
            float now=frame/60f;
            while(next<arrivals.Count&&arrivals[next].at<=now){float t=arrivals[next++].time;motion.Observe(RmFrame(t,100+speed*t,200,speed,0),now);}
            motion.Advance(now);
            if(!motion.TryGetPosition(12,out var x,out _))continue;
            if(now>=from&&!float.IsNaN(lastX))moved.Add(x-lastX);
            lastX=x;
        }
        return moved;
    }

    static void W24RemoteMotionTests()
    {
        Test("W24 remote motion: the first sample is drawn where it is, and a ball in no sample is not drawn",()=>{
            var motion=new RemoteMotion();
            False(motion.TryGetPosition(12,out _,out _));
            motion.Observe(RmState(5,100,140),10);motion.Advance(10.2f);
            True(motion.TryGetPosition(12,out var x,out var y));Near(100,x);Near(140,y);
            False(motion.TryGetPosition(99,out _,out _));
            motion.Reset();Eq(0,motion.Samples);False(motion.TryGetPosition(12,out _,out _));
        });

        Test("W24 remote motion: a ball rolling at a steady speed is drawn at a steady speed",()=>{
            // 300 px a second = 5 px in each of the guest's frames. Every sample is 50 ms on the way.
            var motion=new RemoteMotion();
            var moved=RmRoll(motion,300,k=>.05f,1f,3f);
            True(moved.Count>100);
            True(moved.Min()>4.5f&&moved.Max()<5.5f,"drawn "+moved.Min().ToString("0.00")+" to "+moved.Max().ToString("0.00")+" px a frame");
            Eq(0,motion.AheadFrames);
            True(motion.Delay>=RemoteMotion.MinDelay&&motion.Delay<.12f,"delay "+motion.Delay);
        });

        Test("W24 remote motion: on a late and uneven link the ball is still drawn rolling evenly - it never stands and never jumps",()=>{
            // Every sample late by 80 ms give or take 50, in order: what stood a ball still in every seventh frame before.
            var random=new Random(11);var late=Enumerable.Range(0,400).Select(_=>.08f+(float)(random.NextDouble()*2-1)*.05f).ToArray();
            var motion=new RemoteMotion();
            var moved=RmRoll(motion,300,k=>late[k],1.5f,6f);
            True(moved.Count>200);
            True(moved.Min()>3f,"slowest frame "+moved.Min().ToString("0.00")+" px (5 is even)");
            True(moved.Max()<7f,"fastest frame "+moved.Max().ToString("0.00")+" px (5 is even)");
            // The delay has grown to cover the unevenness, within its bounds.
            True(motion.Delay>.1f&&motion.Delay<=RemoteMotion.MaxDelay,"delay "+motion.Delay);
            // The same link under the old rule of thumb (a new eased glide for every packet) is what
            // the motion logs of the build before this change show: see the numbers at the top.
        });

        Test("W24 remote motion: when samples stop, the ball rolls on a tenth of a second and waits; when they come again it goes on from there",()=>{
            var motion=new RemoteMotion();
            // Samples up to the host's second 1.0, then a silence of 0.3 s, then the link is back.
            Func<int,float> link=k=>k<=30?.05f:.35f;
            var moved=RmRoll(motion,300,link,.6f,3f);
            True(moved.All(step=>step>=-.001f),"the ball was drawn going back: "+moved.Min());
            // It waited during the silence...
            True(moved.Count(step=>step<.5f)>=8,"frames standing: "+moved.Count(step=>step<.5f));
            True(motion.AheadFrames>0);
            // ...and was never thrown ahead to make up for it: no frame faster than a quarter over the pace, give or take the change of delay.
            True(moved.Max()<8f,"fastest frame "+moved.Max().ToString("0.00")+" px (5 is even)");
        });

        Test("W24 remote motion: the start of a shot is shown the frame it arrives, and the usual delay comes back without the ball standing or going back",()=>{
            // At rest the host tells its state now and then. Then a shot begins on the host; its first state is 60 ms on the way.
            var motion=new RemoteMotion();
            for(int k=0;k<8;k++){float t=k*.5f;motion.Observe(RmState(t,100,200),t+.06f);motion.Advance(t+.06f);}
            float start=3.8f,arrive=start+.06f;
            motion.Advance(arrive-.016f);
            float before=motion.Shown;
            motion.Observe(RmState(start,100,200,300,0),arrive);
            motion.StartAt(start);
            Near(start,motion.Shown,.0001f);True(motion.Shown>=before);
            // An older moment never takes the shown one back.
            motion.StartAt(start-1);Near(start,motion.Shown,.0001f);
            // From here: 30 samples a second, 60 frames a second, the ball rolling at 300 px a second (5 px a frame).
            // (The game moves the shown moment on in the same frame, as in every frame.)
            motion.Advance(arrive);True(motion.TryGetPosition(12,out var lastX,out _));True(lastX>100&&lastX<106,"drawn at "+lastX+" in the frame the shot arrived");
            var moved=new List<float>();float lastShown=motion.Shown;int next=1;
            for(int frame=1;frame<=180;frame++)
            {
                float now=arrive+frame/60f;
                while(start+next/30f+.06f<=now){float t=start+next/30f;motion.Observe(RmFrame(t,100+300*(t-start),200,300,0),now);next++;}
                float shown=motion.Advance(now);True(shown>=lastShown,"the shown moment went back");lastShown=shown;
                True(motion.TryGetPosition(12,out var x,out _));moved.Add(x-lastX);lastX=x;
            }
            // It rolls from the first frame - at most 15% slower than the pace while the delay comes back, never faster than it.
            True(moved.Min()>4f,"slowest frame "+moved.Min().ToString("0.00")+" px (5 is the pace)");
            True(moved.Max()<5.6f,"fastest frame "+moved.Max().ToString("0.00")+" px (5 is the pace)");
            True(moved.Take(6).All(step=>step<4.9f),"the first frames are not the slower ones");
            // Three seconds on, the shown moment is a delay behind the newest sample again.
            float behind=start+(next-1)/30f-motion.Shown;
            True(behind>.03f&&behind<.12f,"behind the newest sample by "+behind.ToString("0.000")+" s");
        });

        Test("W24 remote motion: a ball a rule moved at once is never drawn between the two places",()=>{
            var motion=new RemoteMotion();
            motion.Observe(RmState(1.0f,100,100),1.0f);
            var next=RmState(1.1f,130,100);
            next.events.Add(new GameEvent{id=7,ballId=12,kind="PORTAL"});
            var instant=RemoteSnapshotEvents.InstantBallIds(next,0,out int latest);
            Eq(7,latest);True(instant.Contains(12));
            motion.Observe(next,1.1f,instant);
            var seen=new HashSet<int>();
            for(float now=1.0f;now<1.5f;now+=1f/120){motion.Advance(now);True(motion.TryGetPosition(12,out var x,out _));seen.Add((int)Math.Round(x));}
            True(seen.SetEquals(new[]{100,130}),"drawn at "+string.Join(",",seen.OrderBy(v=>v)));
            // The same event is not taken twice.
            var old=RemoteSnapshotEvents.InstantBallIds(next,latest,out int same);Eq(7,same);False(old.Contains(12));
            // An ordinary roll between the same two moments IS drawn on the way.
            var roll=new RemoteMotion();roll.Observe(RmState(1.0f,100,100),1.0f);roll.Observe(RmState(1.1f,130,100),1.1f);
            var between=false;for(float now=1.0f;now<1.5f;now+=1f/120){roll.Advance(now);roll.TryGetPosition(12,out var x,out _);if(x>105&&x<125)between=true;}
            True(between);
        });

        Test("W24 remote motion: a ball whose owner or kind has changed, or that is too far away to have rolled there, is not glided",()=>{
            foreach(string change in new[]{"owner","type","far"})
            {
                var motion=new RemoteMotion();
                motion.Observe(RmState(1.0f,100,100),1.0f);
                var next=RmState(1.1f,change=="far"?460:115,100);
                if(change=="owner")next.balls[0].owner=1;
                if(change=="type")next.balls[0].type="phoenix";
                motion.Observe(next,1.1f);
                var seen=new HashSet<int>();
                for(float now=1.0f;now<1.5f;now+=1f/120){motion.Advance(now);motion.TryGetPosition(12,out var x,out _);seen.Add((int)Math.Round(x));}
                True(seen.SetEquals(new[]{100,change=="far"?460:115}),change+": drawn at "+string.Join(",",seen.OrderBy(v=>v)));
            }
        });

        Test("W24 remote motion: drawing changes nothing in the state, and broken entries are passed over",()=>{
            var motion=new RemoteMotion();
            var state=RmState(1.0f,100,100,300,0);
            state.balls.Insert(0,null);
            state.balls.Add(new BallRuntime{id=0,x=500,y=500});
            state.balls.Add(new BallRuntime{id=13,x=float.NaN,y=10});
            state.balls.Add(new BallRuntime{id=12,x=440,y=440});
            state.balls.Add(new BallRuntime{id=14,x=50,y=50,dead=true});
            motion.Observe(state,1.0f);motion.Advance(1.3f);
            True(motion.TryGetPosition(12,out var x,out var y));True(x<200&&y==100,"the second ball of the same id was taken");
            False(motion.TryGetPosition(13,out _,out _));False(motion.TryGetPosition(14,out _,out _));False(motion.TryGetPosition(0,out _,out _));
            Near(100,state.balls[1].x);Near(300,state.balls[1].vx);
            // Nothing usable: no sample, no exception.
            int before=motion.Samples;
            motion.Observe((GameState)null,1.4f);motion.Observe(new GameState{time=2,balls=null},1.4f);motion.Observe((MotionFrame)null,1.4f);
            motion.Observe(RmState(float.NaN,1,1),1.4f);motion.Observe(RmState(3,1,1),float.NaN);
            Eq(before,motion.Samples);
        });

        Test("W24 remote motion: an older or repeated moment is left out; a new match starts clean",()=>{
            var motion=new RemoteMotion();
            motion.Observe(RmState(50.0f,100,100),60.0f);motion.Observe(RmState(50.1f,110,100),60.1f);Eq(2,motion.Samples);
            motion.Observe(RmState(50.1f,300,100),60.12f);motion.Observe(RmState(50.05f,300,100),60.13f);Eq(2,motion.Samples);
            motion.Advance(60.5f);True(motion.TryGetPosition(12,out var x,out _));Near(110,x);
            // The host's clock starts again: a new match.
            motion.Observe(RmState(.02f,55,100),61f);Eq(1,motion.Samples);
            motion.Advance(61.3f);True(motion.TryGetPosition(12,out x,out _));Near(55,x);
            // The shown moment never runs back.
            float last=motion.Shown;for(float now=61.3f;now<62f;now+=.016f){float shown=motion.Advance(now);True(shown>=last);last=shown;}
        });

        Test("W24 motion frame: packs every living ball in 16 bytes and comes back the same",()=>{
            var state=new GameState{time=12.5f,actionSerial=7};
            state.balls.Add(new BallRuntime{id=3,x=101.25f,y=640.5f,vx=312.4f,vy=-87.6f});
            state.balls.Add(new BallRuntime{id=4,x=1,y=2,dead=true});
            state.balls.Add(new BallRuntime{id=5,x=1,y=2,banished=true});
            state.balls.Add(new BallRuntime{id=9,x=270,y=450,vx=99999,vy=float.NaN});
            byte[] wire=MotionWire.Encode(state,41);
            Eq(MotionWire.HeaderBytes+2*MotionWire.BallBytes,wire.Length);
            var frame=new MotionFrame();True(MotionWire.TryDecode(wire,frame));
            Eq(41,frame.serial);Eq(7,frame.actionSerial);Eq(12.5f,frame.time);Eq(2,frame.count);
            Eq(3,frame.id[0]);Eq(101.25f,frame.x[0]);Eq(640.5f,frame.y[0]);Eq(312f,frame.vx[0]);Eq(-88f,frame.vy[0]);
            Eq(9,frame.id[1]);Eq(32000f,frame.vx[1]);Eq(0f,frame.vy[1]);
            // A full board still fits one message of the game's link.
            var crowd=new GameState();for(int i=1;i<=60;i++)crowd.balls.Add(new BallRuntime{id=i,x=i,y=i});
            True(MotionWire.Encode(crowd,1).Length<1024);
        });

        Test("W24 motion frame: anything that is not exactly a frame is refused without an exception",()=>{
            var state=new GameState{time=1};state.balls.Add(new BallRuntime{id=3,x=10,y=20});state.balls.Add(new BallRuntime{id=4,x=30,y=40});
            byte[] good=MotionWire.Encode(state,1);var frame=new MotionFrame();
            True(MotionWire.TryDecode(good,frame));
            False(MotionWire.TryDecode(null,frame));False(MotionWire.TryDecode(new byte[0],frame));False(MotionWire.TryDecode(good,null));
            False(MotionWire.TryDecode(good.Take(good.Length-1).ToArray(),frame));False(MotionWire.TryDecode(good.Concat(new byte[]{0}).ToArray(),frame));
            byte[] Changed(int at,params byte[] bytes){var copy=(byte[])good.Clone();Array.Copy(bytes,0,copy,at,bytes.Length);return copy;}
            False(MotionWire.TryDecode(Changed(0,9),frame));                                   // another version
            False(MotionWire.TryDecode(Changed(1,0,0,0,0),frame));                             // serial 0
            False(MotionWire.TryDecode(Changed(9,BitConverter.GetBytes(float.NaN)),frame));    // no clock
            False(MotionWire.TryDecode(Changed(9,BitConverter.GetBytes(-1f)),frame));
            False(MotionWire.TryDecode(Changed(13,255,255),frame));                            // more balls than bytes
            False(MotionWire.TryDecode(Changed(15,0,0,0,0),frame));                            // ball id 0
            False(MotionWire.TryDecode(Changed(19,BitConverter.GetBytes(float.PositiveInfinity)),frame));
            False(MotionWire.TryDecode(Changed(31,3,0,0,0),frame));                            // the same ball twice
            Eq(0,frame.count);
            var noise=new Random(5);
            for(int i=0;i<2000;i++){var junk=new byte[noise.Next(0,80)];noise.NextBytes(junk);if(junk.Length>0&&i%2==0)junk[0]=MotionWire.Version;MotionWire.TryDecode(junk,frame);}
        });

        Test("W24 send plan: frames of motion while balls roll, the whole state only when something else changed",()=>{
            var plan=new NetworkSendPlan();var state=new GameState{phase=MatchPhase.Aiming};
            True(plan.FullDue(state,10));False(plan.MotionDue(state,10));
            plan.FullSent(state,10,4000);
            // At rest: nothing until it changes, and a beat every two seconds.
            False(plan.FullDue(state,10.5f));False(plan.FullDue(state,11.9f));True(plan.FullDue(state,12.01f));
            plan.FullSent(state,12.01f,4000);
            state.turn=1;True(plan.FullDue(state,12.02f));plan.FullSent(state,12.02f,4000);
            // A shot: the phase changes - told at once.
            state.phase=MatchPhase.Moving;state.actionSerial++;True(plan.FullDue(state,12.03f));plan.FullSent(state,12.03f,4000);
            // Rolling: thirty frames of motion a second and no whole state.
            int motion=0,full=0;
            for(float now=12.03f;now<13.0f;now+=1f/240)
            {
                if(plan.FullDue(state,now)){full++;plan.FullSent(state,now,4000);}
                else if(plan.MotionDue(state,now)){motion++;plan.MotionSent(now);}
            }
            Eq(0,full);True(motion>=27&&motion<=30,"frames of motion in a second: "+motion);
            // A second without a change: the whole state once, as a safeguard.
            True(plan.FullDue(state,13.04f));plan.FullSent(state,13.04f,4000);
            // Something happened (an event): the whole state - but not more than ten times a second.
            state.eventSerial++;False(plan.FullDue(state,13.09f));True(plan.FullDue(state,13.15f));plan.FullSent(state,13.15f,4000);
            state.balls.Add(new BallRuntime{id=1});False(plan.FullDue(state,13.2f));True(plan.FullDue(state,13.26f));plan.FullSent(state,13.26f,20000);
            // A large state is told less often still, as before.
            state.eventSerial++;False(plan.FullDue(state,13.26f+.12f));True(plan.FullDue(state,13.26f+.13f));
            // A guest has just come, or a shot was accepted: at once.
            plan.FullSent(state,14,4000);False(plan.FullDue(state,14.01f));plan.Force();True(plan.FullDue(state,14.01f));
            plan.FullSent(state,14.01f,4000);plan.Reset();True(plan.FullDue(state,14.02f));
            False(plan.FullDue(null,1));False(plan.MotionDue(null,1));
        });

        Test("W24 remote motion: events of a state still say which balls a rule moved at once, and stale revisions are refused",()=>{
            var teleported=RmState(1,130,100);teleported.events.Add(new GameEvent{id=9,ballId=12,kind="TELEPORT"});
            var ids=RemoteSnapshotEvents.InstantBallIds(teleported,0,out int cursor);Eq(9,cursor);True(ids.Contains(12));
            Eq(0,RemoteSnapshotEvents.InstantBallIds(teleported,cursor,out int same).Count);Eq(cursor,same);
            var swapped=RmState(1,180,100);swapped.balls.Add(new BallRuntime{id=13,x=100,y=100,type="normal"});
            swapped.events.Add(new GameEvent{id=21,ballId=12,otherId=13,kind="SWAP"});
            ids=RemoteSnapshotEvents.InstantBallIds(swapped,0,out cursor);Eq(21,cursor);True(ids.Contains(12)&&ids.Contains(13));
            var plain=RmState(1,120,100);
            plain.events.Add(new GameEvent{id=4,ballId=12,kind="DAMAGE"});
            plain.events.Add(new GameEvent{id=5,ballId=12,otherId=0,kind="SWAP"});
            plain.events.Add(new GameEvent{id=6,ballId=0,otherId=-3,kind="SWAP"});
            ids=RemoteSnapshotEvents.InstantBallIds(plain,0,out cursor);Eq(6,cursor);Eq(1,ids.Count);True(ids.Contains(12));
            True(RemoteSnapshotEvents.IsFreshRevision(0,1));True(RemoteSnapshotEvents.IsFreshRevision(1,2));True(RemoteSnapshotEvents.IsFreshRevision(2,4));
            False(RemoteSnapshotEvents.IsFreshRevision(4,4));False(RemoteSnapshotEvents.IsFreshRevision(4,3));False(RemoteSnapshotEvents.IsFreshRevision(4,0));False(RemoteSnapshotEvents.IsFreshRevision(4,-1));
        });

        Test("W24 network: everything a player is told about the connection is in plain words and in the game's language",()=>{
            string Read(string path)=>File.ReadAllText(Path.Combine(projectRoot,path));
            string session=Read("Assets/CoreClash/Networking/NgoGameSession.cs"),internet=Read("Assets/CoreClash/Networking/NgoInternetSession.cs"),panel=Read("Assets/CoreClash/Networking/NgoLanLobby.cs");
            // Every status and failure the session can give, as written in its source.
            var told=new List<string>{OnlineServiceError.Full,OnlineServiceError.InvalidCode};
            foreach(string source in new[]{session,internet})
            {
                foreach(System.Text.RegularExpressions.Match call in System.Text.RegularExpressions.Regex.Matches(source,@"(?:SetStatus|FailConnection|InternetStatus|InternetFailure|InternetSetupException)\(([^;]*)\);"))
                    foreach(System.Text.RegularExpressions.Match text in System.Text.RegularExpressions.Regex.Matches(call.Groups[1].Value,"\"([^\"]+)\""))told.Add(text.Groups[1].Value);
                foreach(System.Text.RegularExpressions.Match text in System.Text.RegularExpressions.Regex.Matches(source,"(?:string status=|string message=[^;]*?|const string FullRoomReason=|return )\"([^\"]{20,})\""))told.Add(text.Groups[1].Value);
                foreach(System.Text.RegularExpressions.Match text in System.Text.RegularExpressions.Regex.Matches(source,"string message=[^;]*:\"([^\"]{20,})\";"))told.Add(text.Groups[1].Value);
            }
            // (A piece that follows a number in a joined status - " · waiting for P2" - is not a status of its own.)
            told=told.Where(text=>!text.StartsWith(" ")).Distinct().ToList();
            True(told.Count>=30,"statuses found in the source: "+told.Count);
            True(told.Contains("Connection to the host was lost. You can join again or play locally.")&&told.Contains("Could not join the game. Check that the host is still running and try again.")&&told.Contains("HOST P1 · P2 connected · authoritative"));
            bool polish=Lang.Polish;
            try
            {
                foreach(string status in told)
                {
                    True(NetworkText.Known(status),"no player wording for: "+status);
                    foreach(bool language in new[]{false,true})
                    {
                        Lang.Polish=language;string shown=NetworkText.Show(status);
                        True(shown.Length>0);
                        foreach(string jargon in new[]{"P2","P1","HOST","authoritative","intent","adapter","Relay","WebSocket","Unity","LAN"})False(shown.Contains(jargon));
                    }
                    // Polish is Polish: never the English sentence again.
                    Lang.Polish=false;string english=NetworkText.Show(status);Lang.Polish=true;
                    True(NetworkText.Show(status)!=english,"not translated: "+status);
                }
                Lang.Polish=true;
                Eq("Twoja gra jest otwarta. Czekam na Gracza 2…",NetworkText.Show("HOST P1 · WebSocket :7777 · waiting for P2"));
                True(NetworkText.Show("Connection to the host was lost. You can join again or play locally.").Contains("mecz na ciebie czeka"));
                True(NetworkText.Show("Host rejected intent: Invalid or duplicate intent.").StartsWith("Gospodarz nie przyjął"));
                // Something the table does not know is shown as it is, never hidden.
                Eq("Something new.",NetworkText.Show("Something new."));Eq("",NetworkText.Show(null));Eq("",NetworkText.Show(""));
            }
            finally{Lang.Polish=polish;}
            // The panel prints the player's wording, not the session's own.
            True(panel.Contains("notice=NetworkText.Show(message);"));
            Eq(2,panel.Split(new[]{"NetworkText.Show(link.Status)"},StringSplitOptions.None).Length-1);
            False(panel.Contains("\" / 2 players\":link.Status"));
            // Nor does the list of games count its players in English only.
            False(panel.Contains("+\" / 2 players\","));Eq(2,panel.Split(new[]{"Lang.T(\" / 2 players\",\" / 2 graczy\")"},StringSplitOptions.None).Length-1);
        });

        Test("W24 network: the game sends by the plan, the guest shows by the host's clock (source)",()=>{
            string Read(string path)=>File.ReadAllText(Path.Combine(projectRoot,path));
            string session=Read("Assets/CoreClash/Networking/NgoGameSession.cs"),bridge=Read("Assets/CoreClash/Networking/NgoRpcBridge.cs");
            string app=Read("Assets/CoreClash/Presentation/CoreClashApp.cs"),board=Read("Assets/CoreClash/Presentation/BoardView.cs");
            True(session.Contains("if(plan.FullDue(live,now))"));True(session.Contains("else if(plan.MotionDue(live,now))"));
            True(session.Contains("bridge.MotionRpc(frame);"));True(session.Contains("NgoWireProtocol.Encode(packet.stateJson)"));
            True(session.Contains("if(!MotionWire.TryDecode(payload,motionIn))return;"));
            False(session.Contains("nextSnapshot"));False(session.Contains("JsonUtility.FromJson<SessionSnapshot>"));
            True(bridge.Contains("public void MotionRpc(byte[] payload,RpcParams context=default)"));
            True(app.Contains("else ShowRemote();"));True(app.Contains("else remoteStates.Enqueue(state);"));True(app.Contains("remoteMotion.Observe(frame,Time.unscaledTime);"));
            True(board.Contains("remoteVisual.TryGetPosition(ball.id,out var px,out var py)"));
            False(app.Contains("RemoteBallSmoother"));False(board.Contains("RemoteBallSmoother"));
            // The start of a shot does not wait; the guest's own shot is answered at once and cannot be sent twice.
            True(app.Contains("ApplyRemote(state);remoteMotion.StartAt(state.time);"));
            True(app.Contains("&&!GuestShotOnItsWay&&"));True(app.Contains("Fx.Launch("));
            True(board.Contains("&& owner != ShotOnItsWay;"));
            True(session.Contains("CC_NET_SHOT_SEEN ms="));
            // A stall on either side must not end the connection: a larger packet queue, set before every start.
            True(session.Contains("public const int PacketQueue=512;"));
            Eq(3,session.Split(new[]{"transport.MaxPacketQueueSize=PacketQueue;"},StringSplitOptions.None).Length-1);
        });
    }
}
