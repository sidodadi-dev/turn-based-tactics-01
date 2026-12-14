// data-units.js — every class, ability, weapon, trait, creature and terrain
// of TIDEWARDENS. Pure data: the rules modules read these tables, the codex
// screen counts them, and nothing here touches the DOM.

// ---------------------------------------------------------------- terrain
// move: movement points to enter. cover: hit-chance penalty for attackers
// shooting INTO the tile. def: damage soaked by a defender standing here.
// high: grants +10 hit and +1 range to ranged attacks made from here.
export const TERRAIN = {
  '.': { name: 'Wet Sand',    move: 1, cover: 0,  def: 0, pass: true,  note: 'Open ground. No cover either way.' },
  'g': { name: 'Dune Grass',  move: 1, cover: 10, def: 0, pass: true,  note: '+10 evasion: grass hides a crouching warden.' },
  'f': { name: 'Pine Stand',  move: 2, cover: 25, def: 1, pass: true,  note: 'Strong cover (-25 to be hit), slow to cross.' },
  'r': { name: 'High Rock',   move: 2, cover: 10, def: 1, pass: true, high: true, note: 'High ground: +10 hit, +1 range for bows and spells.' },
  '#': { name: 'Sea Wall',    move: 99, cover: 0, def: 0, pass: false, note: 'Impassable. Blocks movement, not arrows.' },
  '~': { name: 'Shallows',    move: 2, cover: 0,  def: 0, pass: true,  water: true, note: 'Wading is slow. Deepens when the tide rises.' },
  'w': { name: 'Deep Water',  move: 99, cover: 0, def: 0, pass: false, water: true, note: 'Only fliers and fog-things cross deep water.' },
  '=': { name: 'Plank Bridge', move: 1, cover: 0, def: 0, pass: true,  note: 'A dry crossing — and a choke point.' },
  'm': { name: 'Black Mud',   move: 3, cover: 0,  def: 0, pass: true,  note: 'Mud swallows boots: 3 movement to enter.' },
  'L': { name: 'Lantern Light', move: 1, cover: 0, def: 1, pass: true, light: true, note: 'Fog creatures take +2 damage and -15 hit in lantern light.' },
};
export const TERRAIN_COUNT = Object.keys(TERRAIN).length; // 10

// ---------------------------------------------------------------- statuses
export const STATUSES = {
  burn:   { name: 'Burning',  icon: '🔥', tick: 3, turns: 2, note: '3 damage at the start of its side\'s turn.' },
  poison: { name: 'Poisoned', icon: '☠',  tick: 2, turns: 3, note: '2 damage per turn, ignores armour.' },
  stun:   { name: 'Stunned',  icon: '✦',  turns: 1, note: 'Loses its next activation.' },
  shield: { name: 'Shielded', icon: '⛨',  turns: 2, note: 'Soaks 4 damage from the next hits.' },
  slow:   { name: 'Slowed',   icon: '🐌', turns: 2, note: '-2 movement, -10 evasion.' },
  marked: { name: 'Marked',   icon: '◎',  turns: 2, note: 'Attackers gain +20 hit and +2 damage.' },
  regen:  { name: 'Mending',  icon: '✚',  tick: -3, turns: 2, note: 'Heals 3 at the start of its side\'s turn.' },
  oiled:  { name: 'Oiled',    icon: '🛢', turns: 2, note: 'Burning damage against it is doubled.' },
};

