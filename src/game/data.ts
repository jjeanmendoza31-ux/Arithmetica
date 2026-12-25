import type {
  CharacterClassDef,
  CharacterClassId,
  CharacterGender,
  DerivedStats,
  MapDefinition,
  MapId,
  MapMonsterInstance,
  MathSkillDef,
  MonsterArchetype,
  MonsterTemplate,
  PlayerState,
} from './types';

export const CHARACTER_CLASSES: CharacterClassDef[] = [
  {
    id: 'geometer',
    name: 'Geometer',
    role: 'Vanguard',
    portraits: {
      female: '/src/assets/images/class_geometer_1798168121246.jpg',
      male: '/src/assets/images/class_geometer_male_1798168604391.jpg',
    },
    accentHex: '#D4A24C',
    weaponLabel: 'Compass Shield',
    passiveTitle: 'Solid Axiom',
    passiveSummary: 'Takes 20% less damage when an answer misses.',
    baseAttributes: { vit: 8, wis: 4, def: 7, atk: 5, crt: 3 },
  },
  {
    id: 'algebrist',
    name: 'Algebrist',
    role: 'Arcane Mage',
    portraits: {
      female: '/src/assets/images/class_algebrist_1798168122330.jpg',
      male: '/src/assets/images/class_algebrist_male_1798168605373.jpg',
    },
    accentHex: '#60A5FA',
    weaponLabel: 'Astrolabe Staff',
    passiveTitle: 'Factor Resonance',
    passiveSummary: 'Multiplication & Division skills deal +20% damage.',
    baseAttributes: { vit: 5, wis: 9, def: 4, atk: 6, crt: 3 },
  },
  {
    id: 'calculist',
    name: 'Calculist',
    role: 'Swift Striker',
    portraits: {
      female: '/src/assets/images/class_calculist_1798168122823.jpg',
      male: '/src/assets/images/class_calculist_male_1798168603508.jpg',
    },
    accentHex: '#34D399',
    weaponLabel: 'Stylus Blade',
    passiveTitle: 'Sharp Tempo',
    passiveSummary: '+2s bonus timer on skill questions and +8% crit chance.',
    baseAttributes: { vit: 5, wis: 5, def: 4, atk: 7, crt: 6 },
  },
  {
    id: 'vedic_sage',
    name: 'Vedic Sage',
    role: 'Combo Mystic',
    portraits: {
      female: '/src/assets/images/class_vedic_sage_female_1798168605186.jpg',
      male: '/src/assets/images/class_vedic_sage_1798168122445.jpg',
    },
    accentHex: '#F59E0B',
    weaponLabel: 'Sacred Mandala',
    passiveTitle: 'Sutra Harmony',
    passiveSummary: 'Vedic Ultimate deals +35% damage and restores 15% HP.',
    baseAttributes: { vit: 6, wis: 7, def: 5, atk: 5, crt: 4 },
  },
];

export function getClassPortrait(classId: CharacterClassId, gender: CharacterGender = 'female'): string {
  const cls = CLASS_MAP[classId];
  return cls.portraits[gender] ?? cls.portraits.female;
}

export const CLASS_MAP: Record<CharacterClassId, CharacterClassDef> = CHARACTER_CLASSES.reduce(
  (acc, cls) => {
    acc[cls.id] = cls;
    return acc;
  },
  {} as Record<CharacterClassId, CharacterClassDef>
);

export const MATH_SKILLS: MathSkillDef[] = [
  {
    id: 'addition',
    name: 'Sum Strike',
    symbol: '+',
    mpCost: 0,
    damageMultiplier: 1.0,
    baseTimeSec: 12,
    armorPen: 0,
    critBonus: 0,
    effectText: 'Reliable basic strike · 0 MP',
    accentHex: '#10B981',
  },
  {
    id: 'subtraction',
    name: 'Difference Rend',
    symbol: '−',
    mpCost: 6,
    damageMultiplier: 1.32,
    baseTimeSec: 13,
    armorPen: 0.3,
    critBonus: 0.05,
    effectText: 'Ignores 30% defense · 6 MP',
    accentHex: '#F59E0B',
  },
  {
    id: 'multiplication',
    name: 'Product Bolt',
    symbol: '×',
    mpCost: 12,
    damageMultiplier: 1.72,
    baseTimeSec: 15,
    armorPen: 0.2,
    critBonus: 0.1,
    effectText: 'Heavy burst damage · 12 MP',
    accentHex: '#60A5FA',
  },
  {
    id: 'division',
    name: 'Quotient Pierce',
    symbol: '÷',
    mpCost: 16,
    damageMultiplier: 1.95,
    baseTimeSec: 16,
    armorPen: 0.65,
    critBonus: 0.18,
    effectText: 'Ignores 65% defense · 16 MP',
    accentHex: '#C084FC',
  },
];

