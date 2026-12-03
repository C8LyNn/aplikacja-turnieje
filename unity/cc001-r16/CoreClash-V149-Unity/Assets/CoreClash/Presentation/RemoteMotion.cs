using System;
using System.Collections.Generic;
using CoreClash.Core;
using CoreClash.Networking;

namespace CoreClash.Presentation
{
    // What a guest draws while balls roll (W24, 2026-12-03, owner: "make it so there are no lags").
    // The host's state stays the only truth and is never changed here; this is view only.
    //
    // Before: every state that arrived started a new eased glide from wherever the ball was drawn to
    // where the state put it, timed by when the packet happened to arrive. A ball so drawn speeds up
    // and slows down twenty times a second, and stands still whenever a packet is late: measured in
    // a 12-turn match, a rolling ball was drawn standing in 8% of the frames with a perfect link and
    // in 14% with a link late by 80 ms give or take 50.
    //
    // Now: every sample (a frame of motion or a whole state) is filed under the HOST's match clock.
    // The guest shows the match a short, steady moment behind that clock and draws each ball on the
    // straight line between the two samples around that moment - so how evenly the packets arrive
    // no longer matters, only that they arrive within the delay. The delay follows the link by
    // itself: two gaps between samples plus how uneven the arrivals have lately been (70-350 ms).
    // If the samples run out, the ball rolls on by its last speed for a tenth of a second and then
    // the shown moment itself waits; when samples come again it goes on from there, a quarter
    // faster until it has caught up - the ball is never thrown ahead to make up for a late packet.
    //
    // The start of a shot is the one moment that does not wait (StartAt): the state that begins it
    // is shown the frame it arrives, and the usual distance behind the host's clock is found again
    // over the next second or two by running the shown moment at most 15% slower. A guest so sees
    // its own shot one delay sooner - measured from sending it to the frame that shows it: 83 ms ->
    // 9 ms on a perfect link, 433 ms -> 233 ms on a link late by 80 ms give or take 50 each way -
    // and a shot is seen a touch slower at its very start instead of late.
    public sealed class RemoteMotion
    {
        public const float MinDelay=.07f,MaxDelay=.35f,MaxAhead=.1f,SnapGap=.4f,MaxJump=220f;
        const int Capacity=64,Window=20;
        sealed class Sample
        {
            public float time;public int count;
            public int[] id=new int[16];public float[] x=new float[16],y=new float[16],vx=new float[16],vy=new float[16];public bool[] instant=new bool[16];
            public void Fit(int balls)
            {
                if(id.Length>=balls)return;
                int size=Math.Max(balls,id.Length*2);
                id=new int[size];x=new float[size];y=new float[size];vx=new float[size];vy=new float[size];instant=new bool[size];
            }
            public int IndexOf(int ball){for(int i=0;i<count;i++)if(id[i]==ball)return i;return -1;}
        }
        struct Identity{public int owner;public string type;}
        readonly Sample[] ring=new Sample[Capacity];
        int head,size;
        readonly float[] raw=new float[Window],sorted=new float[Window];
        int rawCount,rawNext;
        readonly Dictionary<int,Identity> identity=new Dictionary<int,Identity>();
        float shown,lastNow,offset,delay=MinDelay,gap=1f/30;
        bool running;

        // The moment of the host's match the guest shows now.
        public float Shown=>shown;
        public float Delay=>delay;
        public int Samples=>size;
        public bool Running=>running;
        // Frames in which a rolling ball had to be drawn past the newest sample (the link was late).
        public int AheadFrames {get;private set;}

        static bool Finite(float v)=>!float.IsNaN(v)&&!float.IsInfinity(v);
        Sample At(int index)=>ring[(head+index)%Capacity];

        public void Reset()
        {
            head=size=rawCount=rawNext=0;identity.Clear();
            shown=lastNow=offset=0;delay=MinDelay;gap=1f/30;running=false;AheadFrames=0;
        }

        // A sample is taken in order of the host's clock; the same moment twice, or an older one, is left out.
        bool Accept(float time,float now)
        {
            if(!Finite(time)||!Finite(now)||time<0)return false;
            if(size>0)
            {
                float newest=At(size-1).time;
                // A new match, or the host's clock went back: nothing of the old one is of use.
                if(time<newest-1f)Reset();
                else if(time<=newest)return false;
                else if(time-newest<.25f)gap+=(time-newest-gap)*.2f;
            }
            raw[rawNext]=now-time;rawNext=(rawNext+1)%Window;if(rawCount<Window)rawCount++;
            // The link at its quickest lately is "no waiting"; how far the slower arrivals fall behind it is the unevenness.
            Array.Copy(raw,sorted,rawCount);Array.Sort(sorted,0,rawCount);
            offset=sorted[0];
            float uneven=sorted[Math.Min(rawCount-1,(int)(rawCount*.9f))]-sorted[0];
            float wanted=Math.Max(MinDelay,Math.Min(MaxDelay,2*Math.Min(gap,.1f)+uneven));
            // Longer at once when the link gets worse, shorter only slowly when it gets better.
            delay+=(wanted-delay)*(wanted>delay?.5f:.05f);
            return true;
        }
        Sample Push(float time,int balls)
        {
            if(size==Capacity){head=(head+1)%Capacity;size--;}
            int slot=(head+size)%Capacity;
            var sample=ring[slot]??(ring[slot]=new Sample());
            size++;sample.time=time;sample.count=0;sample.Fit(balls);
            return sample;
        }