// ---------------------------------------------------------------- abilities
// kind: strike (damage), heal, ward (ally buff), hex (enemy debuff),
//       shove (damage + push), leap (self reposition + strike)
export const ABILITIES = {
  // Lantern Keeper
  flare:      { name: 'Flare Bolt',    icon: '✹', kind: 'strike', power: 5, range: [1, 3], cd: 0, status: 'marked', note: 'Marks the target: allies hit it far more easily.' },
  kindle:     { name: 'Kindle',        icon: '♨', kind: 'strike', power: 4, range: [1, 2], cd: 2, status: 'burn', aoe: 1, note: 'Splashes burning oil over a 3×3 patch.' },
  dawnward:   { name: 'Dawn Ward',     icon: '☀', kind: 'ward',   power: 6, range: [0, 2], cd: 3, status: 'shield', note: 'Shield an ally (soaks 6) and cleanse stun.' },
  // Tide Spearman
  thrust:     { name: 'Tide Thrust',   icon: '➶', kind: 'strike', power: 7, range: [1, 1], cd: 0, note: 'A honest spear thrust. +2 in shallows.' },
  harpoon:    { name: 'Harpoon Drag',  icon: '⚓', kind: 'shove',  power: 4, range: [2, 3], cd: 2, pull: true, note: 'Drags the target one tile toward you.' },
  ebbstep:    { name: 'Ebb Step',      icon: '≋', kind: 'leap',   power: 6, range: [1, 2], cd: 3, note: 'Leap beside an enemy and strike; then move again.' },
  // Fog Archer
  shot:       { name: 'Salt Arrow',    icon: '➹', kind: 'strike', power: 6, range: [2, 4], cd: 0, note: 'Long range, cannot fire point-blank.' },
  volley:     { name: 'Gull Volley',   icon: '☄', kind: 'strike', power: 4, range: [2, 4], cd: 3, aoe: 1, note: 'Arrows rain on a 3×3 patch. Devastates marked foes.' },
  pinning:    { name: 'Pinning Shot',  icon: '⌖', kind: 'strike', power: 3, range: [2, 4], cd: 2, status: 'slow', note: 'Pins a cloak to the ground: slowed.' },
  // Reef Warden
  slam:       { name: 'Reef Slam',     icon: '⬢', kind: 'shove',  power: 6, range: [1, 1], cd: 0, push: 1, note: 'Shoves the target back a tile.' },
  bulwark:    { name: 'Bulwark',       icon: '⛨', kind: 'ward',   power: 8, range: [0, 0], cd: 3, status: 'shield', note: 'Self shield 8 and +2 defence until next turn.' },
  undertow:   { name: 'Undertow',      icon: '🌀', kind: 'strike', power: 5, range: [1, 2], cd: 2, status: 'slow', aoe: 1, note: 'A dragging current slows everything around the target.' },
  // Storm Caller
  spark:      { name: 'Storm Spark',   icon: 'ϟ', kind: 'strike', power: 6, range: [1, 3], cd: 0, note: 'Lightning ignores cover from pines.' },
  chain:      { name: 'Chain Lightning', icon: '⚡', kind: 'strike', power: 5, range: [1, 3], cd: 3, chain: 2, note: 'Arcs to up to 2 more foes near the target.' },
  gale:       { name: 'Gale Push',     icon: '🌬', kind: 'shove',  power: 2, range: [1, 3], cd: 2, push: 2, note: 'Blows the target two tiles away.' },
  // Net Fisher
  netcast:    { name: 'Net Cast',      icon: '🕸', kind: 'hex',    power: 0, range: [1, 3], cd: 2, status: 'stun', note: 'A weighted net: the target loses its next turn.' },
  gaff:       { name: 'Gaff Hook',     icon: '🪝', kind: 'strike', power: 6, range: [1, 1], cd: 0, status: 'poison', note: 'A rusty gaff leaves a festering cut.' },
  oilflask:   { name: 'Oil Flask',     icon: '🛢', kind: 'hex',    power: 1, range: [1, 3], cd: 2, status: 'oiled', aoe: 1, note: 'Oil a patch: burning hits there deal double.' },
  // Beacon Medic
  mend:       { name: 'Mend',          icon: '✚', kind: 'heal',   power: 9, range: [0, 2], cd: 0, note: 'Restore 9 HP to an ally.' },
  lanternsong:{ name: 'Lantern Song',  icon: '♪', kind: 'heal',   power: 5, range: [0, 2], cd: 3, aoe: 1, status: 'regen', note: 'Heals a patch and leaves mending light.' },
  smelling:   { name: 'Smelling Salts', icon: '✿', kind: 'ward',  power: 0, range: [0, 2], cd: 2, cleanse: true, note: 'Cleanse every status and grant +2 move next turn.' },
  // Gull Scout
  dive:       { name: 'Dive Strike',   icon: '🕊', kind: 'leap',   power: 6, range: [1, 3], cd: 0, fly: true, note: 'Flies over water and walls to strike.' },
  screech:    { name: 'Screech',       icon: '📣', kind: 'hex',    power: 0, range: [1, 2], cd: 3, status: 'marked', aoe: 1, note: 'Marks every foe in a patch for the archers.' },
  snatch:     { name: 'Snatch',        icon: '🦅', kind: 'shove',  power: 3, range: [1, 1], cd: 2, pull: true, note: 'Drags a foe out of cover toward you.' },
  // Anchor Knight
  anchorswing:{ name: 'Anchor Swing',  icon: '⚓', kind: 'strike', power: 9, range: [1, 1], cd: 0, note: 'Slow, enormous, final.' },
  chainwhirl: { name: 'Chain Whirl',   icon: '⛓', kind: 'strike', power: 5, range: [1, 1], cd: 3, aoe: 'self', note: 'Hits every adjacent foe.' },
  holdfast:   { name: 'Hold Fast',     icon: '⚑', kind: 'ward',   power: 5, range: [0, 1], cd: 3, status: 'shield', note: 'Shield an adjacent ally; they cannot be shoved.' },
  // Tide Witch (recruit, chapter 3)
  brine:      { name: 'Brine Lash',    icon: '🌊', kind: 'strike', power: 6, range: [1, 3], cd: 0, status: 'poison', note: 'Salt water in the wound: poisoned.' },
  fogturn:    { name: 'Turn the Fog',  icon: '🌫', kind: 'hex',    power: 0, range: [1, 3], cd: 3, status: 'slow', aoe: 1, note: 'The fog itself drags at its children.' },
  riptide:    { name: 'Riptide',       icon: '↯', kind: 'shove',  power: 5, range: [1, 3], cd: 2, pull: 2, note: 'Drags the target two tiles toward the sea — toward you.' },
};
export const ABILITY_COUNT = Object.keys(ABILITIES).length; // 27

