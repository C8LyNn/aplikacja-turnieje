using System;
using System.Collections.Generic;
using CoreClash.Core;

namespace CoreClash.Presentation
{
    // W10 A30 integration: only fresh displacement events bypass interpolation.
    public static class RemoteSnapshotEvents
    {
        // A30 W11: Protocol149 transport revisions are positive and strictly monotonic.
        public static bool IsFreshRevision(int previous,int incoming)
            => incoming>0&&incoming>previous;
        public static ISet<int> InstantBallIds(GameState state,int afterEventId,out int latestEventId)
        {
            latestEventId=afterEventId;
            var ids=new HashSet<int>();
            if(state?.events==null)return ids;
            foreach(var e in state.events){
                if(e==null||e.id<=afterEventId)continue;
                latestEventId=Math.Max(latestEventId,e.id);
                // Existing gameplay emits PORTAL and TELEPORT (one-ball displacement)
                // and SWAP (both ballId and otherId exchange positions).
                // Consume each new event only once, preserving ordinary motion.
                if(e.kind=="PORTAL"||e.kind=="TELEPORT"||e.kind=="SWAP")
                {
                    if(e.ballId>0)ids.Add(e.ballId);
                    if(e.kind=="SWAP"&&e.otherId>0)ids.Add(e.otherId);
                }
            }
            return ids;
        }
    }
}
