using System;
using System.Collections.Generic;
using System.Linq;
using CoreClash.Core;
using CoreClash.Input;
using CoreClash.Networking;
using CoreClash.Presentation;
using UnityEngine;

namespace CoreClash.Testing
{
    // Inert unless explicit smoke AND role flags are supplied, including in release validation builds.
    public sealed class NgoSmokeDriver : MonoBehaviour
    {
        NgoGameSession link;
        CoreClashApp app;
        bool enabledSmoke,host,started,sent,passed,spoofSent,duplicateSent,printedInternetCode;
        PlayerCommand submittedCommand;
        float deadline,nextLobbyStep,stageAt;
        // W24: a session starts in a room. The smoke says "ready" on both sides and the host starts.
        // "--cc-network-rounds 2" goes on after the first match: the host ends it (a test match is
        // two shots long), plays the next map from the result, ends that one too, and the guest asks
        // for the room. "--cc-network-shots <folder>" keeps a picture of each screen on the way.
        int round,rounds=1,baseLocal,baseRemote,baseRejected,stage;
        // What the counters show before a match's checks. The host counts from the moment it starts a
        // match, not from the moment it notices the match has begun: the guest sends its forged shot as
        // soon as the new match reaches it, and on 2026-12-04 the host refused it one frame before it
        // looked - the refusal fell before the count and the second match of a run waited for it for ever.
        void CountFromNow(){baseLocal=link.AcceptedLocalIntents;baseRemote=link.AcceptedRemoteIntents;baseRejected=link.RejectedRemoteIntents;}
        // "--cc-network-turns N": after the room both sides go on shooting - a ball from their deck
        // in a spread of directions - until turn N, so the match grows to the size of a real one.
        int turns,playSequence,seenRejected;float nextShot;bool plainNext;
        // "--cc-network-gestures": in that long match the shots are made the way a player makes them -
        // a drag on the board - so what the game itself does when a shot is released is exercised too
        // (a guest: the flash at once, no second drag while the shot is on its way).
        bool gestures,dragging;int pointerId=700,released;
        // "--cc-network-lan" (host): the game listens for the network, as one created from the menu
        // does. Without it a smoke host listens on this computer only, so routine test runs open
        // nothing to the network.
        // "--cc-network-kick N" (host): at turn N the host ends the guest's connection once - for the
        // guest a link that broke in the middle of a match. "--cc-network-rejoin" (guest): after such a
        // loss, once the game is back on its first screen, the guest joins the same game again.
        int kickTurn,rejoins;bool kicked,rejoin,wasInMatch;float rejoinAt=-1;
        // The host gone for good in the middle of a match. "--cc-network-leave N": the host leaves the
        // game at turn N the way the panel's Disconnect button does. "--cc-network-watch-loss": the
        // guest does not try to come back - it reports what it is told and how its screen looks.
        int leaveTurn;bool watchLoss;float lossAt=-1;
        // Pictures of the same-Wi-Fi screens. "--cc-network-panels <folder>" (no game started): the
        // join tab with its empty list, then the create tab, then quit. A smoke host started with
        // "--cc-network-lan" and "--cc-network-shots" also shows its waiting panel before the guest comes.
        float panelAt=-1;
        System.Collections.IEnumerator PanelPictures(string folder)
        {
            System.IO.Directory.CreateDirectory(folder);
            var panel=GetComponent<NgoLanLobby>();
            float until=Time.realtimeSinceStartup+3.5f;while(Time.realtimeSinceStartup<until)yield return null;
            string blocked=CoreClash.Presentation.NetworkText.Show("The connection for the match could not be made. If this keeps happening, a firewall, an antivirus or the network is blocking it.");
            string unreachable=CoreClash.Presentation.NetworkText.Show("The game server could not be reached. Check your Internet connection, and that no firewall or antivirus is blocking the game.");
            foreach(var shot in new[]{("panel-join-wifi",true,false,""),("panel-create-wifi",false,false,""),("panel-create-internet-blocked",false,true,blocked),("panel-join-internet-blocked",true,true,blocked),("panel-join-internet-unreachable",true,true,unreachable)})
            {
                panel.OpenForTest(shot.Item2,shot.Item3,shot.Item4);
                until=Time.realtimeSinceStartup+2.5f;while(Time.realtimeSinceStartup<until)yield return null;
                string path=System.IO.Path.Combine(folder,shot.Item1+".png");ScreenCapture.CaptureScreenshot(path);
                until=Time.realtimeSinceStartup+1.5f;while(Time.realtimeSinceStartup<until)yield return null;
            }
            Debug.Log("CC_NET_PANEL_PICTURES done");
            Application.Quit(0);
        }
        System.Collections.IEnumerator Drag(float aim)
        {
            dragging=true;
            Rect arena=app.ArenaRect;float scale=arena.width/540;
            Vector2 from=new Vector2(arena.x+270*scale,Screen.height-(arena.y+853*scale)),to=new Vector2(arena.x+(270+aim)*scale,Screen.height-(arena.y+620*scale));
            app.PresentationPointer(new PointerSample{id=pointerId,position=from,down=true,held=true});
            for(int i=1;i<=10;i++){app.PresentationPointer(new PointerSample{id=pointerId,position=Vector2.Lerp(from,to,i/10f),held=true});yield return null;}
            int before=app.Simulation.State.actionSerial;
            app.PresentationPointer(new PointerSample{id=pointerId,position=to,up=true});pointerId++;released++;
            // A second drag at once: on a guest it must do nothing while the first shot is on its way.
            app.PresentationPointer(new PointerSample{id=pointerId,position=from,down=true,held=true});
            app.PresentationPointer(new PointerSample{id=pointerId,position=to,held=true});
            app.PresentationPointer(new PointerSample{id=pointerId,position=to,up=true});pointerId++;
            Debug.Log("CC_NET_SMOKE_GESTURE role="+(host?"host":"client")+" released="+released+" shownAtOnce="+(app.Simulation.State.actionSerial!=before));
            yield return null;yield return null;
            // Two frames after the release: what a guest sees while its shot travels to the host.
            if(!host&&released==2&&shots.Length>0)ScreenCapture.CaptureScreenshot(System.IO.Path.Combine(shots,"guest-shot-released.png"));
            dragging=false;
        }
        string shots="";
        void Picture(string name)
        {
            if(shots.Length==0)return;
            string path=System.IO.Path.Combine(shots,(host?"host-":"guest-")+name+".png");
            if(!System.IO.File.Exists(path)){ScreenCapture.CaptureScreenshot(path);Debug.Log("CC_NET_SMOKE_PICTURE "+name);}
        }
        string address="127.0.0.1";
        ushort port=7777;
        readonly Dictionary<string,string> options=new Dictionary<string,string>();
        void Start()
        {
            bool observeInvitation=false;
            link=GetComponent<NgoGameSession>();app=GetComponent<CoreClashApp>();
            string[] args=Environment.GetCommandLineArgs();
            for(int i=0;i<args.Length;i++)if(args[i].StartsWith("--cc-network-")){string key=args[i].Substring(13);options[key]=i+1<args.Length&&!args[i+1].StartsWith("--")?args[++i]:"1";}
            if(Application.platform==RuntimePlatform.WebGLPlayer){
                var query=Application.absoluteURL;int q=query.IndexOf('?');
                if(q>=0)foreach(string part in query.Substring(q+1).Split('&')){var pair=part.Split(new[]{'='},2);options[Uri.UnescapeDataString(pair[0])]=pair.Length==2?Uri.UnescapeDataString(pair[1]):"1";}
                if(options.ContainsKey("ccMomentum"))options["momentum"]="1";
                if(options.ContainsKey("ccExplosives"))options["explosives"]="1";
                if(options.ContainsKey("ccStatus"))options["status"]="1";
                if(options.ContainsKey("ccNetwork")){options[options["ccNetwork"]]="1";if(options.TryGetValue("ccAddress",out var a))options["address"]=a;if(options.TryGetValue("ccPort",out var p))options["port"]=p;if(options.ContainsKey("ccSmoke"))options["smoke"]="1";}
                if(options.ContainsKey("ccSmoke")&&LanJoinAddress.TryParse(Application.absoluteURL,out var invitedHost,out var invitedPort)){options["smoke"]="1";options["join"]="1";options["address"]=invitedHost;options["port"]=invitedPort.ToString();observeInvitation=true;}
                else if(options.ContainsKey("ccSmoke")&&OnlineJoinAddress.TryParse(Application.absoluteURL,out _)){options["smoke"]="1";options["join"]="1";observeInvitation=true;}
            }
            if(options.TryGetValue("panels",out var panelFolder)&&System.IO.Path.IsPathRooted(panelFolder)){Application.runInBackground=true;StartCoroutine(PanelPictures(panelFolder));return;}
            enabledSmoke=options.ContainsKey("smoke");host=options.ContainsKey("host");
            if(!enabledSmoke||!host&&!options.ContainsKey("join"))return;
            // Each side brings its own deck to the room (its Player 1 deck). The decks of the older
            // smokes hold balls outside the active roster, so those runs use the developer roster.
            if(options.ContainsKey("momentum")||options.ContainsKey("explosives")||options.ContainsKey("status"))app.SetDeveloperRoster(true);
            if(options.ContainsKey("momentum"))app.SelectDeck(0,app.Catalog.Data.decks.First(d=>d.balls.Contains(host?"pinballer":"slingshot")).id);
            if(options.ContainsKey("explosives"))app.SelectDeck(0,app.Catalog.Data.decks.First(d=>d.balls.Contains("mine")&&d.balls.Contains("timebomb")).id);
            if(options.ContainsKey("status"))app.SelectDeck(0,app.Catalog.Data.decks.First(d=>d.balls.Contains(host?"embertrap":"sporetrap")).id);
            if(options.TryGetValue("deck",out var deckValue))app.SelectDeck(0,deckValue);
            if(options.TryGetValue("rounds",out var roundsValue)&&int.TryParse(roundsValue,out var wanted))rounds=Mathf.Clamp(wanted,1,2);
            if(options.TryGetValue("turns",out var turnsValue)&&int.TryParse(turnsValue,out var wantedTurns))turns=Mathf.Clamp(wantedTurns,0,60);
            gestures=options.ContainsKey("gestures");rejoin=options.ContainsKey("rejoin");
            if(options.TryGetValue("kick",out var kickValue)&&int.TryParse(kickValue,out var kickAt))kickTurn=Mathf.Max(0,kickAt);
            if(options.TryGetValue("leave",out var leaveValue)&&int.TryParse(leaveValue,out var leaveAt))leaveTurn=Mathf.Max(0,leaveAt);
            watchLoss=options.ContainsKey("watch-loss");
            if(options.TryGetValue("shots",out var shotsValue)&&System.IO.Path.IsPathRooted(shotsValue)){shots=shotsValue;System.IO.Directory.CreateDirectory(shots);}
            if(options.TryGetValue("blocked",out var blockedValue))NgoGameSession.TestRelayPort=ushort.TryParse(blockedValue,out var blockedPort)&&blockedPort>1?blockedPort:(ushort)9;
            if(options.TryGetValue("address",out var addressValue))address=addressValue;
            if(options.TryGetValue("port",out var portValue)&&ushort.TryParse(portValue,out var number))port=number;
            if(observeInvitation){started=true;deadline=Time.unscaledTime+90;Debug.Log("CC_NET_SMOKE_OBSERVE_INVITATION");return;}
            var manager=UnityEngine.Object.FindAnyObjectByType<Unity.Netcode.NetworkManager>();
            if(options.ContainsKey("internet"))started=host?link.Internet.Create("Core Clash crossplay test"):link.Internet.Join(options.TryGetValue("code",out var code)?code:"");
            else started=manager!=null&&manager.IsListening|| (host?link.Host(address,port,!options.ContainsKey("lan")):link.Join(address,port));deadline=Time.unscaledTime+90;
            if(rounds>1)deadline=Time.unscaledTime+170;
            if(host&&started&&options.ContainsKey("lan")&&shots.Length>0){GetComponent<NgoLanLobby>().OpenForTest(false,false);panelAt=Time.unscaledTime+3f;}
            if(turns>0)deadline=Time.unscaledTime+90+turns*9;
            Debug.Log("CC_NET_AUTOSTART role="+(host?"host":"client")+" smoke="+enabledSmoke+" started="+started);
        }
        void Update()
        {
            if(!started||!enabledSmoke||passed)return;
            if(panelAt>0&&Time.unscaledTime>=panelAt){panelAt=-1;Picture("lan-panel");}
            if(host&&!printedInternetCode&&link.UsingInternet&&OnlineJoinAddress.TryParse(link.Internet?.Code,out var code)){printedInternetCode=true;Debug.Log("CC_NET_INTERNET_SMOKE_CODE "+code);}
            if(Time.unscaledTime>deadline){passed=true;Debug.LogError("CC_NET_SMOKE_FAIL timeout role="+(host?"host":"client")+" status="+link.Status);return;}
            // The host has gone quiet and the guest is still in the match: what does its board say?
            if(watchLoss&&!host&&wasInMatch&&!app.IsSetup&&!link.IsConnected&&shots.Length>0)Picture("host-silent");
            // The guest lost the host for good: what is it told, and where is it left?
            if(watchLoss&&!host&&wasInMatch&&!link.IsConnected&&app.IsSetup)
            {
                if(lossAt<0){lossAt=Time.unscaledTime;Debug.Log("CC_NET_SMOKE_LOST told=\""+link.FailureMessage+"\"");}
                if(shots.Length>0&&Time.unscaledTime>=lossAt+1.5f)Picture("host-gone");
                if(Time.unscaledTime>=lossAt+3.5f){passed=true;Debug.Log("CC_NET_SMOKE_PASS role=client lost=True told=\""+link.FailureMessage+"\" shown=\""+CoreClash.Presentation.NetworkText.Show(link.FailureMessage)+"\"");}
                return;
            }
            // The guest lost the host in the middle of a match: back on the first screen it joins again.
            if(rejoin&&!host&&wasInMatch&&!link.IsConnected&&!link.NeedsRecovery&&link.CanStart&&app.IsSetup)
            {
                if(rejoinAt<0)rejoinAt=Time.unscaledTime+2f;
                // What the player sees after the loss: the first screen with the way back open.
                if(shots.Length>0&&Time.unscaledTime>=rejoinAt-1f)Picture("lost-"+(rejoins+1));
                if(Time.unscaledTime>=rejoinAt)
                {
                    // Over the Internet the way back is the same game code.
                    rejoinAt=-1;wasInMatch=false;rejoins++;
                    bool again=options.ContainsKey("internet")?link.Internet.Join(options.TryGetValue("code",out var again_code)?again_code:""):link.Join(address,port);
                    Debug.Log("CC_NET_SMOKE_REJOIN started="+again+" count="+rejoins+" internet="+options.ContainsKey("internet"));
                }
                return;
            }
            var state=app.Simulation.State;
            var room=link.Lobby;
            // A guest has no room until the host has answered.
            if(room==null)return;
            if(!room.inMatch)
            {
                // The room: each side confirms, then the host starts.
                if(stage>=4){if(stage==4){stage=5;stageAt=Time.unscaledTime;}if(Time.unscaledTime>=stageAt+1f)Picture("lobby-after");if(!passed&&Time.unscaledTime>=stageAt+2f){passed=true;Debug.Log("CC_NET_SMOKE_PASS role="+(host?"host":"client")+" rounds="+round+" lobby=returned score="+room.host.wins+":"+room.guest.wins+" ready="+room.host.ready+"/"+room.guest.ready);}return;}
                if(Time.unscaledTime<nextLobbyStep)return;
                nextLobbyStep=Time.unscaledTime+.6f;
                if(!room.guest.present)return;
                Picture(room.host.ready&&room.guest.ready?"lobby-ready":"lobby");
                if(!room.Seat(link.LocalOwner).ready){link.LobbySetReady(true);Debug.Log("CC_NET_SMOKE_READY role="+(host?"host":"client"));}
                else if(host&&link.LobbyCanStart){nextLobbyStep=Time.unscaledTime+1.2f;if(shots.Length==0||System.IO.File.Exists(System.IO.Path.Combine(shots,"host-lobby-ready.png"))){CountFromNow();bool begun=link.LobbyStart();Debug.Log("CC_NET_SMOKE_LOBBY_START started="+begun);}}
                return;
            }
            if(app.IsSetup)return;
            if(turns>0){wasInMatch=true;PlayTurns(state);return;}
            if(room.round!=round)
            {
                // A new match of the session: the checks start again, from what the counters show now.
                round=room.round;sent=spoofSent=duplicateSent=false;stage=0;
                if(!host)CountFromNow();
                Debug.Log("CC_NET_SMOKE_ROUND role="+(host?"host":"client")+" round="+round+" map="+state.mapId+" decks="+state.players[0].deckId+"/"+state.players[1].deckId);
            }
            if(stage>0){AfterMatch(state,room);return;}
            if(!host&&link.IsConnected&&!spoofSent){
                spoofSent=true;var forged=new PlayerCommand{owner=0,turnNumber=state.turnNumber,sequence=999,kind=CommandKind.Spawn,ballType="normal",dx=0,dy=-1,power=420};
                GetComponent<NgoRpcBridge>().IntentRpc(JsonUtility.ToJson(forged));Debug.Log("CC_NET_SMOKE_SPOOF_SENT owner=0 from=remote");
            }
            if(!sent&&link.IsConnected&&state.phase==MatchPhase.Aiming&&state.turn==link.LocalOwner){
                var command=new PlayerCommand{owner=link.LocalOwner,turnNumber=state.turnNumber,sequence=1,kind=CommandKind.Spawn,ballType=options.ContainsKey("status")?(host?"embertrap":"sporetrap"):options.ContainsKey("explosives")?(host?"mine":"timebomb"):options.ContainsKey("momentum")?(host?"pinballer":"slingshot"):"normal",dx=0,dy=host?-1:1,power=options.ContainsKey("explosives")||options.ContainsKey("status")?60:420};
                sent=link.Submit(command,out var reason);submittedCommand=command;Debug.Log("CC_NET_SMOKE_COMMAND role="+(host?"host":"client")+" acceptedOrSent="+sent+" reason="+reason);
            }
            if(!host&&sent&&link.AcceptedLocalIntents>=baseLocal+1&&!duplicateSent){duplicateSent=true;GetComponent<NgoRpcBridge>().IntentRpc(JsonUtility.ToJson(submittedCommand));Debug.Log("CC_NET_SMOKE_DUPLICATE_SENT seq=1");}
            bool geometryReady=!options.ContainsKey("momentum")||state.structures.Exists(g=>!g.dead&&g.kind=="bumper");
            if(options.ContainsKey("explosives"))geometryReady=geometryReady&&state.balls.Exists(b=>!b.dead&&b.type=="mine"&&b.mineArmed)&&state.balls.Exists(b=>!b.dead&&b.type=="timebomb"&&b.timeBombArmed&&b.timeBombCounter==0);
            if(options.ContainsKey("status"))geometryReady=geometryReady&&state.zones.Exists(z=>!z.dead&&z.kind=="embertrap"&&z.owner==0)&&state.zones.Exists(z=>!z.dead&&z.kind=="sporetrap"&&z.owner==1);
            if(geometryReady&&options.ContainsKey("status")&&state.actionSerial>=2)Debug.Log("CC_NET_STATUS_STATE role="+(host?"host":"client")+" ember=P1 spore=P2 rng="+state.randomState);
            if(geometryReady&&options.ContainsKey("explosives")&&state.actionSerial>=2)Debug.Log("CC_NET_EXPLOSIVE_STATE role="+(host?"host":"client")+" mineArmed=True fuse=2");
            if(host&&geometryReady&&link.AcceptedRemoteIntents>=baseRemote+1&&link.RejectedRemoteIntents>=baseRejected+2&&state.actionSerial>=2){if(options.ContainsKey("momentum"))Debug.Log("CC_NET_MOMENTUM_STATE role=host bumpers="+state.structures.Count);Debug.Log("CC_NET_SMOKE_"+(rounds>1?"MATCH":"PASS")+" role=host round="+round+" remoteIntents="+link.AcceptedRemoteIntents+" rejected="+link.RejectedRemoteIntents+" actionSerial="+state.actionSerial);if(rounds>1){stage=1;stageAt=Time.unscaledTime;}else passed=true;}
            // The forged and the repeated message get no answer the guest counts (their results are stale by
            // design since W11); that the host refused both is checked on the host's side (rejected=2).
            if(!host&&geometryReady&&sent&&spoofSent&&duplicateSent&&link.AcceptedLocalIntents>=baseLocal+1&&link.ReceivedSnapshots>=2&&state.actionSerial>=2){if(options.ContainsKey("momentum"))Debug.Log("CC_NET_MOMENTUM_STATE role=client bumpers="+state.structures.Count);Debug.Log("CC_NET_SMOKE_"+(rounds>1?"MATCH":"PASS")+" role=client round="+round+" snapshots="+link.ReceivedSnapshots+" revision="+link.LastAppliedRevision+" actionSerial="+state.actionSerial+" events="+link.LastReceivedEvents+" rejected="+link.RejectedLocalIntents);if(rounds>1){stage=1;stageAt=Time.unscaledTime;}else passed=true;}
        }
        void PlayTurns(GameState state)
        {
            if(state.phase==MatchPhase.Over||state.turnNumber>turns)
            {
                passed=true;
                Debug.Log("CC_NET_SMOKE_PASS role="+(host?"host":"client")+" turns="+state.turnNumber+" balls="+state.balls.Count+" living="+state.balls.Count(b=>!b.dead)+" snapshots="+link.ReceivedSnapshots+" rejected="+link.RejectedLocalIntents+" rejoins="+rejoins);
                return;
            }
            if(host&&leaveTurn>0&&state.turnNumber>=leaveTurn&&state.phase==MatchPhase.Aiming&&link.IsConnected)
            {
                Debug.Log("CC_NET_SMOKE_LEAVE turn="+state.turnNumber);
                app.ReturnToSetup();passed=true;
                Debug.Log("CC_NET_SMOKE_PASS role=host left=True");return;
            }
            if(host&&kickTurn>0&&!kicked&&state.turnNumber>=kickTurn&&state.phase==MatchPhase.Aiming&&link.IsConnected)
            {
                kicked=true;bool dropped=link.DropGuestForTest();nextShot=Time.unscaledTime+1.2f;
                Debug.Log("CC_NET_SMOKE_KICK turn="+state.turnNumber+" dropped="+dropped);return;
            }
            if(!link.IsConnected||state.phase!=MatchPhase.Aiming||state.turn!=link.LocalOwner||Time.unscaledTime<nextShot)return;
            nextShot=Time.unscaledTime+1.2f;
            if(gestures){if(!dragging)StartCoroutine(Drag(((state.turnNumber*37)%9-4)*30f));return;}
            // A special ball may be refused (the opening's extra shot takes a Standard ball only): then a Standard one.
            if(link.RejectedLocalIntents>seenRejected){seenRejected=link.RejectedLocalIntents;plainNext=true;}
            var stock=state.players[link.LocalOwner].stock.Where(entry=>entry.remaining>0).ToArray();
            string type=plainNext||stock.Length==0?"normal":stock[(state.turnNumber*7+link.LocalOwner)%stock.Length].id;
            float spread=((state.turnNumber*37)%9-4)*.18f;
            var shot=new PlayerCommand{owner=link.LocalOwner,turnNumber=state.turnNumber,sequence=++playSequence,kind=CommandKind.Spawn,ballType=type,dx=Mathf.Sin(spread),dy=(host?-1:1)*Mathf.Cos(spread),power=380+(state.turnNumber*53)%200};
            bool taken=link.Submit(shot,out var why);
            if(!taken&&host&&type!="normal"){shot.ballType="normal";shot.sequence=++playSequence;taken=link.Submit(shot,out why);}
            plainNext=false;
            Debug.Log("CC_NET_SMOKE_SHOT role="+(host?"host":"client")+" turn="+state.turnNumber+" ball="+shot.ballType+" taken="+taken);
        }
        // "--cc-network-rounds 2", after the two shots of a match. Stage 1: the match is on; the host
        // waits for the board to settle and ends it (the host's state is the match - the guest sees
        // the same end). Stage 2: the result is on both screens. After the first match the host
        // plays the next map; after the second the guest asks for the room.
        void AfterMatch(GameState state,LobbyState room)
        {
            if(stage==1)
            {
                Picture("match");
                if(state.phase==MatchPhase.Over){stage=2;stageAt=Time.unscaledTime;Debug.Log("CC_NET_SMOKE_RESULT role="+(host?"host":"client")+" round="+round+" winner="+state.winner);return;}
                if(host&&state.phase==MatchPhase.Aiming&&Time.unscaledTime>=stageAt+2f)
                {
                    int winner=round%2==1?0:1;state.players[1-winner].hp=0;state.winner=winner;state.resultReason="Base destroyed";state.phase=MatchPhase.Over;
                    Debug.Log("CC_NET_SMOKE_END round="+round+" winner="+winner);
                }
                return;
            }
            if(stage==2&&Time.unscaledTime>=stageAt+2.5f)
            {
                Picture("result-"+round);
                if(Time.unscaledTime<stageAt+4f)return;
                stage=3;
                if(round==1&&host){string before=state.mapId;CountFromNow();bool again=link.LobbyRematch(true);Debug.Log("CC_NET_SMOKE_NEXT_MAP started="+again+" from="+before+" to="+app.Simulation.State.mapId+" score="+room.host.wins+":"+room.guest.wins);}
                if(round>=2&&!host){stage=4;stageAt=Time.unscaledTime;link.LobbyReturn();Debug.Log("CC_NET_SMOKE_ASK_LOBBY");}
                if(round>=2&&host){stage=4;stageAt=Time.unscaledTime;}
            }
        }
    }
}