export const SKILL_MAP = MATH_SKILLS.reduce((acc, s) => {
  acc[s.id] = s;
  return acc;
}, {} as Record<MathSkillDef['id'], MathSkillDef>);

export const MONSTER_TEMPLATES: Record<MonsterArchetype, MonsterTemplate> = {
  // Addition Meadow (Lv 1–3)
  add_slime: {
    id: 'add_slime',
    name: 'Add-Slime',
    mapId: 'addition_meadow',
    levelMin: 1,
    levelMax: 2,
    baseHp: 46,
    baseAtk: 10,
    baseDef: 2,
    xpReward: 42,
    goldReward: 16,
    potionDropChance: 0.28,
    primaryColor: '#34D399',
    secondaryColor: '#065F46',
    traitLabel: 'Gelatinous Sum',
  },
  sum_sprite: {
    id: 'sum_sprite',
    name: 'Sum-Sprite',
    mapId: 'addition_meadow',
    levelMin: 1,
    levelMax: 3,
    baseHp: 58,
    baseAtk: 12,
    baseDef: 3,
    xpReward: 56,
    goldReward: 22,
    potionDropChance: 0.25,
    primaryColor: '#FBBF24',
    secondaryColor: '#92400E',
    traitLabel: 'Quick Adder',
  },
  plus_golem: {
    id: 'plus_golem',
    name: 'Plus-Golem',
    mapId: 'addition_meadow',
    levelMin: 2,
    levelMax: 3,
    baseHp: 94,
    baseAtk: 16,
    baseDef: 6,
    xpReward: 95,
    goldReward: 40,
    potionDropChance: 0.42,
    primaryColor: '#A8A29E',
    secondaryColor: '#D4A24C',
    isElite: true,
    traitLabel: 'Meadow Elite',
  },

  // Subtraction Canyon (Lv 3–6)
  minus_imp: {
    id: 'minus_imp',
    name: 'Minus-Imp',
    mapId: 'subtraction_canyon',
    levelMin: 3,
    levelMax: 5,
    baseHp: 88,
    baseAtk: 21,
    baseDef: 5,
    xpReward: 105,
    goldReward: 45,
    potionDropChance: 0.25,
    primaryColor: '#F97316',
    secondaryColor: '#7C2D12',
    traitLabel: 'Point Thief',
  },
  remainder_wolf: {
    id: 'remainder_wolf',
    name: 'Remainder-Wolf',
    mapId: 'subtraction_canyon',
    levelMin: 4,
    levelMax: 6,
    baseHp: 112,
    baseAtk: 25,
    baseDef: 7,
    xpReward: 132,
    goldReward: 58,
    potionDropChance: 0.28,
    primaryColor: '#FB923C',
    secondaryColor: '#431407',
    traitLabel: 'Pack Striker',
  },
  deficit_sentinel: {
    id: 'deficit_sentinel',
    name: 'Deficit-Sentinel',
    mapId: 'subtraction_canyon',
    levelMin: 5,
    levelMax: 6,
    baseHp: 170,
    baseAtk: 31,
    baseDef: 11,
    xpReward: 195,
    goldReward: 88,
    potionDropChance: 0.45,
    primaryColor: '#E11D48',
    secondaryColor: '#F59E0B',
    isElite: true,
    traitLabel: 'Canyon Elite',
  },

  // Multiplication Citadel (Lv 6–10)
  factor_knight: {
    id: 'factor_knight',
    name: 'Factor-Knight',
    mapId: 'multiplication_citadel',
    levelMin: 6,
    levelMax: 8,
    baseHp: 165,
    baseAtk: 36,
    baseDef: 12,
    xpReward: 215,
    goldReward: 95,
    potionDropChance: 0.28,
    primaryColor: '#60A5FA',
    secondaryColor: '#1E3A8A',
    traitLabel: 'Lattice Guard',
  },
  array_drake: {
    id: 'array_drake',
    name: 'Array-Drake',
    mapId: 'multiplication_citadel',
    levelMin: 7,
    levelMax: 9,
    baseHp: 210,
    baseAtk: 42,
    baseDef: 14,
    xpReward: 265,
    goldReward: 118,
    potionDropChance: 0.3,
    primaryColor: '#10B981',
    secondaryColor: '#064E3B',
    traitLabel: 'Grid Wyrm',
  },
  product_warden: {
    id: 'product_warden',
    name: 'Product-Warden',
    mapId: 'multiplication_citadel',
    levelMin: 8,
    levelMax: 10,
    baseHp: 295,
    baseAtk: 49,
    baseDef: 19,
    xpReward: 360,
    goldReward: 165,
    potionDropChance: 0.5,
    primaryColor: '#D4A24C',
    secondaryColor: '#1E293B',
    isElite: true,
    traitLabel: 'Citadel Elite',
  },

  // Division Abyss (Lv 10+)
  quotient_wraith: {
    id: 'quotient_wraith',
    name: 'Quotient-Wraith',
    mapId: 'division_abyss',
    levelMin: 10,
    levelMax: 12,
    baseHp: 270,
    baseAtk: 56,
    baseDef: 17,
    xpReward: 390,
    goldReward: 175,
    potionDropChance: 0.3,
    primaryColor: '#A78BFA',
    secondaryColor: '#312E81',
    traitLabel: 'Void Splitter',
  },
  fraction_titan: {
    id: 'fraction_titan',
    name: 'Fraction-Titan',
    mapId: 'division_abyss',
    levelMin: 11,
    levelMax: 13,
    baseHp: 340,
    baseAtk: 64,
    baseDef: 22,
    xpReward: 470,
    goldReward: 220,
    potionDropChance: 0.32,
    primaryColor: '#38BDF8',
    secondaryColor: '#0F172A',
    traitLabel: 'Half-Forged',
  },
  prime_archon: {
    id: 'prime_archon',
    name: 'Prime-Archon',
    mapId: 'division_abyss',
    levelMin: 12,
    levelMax: 15,
    baseHp: 460,
    baseAtk: 74,
    baseDef: 27,
    xpReward: 650,
    goldReward: 310,
    potionDropChance: 0.58,
    primaryColor: '#FBBF24',
    secondaryColor: '#4C1D95',
    isElite: true,
    traitLabel: 'Abyssal Elite',
  },
};

