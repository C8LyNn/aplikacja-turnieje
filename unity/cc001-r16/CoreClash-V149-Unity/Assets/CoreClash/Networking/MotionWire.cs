using System;
using CoreClash.Core;

namespace CoreClash.Networking
{
    // One frame of motion (W24, 2026-12-03): where every living ball is and how fast it goes at one
    // moment of the host's match. While balls roll the host sends these - a few hundred bytes -
    // instead of the whole state of the match, which is about 60 KB of text.
    public sealed class MotionFrame
    {
        public int serial,actionSerial,count;
        // The host's match clock (GameState.time) at that moment.
        public float time;
        public int[] id=new int[16];
        public float[] x=new float[16],y=new float[16],vx=new float[16],vy=new float[16];
        public void Fit(int balls)
        {
            if(id.Length>=balls)return;
            int size=Math.Max(balls,id.Length*2);
            id=new int[size];x=new float[size];y=new float[size];vx=new float[size];vy=new float[size];
        }
    }

    // Pure managed codec, little-endian: version, serial, action, clock, count, then for each ball
    // its id, its place (two floats) and its speed (two whole numbers of pixels a second).
    public static class MotionWire
    {
        public const byte Version=1;
        public const int HeaderBytes=15,BallBytes=16,MaxBalls=240;
        const float MaxPlace=100000f;
        static bool Finite(float v)=>!float.IsNaN(v)&&!float.IsInfinity(v);
        static bool Sent(BallRuntime b)=>b!=null&&!b.dead&&!b.banished&&b.id>0&&Finite(b.x)&&Finite(b.y)&&Math.Abs(b.x)<=MaxPlace&&Math.Abs(b.y)<=MaxPlace;
        static void Put(byte[] data,ref int at,int value){data[at++]=(byte)value;data[at++]=(byte)(value>>8);data[at++]=(byte)(value>>16);data[at++]=(byte)(value>>24);}
        static void Put16(byte[] data,ref int at,int value){data[at++]=(byte)value;data[at++]=(byte)(value>>8);}
        static int Get(byte[] data,ref int at){int value=data[at]|data[at+1]<<8|data[at+2]<<16|data[at+3]<<24;at+=4;return value;}
        static int Get16(byte[] data,ref int at){int value=(short)(data[at]|data[at+1]<<8);at+=2;return value;}
        static int Speed(float v)=>!Finite(v)?0:(int)Math.Max(-32000,Math.Min(32000,Math.Round(v)));

        public static byte[] Encode(GameState state,int serial)
        {
            if(state?.balls==null)throw new ArgumentNullException(nameof(state));
            int count=0;foreach(var b in state.balls)if(Sent(b)&&count<MaxBalls)count++;
            var data=new byte[HeaderBytes+count*BallBytes];int at=0;
            data[at++]=Version;Put(data,ref at,serial);Put(data,ref at,state.actionSerial);Put(data,ref at,BitConverter.SingleToInt32Bits(state.time));Put16(data,ref at,count);
            int written=0;
            foreach(var b in state.balls)
            {
                if(!Sent(b))continue;if(written++>=count)break;
                Put(data,ref at,b.id);Put(data,ref at,BitConverter.SingleToInt32Bits(b.x));Put(data,ref at,BitConverter.SingleToInt32Bits(b.y));
                Put16(data,ref at,Speed(b.vx));Put16(data,ref at,Speed(b.vy));
            }
            return data;
        }

        // False for anything that is not exactly a frame: nothing from the network may throw here.
        // After a false the frame's contents are not to be used.
        public static bool TryDecode(byte[] data,MotionFrame into)
        {
            if(into==null)return false;
            into.count=0;
            if(data==null||data.Length<HeaderBytes||data[0]!=Version)return false;
            int at=1,serial=Get(data,ref at),action=Get(data,ref at);float time=BitConverter.Int32BitsToSingle(Get(data,ref at));
            int count=data[at]|data[at+1]<<8;at+=2;
            if(serial<=0||count>MaxBalls||data.Length!=HeaderBytes+count*BallBytes||!Finite(time)||time<0)return false;
            into.Fit(count);
            for(int i=0;i<count;i++)
            {
                int id=Get(data,ref at);float x=BitConverter.Int32BitsToSingle(Get(data,ref at)),y=BitConverter.Int32BitsToSingle(Get(data,ref at));
                int vx=Get16(data,ref at),vy=Get16(data,ref at);
                if(id<=0||!Finite(x)||!Finite(y)||Math.Abs(x)>MaxPlace||Math.Abs(y)>MaxPlace)return false;
                for(int earlier=0;earlier<i;earlier++)if(into.id[earlier]==id)return false;
                into.id[i]=id;into.x[i]=x;into.y[i]=y;into.vx[i]=vx;into.vy[i]=vy;
            }
            into.serial=serial;into.actionSerial=action;into.time=time;into.count=count;
            return true;
        }
    }
}