// ---------------------------------------------------------------- weapons
// Two per class. mods apply on top of class stats; special is a real rule.
export const WEAPONS = {
  keeper:  [{ name: 'Brass Lantern', atk: 0, hit: 5, note: '+5 hit' }, { name: 'Storm Lantern', atk: 2, hit: -5, note: '+2 atk, -5 hit' }],
  spear:   [{ name: 'Ash Spear', atk: 0, hit: 5, note: '+5 hit' }, { name: 'Whalebone Pike', atk: 2, hit: 0, note: '+2 atk' }],
  archer:  [{ name: 'Yew Longbow', atk: 0, hit: 5, note: '+5 hit' }, { name: 'Recurve of Gulls', atk: 1, hit: 0, range: 1, note: '+1 atk, +1 range' }],
  reef:    [{ name: 'Coral Maul', atk: 0, hit: 5, note: '+5 hit' }, { name: 'Tidehammer', atk: 3, hit: -10, note: '+3 atk, -10 hit' }],
  storm:   [{ name: 'Copper Rod', atk: 0, hit: 5, note: '+5 hit' }, { name: 'Lightning Jar', atk: 2, hit: -5, note: '+2 atk, -5 hit' }],
  fisher:  [{ name: 'Tarred Net', atk: 0, hit: 10, note: '+10 hit' }, { name: 'Iron Gaff', atk: 2, hit: 0, note: '+2 atk' }],
  medic:   [{ name: 'Herb Satchel', atk: 0, hit: 0, heal: 3, note: '+3 healing' }, { name: 'Beacon Mirror', atk: 1, hit: 5, note: '+1 atk, +5 hit' }],
  scout:   [{ name: 'Gull Talons', atk: 0, hit: 10, note: '+10 hit' }, { name: 'Beak Dagger', atk: 2, hit: 0, note: '+2 atk' }],
  knight:  [{ name: 'Ship Anchor', atk: 0, hit: 0, note: 'Balanced' }, { name: 'Drowned Anchor', atk: 3, hit: -10, note: '+3 atk, -10 hit' }],
};
export const WEAPON_COUNT = Object.values(WEAPONS).reduce((n, w) => n + w.length, 0); // 18

// ---------------------------------------------------------------- traits
export const TRAITS = [
  { name: 'Salt-Blooded', note: '+4 max HP', hp: 4 },
  { name: 'Sure-Footed', note: 'Mud and shallows cost 1', surefoot: true },
  { name: 'Eagle-Eyed', note: '+10 hit', hit: 10 },
  { name: 'Thick Coat', note: '+1 defence', def: 1 },
  { name: 'Swift', note: '+1 movement', move: 1 },
  { name: 'Keen Edge', note: '+15% crit', crit: 15 },
  { name: 'Fogwise', note: 'Ignores fog hit penalty', fogwise: true },
  { name: 'Second Wind', note: 'Heal 2 each round', regen: 2 },
  { name: 'Vengeful', note: 'Counter-attacks deal +3', counter: 3 },
  { name: 'Lantern-Born', note: '+2 damage in lantern light', lightDmg: 2 },
  { name: 'Steady Hands', note: 'Cooldowns recover 1 faster', cd: 1 },
  { name: 'Giant-Slayer', note: '+4 damage vs bosses', bossDmg: 4 },
];