export const WORLD_MAPS: MapDefinition[] = [
  {
    id: 'addition_meadow',
    name: 'Addition Meadow',
    themeLabel: 'Sanctuary of Sums',
    minLevel: 1,
    recommendedRange: 'Lv. 1 – 3',
    description: 'Sunlit limestone trails encircling the brass astrolabe plaza. Ideal for mastering quick strikes.',
    backgroundUrl: '/src/assets/images/map_addition_meadow_1798168122400.jpg',
    palette: {
      backdrop: '#1E2A1E',
      surface: '#2A3B28',
      accent: '#10B981',
    },
    spawnX: 50,
    spawnY: 50,
    fountainX: 43,
    fountainY: 46,
    monsterPool: ['add_slime', 'sum_sprite', 'plus_golem'],
    spawnAnchors: [
      // Immediately visible near central plaza
      { x: 40, y: 40 },
      { x: 60, y: 42 },
      // Spacious outer meadow hunting grounds
      { x: 20, y: 24 },
      { x: 30, y: 74 },
      { x: 74, y: 22 },
      { x: 76, y: 74 },
      { x: 18, y: 54 },
      { x: 84, y: 48 },
      { x: 46, y: 20 },
      { x: 56, y: 80 },
      { x: 22, y: 84, eliteSlot: true },
      { x: 80, y: 26, eliteSlot: true },
    ],
  },
  {
    id: 'subtraction_canyon',
    name: 'Subtraction Canyon',
    themeLabel: 'Terracotta Deficit',
    minLevel: 3,
    recommendedRange: 'Lv. 3 – 6',
    description: 'Carved red-stone mesas where erosion runes wear down armor and bold differences rule the trails.',
    palette: {
      backdrop: '#2A1812',
      surface: '#43251B',
      accent: '#F97316',
    },
    spawnX: 50,
    spawnY: 50,
    fountainX: 42,
    fountainY: 42,
    monsterPool: ['minus_imp', 'remainder_wolf', 'deficit_sentinel'],
    spawnAnchors: [
      // Visible just north/south of the central bridge
      { x: 46, y: 36 },
      { x: 58, y: 64 },
      // Spacious north & south mesa plateaus (clear of central gorge)
      { x: 18, y: 26 },
      { x: 36, y: 24 },
      { x: 66, y: 24 },
      { x: 82, y: 30 },
      { x: 20, y: 76 },
      { x: 40, y: 78 },
      { x: 64, y: 76 },
      { x: 80, y: 72 },
      { x: 16, y: 66, eliteSlot: true },
      { x: 84, y: 66, eliteSlot: true },
    ],
  },
  {
    id: 'multiplication_citadel',
    name: 'Multiplication Citadel',
    themeLabel: 'Brass Lattice Keep',
    minLevel: 6,
    recommendedRange: 'Lv. 6 – 10',
    description: 'Tiled emerald courtyards and brass gear bridges built on repeating grids of factor soldiers.',
    palette: {
      backdrop: '#112224',
      surface: '#1A3436',
      accent: '#60A5FA',
    },
    spawnX: 50,
    spawnY: 50,
    fountainX: 42,
    fountainY: 50,
    monsterPool: ['factor_knight', 'array_drake', 'product_warden'],
    spawnAnchors: [
      // Visible near the central clockwork forge
      { x: 40, y: 40 },
      { x: 60, y: 42 },
      // Expansive outer rampart quadrants
      { x: 18, y: 22 },
      { x: 82, y: 22 },
      { x: 18, y: 78 },
      { x: 82, y: 78 },
      { x: 32, y: 34 },
      { x: 68, y: 34 },
      { x: 32, y: 68 },
      { x: 68, y: 68 },
      { x: 50, y: 18, eliteSlot: true },
      { x: 50, y: 82, eliteSlot: true },
    ],
  },
  {
    id: 'division_abyss',
    name: 'Division Abyss',
    themeLabel: 'Observatory Chasm',
    minLevel: 10,
    recommendedRange: 'Lv. 10+',
    description: 'Floating twilight sanctuaries linked by compass bridges. Only sharp quotients survive the Prime-Archon.',
    backgroundUrl: '/src/assets/images/map_division_abyss_1798168123442.jpg',
    palette: {
      backdrop: '#0E1226',
      surface: '#192040',
      accent: '#A78BFA',
    },
    spawnX: 50,
    spawnY: 50,
    fountainX: 43,
    fountainY: 50,
    monsterPool: ['quotient_wraith', 'fraction_titan', 'prime_archon'],
    spawnAnchors: [
      // Central Observatory Island (immediately visible!)
      { x: 42, y: 42 },
      { x: 58, y: 42 },
      // NW, NE, SW, SE floating islands
      { x: 19, y: 23 },
      { x: 26, y: 31 },
      { x: 81, y: 23 },
      { x: 74, y: 31 },
      { x: 19, y: 77 },
      { x: 26, y: 69 },
      { x: 81, y: 77 },
      { x: 74, y: 69 },
      // North & South Elite Sanctuaries
      { x: 50, y: 19, eliteSlot: true },
      { x: 50, y: 81, eliteSlot: true },
    ],
  },
];

