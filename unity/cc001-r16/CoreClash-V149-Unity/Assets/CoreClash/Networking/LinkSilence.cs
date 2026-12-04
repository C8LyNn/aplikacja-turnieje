namespace CoreClash.Networking
{
    // Has the host gone quiet? (W24, 2026-12-04.) A host sends its guest something at least every two
    // seconds - the room once a second, the state of a match on a beat. When the host's program dies
    // in a game over the Internet nothing tells the guest: the transport gives up only after its own
    // time limit (30 s until this day), and for all that time the guest's board said "waiting for
    // Player 1" as if the host were thinking. After Seconds without a word the guest stops calling
    // itself connected, so its board says "waiting for connection"; the first word from the host
    // ends the silence. Nothing has been missed before the first word was heard.
    public sealed class LinkSilence
    {
        public const float Seconds=5f;
        float heardAt=-1f;
        public void Reset(){heardAt=-1f;}
        public void Heard(float now){heardAt=now;}
        public bool Silent(float now)=>heardAt>=0f&&now-heardAt>Seconds;
        public float For(float now)=>heardAt<0f?0f:now-heardAt;
    }
}