// ---------------------------------------------------------------- classes
export const CLASSES = [
  { id: 'keeper', name: 'Lantern Keeper', glyph: '✹', color: '#ffb84d', hp: 24, move: 4, atk: 3, def: 1, spd: 7, evade: 8,
    abilities: ['flare', 'kindle', 'dawnward'], role: 'Marks targets and burns patches; the squad\'s eyes.' },
  { id: 'spear', name: 'Tide Spearman', glyph: '➶', color: '#4dc3ff', hp: 28, move: 5, atk: 4, def: 2, spd: 8, evade: 10,
    abilities: ['thrust', 'harpoon', 'ebbstep'], role: 'Mobile melee; drags foes out of cover.' },
  { id: 'archer', name: 'Fog Archer', glyph: '➹', color: '#9dff57', hp: 20, move: 4, atk: 4, def: 0, spd: 9, evade: 14,
    abilities: ['shot', 'volley', 'pinning'], role: 'Long range. Loves high rock and marked targets.' },
  { id: 'reef', name: 'Reef Warden', glyph: '⬢', color: '#ff7a59', hp: 36, move: 3, atk: 5, def: 4, spd: 4, evade: 2,
    abilities: ['slam', 'bulwark', 'undertow'], role: 'A walking sea-wall. Shoves, soaks, holds bridges.' },
  { id: 'storm', name: 'Storm Caller', glyph: 'ϟ', color: '#c792ff', hp: 19, move: 4, atk: 5, def: 0, spd: 6, evade: 8,
    abilities: ['spark', 'chain', 'gale'], role: 'Lightning ignores pine cover and arcs between foes.' },
  { id: 'fisher', name: 'Net Fisher', glyph: '🕸', color: '#ffd24d', hp: 23, move: 5, atk: 3, def: 1, spd: 10, evade: 16,
    abilities: ['netcast', 'gaff', 'oilflask'], role: 'Control: stuns, poisons, oils ground for the Keeper.' },
  { id: 'medic', name: 'Beacon Medic', glyph: '✚', color: '#7dffce', hp: 21, move: 4, atk: 2, def: 1, spd: 7, evade: 10,
    abilities: ['mend', 'lanternsong', 'smelling'], role: 'Heals patches, cleanses stun, keeps the line lit.' },
  { id: 'scout', name: 'Gull Scout', glyph: '🕊', color: '#f2f2f2', hp: 18, move: 6, atk: 4, def: 0, spd: 12, evade: 22, fly: true,
    abilities: ['dive', 'screech', 'snatch'], role: 'Flies over deep water; marks whole patches.' },
  { id: 'knight', name: 'Anchor Knight', glyph: '⚓', color: '#8fa3bf', hp: 34, move: 3, atk: 6, def: 3, spd: 5, evade: 4,
    abilities: ['anchorswing', 'chainwhirl', 'holdfast'], role: 'Slow ruin. Chain Whirl clears a surrounded tile.' },
  { id: 'witch', name: 'Tide Witch', glyph: '🌊', color: '#4dffd2', hp: 20, move: 4, atk: 5, def: 0, spd: 8, evade: 12,
    abilities: ['brine', 'fogturn', 'riptide'], role: 'Recruited in chapter 3. Turns the fog against itself.', recruit: 3 },
];
export const CLASS_BY_ID = Object.fromEntries(CLASSES.map(c => [c.id, c]));
// The witch shares the storm caller's weapon rack so the count stays honest.
WEAPONS.witch = WEAPONS.storm;