export const MAP_LOOKUP: Record<MapId, MapDefinition> = WORLD_MAPS.reduce((acc, m) => {
  acc[m.id] = m;
  return acc;
}, {} as Record<MapId, MapDefinition>);

export function xpForNextLevel(level: number): number {
  return Math.round(70 + (level - 1) * 55 + Math.pow(level - 1, 1.5) * 20);
}

export function computeDerivedStats(player: Pick<PlayerState, 'classId' | 'level' | 'attributes'>): DerivedStats {
  const { vit, wis, def, atk, crt } = player.attributes;
  const lvlBonus = player.level - 1;
  const isCalculist = player.classId === 'calculist';

  const maxHp = 60 + vit * 18 + lvlBonus * 10;
  const maxMp = 20 + wis * 10 + lvlBonus * 3;
  const mpRegen = 3 + Math.floor(wis / 2);
  const attackPower = 8 + atk * 3.2 + lvlBonus * 1.8;
  const defensePower = 2 + def * 2 + Math.floor(lvlBonus * 0.8);
  const critChance = Math.min(0.75, 0.05 + crt * 0.025 + (isCalculist ? 0.08 : 0));
  const timerBonusSec = Math.round((crt * 0.4 + (isCalculist ? 2 : 0)) * 10) / 10;

  return {
    maxHp: Math.round(maxHp),
    maxMp: Math.round(maxMp),
    mpRegen,
    atk: Math.round(attackPower),
    def: Math.round(defensePower),
    critChance,
    timerBonusSec,
  };
}

