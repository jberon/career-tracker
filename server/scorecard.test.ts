import { calculateScore, ScorecardStats } from "./scorecard";

function createBaseStats(overrides: Partial<ScorecardStats> = {}): ScorecardStats {
  return {
    applicationsTotal: 0,
    applicationsTarget: 70,
    outreachTotal: 0,
    outreachTarget: 25,
    interviewsThisWeek: 0,
    offersThisWeek: 0,
    followupsCompleted: 0,
    daysActive: 0,
    streakLength: 0,
    hasActiveProject: false,
    hasActiveCert: false,
    ...overrides,
  };
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`PASS: ${message}`);
}

function runTests() {
  console.log("\n=== Scorecard Scoring Tests ===\n");

  // Test 1: Zero effort = low score
  (() => {
    const stats = createBaseStats();
    const result = calculateScore(stats);
    assert(result.score < 30, `Zero effort should give low score (got ${result.score})`);
    assert(result.grade === "Keep Going", `Zero effort should give 'Keep Going' grade (got ${result.grade})`);
  })();

  // Test 2: Meeting all targets with 5 days active = A+
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 70,
      outreachTotal: 25,
      daysActive: 5,
    });
    const result = calculateScore(stats);
    assert(result.score >= 92, `Meeting all targets should give 92+ score (got ${result.score})`);
    assert(result.grade === "A+", `Meeting all targets with 5 days should give A+ (got ${result.grade})`);
  })();

  // Test 3: A+ gate - must meet apps AND connections AND 4+ days
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 70,
      outreachTotal: 10, // Below target
      daysActive: 5,
    });
    const result = calculateScore(stats);
    assert(result.grade !== "A+", `Missed connections target should not get A+ (got ${result.grade})`);
  })();

  // Test 4: A+ gate - 3 days active blocks A+
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 70,
      outreachTotal: 25,
      daysActive: 3, // Below 4
    });
    const result = calculateScore(stats);
    assert(result.grade !== "A+", `Only 3 days active should not get A+ (got ${result.grade})`);
  })();

  // Test 5: Bonus points capped at 10
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 70,
      outreachTotal: 25,
      daysActive: 5,
      interviewsThisWeek: 2,
      offersThisWeek: 1,
      hasActiveProject: true,
      hasActiveCert: true,
    });
    const result = calculateScore(stats);
    assert(result.score <= 100, `Bonus points should cap score at 100 (got ${result.score})`);
  })();

  // Test 6: Partial progress gives proportional score
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 35, // 50% of target
      outreachTotal: 12, // ~48% of target
      daysActive: 3, // 60% of target
    });
    const result = calculateScore(stats);
    // Expected: 45*0.5 + 25*0.48 + 20*0.6 = 22.5 + 12 + 12 = 46.5
    assert(result.score >= 40 && result.score <= 55, `50% effort should give ~45-50 score (got ${result.score})`);
  })();

  // Test 7: Grade thresholds - deterministic verification of each grade band
  // Grade thresholds: A+ 92+, A 88-91, A- 84-87, B+ 80-83, B 75-79, B- 70-74, C+ 65-69, C 60-64, Keep Going <60
  (() => {
    // A+ (92+) requires gate: apps >= target, connections >= target, days >= 4
    // Score: 45*(70/70) + 25*(25/25) + 20*(5/5) = 45 + 25 + 20 = 90, bumped to 92 by gate
    const aPlusStats = createBaseStats({ applicationsTotal: 70, outreachTotal: 25, daysActive: 5 });
    const aPlusResult = calculateScore(aPlusStats);
    assert(aPlusResult.grade === "A+", `A+ test: expected A+, got ${aPlusResult.grade} (score ${aPlusResult.score})`);
  })();
  
  (() => {
    // A (88-91) - high score without meeting all gates
    // Score: 45*(70/70) + 25*(22/25) + 20*(5/5) + 2 (project bonus) = 45 + 22 + 20 + 2 = 89, but gate not met
    const aStats = createBaseStats({ applicationsTotal: 70, outreachTotal: 22, daysActive: 5, hasActiveProject: true });
    const aResult = calculateScore(aStats);
    assert(aResult.grade === "A", `A test: expected A, got ${aResult.grade} (score ${aResult.score})`);
  })();
  
  (() => {
    // A- (84-87)
    // Score: 45*(66/70) + 25*(21/25) + 20*(5/5) = 42.43 + 21 + 20 = 83.43 ≈ 83 -> B+ (too low)
    // Try: 45*(67/70) + 25*(22/25) + 20*(5/5) = 43.07 + 22 + 20 = 85.07 ≈ 85 -> A-
    const aMinusStats = createBaseStats({ applicationsTotal: 67, outreachTotal: 22, daysActive: 5 });
    const aMinusResult = calculateScore(aMinusStats);
    assert(aMinusResult.grade === "A-", `A- test: expected A-, got ${aMinusResult.grade} (score ${aMinusResult.score})`);
  })();
  
  (() => {
    // B+ (80-83)
    // Score: 45*(62/70) + 25*(20/25) + 20*(5/5) = 39.86 + 20 + 20 = 79.86 ≈ 80 -> B+
    const bPlusStats = createBaseStats({ applicationsTotal: 62, outreachTotal: 20, daysActive: 5 });
    const bPlusResult = calculateScore(bPlusStats);
    assert(bPlusResult.grade === "B+", `B+ test: expected B+, got ${bPlusResult.grade} (score ${bPlusResult.score})`);
  })();
  
  (() => {
    // B (75-79)
    // Score: 45*(58/70) + 25*(18/25) + 20*(5/5) = 37.29 + 18 + 20 = 75.29 ≈ 75 -> B
    const bStats = createBaseStats({ applicationsTotal: 58, outreachTotal: 18, daysActive: 5 });
    const bResult = calculateScore(bStats);
    assert(bResult.grade === "B", `B test: expected B, got ${bResult.grade} (score ${bResult.score})`);
  })();
  
  (() => {
    // B- (70-74)
    // Score: 45*(53/70) + 25*(16/25) + 20*(5/5) = 34.07 + 16 + 20 = 70.07 ≈ 70 -> B-
    const bMinusStats = createBaseStats({ applicationsTotal: 53, outreachTotal: 16, daysActive: 5 });
    const bMinusResult = calculateScore(bMinusStats);
    assert(bMinusResult.grade === "B-", `B- test: expected B-, got ${bMinusResult.grade} (score ${bMinusResult.score})`);
  })();
  
  (() => {
    // C+ (65-69)
    // Score: 45*(47/70) + 25*(14/25) + 20*(5/5) = 30.21 + 14 + 20 = 64.21 ≈ 64 (too low)
    // Try: 45*(48/70) + 25*(15/25) + 20*(5/5) = 30.86 + 15 + 20 = 65.86 ≈ 66 -> C+
    const cPlusStats = createBaseStats({ applicationsTotal: 48, outreachTotal: 15, daysActive: 5 });
    const cPlusResult = calculateScore(cPlusStats);
    assert(cPlusResult.grade === "C+", `C+ test: expected C+, got ${cPlusResult.grade} (score ${cPlusResult.score})`);
  })();
  
  (() => {
    // C (60-64)
    // Score: 45*(42/70) + 25*(13/25) + 20*(5/5) = 27 + 13 + 20 = 60 -> C
    const cStats = createBaseStats({ applicationsTotal: 42, outreachTotal: 13, daysActive: 5 });
    const cResult = calculateScore(cStats);
    assert(cResult.grade === "C", `C test: expected C, got ${cResult.grade} (score ${cResult.score})`);
  })();
  
  (() => {
    // Keep Going (below 60)
    // Score: 45*(14/70) + 25*(5/25) + 20*(1/5) = 9 + 5 + 4 = 18 -> Keep Going
    const keepGoingStats = createBaseStats({ applicationsTotal: 14, outreachTotal: 5, daysActive: 1 });
    const keepGoingResult = calculateScore(keepGoingStats);
    assert(keepGoingResult.grade === "Keep Going", `Keep Going test: expected Keep Going, got ${keepGoingResult.grade} (score ${keepGoingResult.score})`);
  })();

  // Test 8: Interview bonus adds 5 points
  (() => {
    const withoutInterview = createBaseStats({
      applicationsTotal: 50,
      outreachTotal: 18,
      daysActive: 4,
    });
    const withInterview = createBaseStats({
      applicationsTotal: 50,
      outreachTotal: 18,
      daysActive: 4,
      interviewsThisWeek: 1,
    });
    const resultWithout = calculateScore(withoutInterview);
    const resultWith = calculateScore(withInterview);
    const diff = resultWith.score - resultWithout.score;
    assert(diff >= 4 && diff <= 6, `Interview should add ~5 points (got diff of ${diff})`);
  })();

  // Test 9: Over-achievement capped at 1.2x
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 140, // 2x target
      outreachTotal: 50, // 2x target
      daysActive: 5,
    });
    const result = calculateScore(stats);
    // Max base: 45*1.2 + 25*1.2 + 20*1.0 = 54 + 30 + 20 = 104 -> capped at 100
    assert(result.score <= 100, `Over-achievement should cap at 100 (got ${result.score})`);
  })();

  // Test 10: ASD-friendly language (no exclamation points in encouragement)
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 70,
      outreachTotal: 25,
      daysActive: 5,
    });
    const result = calculateScore(stats);
    assert(!result.encouragement.includes("!"), `Encouragement should not contain exclamation points: "${result.encouragement}"`);
  })();

  // Test 11: Highlights mention met targets
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 70,
      outreachTotal: 25,
      daysActive: 5,
    });
    const result = calculateScore(stats);
    const hasMetGoalMessage = result.highlights.some(h => 
      h.includes("Met application goal") || h.includes("Met connections goal")
    );
    assert(hasMetGoalMessage, `Highlights should mention met goals: ${result.highlights.join("; ")}`);
  })();

  // Test 12: Growth areas are actionable
  (() => {
    const stats = createBaseStats({
      applicationsTotal: 50,
      outreachTotal: 15,
      daysActive: 3,
    });
    const result = calculateScore(stats);
    const hasActionableAdvice = result.growthAreas.some(g => 
      g.includes("more next week") || g.includes("aim for") || g.includes("adding")
    );
    assert(hasActionableAdvice, `Growth areas should be actionable: ${result.growthAreas.join("; ")}`);
  })();

  console.log("\n=== All tests passed ===\n");
}

runTests();
