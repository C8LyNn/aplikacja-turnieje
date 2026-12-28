import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  buildSnakeGroupAssignments,
  calculateBalancedGroupSizes,
  calculateGroupAdvancingCount,
  calculateGroupQualifierCounts,
  groupKeyFromIndex,
  seedQualifiedGroupEntries,
  seedQualifiedGroupEntriesGlobally,
  separateGroupMatesInBracket,
} from "../src/domain/tournament/group-stage";
import { nextPowerOfTwo, standardBracketSeedOrder } from "../src/domain/tournament/stage-placement";

describe("flexible group sizes", () => {
  test("balances arbitrary participant and group counts with at most one player of difference", () => {
    assert.deepEqual(calculateBalancedGroupSizes(17, 4), [5, 4, 4, 4]);
    assert.deepEqual(calculateBalancedGroupSizes(32, 7), [5, 5, 5, 5, 4, 4, 4]);
    assert.deepEqual(calculateBalancedGroupSizes(40, 6), [7, 7, 7, 7, 6, 6]);
    assert.deepEqual(calculateBalancedGroupSizes(32, 16), Array(16).fill(2));
  });

  test("rejects group counts that would create a one-player group", () => {
    assert.throws(() => calculateBalancedGroupSizes(32, 17), RangeError);
    assert.throws(() => calculateBalancedGroupSizes(3, 2), RangeError);
  });

  test("caps qualifiers at the real size of each group", () => {
    const sizes = calculateBalancedGroupSizes(17, 4);
    assert.deepEqual(calculateGroupQualifierCounts(sizes, 5), [5, 4, 4, 4]);
    assert.deepEqual(calculateGroupQualifierCounts(sizes, 4), [4, 4, 4, 4]);
    assert.equal(calculateGroupAdvancingCount(17, 4, 5), 17);
    assert.equal(calculateGroupAdvancingCount(17, 4, 4), 16);
  });
});

describe("group assignment and labels", () => {
  test("assigns uneven groups with capacity-aware snake seeding", () => {
    assert.deepEqual(
      buildSnakeGroupAssignments(17, 4),
      [0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3, 3, 2, 1, 0, 0],
    );
  });

  test("creates labels beyond group Z", () => {
    assert.equal(groupKeyFromIndex(0), "A");
    assert.equal(groupKeyFromIndex(25), "Z");
    assert.equal(groupKeyFromIndex(26), "AA");
    assert.equal(groupKeyFromIndex(51), "AZ");
  });
});

describe("rank-band reseeding", () => {
  test("puts all group winners before all runners-up and resolves ties deterministically", () => {
    const seeded = seedQualifiedGroupEntries([
      {
        playerId: 10,
        groupKey: "A",
        groupRank: 1,
        stageSeed: 2,
        matchWins: 3,
        matchLosses: 0,
        gameWins: 3,
        gameLosses: 0,
        gameDiff: 3,
      },
      {
        playerId: 20,
        groupKey: "B",
        groupRank: 1,
        stageSeed: 1,
        matchWins: 2,
        matchLosses: 0,
        gameWins: 2,
        gameLosses: 0,
        gameDiff: 2,
      },
      {
        playerId: 30,
        groupKey: "A",
        groupRank: 2,
        stageSeed: 3,
        matchWins: 2,
        matchLosses: 1,
        gameWins: 2,
        gameLosses: 1,
        gameDiff: 1,
      },
      {
        playerId: 40,
        groupKey: "B",
        groupRank: 2,
        stageSeed: 4,
        matchWins: 1,
        matchLosses: 1,
        gameWins: 1,
        gameLosses: 1,
        gameDiff: 0,
      },
    ]);

    assert.deepEqual(
      seeded.map(({ playerId, groupRank, nextStageSeed }) => ({
        playerId,
        groupRank,
        nextStageSeed,
      })),
      [
        { playerId: 20, groupRank: 1, nextStageSeed: 1 },
        { playerId: 10, groupRank: 1, nextStageSeed: 2 },
        { playerId: 30, groupRank: 2, nextStageSeed: 3 },
        { playerId: 40, groupRank: 2, nextStageSeed: 4 },
      ],
    );
  });
});


