import { SKILL_MAP } from './data';
import type { MathQuestion, MathSkillType, VedicQuestion } from './types';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildNumericOptions(answer: number, spread: number, preferLastDigit?: boolean): number[] {
  const set = new Set<number>([answer]);
  let guard = 0;

  while (set.size < 4 && guard < 80) {
    guard++;
    let candidate: number;
    if (preferLastDigit && guard < 30) {
      const step = randInt(1, 3) * (Math.random() < 0.5 ? -10 : 10);
      candidate = answer + step;
    } else {
      const offset = randInt(1, Math.max(2, spread));
      candidate = Math.random() < 0.5 ? answer + offset : answer - offset;
    }
    if (candidate >= 0 && candidate !== answer) {
      set.add(candidate);
    }
  }

  let fallback = 1;
  while (set.size < 4) {
    if (!set.has(answer + fallback)) set.add(answer + fallback);
    fallback++;
  }

  return shuffle(Array.from(set));
}

/**
 * Generates a level-scaled skill question for Addition, Subtraction, Multiplication, or Division.
 * Time limits tighten slightly only after generous scaling, keeping mental math engaging and fair.
 */
export function generateSkillQuestion(
  skill: MathSkillType,
  playerLevel: number,
  timerBonusSec: number
): MathQuestion {
  const skillDef = SKILL_MAP[skill];
  const tier = Math.min(5, Math.floor((playerLevel - 1) / 3) + 1);
  // Slight gradual timer compression for higher tiers offset by player Precision bonus
  const timeLimitSec = Math.max(8, Math.round((skillDef.baseTimeSec - (tier - 1) * 0.6 + timerBonusSec) * 10) / 10);

  let prompt = '';
  let answer = 0;
  let spread = 8;

  if (skill === 'addition') {
    const maxA = 12 + playerLevel * 7;
    const minA = tier === 1 ? 3 : 8 + playerLevel * 2;
    if (tier >= 4 && Math.random() < 0.45) {
      const a = randInt(minA, maxA);
      const b = randInt(10, Math.round(maxA * 0.6));
      const c = randInt(5, 25);
      prompt = `${a} + ${b} + ${c}`;
      answer = a + b + c;
      spread = 15;
    } else {
      const a = randInt(minA, maxA);
      const b = randInt(minA, maxA);
      prompt = `${a} + ${b}`;
      answer = a + b;
      spread = Math.max(6, Math.round(answer * 0.14));
    }
  } else if (skill === 'subtraction') {
    const maxVal = 18 + playerLevel * 8;
    const a = randInt(Math.max(12, Math.round(maxVal * 0.4)), maxVal);
    const b = randInt(4 + tier * 2, a - 1);
    if (tier >= 4 && Math.random() < 0.4) {
      const c = randInt(3, Math.max(4, Math.min(18, a - b - 1)));
      prompt = `${a} − ${b} − ${c}`;
      answer = a - b - c;
    } else {
      prompt = `${a} − ${b}`;
      answer = a - b;
    }
    spread = Math.max(6, Math.round(Math.max(10, answer) * 0.2));
  } else if (skill === 'multiplication') {
    const minA = tier <= 1 ? 2 : 3 + Math.min(8, tier);
    const maxA = Math.min(19, 6 + playerLevel * 1.2);
    const maxB = Math.min(15, 5 + tier * 2);
    const a = randInt(minA, Math.round(maxA));
    const b = randInt(2, Math.round(maxB));
    prompt = `${a} × ${b}`;
    answer = a * b;
    spread = Math.max(8, Math.round(answer * 0.18));
  } else {
    // Exact integer division
    const maxDiv = Math.min(14, 4 + tier * 2);
    const divisor = randInt(2, maxDiv);
    const minQ = tier <= 1 ? 2 : 3 + tier;
    const maxQ = Math.min(24, 7 + Math.round(playerLevel * 1.6));
    const quotient = randInt(minQ, maxQ);
    const dividend = divisor * quotient;
    prompt = `${dividend} ÷ ${divisor}`;
    answer = quotient;
    spread = Math.max(4, Math.round(quotient * 0.3));
  }

  return {
    kind: 'skill',
    skill,
    prompt,
    answer,
    options: buildNumericOptions(answer, spread, skill === 'addition' || skill === 'subtraction'),
    timeLimitSec,
    difficultyTier: tier,
  };
}

/**
 * Generates a harder Vedic Math ultimate challenge that is surprisingly fast
 * once the player recognizes the pattern.
 */