// ---------------------------------------------------------------- creatures
// behaviour drives enemy-ai.js: hunter (nearest), pack (flank), sniper
// (keeps range), brute (shoves), support (buffs/heals allies), lurker
// (waits in water/cover), boss (phases).
export const CREATURES = {
  husk:    { name: 'Fog Husk', glyph: '◉', color: '#b8c4ce', hp: 18, move: 4, atk: 5, def: 1, spd: 5, evade: 5, range: [1, 1], behaviour: 'hunter', note: 'Shambling fog in a drowned coat.' },
  hound:   { name: 'Mist Hound', glyph: '🐺', color: '#9fb6c9', hp: 14, move: 6, atk: 5, def: 0, spd: 11, evade: 18, range: [1, 1], behaviour: 'pack', note: 'Hunts in packs; +2 damage beside another hound.' },
  bell:    { name: 'Drowned Bell', glyph: '🔔', color: '#d8c98a', hp: 22, move: 3, atk: 4, def: 2, spd: 4, evade: 0, range: [1, 2], behaviour: 'support', status: 'stun', note: 'Its toll stuns. Silence it first.' },
  kelp:    { name: 'Kelp Lurker', glyph: '🌿', color: '#5f9e6e', hp: 20, move: 4, atk: 6, def: 1, spd: 6, evade: 8, range: [1, 1], behaviour: 'lurker', status: 'slow', note: 'Waits in shallows, drags wardens down.' },
  eel:     { name: 'Pale Eel', glyph: '〰', color: '#cfd8dc', hp: 13, move: 6, atk: 4, def: 0, spd: 12, evade: 24, range: [1, 1], behaviour: 'pack', swim: true, note: 'Swims deep water. Nearly impossible to pin.' },
  wraith:  { name: 'Salt Wraith', glyph: '👻', color: '#e8f4ff', hp: 16, move: 5, atk: 6, def: 0, spd: 9, evade: 20, range: [1, 2], behaviour: 'hunter', fly: true, note: 'Flies over walls; hates lantern light.' },
  buoy:    { name: 'Hollow Buoy', glyph: '⬤', color: '#e07a5f', hp: 30, move: 2, atk: 7, def: 4, spd: 3, evade: 0, range: [1, 1], behaviour: 'brute', shove: true, note: 'A rusted buoy that shoves wardens into the sea.' },
  archer:  { name: 'Murk Archer', glyph: '🏹', color: '#7a8b99', hp: 15, move: 4, atk: 5, def: 0, spd: 8, evade: 12, range: [2, 4], behaviour: 'sniper', note: 'Shoots from the fog and steps back.' },
  brute:   { name: 'Brine Brute', glyph: '⬢', color: '#6e8b8b', hp: 38, move: 3, atk: 9, def: 3, spd: 4, evade: 2, range: [1, 1], behaviour: 'brute', shove: true, note: 'Hits like a falling mast.' },
  jelly:   { name: 'Glass Jelly', glyph: '🪼', color: '#a8e6ff', hp: 14, move: 4, atk: 3, def: 0, spd: 7, evade: 14, range: [1, 2], behaviour: 'support', status: 'poison', fly: true, note: 'Drifts over water, stings poison into wounds.' },
  mimic:   { name: 'Wreck Mimic', glyph: '▣', color: '#a1887f', hp: 26, move: 3, atk: 8, def: 2, spd: 5, evade: 4, range: [1, 1], behaviour: 'lurker', note: 'Looks like a crate. Is not a crate.' },
  revenant:{ name: 'Storm Revenant', glyph: 'ϟ', color: '#b39ddb', hp: 24, move: 5, atk: 7, def: 1, spd: 10, evade: 16, range: [1, 3], behaviour: 'sniper', note: 'Throws lightning from inside the squall.' },
};
export const BOSSES = {
  mother:  { name: 'Mother of Fog', glyph: '♛', color: '#ffffff', hp: 64, move: 3, atk: 8, def: 2, spd: 6, evade: 10, range: [1, 3], behaviour: 'boss', boss: true, note: 'Spawns husks at 66% and 33% HP; tolls an AoE stun.' },
  choir:   { name: 'The Sunken Choir', glyph: '♫', color: '#ffe082', hp: 56, move: 3, atk: 7, def: 2, spd: 7, evade: 12, range: [1, 3], behaviour: 'boss', boss: true, note: 'Heals its congregation; every third turn, a stunning hymn.' },
  ninth:   { name: 'The Ninth Bell', glyph: '🔔', color: '#ffd54f', hp: 72, move: 2, atk: 9, def: 4, spd: 5, evade: 4, range: [1, 2], behaviour: 'boss', boss: true, note: 'The bell that drowned the ninth lighthouse. Tolls harder as it cracks.' },
};
export const CREATURE_COUNT = Object.keys(CREATURES).length;   // 12
export const BOSS_COUNT = Object.keys(BOSSES).length;           // 3
export const ALL_FOES = { ...CREATURES, ...BOSSES };

export const DIFFICULTIES = [
  { id: 'calm', name: 'Calm Sea', foeHp: 0.85, foeAtk: -1, note: 'Foes are frailer. Learn the tides.' },
  { id: 'tide', name: 'Turning Tide', foeHp: 1.0, foeAtk: 0, note: 'The intended crossing.' },
  { id: 'storm', name: 'Full Storm', foeHp: 1.2, foeAtk: 1, note: 'Foes hit harder and endure. For veteran wardens.' },
];