        // A frame of motion from the wire (already checked by MotionWire.TryDecode).
        public void Observe(MotionFrame frame,float now)
        {
            if(frame==null||frame.count<0||frame.count>frame.id.Length||!Accept(frame.time,now))return;
            var sample=Push(frame.time,frame.count);
            for(int i=0;i<frame.count;i++){sample.id[i]=frame.id[i];sample.x[i]=frame.x[i];sample.y[i]=frame.y[i];sample.vx[i]=frame.vx[i];sample.vy[i]=frame.vy[i];sample.instant[i]=false;}
            sample.count=frame.count;
        }

        // A whole state is a sample too. instantBallIds: balls a rule moved at once (a portal, a
        // swap) - they are never drawn on the way between the two places. Nor is a ball whose owner
        // or kind has changed: the same id is then not the same ball to the eye.
        public void Observe(GameState state,float now,ISet<int> instantBallIds=null)
        {
            if(state?.balls==null||!Accept(state.time,now))return;
            var sample=Push(state.time,state.balls.Count);
            int count=0;
            foreach(var ball in state.balls)
            {
                if(ball==null||ball.id<=0||ball.dead||ball.banished||!Finite(ball.x)||!Finite(ball.y))continue;
                bool twice=false;for(int i=0;i<count;i++)if(sample.id[i]==ball.id){twice=true;break;}
                if(twice)continue;
                bool jump=instantBallIds!=null&&instantBallIds.Contains(ball.id);
                if(identity.TryGetValue(ball.id,out var was)&&(was.owner!=ball.owner||!string.Equals(was.type,ball.type,StringComparison.Ordinal)))jump=true;
                identity[ball.id]=new Identity{owner=ball.owner,type=ball.type};
                sample.id[count]=ball.id;sample.x[count]=ball.x;sample.y[count]=ball.y;
                sample.vx[count]=Finite(ball.vx)?ball.vx:0;sample.vy[count]=Finite(ball.vy)?ball.vy:0;sample.instant[count]=jump;
                count++;
            }
            sample.count=count;
            if(identity.Count>1024)identity.Clear();
        }

        // Once a frame: moves the shown moment on. It runs with the guest's own clock, a little
        // faster or slower when it has drifted from where the link says it should be, and never back.
        public float Advance(float now)
        {
            if(!Finite(now))return shown;
            if(size==0||rawCount==0){lastNow=now;return shown;}
            float wanted=now-offset-delay;
            if(!running||now<lastNow||Math.Abs(wanted-shown)>SnapGap){shown=wanted;running=true;}
            else
            {
                // Up to a quarter faster to catch up; at most 15% slower to fall back (after StartAt).
                float rate=1+Math.Max(-.15f,Math.Min(.25f,(wanted-shown)*2f));
                // Never further than MaxAhead past the newest sample: there the shown moment waits.
                float next=Math.Min(shown+(now-lastNow)*rate,At(size-1).time+MaxAhead);
                if(next>shown)shown=next;
            }
            lastNow=now;
            return shown;
        }

        // A shot begins at this moment of the host's clock: the shown moment goes straight to it
        // (never back). Advance then lets it fall back to the usual delay, a little slower than the clock.
        public void StartAt(float time)
        {
            if(!Finite(time)||size==0)return;
            if(!running||time>shown){shown=time;running=true;}
        }

        // Where a ball is at the shown moment. False: this ball is in no sample.
        public bool TryGetPosition(int id,out float x,out float y)
        {
            x=y=0;
            Sample before=null,after=null;int beforeAt=-1,afterAt=-1;
            for(int k=size-1;k>=0;k--)
            {
                var sample=At(k);int i=sample.IndexOf(id);
                if(i<0)continue;
                if(sample.time>shown){after=sample;afterAt=i;}
                else{before=sample;beforeAt=i;break;}
            }
            if(before==null&&after==null)return false;
            // Not on the board yet at this moment: where it first is.
            if(before==null){x=after.x[afterAt];y=after.y[afterAt];return true;}
            x=before.x[beforeAt];y=before.y[beforeAt];
            if(after==null)
            {
                // Past the newest sample: on by its last speed, for MaxAhead at most.
                float ahead=Math.Min(shown-before.time,MaxAhead),vx=before.vx[beforeAt],vy=before.vy[beforeAt];
                if(ahead>0&&vx*vx+vy*vy>400){x+=vx*ahead;y+=vy*ahead;AheadFrames++;}
                return true;
            }
            float dx=after.x[afterAt]-x,dy=after.y[afterAt]-y;
            // Moved by a rule, or too far to have rolled: it stays where it was until its moment comes.
            if(after.instant[afterAt]||dx*dx+dy*dy>MaxJump*MaxJump)return true;
            float span=after.time-before.time,t=span<=0?1:Math.Max(0,Math.Min(1,(shown-before.time)/span));
            x+=dx*t;y+=dy*t;
            return true;
        }
    }
}