describe("global group reseeding", () => {
  test("compares uneven groups by normalized performance instead of raw totals", () => {
    const seeded = seedQualifiedGroupEntriesGlobally([
      {
        playerId: 1, groupKey: "A", groupRank: 2, stageSeed: 2,
        matchWins: 3, matchLosses: 1, gameWins: 6, gameLosses: 3, gameDiff: 3,
      },
      {
        playerId: 2, groupKey: "B", groupRank: 1, stageSeed: 1,
        matchWins: 2, matchLosses: 0, gameWins: 4, gameLosses: 0, gameDiff: 4,
      },
    ]);
    assert.deepEqual(seeded.map((entry) => [entry.playerId, entry.nextStageSeed]), [[2, 1], [1, 2]]);
  });
});

interface Seeded { groupKey: string; groupRank: number; nextStageSeed: number }

const label = (entry: { groupKey: string; groupRank: number }) => `${entry.groupKey}${entry.groupRank}`;

/** Bands in the given order with consecutive seeds, e.g. [["A","B"],["B","A"]] → A1 #1, B1 #2, B2 #3, A2 #4. */
function bands(order: string[][]): Seeded[] {
  let seed = 0;
  return order.flatMap((keys, index) => keys.map((groupKey) => ({ groupKey, groupRank: index + 1, nextStageSeed: ++seed })));
}

/** First-round pairs of the standard seeded bracket ("bye" for an empty slot). */
function firstRound(entries: readonly Seeded[]): string[] {
  const bySeed = new Map(entries.map((entry) => [entry.nextStageSeed, label(entry)]));
  const order = standardBracketSeedOrder(nextPowerOfTwo(entries.length));
  const pairs: string[] = [];
  for (let index = 0; index < order.length; index += 2) {
    pairs.push(`${bySeed.get(order[index]!) ?? "bye"}-${bySeed.get(order[index + 1]!) ?? "bye"}`);
  }
  return pairs;
}

/** Earliest round in which two seeds can meet (1 = first round, log2(size) = final). */
function meetingRound(size: number, left: number, right: number): number {
  const slot = new Map(standardBracketSeedOrder(size).map((seed, index) => [seed, index]));
  const a = slot.get(left)!;
  const b = slot.get(right)!;
  let round = 1;
  while (a >> round !== b >> round) round += 1;
  return round;
}

function noGroupPairInFirstRound(entries: readonly Seeded[]): boolean {
  return firstRound(entries).every((pair) => {
    const [left, right] = pair.split("-");
    return left === "bye" || right === "bye" || left![0] !== right![0];
  });
}

function earliestGroupMeeting(entries: readonly Seeded[]): number {
  const size = nextPowerOfTwo(entries.length);
  let earliest = Number.POSITIVE_INFINITY;
  for (const left of entries) {
    for (const right of entries) {
      if (left === right || left.groupKey !== right.groupKey) continue;
      earliest = Math.min(earliest, meetingRound(size, left.nextStageSeed, right.nextStageSeed));
    }
  }
  return earliest;
}