export function generateVedicQuestion(playerLevel: number): VedicQuestion {
  const pool =
    playerLevel < 3
      ? ['square_5', 'times_11', 'times_5']
      : playerLevel < 6
        ? ['square_5', 'times_11', 'same_tens_sum_10', 'times_99', 'times_25']
        : ['square_5', 'times_11', 'same_tens_sum_10', 'nikhilam_100', 'times_99', 'times_25'];

  const pattern = pool[randInt(0, pool.length - 1)];
  const timeLimitSec = 18;

  if (pattern === 'square_5') {
    const tens = randInt(2, playerLevel < 5 ? 7 : 11);
    const n = tens * 10 + 5;
    const answer = n * n;
    const prefix = tens * (tens + 1);
    return {
      kind: 'vedic',
      sutraName: 'Ekadhikena Purvena',
      sutraMeaning: 'By one more than the previous',
      prompt: `${n}²`,
      answer,
      options: buildVedicSquareOptions(tens, answer),
      timeLimitSec,
      hintBefore: `Multiply ${tens} by ${tens + 1}, then append 25.`,
      trickExplanation: `${n}² = (${tens} × ${tens + 1}) | 25 = ${prefix}25.`,
    };
  }

  if (pattern === 'times_11') {
    const a = randInt(2, 8);
    const b = randInt(1, 9 - a); // Keep clean no-carry at lower levels
    const useCarry = playerLevel >= 5 && Math.random() < 0.5;
    const u = useCarry ? randInt(10 - a, 9) : b;
    const n = a * 10 + u;
    const answer = n * 11;
    const mid = a + u;
    return {
      kind: 'vedic',
      sutraName: 'Vedic ×11 Split & Sum',
      sutraMeaning: 'Place the sum between the digits',
      prompt: `${n} × 11`,
      answer,
      options: buildNumericOptions(answer, 22, true),
      timeLimitSec,
      hintBefore: `Add the digits ${a} + ${u} and place the sum in the middle${mid >= 10 ? ' (carry the 1!)' : ''}.`,
      trickExplanation:
        mid >= 10
          ? `${n} × 11 → ${a} | ${mid} | ${u} → carry 1 → ${answer}.`
          : `${n} × 11 → ${a} (${a}+${u}) ${u} = ${answer}.`,
    };
  }

  if (pattern === 'same_tens_sum_10') {
    const tens = randInt(2, playerLevel < 7 ? 7 : 9);
    const u1 = randInt(1, 9);
    const u2 = 10 - u1;
    const a = tens * 10 + u1;
    const b = tens * 10 + u2;
    const answer = a * b;
    const left = tens * (tens + 1);
    const right = String(u1 * u2).padStart(2, '0');
    return {
      kind: 'vedic',
      sutraName: "Antyayor Dasake'pi",
      sutraMeaning: 'Last digits sum to 10',
      prompt: `${a} × ${b}`,
      answer,
      options: buildNumericOptions(answer, 30, true),
      timeLimitSec,
      hintBefore: `Units sum to 10: compute (${tens}×${tens + 1}) | (${u1}×${u2}).`,
      trickExplanation: `${a} × ${b} = (${tens}×${tens + 1}) | (${u1}×${u2}) = ${left}${right}.`,
    };
  }

  if (pattern === 'nikhilam_100') {
    const d1 = randInt(2, 9);
    const d2 = randInt(2, 9);
    const a = 100 - d1;
    const b = 100 - d2;
    const answer = a * b;
    const left = a - d2;
    const right = String(d1 * d2).padStart(2, '0');
    return {
      kind: 'vedic',
      sutraName: 'Nikhilam Base 100',
      sutraMeaning: 'All from 9 and the last from 10',
      prompt: `${a} × ${b}`,
      answer,
      options: buildNumericOptions(answer, 24, false),
      timeLimitSec: 20,
      hintBefore: `Deficits from 100 are −${d1} and −${d2}: (${a}−${d2}) | (${d1}×${d2}).`,
      trickExplanation: `${a} × ${b} = ${left} | ${right} = ${answer}.`,
    };
  }

  if (pattern === 'times_99') {
    const n = randInt(12, playerLevel < 6 ? 48 : 85);
    const answer = n * 99;
    return {
      kind: 'vedic',
      sutraName: 'Base Complement ×99',
      sutraMeaning: 'Multiply by 100, then subtract',
      prompt: `${n} × 99`,
      answer,
      options: buildNumericOptions(answer, 40, true),
      timeLimitSec,
      hintBefore: `Use ${n} × 100 − ${n}.`,
      trickExplanation: `${n} × 99 = ${n * 100} − ${n} = ${answer}.`,
    };
  }

  if (pattern === 'times_25') {
    const q = randInt(4, playerLevel < 6 ? 14 : 24);
    const n = q * 4;
    const answer = n * 25;
    return {
      kind: 'vedic',
      sutraName: 'Quarter-Hundred ×25',
      sutraMeaning: 'Divide by 4, then append 00',
      prompt: `${n} × 25`,
      answer,
      options: buildNumericOptions(answer, 100, true),
      timeLimitSec,
      hintBefore: `Compute (${n} ÷ 4) × 100.`,
      trickExplanation: `${n} × 25 = (${n} ÷ 4) × 100 = ${q} × 100 = ${answer}.`,
    };
  }

  // Fallback: times_5
  const n = randInt(12, 48) * 2;
  const answer = n * 5;
  return {
    kind: 'vedic',
    sutraName: 'Half-Ten ×5',
    sutraMeaning: 'Halve the number, multiply by 10',
    prompt: `${n} × 5`,
    answer,
    options: buildNumericOptions(answer, 20, true),
    timeLimitSec,
    hintBefore: `Take half of ${n}, then add a zero.`,
    trickExplanation: `${n} × 5 = (${n} ÷ 2) × 10 = ${n / 2} × 10 = ${answer}.`,
  };
}

function buildVedicSquareOptions(tens: number, answer: number): number[] {
  const candidates = new Set<number>([answer]);
  candidates.add(tens * tens * 100 + 25);
  candidates.add((tens + 1) * (tens + 1) * 100 + 25);
  candidates.add((tens * (tens + 1) + 1) * 100 + 25);
  candidates.add(Math.max(25, (tens * (tens + 1) - 1) * 100 + 25));
  const filtered = Array.from(candidates).filter((v) => v !== answer && v > 0);
  return shuffle([answer, ...filtered.slice(0, 3)]);
}
