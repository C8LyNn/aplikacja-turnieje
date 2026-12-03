using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using CoreClash.Core;
using CoreClash.Data;

// CC-001 W24, 2026-12-03 (owner: "next improvements"; the course brief asks for "a summary - results,
// statistics" at the end of a match, and the result card only had the two bases and a count of
// balls). The rules now count the match as it is played - shots, damage dealt, balls destroyed,
// healing - in the players' state, which travels to a guest with everything else, and the result
// card shows the two sides against each other.
public static partial class Program
{
    static void W24MatchStatsTests()
    {
        Test("W24 match statistics: a shot, damage, a destroyed ball and healing are counted for the right player",()=>{
            var s=W24Plain();s.State.noFriendlyFire=true;
            Eq(0,s.State.players[0].shots+s.State.players[0].damageDealt+s.State.players[0].ballsDestroyed+s.State.players[0].healed);
            // A shot.
            True(s.TryCommand(AiBrain.Fallback(s.State),out _));Eq(1,s.State.players[0].shots);Eq(0,s.State.players[1].shots);
            // Damage: what the ball really lost, to the other player's count. A shield takes its share first.
            var mine=s.Spawn(0,"normal",100,700);var foe=s.Spawn(1,"normal",400,200);
            s.Damage(foe,10,false,mine.id);Eq(10,s.State.players[0].damageDealt);Eq(0,s.State.players[1].damageDealt);
            foe.shield=5;s.Damage(foe,10,false,mine.id);Eq(15,s.State.players[0].damageDealt);Eq(15,foe.hp);
            // Fire or poison already on a ball has no ball behind it: still the other side's doing.
            s.Damage(mine,5);Eq(5,s.State.players[1].damageDealt);
            // What a ball does to itself is nobody's score.
            s.Damage(mine,5,false,mine.id);Eq(5,s.State.players[1].damageDealt);Eq(20,mine.hp);
            // The last hit: only the HP that were left, and the ball itself.
            s.Damage(foe,30,false,mine.id);True(foe.dead);Eq(30,s.State.players[0].damageDealt);Eq(1,s.State.players[0].ballsDestroyed);Eq(0,s.State.players[1].ballsDestroyed);
            // Healing: what the ball really got back.
            s.Heal(mine,5);Eq(5,s.State.players[0].healed);s.Heal(mine,5);s.Heal(mine,5);Eq(10,s.State.players[0].healed);Eq(30,mine.hp);
        });

        Test("W24 match statistics: a ball that ends itself is not the other player's kill, and in the reference rules friendly fire is not the other player's damage",()=>{
            // The Bomb is gone when it explodes: the enemy next to it is the Bomb's damage, the Bomb is nobody's kill.
            var s=W24Plain();RosterBalance.Apply(s.State);
            var bomb=s.Spawn(0,"bomb",270,450);var foe=s.Spawn(1,"normal",330,450);s.Abilities.OnStop(bomb);
            True(bomb.dead);Eq(0,s.State.players[1].ballsDestroyed);Eq(0,s.State.players[1].damageDealt);
            Eq(30-foe.hp,s.State.players[0].damageDealt);True(s.State.players[0].damageDealt>0);
            // The reference rules let a blast hurt its owner's balls: that is not counted as the enemy's doing.
            var old=W24Plain();var oldBomb=old.Spawn(0,"bomb",270,450);var mate=old.Spawn(0,"normal",330,450);old.Abilities.OnStop(oldBomb);
            True(mate.hp<30);Eq(0,old.State.players[1].damageDealt);Eq(0,old.State.players[0].damageDealt);
        });

        Test("W24 match statistics: they travel with the state and nothing in the rules reads them",()=>{
            var s=W24Plain();RosterBalance.Apply(s.State);
            s.State.players[0].shots=7;s.State.players[0].damageDealt=85;s.State.players[1].ballsDestroyed=3;s.State.players[1].healed=10;
            var options=new JsonSerializerOptions{IncludeFields=true};
            var copy=JsonSerializer.Deserialize<GameState>(JsonSerializer.Serialize(s.State,options),options);
            Eq(7,copy.players[0].shots);Eq(85,copy.players[0].damageDealt);Eq(3,copy.players[1].ballsDestroyed);Eq(10,copy.players[1].healed);
            // The same shot from the same position ends the same whatever the counters say.
            GameSimulation Shot(int counted)
            {
                var sim=W24Plain();RosterBalance.Apply(sim.State);sim.Spawn(1,"normal",270,300);
                foreach(var player in sim.State.players){player.shots=counted;player.damageDealt=counted;player.ballsDestroyed=counted;player.healed=counted;}
                sim.TryCommand(AiBrain.Fallback(sim.State),out _);
                for(int step=0;step<3000&&sim.State.phase==MatchPhase.Moving;step++)sim.Step(1f/120);
                return sim;
            }
            var a=Shot(0);var b=Shot(99);
            Eq(a.State.balls.Count,b.State.balls.Count);
            for(int i=0;i<a.State.balls.Count;i++){Eq(a.State.balls[i].x,b.State.balls[i].x);Eq(a.State.balls[i].y,b.State.balls[i].y);Eq(a.State.balls[i].hp,b.State.balls[i].hp);}
            Eq(a.State.turn,b.State.turn);
        });

        Test("W24 match statistics: the result card shows the two sides against each other (source)",()=>{
            string result=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Presentation/ResultView.cs"));
            True(result.Contains("int mine=ResultStat(state,0,row),theirs=ResultStat(state,1,row);"));
            foreach(string name in new[]{"Zadane obrażenia","Zniszczone kulki","Strzały","Leczenie","Kulki na planszy","Damage dealt","Balls destroyed","Shots","Healed","Balls on the board"})True(result.Contains("\""+name+"\""),name);
            // As many rows as the screen has room for, and the card takes the screen when the board is too small for all of them.
            True(result.Contains("int statRows=Mathf.Clamp(Mathf.FloorToInt((area.height-16-214-tail-8)/ResultStatRow),0,ResultStats);"));
            True(result.Contains("area=new Rect(0,60,UiWidth,UiHeight-60);"));
            False(result.Contains("stracone"));
            string state=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Core/GameState.cs"));
            True(state.Contains("public int shots,damageDealt,ballsDestroyed,healed;"));
        });
    }
}