describe("V6.2 · qualifiers from one group are kept apart in the play-off bracket", () => {
  test("two groups, two qualifiers: winners keep their seeds and the semi-finals are A1–B2 and B1–A2", () => {
    // The V6.1 audit case: B2 had the better record of the runners-up, so 1v4 and 2v3 were both group re-matches.
    const incoming = bands([["A", "B"], ["B", "A"]]);
    assert.deepEqual(firstRound(incoming), ["A1-A2", "B1-B2"]);
    const separated = separateGroupMatesInBracket(incoming);
    assert.deepEqual(firstRound(separated), ["A1-B2", "B1-A2"]);
    assert.deepEqual(separated.filter((entry) => entry.groupRank === 1), incoming.filter((entry) => entry.groupRank === 1));
    assert.equal(earliestGroupMeeting(separated), 2, "they can meet again only in the final");
  });

  test("an order that already separates the groups is returned unchanged", () => {
    const incoming = bands([["A", "B"], ["A", "B"]]);
    assert.deepEqual(firstRound(incoming), ["A1-B2", "B1-A2"]);
    assert.deepEqual(separateGroupMatesInBracket(incoming), incoming);
  });

  test("four groups, two qualifiers: every runner-up is in the half opposite to its group winner", () => {
    const incoming = bands([["C", "A", "D", "B"], ["A", "C", "B", "D"]]);
    const separated = separateGroupMatesInBracket(incoming);
    assert.equal(earliestGroupMeeting(separated), 3, "group mates can meet only in the final of 8");
    assert.deepEqual(
      separated.filter((entry) => entry.groupRank === 1).map((entry) => [label(entry), entry.nextStageSeed]),
      [["C1", 1], ["A1", 2], ["D1", 3], ["B1", 4]],
    );
    assert.deepEqual(
      separated.filter((entry) => entry.groupRank === 2).map((entry) => entry.nextStageSeed).sort((a, b) => a - b),
      [5, 6, 7, 8],
    );
  });

  test("three groups (play-off with BYEs): no group pair in the first round, group mates meet at the earliest in the final", () => {
    for (const order of [[["A", "B", "C"], ["A", "B", "C"]], [["C", "B", "A"], ["A", "B", "C"]], [["B", "A", "C"], ["C", "A", "B"]]]) {
      const separated = separateGroupMatesInBracket(bands(order));
      assert.ok(noGroupPairInFirstRound(separated), firstRound(separated).join(", "));
      assert.equal(earliestGroupMeeting(separated), 3);
    }
  });

  test("three qualifiers per group: never two of one group in the first round", () => {
    const incoming = bands([["A", "B", "C", "D"], ["D", "C", "B", "A"], ["A", "B", "C", "D"]]);
    const separated = separateGroupMatesInBracket(incoming);
    assert.ok(noGroupPairInFirstRound(separated), firstRound(separated).join(", "));
    assert.equal(earliestGroupMeeting(separated), 3, "with three per group in a bracket of 16, the semi-final at the earliest");
  });

  test("scattered seeds of one place (overall ranking) are exchanged only among that place", () => {
    // Overall ranking: A1 #1, B2 #2, B1 #3, A2 #4 → 1v4 A1–A2 and 2v3 B2–B1; only the runners-up may swap.
    const incoming: Seeded[] = [
      { groupKey: "A", groupRank: 1, nextStageSeed: 1 },
      { groupKey: "B", groupRank: 2, nextStageSeed: 2 },
      { groupKey: "B", groupRank: 1, nextStageSeed: 3 },
      { groupKey: "A", groupRank: 2, nextStageSeed: 4 },
    ];
    const separated = separateGroupMatesInBracket(incoming);
    assert.deepEqual(separated.map((entry) => [label(entry), entry.nextStageSeed]), [["A1", 1], ["B2", 4], ["B1", 3], ["A2", 2]]);
    assert.equal(earliestGroupMeeting(separated), 2);
  });

  test("one qualifier per group, or only two qualifiers, changes nothing; the result is deterministic", () => {
    const winnersOnly = bands([["B", "A", "D", "C"]]);
    assert.deepEqual(separateGroupMatesInBracket(winnersOnly), winnersOnly);
    const final = bands([["A", "B"]]);
    assert.deepEqual(separateGroupMatesInBracket(final), final);
    const incoming = bands([["E", "A", "C", "B", "D"], ["B", "D", "A", "E", "C"]]);
    assert.deepEqual(separateGroupMatesInBracket(incoming), separateGroupMatesInBracket(incoming));
  });
});
