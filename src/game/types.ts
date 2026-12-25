export type CharacterClassId = 'geometer' | 'algebrist' | 'calculist' | 'vedic_sage';
export type CharacterGender = 'male' | 'female';

export type MapId =
  | 'addition_meadow'
  | 'subtraction_canyon'
  | 'multiplication_citadel'
  | 'division_abyss';

export type MathSkillType = 'addition' | 'subtraction' | 'multiplication' | 'division';

export type MonsterArchetype =
  | 'add_slime'
  | 'sum_sprite'
  | 'plus_golem'
  | 'minus_imp'
  | 'remainder_wolf'
  | 'deficit_sentinel'
  | 'factor_knight'
  | 'array_drake'
  | 'product_warden'
  | 'quotient_wraith'
  | 'fraction_titan'
  | 'prime_archon';

export interface Attributes {
  vit: number; // Max HP
  wis: number; // Max MP & Regen
  def: number; // Defense
  atk: number; // Attack Power
  crt: number; // Crit Chance & Timer Bonus
}

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  mpRegen: number;
  atk: number;
  def: number;
  critChance: number; // 0..0.75
  timerBonusSec: number; // Extra seconds on skill questions
}

export interface CharacterClassDef {
  id: CharacterClassId;
  name: string;
  role: string;
  portraits: Record<CharacterGender, string>;
  accentHex: string;
  weaponLabel: string;
  passiveTitle: string;
  passiveSummary: string;
  baseAttributes: Attributes;
}

export interface PlayerState {
  name: string;
  classId: CharacterClassId;
  gender: CharacterGender;
  level: number;
  xp: number;
  gold: number;
  potions: number;
  unspentPoints: number;
  attributes: Attributes;
  hp: number;
  mp: number;
  streak: number; // 0..5 consecutive correct answers
  bestStreak: number;
  totalCorrect: number;
  totalDefeated: number;
  vedicCastCount: number;
  currentMapId: MapId;
  posX: number; // percentage 0..100 on map
  posY: number; // percentage 0..100 on map
  soundEnabled: boolean;
}

export interface MonsterTemplate {
  id: MonsterArchetype;
  name: string;
  mapId: MapId;
  levelMin: number;
  levelMax: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  xpReward: number;
  goldReward: number;
  potionDropChance: number;
  primaryColor: string;
  secondaryColor: string;
  isElite?: boolean;
  traitLabel: string;
}

export interface MapMonsterInstance {
  instanceId: string;
  templateId: MonsterArchetype;
  name: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  xpReward: number;
  goldReward: number;
  potionDropChance: number;
  x: number; // 0..100
  y: number; // 0..100
  homeX: number;
  homeY: number;
  patrolRadius: number;
  patrolSpeed: number;
  patrolAngle: number;
  isElite?: boolean;
  respawnAt?: number | null;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  themeLabel: string;
  minLevel: number;
  recommendedRange: string;
  description: string;
  backgroundUrl?: string;
  palette: {
    backdrop: string;
    surface: string;
    accent: string;
  };
  spawnX: number;
  spawnY: number;
  fountainX: number;
  fountainY: number;
  monsterPool: MonsterArchetype[];
  spawnAnchors: Array<{ x: number; y: number; eliteSlot?: boolean }>;
}

export interface MathSkillDef {
  id: MathSkillType;
  name: string;
  symbol: string;
  mpCost: number;
  damageMultiplier: number;
  baseTimeSec: number;
  armorPen: number; // 0..1
  critBonus: number; // 0..0.4
  effectText: string;
  accentHex: string;
}

export interface MathQuestion {
  kind: 'skill';
  skill: MathSkillType;
  prompt: string;
  answer: number;
  options: number[];
  timeLimitSec: number;
  difficultyTier: number;
  hintText?: string;
}

export interface VedicQuestion {
  kind: 'vedic';
  sutraName: string;
  sutraMeaning: string;
  prompt: string;
  answer: number;
  options: number[];
  timeLimitSec: number;
  hintBefore: string;
  trickExplanation: string;
}

export type ActiveQuestion = MathQuestion | VedicQuestion;

export interface FloatingNumber {
  id: string;
  side: 'player' | 'enemy';
  text: string;
  kind: 'damage' | 'crit' | 'vedic' | 'heal' | 'miss' | 'shield';
}

export interface CombatLogEntry {
  id: string;
  text: string;
  tone: 'neutral' | 'good' | 'crit' | 'bad' | 'vedic';
}

export type GameScreen = 'ONBOARDING' | 'EXPLORING' | 'COMBAT';