export function createInitialPlayer(
  name: string,
  classId: CharacterClassId,
  gender: CharacterGender
): PlayerState {
  const cls = CLASS_MAP[classId];
  const base: PlayerState = {
    name: name.trim().slice(0, 18) || 'Scholar',
    classId,
    gender,
    level: 1,
    xp: 0,
    gold: 25,
    potions: 3,
    unspentPoints: 0,
    attributes: { ...cls.baseAttributes },
    hp: 100,
    mp: 40,
    streak: 0,
    bestStreak: 0,
    totalCorrect: 0,
    totalDefeated: 0,
    vedicCastCount: 0,
    currentMapId: 'addition_meadow',
    posX: MAP_LOOKUP.addition_meadow.spawnX,
    posY: MAP_LOOKUP.addition_meadow.spawnY,
    soundEnabled: true,
  };
  const derived = computeDerivedStats(base);
  base.hp = derived.maxHp;
  base.mp = derived.maxMp;
  return base;
}

export function spawnMonstersForMap(mapId: MapId): MapMonsterInstance[] {
  const mapDef = MAP_LOOKUP[mapId];
  const regularIds = mapDef.monsterPool.filter((id) => !MONSTER_TEMPLATES[id].isElite);
  const eliteId = mapDef.monsterPool.find((id) => MONSTER_TEMPLATES[id].isElite);

  return mapDef.spawnAnchors.map((anchor, idx) => {
    const templateId =
      anchor.eliteSlot && eliteId ? eliteId : regularIds[idx % regularIds.length];
    const tpl = MONSTER_TEMPLATES[templateId];
    const level =
      tpl.levelMin + Math.floor(Math.random() * (tpl.levelMax - tpl.levelMin + 1));
    const scale = 1 + (level - tpl.levelMin) * 0.14;

    return {
      instanceId: `${mapId}_${templateId}_${idx}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      templateId,
      name: tpl.name,
      level,
      maxHp: Math.round(tpl.baseHp * scale),
      atk: Math.round(tpl.baseAtk * scale),
      def: Math.round(tpl.baseDef * scale),
      xpReward: Math.round(tpl.xpReward * scale),
      goldReward: Math.round(tpl.goldReward * scale),
      potionDropChance: tpl.potionDropChance,
      x: anchor.x,
      y: anchor.y,
      homeX: anchor.x,
      homeY: anchor.y,
      patrolRadius: tpl.isElite ? 2.0 : 3.0,
      patrolSpeed: tpl.isElite ? 0.35 : 0.55 + Math.random() * 0.35,
      patrolAngle: idx * 1.4,
      isElite: tpl.isElite,
      respawnAt: null,
    };
  });
}

export const ATTRIBUTE_META = [
  {
    key: 'vit' as const,
    name: 'Vitality',
    abbr: 'VIT',
    effect: '+18 Max HP per point',
  },
  {
    key: 'wis' as const,
    name: 'Wisdom',
    abbr: 'WIS',
    effect: '+10 Max MP & faster regen',
  },
  {
    key: 'def' as const,
    name: 'Fortitude',
    abbr: 'DEF',
    effect: '+2 Defense vs monsters',
  },
  {
    key: 'atk' as const,
    name: 'Power',
    abbr: 'ATK',
    effect: '+3.2 Attack Power',
  },
  {
    key: 'crt' as const,
    name: 'Precision',
    abbr: 'CRT',
    effect: '+2.5% Crit & +0.4s timer',
  },
];
