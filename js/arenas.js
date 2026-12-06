// Minecraft-style Voxel Arenas (PvP, Bridge Duel, Sumo, Parkour, Bridge Lab)
// Clean non-overlapping coordinates to prevent any Z-fighting or polygon glitches.
(function (global) {
  const VOX = (global.VOX = global.VOX || {});

  function wallRing(b, S, W, t) {
    t = t || 'wall';
    b.push({ x: 0, y: W, z: -S / 2 - 0.5, w: S + 2, d: 1, th: W, t: t, isEnclosure: true });
    b.push({ x: 0, y: W, z: S / 2 + 0.5, w: S + 2, d: 1, th: W, t: t, isEnclosure: true });
    b.push({ x: -S / 2 - 0.5, y: W, z: 0, w: 1, d: S, th: W, t: t, isEnclosure: true });
    b.push({ x: S / 2 + 0.5, y: W, z: 0, w: 1, d: S, th: W, t: t, isEnclosure: true });
  }
  function box(b, x, y, z, w, d, th, t) { b.push({ x: x, y: y, z: z, w: w, d: d, th: th, t: t }); }
  function pillar(b, x, z, w, d, h, t) { b.push({ x: x, y: h, z: z, w: w, d: d, th: h, t: t }); }
  function mover(b, x, y, z, w, d, th, t, axis, amp, speed, phase) {
    b.push({
      x: x, y: y, z: z, w: w, d: d, th: th, t: t,
      mover: { axis: axis, amp: amp, speed: speed, phase: phase || 0, bx: x, by: y, bz: z },
    });
  }
  function segments(a0, a1, gaps) {
    const gs = (gaps || []).slice().sort((p, q) => p[0] - q[0]);
    const out = [];
    let cur = a0;
    for (let i = 0; i < gs.length; i++) {
      const s = Math.max(a0, Math.min(a1, gs[i][0]));
      const e = Math.max(a0, Math.min(a1, gs[i][1]));
      if (e <= cur) continue;
      if (s > cur) out.push([cur, s]);
      cur = e;
    }
    if (cur < a1) out.push([cur, a1]);
    return out;
  }
  function wallRun(b, alongX, fixed, a0, a1, yTop, height, thickness, t, gaps) {
    const ps = segments(a0, a1, gaps);
    for (let i = 0; i < ps.length; i++) {
      const s = ps[i][0], e = ps[i][1];
      if (e - s < 0.02) continue;
      if (alongX) b.push({ x: (s + e) / 2, y: yTop, z: fixed, w: e - s, d: thickness, th: height, t: t });
      else b.push({ x: fixed, y: yTop, z: (s + e) / 2, w: thickness, d: e - s, th: height, t: t });
    }
  }
  function lintel(b, alongX, fixed, a0, a1, yTop, height, thickness, t) {
    if (alongX) b.push({ x: (a0 + a1) / 2, y: yTop, z: fixed, w: a1 - a0, d: thickness, th: height, t: t });
    else b.push({ x: fixed, y: yTop, z: (a0 + a1) / 2, w: thickness, d: a1 - a0, th: height, t: t });
  }
  function floorRing(b, y, t) {
    b.push({ x: 0, y: y, z: -36, w: 96, d: 24, th: 1, t: t });
    b.push({ x: 0, y: y, z: 36, w: 96, d: 24, th: 1, t: t });
    b.push({ x: -33, y: y, z: 0, w: 30, d: 48, th: 1, t: t });
    b.push({ x: 33, y: y, z: 0, w: 30, d: 48, th: 1, t: t });
  }

  const field = {
    id: 'field', name: 'Endless Field', mode: 'pvp', allowBuild: false, noEnclose: true,
    desc: 'A huge open grass plain with scattered cover and grapple pillars. No roof, pure sky.',
    skyTop: '#3f8fe0', skyBot: '#d9f0ff', fogColor: 0xd9f0ff,
    theme: { skyTop: '#3f8fe0', skyBottom: '#d9f0ff', fog: 0xd9f0ff, fogNear: 80, fogFar: 300, hemiSky: 0xeaf6ff, hemiGround: 0x4f6b3f, sunColor: 0xfff5dc, sunIntensity: 1.05, clouds: 12 },
    voidY: -24,
    spawns: [
      { x: 0, y: 0.02, z: 24, yaw: 0, team: 'blue' }, { x: 0, y: 0.02, z: -24, yaw: Math.PI, team: 'red' },
      { x: 24, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -24, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 17, y: 0.02, z: 17, yaw: Math.PI / 4, team: 'blue' }, { x: -17, y: 0.02, z: -17, yaw: -3 * Math.PI / 4, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'grass'); wallRing(b, S, W);
      // scattered cover - low, no overhead
      [[-30, -30], [30, -30], [-30, 30], [30, 30]].forEach(([x, z]) => { pillar(b, x, z, 3, 3, 3, 'stone_brick'); });
      [[-50, 0], [50, 0], [0, -50], [0, 50]].forEach(([x, z]) => { pillar(b, x, z, 2, 2, 4, 'log'); });
      [[-15, 0], [15, 0], [0, -15], [0, 15], [-40, 20], [40, -20], [-20, 40], [20, -40]].forEach(([x, z]) => { box(b, x, 1, z, 2, 2, 1, 'wool_white'); });
      [[-45, -45], [45, 45], [-45, 45], [45, -45]].forEach(([x, z]) => { pillar(b, x, z, 4, 4, 2, 'cobble'); });
      return b;
    },
  };

  const courtyard = {
    id: 'courtyard', name: 'Castle Courtyard', mode: 'pvp', allowBuild: true, noEnclose: true,
    desc: 'A walled courtyard with pillars, low walls, and tactical cover. No roof, open sky.',
    skyTop: '#3276d4', skyBot: '#cce7fb', fogColor: 0xcce7fb,
    theme: { skyTop: '#3276d4', skyBottom: '#cce7fb', fog: 0xcce7fb, fogNear: 55, fogFar: 215, hemiSky: 0xe6f3ff, hemiGround: 0x556048, sunColor: 0xfff2d8, sunIntensity: 1.0, clouds: 14 },
    voidY: -15,
    spawns: [
      { x: 0, y: 0.1, z: 12, yaw: 0, team: 'blue' }, { x: 0, y: 0.1, z: -12, yaw: Math.PI, team: 'red' },
      { x: 12, y: 0.1, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -12, y: 0.1, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'stone_brick'); wallRing(b, S, W, 'stone_brick');
      // corner towers - solid pillars, no overhead hollow
      [[-50, -50], [50, -50], [-50, 50], [50, 50]].forEach(([x, z]) => { pillar(b, x, z, 8, 8, 6, 'cobble'); });
      // inner walls for cover
      box(b, -20, 2, 0, 2, 24, 2, 'stone_brick'); box(b, 20, 2, 0, 2, 24, 2, 'stone_brick');
      box(b, 0, 2, -20, 24, 2, 2, 'stone_brick'); box(b, 0, 2, 20, 24, 2, 2, 'stone_brick');
      // central pillar
      pillar(b, 0, 0, 4, 4, 5, 'stone_brick');
      // crates
      [[-35, -10], [-35, 10], [35, -10], [35, 10], [-10, -35], [10, -35], [-10, 35], [10, 35]].forEach(([x, z]) => { box(b, x, 1, z, 2, 2, 1, 'planks'); });
      return b;
    },
  };

  const sumo = {
    id: 'sumo', name: 'Sumo Ring', mode: 'pvp', allowBuild: false, noEnclose: true,
    desc: 'Knockback arena with a central ring and edge danger. No roof, open sky.',
    skyTop: '#ff7b47', skyBot: '#ffd29d', fogColor: 0xfad2a6,
    theme: { skyTop: '#ff7b47', skyBottom: '#ffd29d', fog: 0xfad2a6, fogNear: 50, fogFar: 195, hemiSky: 0xffe6d2, hemiGround: 0x6b4a3a, sunColor: 0xffd0a0, sunIntensity: 1.05, clouds: 10 },
    voidY: -14,
    spawns: [
      { x: 0, y: 0.1, z: 4, yaw: 0, team: 'blue' }, { x: 0, y: 0.1, z: -4, yaw: Math.PI, team: 'red' },
      { x: 4, y: 0.1, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -4, y: 0.1, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'planks'); wallRing(b, S, W);
      // central raised ring - solid base, no hollow underneath
      pillar(b, 0, 0, 20, 20, 2, 'stone_brick');
      box(b, 0, 2.5, 0, 12, 12, 0.5, 'wool_red');
      // corner pillars
      [[-40, -40], [40, -40], [-40, 40], [40, 40]].forEach(([x, z]) => { pillar(b, x, z, 3, 3, 3, 'log'); });
      // side bumpers
      [[-25, 0], [25, 0], [0, -25], [0, 25]].forEach(([x, z]) => { box(b, x, 1, z, 4, 2, 1, 'cobble'); });
      return b;
    },
  };

  const bridge = {
    id: 'bridge', name: 'Bridge Duel', mode: 'pvp', allowBuild: true, noEnclose: true,
    desc: 'A wide bridge arena with side platforms and cover. No roof, open sky.',
    skyTop: '#162544', skyBot: '#466a9e', fogColor: 0x3b5987,
    theme: { skyTop: '#162544', skyBottom: '#466a9e', fog: 0x3b5987, fogNear: 45, fogFar: 185, hemiSky: 0xbfd6ff, hemiGround: 0x2a3550, sunColor: 0xdfeaff, sunIntensity: 0.72, night: true, clouds: 8 },
    voidY: -16,
    spawns: [
      { x: 0, y: 1.1, z: 19, yaw: 0, team: 'blue' }, { x: 0, y: 1.1, z: -19, yaw: Math.PI, team: 'red' },
      { x: 2, y: 1.1, z: 19, yaw: 0, team: 'blue' }, { x: -2, y: 1.1, z: -19, yaw: Math.PI, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'stone_brick'); wallRing(b, S, W);
      // main bridge lane
      box(b, 0, 1, 0, 10, 100, 1, 'planks');
      // side platforms - solid from ground
      pillar(b, -30, 30, 12, 12, 2, 'cobble'); pillar(b, 30, 30, 12, 12, 2, 'cobble');
      pillar(b, -30, -30, 12, 12, 2, 'cobble'); pillar(b, 30, -30, 12, 12, 2, 'cobble');
      // center bump (sits on the deck top)
      box(b, 0, 2, 0, 6, 6, 1, 'stone_brick');
      // cover
      [[-15, 15], [15, 15], [-15, -15], [15, -15]].forEach(([x, z]) => { box(b, x, 1, z, 2, 4, 1, 'wool_blue'); });
      return b;
    },
  };

  const inferno = {
    id: 'inferno', name: 'Inferno Keep', mode: 'pvp', allowBuild: true, noEnclose: true,
    desc: 'A nether fortress arena with obsidian pillars and cover. No roof, open sky.',
    skyTop: '#2a0b0b', skyBot: '#7a2412', fogColor: 0x5c1a10,
    theme: { skyTop: '#2a0b0b', skyBottom: '#7a2412', fog: 0x5c1a10, fogNear: 32, fogFar: 150, hemiSky: 0xffb08a, hemiGround: 0x2a0a0a, sunColor: 0xff7a45, sunIntensity: 0.6, night: true, clouds: 5 },
    voidY: -16,
    spawns: [
      { x: 0, y: 0.1, z: 14, yaw: 0, team: 'blue' }, { x: 0, y: 0.1, z: -14, yaw: Math.PI, team: 'red' },
      { x: 14, y: 0.1, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -14, y: 0.1, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'netherrack'); wallRing(b, S, W, 'nether_brick');
      // obsidian pillars
      [[-35, -35], [35, -35], [-35, 35], [35, 35], [0, -45], [0, 45], [-45, 0], [45, 0]].forEach(([x, z]) => { pillar(b, x, z, 3, 3, 5, 'obsidian'); });
      // central fort - solid
      pillar(b, 0, 0, 10, 10, 3, 'nether_brick');
      box(b, 0, 3.5, 0, 6, 6, 0.5, 'obsidian');
      // cover walls
      box(b, -18, 2, 0, 2, 12, 2, 'nether_brick'); box(b, 18, 2, 0, 2, 12, 2, 'nether_brick');
      box(b, 0, 2, -18, 12, 2, 2, 'nether_brick'); box(b, 0, 2, 18, 12, 2, 2, 'nether_brick');
      return b;
    },
  };

  const frostbite = {
    id: 'frostbite', name: 'Frostbite Basin', mode: 'pvp', allowBuild: true, noEnclose: true,
    desc: 'A frozen arena with ice patches, snow mounds, and quartz pillars. No roof, open sky.',
    skyTop: '#22508e', skyBot: '#d8ecff', fogColor: 0xcfe6f7,
    theme: { skyTop: '#22508e', skyBottom: '#d8ecff', fog: 0xcfe6f7, fogNear: 45, fogFar: 190, hemiSky: 0xeaf6ff, hemiGround: 0x6b7f92, sunColor: 0xeaf4ff, sunIntensity: 0.95, clouds: 12 },
    voidY: -16,
    spawns: [
      { x: 0, y: 0.1, z: 15, yaw: 0, team: 'blue' }, { x: 0, y: 0.1, z: -15, yaw: Math.PI, team: 'red' },
      { x: 15, y: 0.1, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -15, y: 0.1, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'snow'); wallRing(b, S, W, 'ice');
      // ice patches
      [[-25, -25, 12], [25, 25, 12], [-25, 25, 10], [25, -25, 10], [0, 0, 14]].forEach(([x, z, s]) => { box(b, x, 0.05, z, s, s, 0.05, 'ice'); });
      // snow mounds / pillars
      [[-45, -45], [45, -45], [-45, 45], [45, 45]].forEach(([x, z]) => { pillar(b, x, z, 5, 5, 3, 'quartz'); });
      pillar(b, 0, -35, 4, 4, 4, 'quartz'); pillar(b, 0, 35, 4, 4, 4, 'quartz');
      // low cover
      [[-15, 0], [15, 0], [0, -15], [0, 15]].forEach(([x, z]) => { box(b, x, 1, z, 3, 3, 1, 'snow'); });
      return b;
    },
  };

  const dunes = {
    id: 'dunes', name: 'Dune Bastion', mode: 'pvp', allowBuild: true, noEnclose: true,
    desc: 'A sunbaked arena with sandstone pillars, dunes, and cover. No roof, open sky.',
    skyTop: '#e99a3e', skyBot: '#ffe2a8', fogColor: 0xf2c682,
    theme: { skyTop: '#e99a3e', skyBottom: '#ffe2a8', fog: 0xf2c682, fogNear: 58, fogFar: 245, hemiSky: 0xfff2dc, hemiGround: 0x8a6038, sunColor: 0xffd890, sunIntensity: 1.08, clouds: 7 },
    voidY: -18,
    spawns: [
      { x: 0, y: 0.02, z: 25, yaw: 0, team: 'blue' }, { x: 0, y: 0.02, z: -25, yaw: Math.PI, team: 'red' },
      { x: 25, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -25, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 18, y: 0.02, z: 18, yaw: Math.PI / 4, team: 'blue' }, { x: -18, y: 0.02, z: -18, yaw: -3 * Math.PI / 4, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'sandstone'); wallRing(b, S, W, 'sandstone');
      // dunes - stepped mounds, solid
      pillar(b, -30, -30, 10, 10, 2, 'sandstone'); box(b, -30, 3, -30, 6, 6, 1, 'sandstone');
      pillar(b, 30, 30, 10, 10, 2, 'sandstone'); box(b, 30, 3, 30, 6, 6, 1, 'sandstone');
      pillar(b, -30, 30, 8, 8, 2, 'sandstone'); pillar(b, 30, -30, 8, 8, 2, 'sandstone');
      // central obelisk
      pillar(b, 0, 0, 4, 4, 6, 'sandstone');
      // cover
      [[-15, 0], [15, 0], [0, -15], [0, 15], [-45, 10], [45, -10]].forEach(([x, z]) => { box(b, x, 1, z, 3, 2, 1, 'cobble'); });
      return b;
    },
  };

  const citadel = {
    id: 'citadel', name: 'Citadel Siege', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'A multi-tier castle with towers, sky bridges and moving lifts. No roof, open sky.',
    skyTop: '#33538f', skyBot: '#d3e4ff', fogColor: 0xc9dcf5,
    theme: { skyTop: '#33538f', skyBottom: '#d3e4ff', fog: 0xc9dcf5, fogNear: 55, fogFar: 225, hemiSky: 0xe8f2ff, hemiGround: 0x4e5a52, sunColor: 0xfff0d2, sunIntensity: 1.02, clouds: 13 },
    voidY: -18,
    spawns: [
      { x: 0, y: 0.02, z: 26, yaw: 0, team: 'blue' }, { x: 0, y: 0.02, z: -26, yaw: Math.PI, team: 'red' },
      { x: 26, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -26, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 18, y: 0.02, z: 18, yaw: Math.PI / 4, team: 'blue' }, { x: -18, y: 0.02, z: -18, yaw: -3 * Math.PI / 4, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'stone_brick'); wallRing(b, S, W, 'stone_brick');
      // corner towers with battlements
      [[-44, -44], [44, -44], [-44, 44], [44, 44]].forEach(([x, z]) => {
        pillar(b, x, z, 8, 8, 6, 'cobble');
        box(b, x - 3.2, 6.6, z, 1.2, 1.2, 0.6, 'stone_brick');
        box(b, x + 3.2, 6.6, z, 1.2, 1.2, 0.6, 'stone_brick');
        box(b, x, 6.6, z - 3.2, 1.2, 1.2, 0.6, 'stone_brick');
        box(b, x, 6.6, z + 3.2, 1.2, 1.2, 0.6, 'stone_brick');
      });
      // central keep, stacked tiers (no ceilings)
      box(b, 0, 2, 0, 18, 18, 2, 'stone_brick');
      box(b, 0, 5, 0, 12, 12, 3, 'stone_brick');
      box(b, 0, 6, 0, 6, 6, 1, 'glowstone');
      // keep stairs on both z faces
      for (const s of [1, -1]) {
        box(b, 0, 1, s * 11, 6, 2, 1, 'stone_brick');
        box(b, 0, 2, s * 10.2, 6, 2, 1, 'stone_brick');
        box(b, 0, 3, s * 9.4, 6, 2, 1, 'stone_brick');
      }
      // open sky bridges between towers
      box(b, 0, 4, 44, 80, 2, 0.5, 'planks'); box(b, 0, 4, -44, 80, 2, 0.5, 'planks');
      box(b, 44, 4, 0, 2, 80, 0.5, 'planks'); box(b, -44, 4, 0, 2, 80, 0.5, 'planks');
      // moving lifts + patrol platforms
      mover(b, 14, 2.2, 0, 4, 4, 0.6, 'planks', 'y', 1.4, 0.9, 0);
      mover(b, -14, 2.2, 0, 4, 4, 0.6, 'planks', 'y', 1.4, 0.9, Math.PI);
      mover(b, 0, 3, 20, 5, 2, 0.6, 'planks', 'x', 6, 0.8, 0.5);
      mover(b, 0, 3, -20, 5, 2, 0.6, 'planks', 'x', 6, 0.8, 2.6);
      // crates
      [[-25, -10], [25, 10], [-10, 25], [10, -25], [-20, 20], [20, -20]].forEach(([x, z]) => { box(b, x, 1, z, 2, 2, 1, 'planks'); });
      return b;
    },
  };

  const foundry = {
    id: 'foundry', name: 'Iron Foundry', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'An industrial arena with sliding piston walls, catwalks and furnace cover. No roof, open sky.',
    skyTop: '#2a2f38', skyBot: '#8d949c', fogColor: 0x6f767e,
    theme: { skyTop: '#2a2f38', skyBottom: '#8d949c', fog: 0x6f767e, fogNear: 42, fogFar: 180, hemiSky: 0xd7dee6, hemiGround: 0x2e3238, sunColor: 0xe8eef5, sunIntensity: 0.85, clouds: 9 },
    voidY: -17,
    spawns: [
      { x: 0, y: 0.02, z: 22, yaw: 0, team: 'blue' }, { x: 0, y: 0.02, z: -22, yaw: Math.PI, team: 'red' },
      { x: 22, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -22, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 16, y: 0.02, z: 16, yaw: Math.PI / 4, team: 'blue' }, { x: -16, y: 0.02, z: -16, yaw: -3 * Math.PI / 4, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'stone_brick'); wallRing(b, S, W, 'bricks');
      // central furnace stack
      box(b, 0, 2, 0, 14, 14, 2, 'stone_brick');
      box(b, 0, 3, 0, 8, 8, 1, 'obsidian');
      box(b, 0, 4, 0, 4, 4, 1, 'glowstone');
      // sliding piston walls
      mover(b, 0, 3, -32, 1, 8, 3, 'stone_brick', 'x', 6, 0.9, 0);
      mover(b, 0, 3, 32, 1, 8, 3, 'stone_brick', 'x', 6, 0.9, Math.PI);
      mover(b, -32, 3, 0, 8, 1, 3, 'obsidian', 'z', 6, 0.9, Math.PI / 2);
      mover(b, 32, 3, 0, 8, 1, 3, 'obsidian', 'z', 6, 0.9, 3 * Math.PI / 2);
      // bob platforms
      mover(b, -12, 1.5, 0, 4, 4, 0.5, 'planks', 'y', 1.0, 1.0, 0);
      mover(b, 12, 1.5, 0, 4, 4, 0.5, 'planks', 'y', 1.0, 1.0, Math.PI);
      // cover
      [[-20, 20], [20, 20], [-20, -20], [20, -20]].forEach(([x, z]) => { box(b, x, 1, z, 2, 2, 1, 'planks'); });
      [[-36, -36], [36, -36], [-36, 36], [36, 36]].forEach(([x, z]) => { pillar(b, x, z, 4, 4, 3, 'obsidian'); });
      return b;
    },
  };

  const skyway = {
    id: 'skyway', name: 'Skyway Islands', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'Floating islands linked by moving platforms over the void. No roof, pure sky.',
    skyTop: '#1f4f8f', skyBot: '#cfe9ff', fogColor: 0xc2e2fb,
    theme: { skyTop: '#1f4f8f', skyBottom: '#cfe9ff', fog: 0xc2e2fb, fogNear: 70, fogFar: 260, hemiSky: 0xe6f5ff, hemiGround: 0x4c6a5c, sunColor: 0xfff4de, sunIntensity: 1.06, clouds: 20 },
    voidY: -22,
    spawns: [
      { x: 0, y: 0.02, z: 8, yaw: 0, team: 'blue' }, { x: 0, y: 0.02, z: -8, yaw: Math.PI, team: 'red' },
      { x: 8, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -8, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 36, y: 1.02, z: 0, yaw: Math.PI / 2, team: 'blue' }, { x: -36, y: 1.02, z: 0, yaw: -Math.PI / 2, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 24;
      wallRing(b, S, W, 'wall');
      // central island + four side islands + high island
      box(b, 0, 0, 0, 26, 26, 1, 'grass');
      box(b, 36, 1, 0, 14, 14, 1, 'grass'); box(b, -36, 1, 0, 14, 14, 1, 'grass');
      box(b, 0, 1, 36, 14, 14, 1, 'grass'); box(b, 0, 1, -36, 14, 14, 1, 'grass');
      box(b, 0, 6, -55, 10, 8, 1, 'quartz');
      // grapple pillars on the central island
      [[-10, -10], [10, -10], [-10, 10], [10, 10]].forEach(([x, z]) => { pillar(b, x, z, 2, 2, 6, 'log'); });
      // moving bridges between islands
      mover(b, 21, 1.5, 0, 4, 4, 0.5, 'planks', 'x', 5, 0.7, 0);
      mover(b, -21, 1.5, 0, 4, 4, 0.5, 'planks', 'x', 5, 0.7, Math.PI);
      mover(b, 0, 1.5, 21, 4, 4, 0.5, 'planks', 'z', 5, 0.7, Math.PI / 2);
      mover(b, 0, 1.5, -21, 4, 4, 0.5, 'planks', 'z', 5, 0.7, 3 * Math.PI / 2);
      mover(b, 0, 3, -46.5, 4, 4, 0.6, 'planks', 'y', 2.5, 0.8, 0);
      // island cover
      [[36, 6], [36, -6], [-36, 6], [-36, -6], [6, 36], [-6, 36], [6, -36], [-6, -36]].forEach(([x, z]) => {
        box(b, x, 2, z, 2, 2, 1, 'wool_white');
      });
      return b;
    },
  };

  const colosseum = {
    id: 'colosseum', name: 'Titan Colosseum', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'A tiered arena with sweeping blade walls and rising side platforms. No roof, open sky.',
    skyTop: '#c98a3c', skyBot: '#ffe7b5', fogColor: 0xf2cf94,
    theme: { skyTop: '#c98a3c', skyBottom: '#ffe7b5', fog: 0xf2cf94, fogNear: 58, fogFar: 230, hemiSky: 0xfff0d6, hemiGround: 0x8a6438, sunColor: 0xffd894, sunIntensity: 1.1, clouds: 8 },
    voidY: -17,
    spawns: [
      { x: 0, y: 0.02, z: 10, yaw: 0, team: 'blue' }, { x: 0, y: 0.02, z: -10, yaw: Math.PI, team: 'red' },
      { x: 10, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' }, { x: -10, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 18, y: 0.02, z: 18, yaw: Math.PI / 4, team: 'blue' }, { x: -18, y: 0.02, z: -18, yaw: -3 * Math.PI / 4, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'sandstone'); wallRing(b, S, W, 'sandstone');
      // tiered rings, open corners
      box(b, 0, 2, 44, 80, 8, 2, 'sandstone'); box(b, 0, 2, -44, 80, 8, 2, 'sandstone');
      box(b, 44, 2, 0, 8, 80, 2, 'sandstone'); box(b, -44, 2, 0, 8, 80, 2, 'sandstone');
      box(b, 0, 4, 34, 60, 5, 2, 'stone_brick'); box(b, 0, 4, -34, 60, 5, 2, 'stone_brick');
      box(b, 34, 4, 0, 5, 60, 2, 'stone_brick'); box(b, -34, 4, 0, 5, 60, 2, 'stone_brick');
      box(b, 0, 6, 24, 40, 4, 2, 'quartz'); box(b, 0, 6, -24, 40, 4, 2, 'quartz');
      box(b, 24, 6, 0, 4, 40, 2, 'quartz'); box(b, -24, 6, 0, 4, 40, 2, 'quartz');
      // central dais
      pillar(b, 0, 0, 14, 14, 2, 'stone_brick');
      box(b, 0, 2.5, 0, 8, 8, 0.5, 'wool_red');
      // sweeping blade walls
      mover(b, 0, 2, -14, 6, 1, 2, 'obsidian', 'x', 10, 0.8, 0);
      mover(b, 0, 2, 14, 6, 1, 2, 'obsidian', 'x', 10, 0.8, Math.PI);
      mover(b, -14, 2, 0, 1, 6, 2, 'obsidian', 'z', 10, 0.8, Math.PI / 2);
      mover(b, 14, 2, 0, 1, 6, 2, 'obsidian', 'z', 10, 0.8, 3 * Math.PI / 2);
      // rising side platforms
      mover(b, 18, 2, 0, 4, 4, 0.5, 'planks', 'y', 1.2, 0.9, 0);
      mover(b, -18, 2, 0, 4, 4, 0.5, 'planks', 'y', 1.2, 0.9, Math.PI);
      return b;
    },
  };

  const reactor = {
    id: 'reactor', name: 'Reactor Core', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'A sci-fi core arena with orbiting platforms and glowing cover. No roof, open sky.',
    skyTop: '#0d1630', skyBot: '#2f4d86', fogColor: 0x1d3054,
    theme: { skyTop: '#0d1630', skyBottom: '#2f4d86', fog: 0x1d3054, fogNear: 40, fogFar: 190, hemiSky: 0xbfd8ff, hemiGround: 0x141a26, sunColor: 0x9fd0ff, sunIntensity: 0.8, night: true, clouds: 5 },
    voidY: -18,
    spawns: [
      { x: 16, y: 0.02, z: 16, yaw: Math.PI / 4, team: 'blue' }, { x: -16, y: 0.02, z: -16, yaw: -3 * Math.PI / 4, team: 'red' },
      { x: 16, y: 0.02, z: -16, yaw: -Math.PI / 4, team: 'green' }, { x: -16, y: 0.02, z: 16, yaw: 3 * Math.PI / 4, team: 'yellow' },
      { x: 0, y: 0.02, z: 20, yaw: 0, team: 'blue' }, { x: 0, y: 0.02, z: -20, yaw: Math.PI, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'deepslate'); wallRing(b, S, W, 'quartz');
      // central reactor
      pillar(b, 0, 0, 10, 10, 4, 'obsidian');
      box(b, 0, 4.5, 0, 6, 6, 0.5, 'glowstone');
      // corner spires
      [[-28, -28], [28, -28], [-28, 28], [28, 28]].forEach(([x, z]) => { pillar(b, x, z, 4, 4, 6, 'quartz'); });
      // amethyst cover
      [[-12, -12], [12, -12], [-12, 12], [12, 12]].forEach(([x, z]) => { box(b, x, 1, z, 3, 3, 1, 'amethyst'); });
      // orbiting platforms
      mover(b, 14, 2, 0, 4, 4, 0.6, 'planks', 'x', 6, 0.7, 0);
      mover(b, -14, 2, 0, 4, 4, 0.6, 'planks', 'x', 6, 0.7, Math.PI);
      mover(b, 0, 2, 14, 4, 4, 0.6, 'planks', 'z', 6, 0.7, Math.PI / 2);
      mover(b, 0, 2, -14, 4, 4, 0.6, 'planks', 'z', 6, 0.7, 3 * Math.PI / 2);
      // vertical lifts
      mover(b, 0, 2.5, 28, 4, 4, 0.5, 'prismarine', 'y', 1.5, 0.9, 0);
      mover(b, 0, 2.5, -28, 4, 4, 0.5, 'prismarine', 'y', 1.5, 0.9, Math.PI);
      // low cover
      [[-40, 0], [40, 0], [0, -40], [0, 40]].forEach(([x, z]) => { box(b, x, 1, z, 3, 2, 1, 'obsidian'); });
      return b;
    },
  };

  const ffa = {
    id: 'ffa', name: 'Free For All', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'A symmetric free-for-all arena with eight spawns, a central dais and raised side platforms. No roof, open sky.',
    skyTop: '#2b3a86', skyBot: '#ffe0b0', fogColor: 0xf7d8ad,
    theme: { skyTop: '#2b3a86', skyBottom: '#ffe0b0', fog: 0xf7d8ad, fogNear: 60, fogFar: 235, hemiSky: 0xfff0dc, hemiGround: 0x54495c, sunColor: 0xffdca0, sunIntensity: 1.04, clouds: 11 },
    voidY: -17,
    spawns: [
      { x: 24, y: 0.02, z: 24, yaw: Math.PI / 4, team: 'blue' },
      { x: -24, y: 0.02, z: 24, yaw: -Math.PI / 4, team: 'red' },
      { x: -24, y: 0.02, z: -24, yaw: -3 * Math.PI / 4, team: 'green' },
      { x: 24, y: 0.02, z: -24, yaw: 3 * Math.PI / 4, team: 'yellow' },
      { x: 0, y: 0.02, z: 24, yaw: 0, team: 'blue' },
      { x: 0, y: 0.02, z: -24, yaw: Math.PI, team: 'red' },
      { x: 24, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' },
      { x: -24, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
    ],
    build() {
      const b = []; const S = 128, W = 12;
      box(b, 0, 0, 0, S, S, 1, 'stone_brick'); wallRing(b, S, W, 'stone_brick');
      // central dais with four stair approaches
      box(b, 0, 2, 0, 18, 18, 2, 'stone_brick');
      box(b, 0, 2.5, 0, 10, 10, 0.5, 'wool_white');
      [[6, 0], [-6, 0], [0, 6], [0, -6]].forEach(([x, z]) => { box(b, x, 2.5, z, 1.5, 1.5, 0.5, 'glowstone'); });
      for (const s of [1, -1]) {
        box(b, 0, 2, s * 10, 8, 2, 1, 'stone_brick');
        box(b, 0, 1, s * 12.5, 8, 3, 1, 'stone_brick');
        box(b, s * 10, 2, 0, 2, 8, 1, 'stone_brick');
        box(b, s * 12.5, 1, 0, 3, 8, 1, 'stone_brick');
      }
      // raised side platforms
      [[40, 0], [-40, 0], [0, 40], [0, -40]].forEach(([x, z]) => { pillar(b, x, z, 10, 10, 2, 'quartz'); });
      box(b, 33.5, 1, 0, 3, 6, 1, 'planks'); box(b, -33.5, 1, 0, 3, 6, 1, 'planks');
      box(b, 0, 1, 33.5, 6, 3, 1, 'planks'); box(b, 0, 1, -33.5, 6, 3, 1, 'planks');
      // corner towers + grapple pillars
      [[-52, -52], [52, -52], [-52, 52], [52, 52]].forEach(([x, z]) => { pillar(b, x, z, 6, 6, 5, 'bricks'); });
      [[20, 36], [-20, 36], [20, -36], [-20, -36], [36, 20], [-36, 20], [36, -20], [-36, -20]].forEach(([x, z]) => { pillar(b, x, z, 2, 2, 4, 'log'); });
      // cover
      [[12, 12], [-12, 12], [12, -12], [-12, -12]].forEach(([x, z]) => { box(b, x, 1, z, 2, 2, 1, 'wool_red'); });
      [[16, 0], [-16, 0], [0, 16], [0, -16]].forEach(([x, z]) => { box(b, x, 1, z, 2, 2, 1, 'wool_blue'); });
      [[28, 28], [-28, 28], [28, -28], [-28, -28]].forEach(([x, z]) => { pillar(b, x, z, 3, 3, 2, 'obsidian'); });
      return b;
    },
  };

  const ravenhold = {
    id: 'ravenhold', name: 'Ravenhold Castle', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'A sunlit five-floor gothic fortress of pale stone and warm timber, with a grand courtyard, halls, chambers, crypts, stair towers and outer balconies.',
    skyTop: '#3f8fe0', skyBot: '#d9f0ff', fogColor: 0xd9f0ff,
    theme: {
      skyTop: '#3f8fe0', skyBottom: '#d9f0ff', fog: 0xd9f0ff, fogNear: 90, fogFar: 320,
      hemiSky: 0xeaf6ff, hemiGround: 0x6b7a5a, hemiIntensity: 1.05, sunColor: 0xfff5dc, sunIntensity: 1.25,
      clouds: 14, night: false,
      pointLights: [
        { x: 0, y: 5.4, z: 0, color: 0xffc27a, intensity: 0.7, distance: 16, flicker: 0.16, phase: 0.4 },
        { x: -24, y: 4.6, z: -38, color: 0xffc98a, intensity: 0.55, distance: 14, flicker: 0.12, phase: 1.1 },
        { x: 24, y: 4.6, z: -38, color: 0xffc27a, intensity: 0.5, distance: 13, flicker: 0.1, phase: 2.2 },
        { x: -24, y: 4.6, z: 38, color: 0xffc98a, intensity: 0.5, distance: 13, flicker: 0.12, phase: 3.3 },
        { x: 24, y: 4.6, z: 38, color: 0xffc27a, intensity: 0.5, distance: 13, flicker: 0.1, phase: 4.4 },
        { x: 20, y: 11.6, z: 0, color: 0xffd59a, intensity: 0.5, distance: 13, flicker: 0.08, phase: 5.1 },
        { x: -20, y: 11.6, z: 0, color: 0xffd59a, intensity: 0.5, distance: 13, flicker: 0.08, phase: 0.9 },
        { x: 24, y: 18.6, z: 38, color: 0xd8e8ff, intensity: 0.42, distance: 12, flicker: 0.04, phase: 1.8 },
        { x: -24, y: 18.6, z: -38, color: 0xffc98a, intensity: 0.5, distance: 13, flicker: 0.09, phase: 2.7 },
        { x: 0, y: 25.6, z: 38, color: 0xffc98a, intensity: 0.48, distance: 13, flicker: 0.1, phase: 3.9 },
        { x: 0, y: 25.6, z: -26, color: 0xd8e8ff, intensity: 0.4, distance: 12, flicker: 0.03, phase: 4.8 },
        { x: 20, y: 32.6, z: 0, color: 0xffd59a, intensity: 0.46, distance: 13, flicker: 0.07, phase: 5.7 },
      ],
    },
    voidY: -28,
    spawns: [
      { x: 0, y: 0.02, z: -60, yaw: 0, team: 'blue' },
      { x: 0, y: 0.02, z: 60, yaw: Math.PI, team: 'red' },
      { x: 60, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'green' },
      { x: -60, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 10, y: 0.02, z: -60, yaw: 0, team: 'blue' },
      { x: -10, y: 0.02, z: 60, yaw: Math.PI, team: 'red' },
      { x: 60, y: 0.02, z: 10, yaw: Math.PI / 2, team: 'green' },
      { x: -60, y: 0.02, z: -10, yaw: -Math.PI / 2, team: 'yellow' },
      { x: 20, y: 7.02, z: 0, yaw: -Math.PI / 2, team: 'blue' },
      { x: -20, y: 7.02, z: 0, yaw: Math.PI / 2, team: 'red' },
      { x: 0, y: 7.02, z: 26, yaw: Math.PI, team: 'green' },
      { x: 0, y: 7.02, z: -26, yaw: 0, team: 'yellow' },
    ],
    build() {
      const b = [];
      const levels = [0, 7, 14, 21, 28];
      const roofY = 35;

      box(b, 0, 0, 0, 124, 124, 1, 'sandstone');
      box(b, 0, 0.04, 0, 36, 48, 0.04, 'stone_brick');
      box(b, 0, 0.03, -36, 5.4, 24, 0.03, 'light_planks');
      box(b, 0, 0.03, 36, 5.4, 24, 0.03, 'light_planks');
      box(b, -36, 0.03, 0, 24, 5.4, 0.03, 'light_planks');
      box(b, 36, 0.03, 0, 24, 5.4, 0.03, 'light_planks');

      const gateGap = [-3, 3];
      wallRun(b, true, -49, -50, 50, 7, 7, 2, 'stone_brick', [gateGap]);
      wallRun(b, true, 49, -50, 50, 7, 7, 2, 'stone_brick', [gateGap]);
      wallRun(b, false, -49, -48, 48, 7, 7, 2, 'stone_brick', [gateGap]);
      wallRun(b, false, 49, -48, 48, 7, 7, 2, 'stone_brick', [gateGap]);
      wallRun(b, true, -50.6, -50, 50, 1.2, 1.2, 1.2, 'sandstone', [gateGap]);
      wallRun(b, true, 50.6, -50, 50, 1.2, 1.2, 1.2, 'sandstone', [gateGap]);
      wallRun(b, false, -50.6, -48, 48, 1.2, 1.2, 1.2, 'sandstone', [gateGap]);
      wallRun(b, false, 50.6, -48, 48, 1.2, 1.2, 1.2, 'sandstone', [gateGap]);
      lintel(b, true, -49, -3, 3, 7, 2, 2, 'stone_brick');
      lintel(b, true, 49, -3, 3, 7, 2, 2, 'stone_brick');
      lintel(b, false, -49, -3, 3, 7, 2, 2, 'stone_brick');
      lintel(b, false, 49, -3, 3, 7, 2, 2, 'stone_brick');

      const gates = [
        { alongX: true, fixed: -49, out: -1 },
        { alongX: true, fixed: 49, out: 1 },
        { alongX: false, fixed: -49, out: -1 },
        { alongX: false, fixed: 49, out: 1 },
      ];
      gates.forEach((g) => {
        for (const run of [-4.5, 4.5]) {
          const tx = g.alongX ? run : g.fixed + g.out * 2;
          const tz = g.alongX ? g.fixed + g.out * 2 : run;
          box(b, tx, 14, tz, 2, 2, 14, 'sandstone');
          box(b, tx, 13.65, tz, 2.3, 2.3, 0.35, 'light_log');
          box(b, tx, 15.3, tz, 2.4, 2.4, 1.3, 'quartz');
          box(b, tx, 16.1, tz, 1.1, 1.1, 0.8, 'glowstone');
          box(b, tx, 19.5, tz, 1.5, 1.5, 3.4, 'light_log');
          box(b, tx, 20.1, tz, 1.9, 1.9, 0.6, 'stone_brick');
          box(b, tx, 20.9, tz, 0.7, 0.7, 0.8, 'quartz');
          box(b, tx, 21.5, tz, 0.4, 0.4, 0.6, 'gold');
        }
      });

      const balconySpecs = [
        { side: 'south', run: -20, y: 7 },
        { side: 'east', run: 20, y: 14 },
        { side: 'north', run: 20, y: 21 },
        { side: 'west', run: -20, y: 28 },
      ];
      const sideInfo = (side) => {
        if (side === 'north') return { alongX: true, fixed: -49, out: -1, a0: -50, a1: 50 };
        if (side === 'south') return { alongX: true, fixed: 49, out: 1, a0: -50, a1: 50 };
        if (side === 'east') return { alongX: false, fixed: 49, out: 1, a0: -48, a1: 48 };
        return { alongX: false, fixed: -49, out: -1, a0: -48, a1: 48 };
      };
      const balconyFor = (side, y) => {
        for (let i = 0; i < balconySpecs.length; i++) {
          if (balconySpecs[i].side === side && balconySpecs[i].y === y) return balconySpecs[i];
        }
        return null;
      };

      for (let li = 1; li < levels.length; li++) {
        const y = levels[li];
        for (const side of ['north', 'south', 'east', 'west']) {
          const info = sideInfo(side);
          const bal = balconyFor(side, y);
          const gaps = bal ? [[bal.run - 1.5, bal.run + 1.5]] : [];
          wallRun(b, info.alongX, info.fixed, info.a0, info.a1, y + 2.7, 2.7, 2, 'stone_brick', gaps);
          wallRun(b, info.alongX, info.fixed, info.a0, info.a1, y + 6.1, 0.35, 2.3, 'sandstone');
          wallRun(b, info.alongX, info.fixed, info.a0, info.a1, y + 7, 1.3, 2, 'stone_brick');
          for (let a = -44; a <= 44; a += 8) {
            if (bal && Math.abs(a - bal.run) < 2.5) continue;
            if (info.alongX) box(b, a, y + 5.7, info.fixed, 1, 2, 3, 'light_log');
            else box(b, info.fixed, y + 5.7, a, 2, 1, 3, 'light_log');
          }
        }
      }

      balconySpecs.forEach((spec) => {
        const info = sideInfo(spec.side);
        const y = spec.y;
        const bx = info.alongX ? spec.run : info.fixed + info.out * 2.5;
        const bz = info.alongX ? info.fixed + info.out * 2.5 : spec.run;
        if (info.alongX) {
          box(b, bx, y, bz, 8, 3, 0.4, 'light_planks');
          box(b, bx, y + 1.1, info.fixed + info.out * 4, 8, 0.4, 1.1, 'sandstone');
          box(b, bx - 4, y + 1.1, bz, 0.4, 3, 1.1, 'sandstone');
          box(b, bx + 4, y + 1.1, bz, 0.4, 3, 1.1, 'sandstone');
          box(b, bx - 2.5, y - 0.55, info.fixed + info.out * 1.1, 1.2, 1.2, 0.55, 'light_log');
          box(b, bx + 2.5, y - 0.55, info.fixed + info.out * 1.1, 1.2, 1.2, 0.55, 'light_log');
        } else {
          box(b, bx, y, bz, 3, 8, 0.4, 'light_planks');
          box(b, info.fixed + info.out * 4, y + 1.1, bz, 0.4, 8, 1.1, 'sandstone');
          box(b, bx, y + 1.1, bz - 4, 3, 0.4, 1.1, 'sandstone');
          box(b, bx, y + 1.1, bz + 4, 3, 0.4, 1.1, 'sandstone');
          box(b, info.fixed + info.out * 1.1, y - 0.55, bz - 2.5, 1.2, 1.2, 0.55, 'light_log');
          box(b, info.fixed + info.out * 1.1, y - 0.55, bz + 2.5, 1.2, 1.2, 0.55, 'light_log');
        }
      });

      const tower = (cx, cz) => {
        box(b, cx, 10, cz, 12, 12, 10, 'stone_brick');
        box(b, cx, 14, cz, 12.3, 12.3, 0.4, 'sandstone');
        box(b, cx, 21, cz, 12.3, 12.3, 0.4, 'sandstone');
        box(b, cx, 28, cz, 12.3, 12.3, 0.4, 'sandstone');
        box(b, cx, 35, cz, 12.3, 12.3, 0.4, 'sandstone');
        box(b, cx, 38, cz, 12, 12, 28, 'sandstone');
        box(b, cx, 44, cz, 12, 12, 6, 'stone_brick');
        box(b, cx, 48, cz, 6, 6, 4, 'light_log');
        box(b, cx, 51, cz, 4, 4, 3, 'light_log');
        box(b, cx, 54, cz, 2, 2, 3, 'quartz');
        box(b, cx, 55, cz, 1.2, 1.2, 1, 'gold');
        [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]].forEach(([dx, dz]) => {
          box(b, cx + dx, 48, cz + dz, 2, 2, 4, 'quartz');
        });
        const faces = [
          [cx + 6.05, cz - 2.5, 0.3, 1.0], [cx + 6.05, cz + 2.5, 0.3, 1.0],
          [cx - 6.05, cz - 2.5, 0.3, 1.0], [cx - 6.05, cz + 2.5, 0.3, 1.0],
          [cx - 2.5, cz + 6.05, 1.0, 0.3], [cx + 2.5, cz + 6.05, 1.0, 0.3],
          [cx - 2.5, cz - 6.05, 1.0, 0.3], [cx + 2.5, cz - 6.05, 1.0, 0.3],
        ];
        faces.forEach(([fx, fz, fw, fd]) => {
          box(b, fx, 20, fz, fw, fd, 1.4, 'glowstone');
          box(b, fx, 31, fz, fw, fd, 1.4, 'glowstone');
        });
      };
      tower(-56, -56);
      tower(56, -56);
      tower(-56, 56);
      tower(56, 56);

      for (const x of [-32, -16, 16, 32]) {
        box(b, x, 28, -50.9, 1.2, 1.8, 28, 'sandstone');
        box(b, x, 30, -50.9, 1.4, 1.4, 2, 'stone_brick');
        box(b, x, 28, 50.9, 1.2, 1.8, 28, 'sandstone');
        box(b, x, 30, 50.9, 1.4, 1.4, 2, 'stone_brick');
      }
      for (const z of [-32, -16, 16, 32]) {
        box(b, -50.9, 28, z, 1.8, 1.2, 28, 'sandstone');
        box(b, -50.9, 30, z, 1.4, 1.4, 2, 'stone_brick');
        box(b, 50.9, 28, z, 1.8, 1.2, 28, 'sandstone');
        box(b, 50.9, 30, z, 1.4, 1.4, 2, 'stone_brick');
      }

      for (let x = -45; x <= 45; x += 10) {
        box(b, x, 36.5, -49, 5, 2, 1.5, 'stone_brick');
        box(b, x, 36.5, 49, 5, 2, 1.5, 'stone_brick');
      }
      for (let z = -43; z <= 43; z += 10) {
        box(b, 49, 36.5, z, 2, 5, 1.5, 'stone_brick');
        box(b, -49, 36.5, z, 2, 5, 1.5, 'stone_brick');
      }
      for (const yb of [13.5, 20.5, 27.5, 34.5]) {
        wallRun(b, true, -49.2, -50, 50, yb, 0.4, 2.4, 'sandstone');
        wallRun(b, true, 49.2, -50, 50, yb, 0.4, 2.4, 'sandstone');
        wallRun(b, false, -49.2, -48, 48, yb, 0.4, 2.4, 'sandstone');
        wallRun(b, false, 49.2, -48, 48, yb, 0.4, 2.4, 'sandstone');
      }
      for (const [x, z] of [[0, -36], [0, 36], [-36, 0], [36, 0]]) {
        box(b, x, 38.2, z, 4.5, 4.5, 3.2, 'light_planks');
        box(b, x, 39.2, z, 5.1, 5.1, 1.0, 'stone_brick');
        box(b, x, 39.9, z, 3.4, 3.4, 0.7, 'sandstone');
        box(b, x, 40.4, z, 1.8, 1.8, 0.5, 'glowstone');
        box(b, x, 41.5, z, 1.2, 1.2, 1.1, 'light_log');
        box(b, x, 42.3, z, 0.5, 0.5, 0.8, 'gold');
      }

      wallRun(b, false, -3, -48, -28, 6, 6, 0.6, 'stone_brick', [[-39.5, -36.5]]);
      wallRun(b, false, 3, -48, -28, 6, 6, 0.6, 'stone_brick', [[-39.5, -36.5]]);
      wallRun(b, false, -3, 28, 48, 6, 6, 0.6, 'stone_brick', [[36.5, 39.5]]);
      wallRun(b, false, 3, 28, 48, 6, 6, 0.6, 'stone_brick', [[36.5, 39.5]]);
      wallRun(b, true, -3, 28, 48, 6, 6, 0.6, 'stone_brick', [[36.5, 39.5]]);
      wallRun(b, true, 3, 28, 48, 6, 6, 0.6, 'stone_brick', [[36.5, 39.5]]);
      wallRun(b, true, -3, -48, -28, 6, 6, 0.6, 'stone_brick', [[-39.5, -36.5]]);
      wallRun(b, true, 3, -48, -28, 6, 6, 0.6, 'stone_brick', [[-39.5, -36.5]]);
      lintel(b, false, -3, -39.5, -36.5, 6, 3.2, 0.6, 'light_log');
      lintel(b, false, 3, -39.5, -36.5, 6, 3.2, 0.6, 'light_log');
      lintel(b, false, -3, 36.5, 39.5, 6, 3.2, 0.6, 'light_log');
      lintel(b, false, 3, 36.5, 39.5, 6, 3.2, 0.6, 'light_log');
      lintel(b, true, -3, 36.5, 39.5, 6, 3.2, 0.6, 'light_log');
      lintel(b, true, 3, 36.5, 39.5, 6, 3.2, 0.6, 'light_log');
      lintel(b, true, -3, -39.5, -36.5, 6, 3.2, 0.6, 'light_log');
      lintel(b, true, 3, -39.5, -36.5, 6, 3.2, 0.6, 'light_log');

      for (const g of gates) {
        const inDir = -Math.sign(g.fixed);
        for (const d of [3, 10, 17]) {
          const p = g.fixed + inDir * d;
          if (g.alongX) {
            box(b, 0, 5.9, p, 6, 0.5, 0.5, 'light_log');
            box(b, 0, 5.35, p, 0.5, 0.5, 0.45, 'glowstone');
          } else {
            box(b, p, 5.9, 0, 0.5, 6, 0.5, 'light_log');
            box(b, p, 5.35, 0, 0.5, 0.5, 0.45, 'glowstone');
          }
        }
      }

      for (let li = 1; li < levels.length; li++) floorRing(b, levels[li], 'light_planks');
      floorRing(b, roofY, 'stone_brick');
      for (let li = 1; li < levels.length; li++) {
        const y = levels[li];
        box(b, 0, y + 0.04, -24.2, 35.2, 0.4, 0.04, 'sandstone');
        box(b, 0, y + 0.04, 24.2, 35.2, 0.4, 0.04, 'sandstone');
        box(b, -18.2, y + 0.04, 0, 0.4, 48, 0.04, 'sandstone');
        box(b, 18.2, y + 0.04, 0, 0.4, 48, 0.04, 'sandstone');
      }

      const doorGapsX = [[-25.5, -22.5], [22.5, 25.5]];
      for (let li = 0; li < levels.length; li++) {
        const y = levels[li];
        const wallTop = y + 6;
        const northGaps = doorGapsX.slice();
        const southGaps = doorGapsX.slice();
        const eastGaps = [[-15.5, -12.5], [12.5, 15.5]];
        const westGaps = [[-15.5, -12.5], [12.5, 15.5]];
        if (y === 0) {
          northGaps.push(gateGap);
          southGaps.push(gateGap);
          eastGaps.push(gateGap);
          westGaps.push(gateGap);
        }
        wallRun(b, true, -28, -48, 48, wallTop, 6, 0.8, 'stone_brick', northGaps);
        wallRun(b, true, 28, -48, 48, wallTop, 6, 0.8, 'stone_brick', southGaps);
        wallRun(b, false, -22, -27.6, 27.6, wallTop, 6, 0.8, 'stone_brick', westGaps);
        wallRun(b, false, 22, -27.6, 27.6, wallTop, 6, 0.8, 'stone_brick', eastGaps);
        doorGapsX.forEach(([s, e]) => {
          lintel(b, true, -28, s, e, wallTop, 3.2, 0.8, 'light_log');
          lintel(b, true, 28, s, e, wallTop, 3.2, 0.8, 'light_log');
        });
        eastGaps.forEach(([s, e]) => {
          if (s === -15.5 || s === 12.5) {
            lintel(b, false, -22, s, e, wallTop, 3.2, 0.8, 'light_log');
            lintel(b, false, 22, s, e, wallTop, 3.2, 0.8, 'light_log');
          }
        });
        if (y === 0) {
          lintel(b, true, -28, -3, 3, wallTop, 1.2, 0.8, 'stone_brick');
          lintel(b, true, 28, -3, 3, wallTop, 1.2, 0.8, 'stone_brick');
          lintel(b, false, -22, -3, 3, wallTop, 1.2, 0.8, 'stone_brick');
          lintel(b, false, 22, -3, 3, wallTop, 1.2, 0.8, 'stone_brick');
        }
        if (y > 0) {
          wallRun(b, false, 0, -48, -28.4, wallTop, 6, 0.8, 'stone_brick', [[-39.5, -36.5]]);
          wallRun(b, false, 0, 28.4, 48, wallTop, 6, 0.8, 'stone_brick', [[36.5, 39.5]]);
          wallRun(b, true, 0, 22.4, 48, wallTop, 6, 0.8, 'stone_brick', [[33.5, 36.5]]);
          wallRun(b, true, 0, -48, -22.4, wallTop, 6, 0.8, 'stone_brick', [[-36.5, -33.5]]);
          lintel(b, false, 0, -39.5, -36.5, wallTop, 3.2, 0.8, 'light_log');
          lintel(b, false, 0, 36.5, 39.5, wallTop, 3.2, 0.8, 'light_log');
          lintel(b, true, 0, 33.5, 36.5, wallTop, 3.2, 0.8, 'light_log');
          lintel(b, true, 0, -36.5, -33.5, wallTop, 3.2, 0.8, 'light_log');
        }
      }

      for (let i = 1; i <= 14; i++) {
        box(b, -16, i * 0.5, 10 + i - 0.5, 4, 1, 0.5, 'light_planks');
        box(b, 4 + i - 0.5, 7 + i * 0.5, 22, 1, 4, 0.5, 'sandstone');
        box(b, 16, 14 + i * 0.5, -10 - i + 0.5, 4, 1, 0.5, 'light_planks');
        box(b, -4 - i + 0.5, 21 + i * 0.5, -22, 1, 4, 0.5, 'sandstone');
      }
      for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
        for (let li = 0; li < levels.length; li++) {
          const y = levels[li];
          box(b, x, y + 0.5, z, 1.2, 1.2, 0.5, 'stone_brick');
          box(b, x, y + 5.4, z, 0.8, 0.8, 4.9, 'light_log');
          box(b, x, y + 6, z, 1.2, 1.2, 0.6, 'gold');
        }
      }
      for (let li = 0; li < levels.length; li++) {
        const y = levels[li];
        box(b, 0, y + 6.6, -12, 22.8, 1.0, 0.6, 'light_log');
        box(b, 0, y + 6.6, 12, 22.8, 1.0, 0.6, 'light_log');
        box(b, -12, y + 6.6, 0, 1.0, 22.8, 0.6, 'light_log');
        box(b, 12, y + 6.6, 0, 1.0, 22.8, 0.6, 'light_log');
        const colors = ['wool_red', 'wool_blue', 'wool_white', 'wool_yellow'];
        const sides = [
          [0, -12, 2.2, 0.16],
          [0, 12, 2.2, 0.16],
          [-12, 0, 0.16, 2.2],
          [12, 0, 0.16, 2.2],
        ];
        sides.forEach(([sx, sz, w, d], i) => {
          box(b, sx, y + 5.2, sz, w, d, 1.4, colors[(li + i) % colors.length]);
          if (w > d) box(b, sx, y + 5.35, sz, w + 0.4, 0.2, 0.15, 'gold');
          else box(b, sx, y + 5.35, sz, 0.2, d + 0.4, 0.15, 'gold');
          box(b, sx, y + 6.0, sz, 0.12, 0.12, 0.65, 'gold');
        });
      }

      box(b, 0, 0.5, 0, 12, 12, 0.5, 'sandstone');
      box(b, 0, 0.55, 0, 8, 8, 0.25, 'water');
      box(b, 0, 0.75, -5.6, 12, 0.8, 0.25, 'quartz');
      box(b, 0, 0.75, 5.6, 12, 0.8, 0.25, 'quartz');
      box(b, -5.6, 0.75, 0, 0.8, 10.4, 0.25, 'quartz');
      box(b, 5.6, 0.75, 0, 0.8, 10.4, 0.25, 'quartz');
      box(b, 0, 6, 0, 2, 2, 5.5, 'stone_brick');
      box(b, 0, 7.2, 0, 1.4, 1.4, 1.2, 'gold');
      box(b, 0, 8.2, 0, 1.2, 1.2, 1.0, 'quartz');
      box(b, 0, 8.6, 0, 1.8, 0.4, 0.4, 'gold');
      box(b, 0, 8.6, 0, 0.4, 1.8, 0.4, 'gold');
      box(b, 0, 9.4, 0, 1.0, 1.0, 0.8, 'glowstone');
      for (const [x, z] of [[-10, -16], [10, -16], [-10, 16], [10, 16]]) {
        box(b, x, 0.9, z, 1.0, 1.0, 0.9, 'stone_brick');
        box(b, x, 1.15, z, 1.3, 1.3, 0.25, 'gold');
        box(b, x, 1.55, z, 0.7, 0.7, 0.4, 'glowstone');
      }
      for (const [x, z] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) {
        box(b, x, 0.45, z, 1.8, 1.8, 0.45, 'light_planks');
        box(b, x, 0.8, z, 1.3, 1.3, 0.35, 'leaves');
      }

      const outerVec = (cx, cz) => Math.abs(cz) > 30
        ? { x: 0, z: Math.sign(cz) }
        : { x: Math.sign(cx), z: 0 };
      const rug = (cx, cz, y, w, d, t) => box(b, cx, y + 0.035, cz, w, d, 0.035, t || 'wool_red');
      const table = (cx, cz, y, axis, len, wide) => {
        const w = axis === 'x' ? len : wide;
        const d = axis === 'x' ? wide : len;
        box(b, cx, y + 1, cz, w, d, 0.25, 'light_planks');
        const lx = axis === 'x' ? len / 2 - 0.7 : wide / 2 - 0.5;
        const lz = axis === 'x' ? wide / 2 - 0.5 : len / 2 - 0.7;
        box(b, cx - lx, y + 0.8, cz - lz, 0.35, 0.35, 0.8, 'light_log');
        box(b, cx + lx, y + 0.8, cz - lz, 0.35, 0.35, 0.8, 'light_log');
        box(b, cx - lx, y + 0.8, cz + lz, 0.35, 0.35, 0.8, 'light_log');
        box(b, cx + lx, y + 0.8, cz + lz, 0.35, 0.35, 0.8, 'light_log');
        if (axis === 'x') {
          box(b, cx, y + 0.55, cz - wide / 2 - 1.0, len, 0.7, 0.55, 'light_planks');
          box(b, cx, y + 0.55, cz + wide / 2 + 1.0, len, 0.7, 0.55, 'light_planks');
        } else {
          box(b, cx - wide / 2 - 1.0, y + 0.55, cz, 0.7, len, 0.55, 'light_planks');
          box(b, cx + wide / 2 + 1.0, y + 0.55, cz, 0.7, len, 0.55, 'light_planks');
        }
      };
      const brazier = (cx, cz, y) => {
        box(b, cx, y + 0.9, cz, 0.9, 0.9, 0.9, 'stone_brick');
        box(b, cx, y + 1.1, cz, 1.3, 1.3, 0.2, 'gold');
        box(b, cx, y + 1.55, cz, 0.7, 0.7, 0.45, 'glowstone');
      };
      const chandelier = (cx, cz, y) => {
        box(b, cx, y + 6, cz, 0.18, 0.18, 1.2, 'gold');
        box(b, cx, y + 4.8, cz, 2.4, 2.4, 0.22, 'gold');
        box(b, cx, y + 4.55, cz, 0.55, 0.55, 0.35, 'glowstone');
        for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          box(b, cx + dx, y + 4.55, cz + dz, 0.45, 0.45, 0.35, 'glowstone');
        }
      };
      const bed = (cx, cz, y, axis) => {
        const w = axis === 'x' ? 4 : 2.6;
        const d = axis === 'x' ? 2.6 : 4;
        box(b, cx, y + 0.5, cz, w, d, 0.5, 'light_log');
        box(b, cx, y + 0.9, cz, w - 0.4, d - 0.4, 0.4, 'wool_white');
        const px = axis === 'x' ? cx - 1.2 : cx;
        const pz = axis === 'x' ? cz : cz - 1.2;
        box(b, px, y + 1.2, pz, axis === 'x' ? 1.2 : 1.8, axis === 'x' ? 1.8 : 1.2, 0.3, 'wool_white');
        box(b, cx + (axis === 'x' ? 0.6 : 0), y + 1.0, cz + (axis === 'x' ? 0 : 0.6), axis === 'x' ? 2.0 : 1.8, axis === 'x' ? 1.8 : 2.0, 0.1, 'wool_red');
      };
      const shelf = (cx, cz, y, axis, len) => {
        if (axis === 'x') {
          box(b, cx, y + 3, cz, len, 0.9, 3, 'light_planks');
          box(b, cx, y + 2.2, cz - 0.55, 1.6, 0.18, 1.2, 'wool_red');
          box(b, cx, y + 2.2, cz + 0.55, 1.6, 0.18, 1.2, 'wool_blue');
          box(b, cx, y + 1.2, cz - 0.55, 1.6, 0.18, 1.2, 'wool_blue');
          box(b, cx, y + 1.2, cz + 0.55, 1.6, 0.18, 1.2, 'wool_yellow');
        } else {
          box(b, cx, y + 3, cz, 0.9, len, 3, 'light_planks');
          box(b, cx - 0.55, y + 2.2, cz, 0.18, 1.6, 1.2, 'wool_red');
          box(b, cx + 0.55, y + 2.2, cz, 0.18, 1.6, 1.2, 'wool_blue');
          box(b, cx - 0.55, y + 1.2, cz, 0.18, 1.6, 1.2, 'wool_blue');
          box(b, cx + 0.55, y + 1.2, cz, 0.18, 1.6, 1.2, 'wool_yellow');
        }
      };
      const banner = (cx, cz, y, axis, t) => {
        t = t || 'wool_red';
        if (axis === 'x') {
          box(b, cx, y + 3.4, cz, 3, 0.2, 2.4, t);
          box(b, cx, y + 4.7, cz, 3.4, 0.25, 0.3, 'gold');
        } else {
          box(b, cx, y + 3.4, cz, 0.2, 3, 2.4, t);
          box(b, cx, y + 4.7, cz, 0.25, 3.4, 0.3, 'gold');
        }
      };
      const altar = (cx, cz, y, axis) => {
        if (axis === 'x') {
          box(b, cx, y + 1.2, cz, 4, 2, 1.2, 'quartz');
          box(b, cx, y + 1.7, cz, 1.2, 1.2, 0.5, 'gold');
        } else {
          box(b, cx, y + 1.2, cz, 2, 4, 1.2, 'quartz');
          box(b, cx, y + 1.7, cz, 1.2, 1.2, 0.5, 'gold');
        }
        box(b, cx - 1.2, y + 2.0, cz, 0.35, 0.35, 0.8, 'glowstone');
        box(b, cx + 1.2, y + 2.0, cz, 0.35, 0.35, 0.8, 'glowstone');
      };
      const crate = (cx, cz, y, s, t) => {
        s = s || 1.1;
        t = t || 'light_planks';
        box(b, cx, y + s, cz, s, s, s, t);
        box(b, cx, y + s * 0.55, cz, s + 0.14, s + 0.14, 0.12, 'light_log');
        box(b, cx, y + s + 0.05, cz, s + 0.14, s + 0.14, 0.1, 'light_log');
      };
      const barrel = (cx, cz, y) => {
        box(b, cx, y + 1.1, cz, 0.9, 0.9, 1.1, 'light_log');
        box(b, cx, y + 1.2, cz, 1.0, 1.0, 0.14, 'stone_brick');
        box(b, cx, y + 0.5, cz, 1.0, 1.0, 0.14, 'stone_brick');
        box(b, cx, y + 1.24, cz, 0.78, 0.78, 0.22, 'light_planks');
      };
      const chest = (cx, cz, y) => {
        box(b, cx, y + 1.0, cz, 1.5, 1.0, 1.0, 'light_planks');
        box(b, cx, y + 1.08, cz, 1.6, 0.9, 0.16, 'light_log');
        box(b, cx, y + 0.6, cz, 0.25, 0.28, 0.3, 'gold');
      };
      const planter = (cx, cz, y) => {
        box(b, cx, y + 0.4, cz, 1.4, 1.4, 0.4, 'light_planks');
        box(b, cx, y + 0.8, cz, 1.0, 1.0, 0.4, 'leaves');
      };
      const candle = (cx, cz, y, h) => {
        h = h || 0.8;
        box(b, cx, y + h, cz, 0.18, 0.18, h, 'gold');
        box(b, cx, y + h + 0.22, cz, 0.28, 0.28, 0.22, 'glowstone');
      };
      const bookPile = (cx, cz, y) => {
        box(b, cx, y + 0.18, cz, 1.2, 0.9, 0.18, 'wool_blue');
        box(b, cx, y + 0.34, cz, 1.0, 0.8, 0.16, 'wool_red');
        box(b, cx, y + 0.5, cz, 0.8, 0.6, 0.16, 'wool_yellow');
      };
      const wardrobe = (cx, cz, y, axis) => {
        const w = axis === 'x' ? 2.0 : 1.2;
        const d = axis === 'x' ? 1.2 : 2.0;
        box(b, cx, y + 3, cz, w, d, 3, 'light_planks');
        box(b, cx, y + 3.05, cz, w + 0.1, d + 0.1, 0.18, 'light_log');
        box(b, cx, y + 1.6, cz, w + 0.12, d + 0.12, 0.1, 'gold');
      };
      const sconce = (cx, cz, y, alongX) => {
        if (alongX) {
          box(b, cx, y + 3.1, cz, 0.4, 0.35, 0.7, 'light_log');
          box(b, cx, y + 3.4, cz, 0.28, 0.28, 0.3, 'glowstone');
        } else {
          box(b, cx, y + 3.1, cz, 0.35, 0.4, 0.7, 'light_log');
          box(b, cx, y + 3.4, cz, 0.28, 0.28, 0.3, 'glowstone');
        }
      };
      const furnish = (kind, cx, cz, y, axis) => {
        const ov = outerVec(cx, cz);
        const dir = cx < 0 ? -1 : 1;
        switch (kind) {
          case 'greatHall':
            rug(cx, cz, y, 16, 8);
            table(cx, cz, y, axis, 10, 2.6);
            brazier(cx - 7, cz - 5, y);
            brazier(cx + 7, cz - 5, y);
            chandelier(cx, cz, y);
            banner(cx - 8, cz + ov.z * 7, y, 'x');
            banner(cx + 8, cz + ov.z * 7, y, 'x');
            box(b, cx + dir * 11, y + 0.4, cz, 3.4, 4.2, 0.4, 'sandstone');
            box(b, cx + dir * 11, y + 1.2, cz, 1.6, 1.6, 1.2, 'light_log');
            box(b, cx + dir * 11, y + 1.65, cz, 1.4, 1.4, 0.45, 'gold');
            candle(cx + dir * 11, cz, y + 1.65, 0.6);
            break;
          case 'kitchen':
            box(b, cx, y + 1.2, cz, axis === 'x' ? 10 : 2.2, axis === 'x' ? 2.2 : 10, 1.2, 'stone_brick');
            box(b, cx, y + 1.45, cz, axis === 'x' ? 10 : 1.4, axis === 'x' ? 1.4 : 10, 0.25, 'planks');
            for (const o of [-4, 4]) {
              const bx = axis === 'x' ? cx + o : cx + ov.x * 6;
              const bz = axis === 'x' ? cz + ov.z * 6 : cz + o;
              box(b, bx, y + 1.2, bz, 0.9, 0.9, 1.2, 'log');
              box(b, bx, y + 1.5, bz, 1.1, 1.1, 0.3, 'deepslate');
            }
            brazier(cx - 6, cz + 6, y);
            shelf(cx + ov.x * 7, cz + ov.z * 7, y, axis, 6);
            candle(cx - 3, cz, y + 1.45, 0.45);
            candle(cx + 3, cz, y + 1.45, 0.45);
            barrel(cx + dir * 10, cz + ov.z * 7, y);
            break;
          case 'armory':
            shelf(cx + ov.x * 7, cz + ov.z * 7, y, axis, 8);
            table(cx, cz, y, axis, 6, 2);
            for (const o of [-3, 0, 3]) {
              const bx = axis === 'x' ? cx + o : cx + ov.x * 4;
              const bz = axis === 'x' ? cz + ov.z * 4 : cz + o;
              box(b, bx, y + 1.1, bz, 0.4, 0.4, 1.1, 'obsidian');
              box(b, bx, y + 2.0, bz, 1.4, 0.3, 0.3, 'gold');
            }
            brazier(cx - 7, cz - 4, y);
            chest(cx + dir * 10, cz + ov.z * 7, y);
            break;
          case 'crypt':
            for (let i = -1; i <= 1; i++) {
              for (const side of [-1, 1]) {
                const bx = axis === 'x' ? cx + i * 6 : cx + side * 4;
                const bz = axis === 'x' ? cz + side * 4 : cz + i * 6;
                box(b, bx, y + 1, bz, axis === 'x' ? 2.2 : 3.4, axis === 'x' ? 3.4 : 2.2, 1, 'stone_brick');
                box(b, bx, y + 1.2, bz, axis === 'x' ? 1.4 : 2.6, axis === 'x' ? 2.6 : 1.4, 0.2, 'quartz');
                candle(bx, bz, y + 1.2, 0.45);
              }
            }
            altar(cx + ov.x * 7, cz + ov.z * 7, y, axis);
            brazier(cx - ov.x * 6, cz - ov.z * 6, y);
            break;
          case 'banquet':
            rug(cx, cz, y, 18, 10);
            table(cx, cz, y, axis, 12, 3);
            table(cx - 7, cz + 5, y, axis, 6, 2);
            box(b, cx, y + 1.06, cz, axis === 'x' ? 10 : 2, axis === 'x' ? 2 : 10, 0.04, 'wool_white');
            candle(cx - 4, cz, y + 1.1, 0.6);
            candle(cx + 4, cz, y + 1.1, 0.6);
            chandelier(cx, cz, y);
            chandelier(cx + 7, cz - 5, y);
            banner(cx, cz + ov.z * 7, y, 'x');
            banner(cx + ov.x * 7, cz, y, 'z');
            break;
          case 'library':
            shelf(cx + ov.x * 7, cz + ov.z * 7, y, axis, 12);
            table(cx, cz, y, axis, 6, 2.2);
            rug(cx, cz, y, 10, 6, 'wool_blue');
            for (const o of [-3, 3]) {
              const bx = axis === 'x' ? cx + o : cx - 3;
              const bz = axis === 'x' ? cz - 3 : cz + o;
              box(b, bx, y + 0.8, bz, 0.8, 0.8, 0.8, 'light_planks');
            }
            bookPile(cx + dir * 10, cz + ov.z * 7, y);
            bookPile(cx - dir * 8, cz - ov.z * 6, y);
            chandelier(cx, cz, y);
            break;
          case 'chapel':
            altar(cx + ov.x * 7, cz + ov.z * 7, y, axis);
            for (const o of [-4, -1.5, 1.5, 4]) {
              const bx = axis === 'x' ? cx + o : cx + ov.x * 4;
              const bz = axis === 'x' ? cz + ov.z * 4 : cz + o;
              box(b, bx, y + 0.55, bz, axis === 'x' ? 0.8 : 7, axis === 'x' ? 7 : 0.8, 0.55, 'planks');
            }
            rug(cx, cz, y, axis === 'x' ? 8 : 14, axis === 'x' ? 14 : 8, 'wool_red');
            brazier(cx - ov.x * 6, cz - ov.z * 6, y);
            chandelier(cx, cz, y);
            candle(cx + ov.x * 7, cz + ov.z * 7, y + 1.75, 0.6);
            break;
          case 'bedroom':
            bed(cx + ov.x * 5, cz + ov.z * 5, y, axis === 'x' ? 'z' : 'x');
            rug(cx, cz, y, 9, 6, 'wool_blue');
            table(cx - ov.x * 4, cz - ov.z * 4, y, axis, 4, 1.8);
            shelf(cx - ov.x * 7, cz - ov.z * 7, y, axis, 4);
            brazier(cx + 6, cz - 4, y);
            banner(cx, cz + ov.z * 7, y, 'x');
            wardrobe(cx + dir * 10, cz + ov.z * 7, y, axis);
            break;
          case 'barracks':
            for (let i = -1; i <= 1; i += 2) {
              bed(cx + (axis === 'x' ? i * 7 : ov.x * 5), cz + (axis === 'x' ? ov.z * 5 : i * 7), y, axis === 'x' ? 'z' : 'x');
            }
            table(cx, cz, y, axis, 5, 2);
            for (const o of [-3, 3]) {
              box(b, cx + (axis === 'x' ? o : 0), y + 0.8, cz + (axis === 'x' ? 0 : o), 1, 1, 0.8, 'light_log');
            }
            brazier(cx - 7, cz + 6, y);
            chest(cx - 7, cz - ov.z * 7, y);
            chest(cx + 7, cz - ov.z * 7, y);
            break;
          case 'baths':
            box(b, cx, y + 0.6, cz, axis === 'x' ? 10 : 6, axis === 'x' ? 6 : 10, 0.6, 'water');
            if (axis === 'x') {
              box(b, cx, y + 0.8, cz - 3.4, 10.8, 0.8, 0.2, 'deepslate');
              box(b, cx, y + 0.8, cz + 3.4, 10.8, 0.8, 0.2, 'deepslate');
              box(b, cx - 5.4, y + 0.8, cz, 0.8, 6.0, 0.2, 'deepslate');
              box(b, cx + 5.4, y + 0.8, cz, 0.8, 6.0, 0.2, 'deepslate');
            } else {
              box(b, cx - 3.4, y + 0.8, cz, 0.8, 10.8, 0.2, 'deepslate');
              box(b, cx + 3.4, y + 0.8, cz, 0.8, 10.8, 0.2, 'deepslate');
              box(b, cx, y + 0.8, cz - 5.4, 6.0, 0.8, 0.2, 'deepslate');
              box(b, cx, y + 0.8, cz + 5.4, 6.0, 0.8, 0.2, 'deepslate');
            }
            for (const o of [-7.5, 7.5]) {
              box(b, cx + (axis === 'x' ? o : 0), y + 0.7, cz + (axis === 'x' ? 0 : o), 1.8, 1.8, 0.7, 'stone_brick');
            }
            brazier(cx - 8, cz - 7, y);
            brazier(cx + 8, cz + 7, y);
            chandelier(cx, cz, y);
            candle(cx + (axis === 'x' ? -7.5 : 0), cz + (axis === 'x' ? 0 : -7.5), y + 0.7, 0.5);
            candle(cx + (axis === 'x' ? 7.5 : 0), cz + (axis === 'x' ? 0 : 7.5), y + 0.7, 0.5);
            break;
          case 'study':
            table(cx, cz, y, axis, 6, 2.2);
            shelf(cx + ov.x * 7, cz + ov.z * 7, y, axis, 8);
            rug(cx, cz, y, 8, 5, 'wool_blue');
            brazier(cx - 6, cz + 5, y);
            box(b, cx + ov.x * 2, y + 0.8, cz + ov.z * 2, 0.8, 0.8, 0.8, 'light_planks');
            bookPile(cx - dir * 8, cz - ov.z * 6, y);
            box(b, cx + dir * 10, y + 1.2, cz + ov.z * 7, 0.8, 0.8, 0.8, 'quartz');
            box(b, cx + dir * 10, y + 1.9, cz + ov.z * 7, 0.35, 0.35, 0.35, 'gold');
            break;
          case 'treasury':
            for (const o of [-4, 0, 4]) {
              const bx = axis === 'x' ? cx + o : cx + ov.x * 4;
              const bz = axis === 'x' ? cz + ov.z * 4 : cz + o;
              box(b, bx, y + 0.8, bz, 1.4, 1.4, 0.8, 'gold');
              box(b, bx, y + 1.5, bz, 1.0, 1.0, 0.7, 'gold');
            }
            box(b, cx - ov.x * 5, y + 1.2, cz - ov.z * 5, 2.4, 2.4, 1.2, 'stone_brick');
            box(b, cx - ov.x * 5, y + 1.5, cz - ov.z * 5, 1.2, 1.2, 0.5, 'glowstone');
            brazier(cx + 7, cz + 6, y);
            chest(cx + dir * 10, cz + ov.z * 7, y);
            chest(cx - dir * 10, cz + ov.z * 7, y);
            break;
          case 'observatory':
            box(b, cx, y + 1, cz, 4, 4, 1, 'stone_brick');
            box(b, cx, y + 3.5, cz, 1.2, 1.2, 2.5, 'quartz');
            box(b, cx, y + 4.3, cz, 2.4, 2.4, 0.8, 'gold');
            box(b, cx, y + 4.9, cz, 1.0, 1.0, 0.6, 'amethyst');
            shelf(cx + ov.x * 7, cz + ov.z * 7, y, axis, 6);
            chandelier(cx, cz, y);
            candle(cx + 1.5, cz + 1.5, y + 1, 0.7);
            break;
          case 'storage':
            for (let i = -1; i <= 1; i++) {
              const bx = axis === 'x' ? cx + i * 5 : cx + ov.x * 5;
              const bz = axis === 'x' ? cz + ov.z * 5 : cz + i * 5;
              box(b, bx, y + 1, bz, 1.4, 1.4, 1, 'light_planks');
              box(b, bx, y + 1.2, bz, 0.9, 0.9, 0.2, 'stone_brick');
            }
            table(cx, cz, y, axis, 5, 2);
            brazier(cx - 7, cz + 6, y);
            barrel(cx + dir * 10, cz + ov.z * 7, y);
            break;
          default:
            table(cx, cz, y, axis, 6, 2);
            brazier(cx + 6, cz + 6, y);
            candle(cx, cz, y + 1.1, 0.6);
            break;
        }
        if (axis === 'x') {
          crate(cx + dir * 10, cz - ov.z * 7, y);
          planter(cx - dir * 10, cz - ov.z * 7, y);
          sconce(cx + 8, cz - ov.z * 9.45, y, true);
          banner(cx - 8, cz - ov.z * 9.45, y, 'x', 'wool_blue');
        } else {
          crate(cx - ov.x * 7, cz + (cz < 0 ? 7 : -7), y);
          planter(cx - ov.x * 7, cz + (cz < 0 ? -10 : 10), y);
          sconce(cx - ov.x * 12.45, cz + 8, y, false);
          banner(cx - ov.x * 12.45, cz - 8, y, 'z', 'wool_blue');
        }
      };

      const roomPlans = [
        [
          ['greatHall', -24, -38, 'x'], ['kitchen', 24, -38, 'x'], ['armory', -24, 38, 'x'], ['armory', 24, 38, 'x'],
          ['crypt', 35, -14, 'z'], ['crypt', 35, 14, 'z'], ['storage', -35, -14, 'z'], ['storage', -35, 14, 'z'],
        ],
        [
          ['banquet', -24, -38, 'x'], ['library', 24, -38, 'x'], ['barracks', -24, 38, 'x'], ['chapel', 24, 38, 'x'],
          ['study', 35, -14, 'z'], ['study', 35, 14, 'z'], ['baths', -35, -14, 'z'], ['bedroom', -35, 14, 'z'],
        ],
        [
          ['bedroom', -24, -38, 'x'], ['bedroom', 24, -38, 'x'], ['study', -24, 38, 'x'], ['library', 24, 38, 'x'],
          ['observatory', 35, -14, 'z'], ['observatory', 35, 14, 'z'], ['storage', -35, -14, 'z'], ['treasury', -35, 14, 'z'],
        ],
        [
          ['library', -24, -38, 'x'], ['chapel', 24, -38, 'x'], ['armory', -24, 38, 'x'], ['treasury', 24, 38, 'x'],
          ['study', 35, -14, 'z'], ['observatory', 35, 14, 'z'], ['library', -35, -14, 'z'], ['treasury', -35, 14, 'z'],
        ],
        [
          ['greatHall', -24, -38, 'x'], ['observatory', 24, -38, 'x'], ['barracks', -24, 38, 'x'], ['bedroom', 24, 38, 'x'],
          ['library', 35, -14, 'z'], ['study', 35, 14, 'z'], ['storage', -35, -14, 'z'], ['treasury', -35, 14, 'z'],
        ],
      ];
      for (let li = 0; li < roomPlans.length; li++) {
        const y = levels[li];
        for (let i = 0; i < roomPlans[li].length; i++) {
          const [kind, cx, cz, axis] = roomPlans[li][i];
          furnish(kind, cx, cz, y, axis);
        }
      }

      for (let li = 0; li < levels.length; li++) {
        const y = levels[li];
        for (const [x, z] of [[-36, -28.6], [36, -28.6], [-36, 28.6], [36, 28.6], [-22.6, -18], [-22.6, 18], [22.6, -18], [22.6, 18]]) {
          box(b, x, y + 3.3, z, 0.45, 0.18, 0.6, 'glowstone');
        }
      }

      for (const [x, z] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) {
        box(b, x, 40, z, 2, 2, 5, 'bricks');
      }
      box(b, 0, 36.2, -24.4, 36.8, 0.8, 1.2, 'deepslate');
      box(b, 0, 36.2, 24.4, 36.8, 0.8, 1.2, 'deepslate');
      box(b, -18.4, 36.2, 0, 0.8, 48.8, 1.2, 'deepslate');
      box(b, 18.4, 36.2, 0, 0.8, 48.8, 1.2, 'deepslate');

      return b;
    },
  };

  const survival = {
    id: 'survival', name: 'Survival Outpost', mode: 'pvp', allowBuild: true, noEnclose: true, isNew: true,
    desc: 'Co-op survival arena. Build a fort, survive 10 bot waves, revive teammates.',
    skyTop: '#2b4e7a', skyBot: '#b9d8f2', fogColor: 0xb9d8f2,
    theme: { skyTop: '#2b4e7a', skyBottom: '#b9d8f2', fog: 0xb9d8f2, fogNear: 70, fogFar: 260, hemiSky: 0xe4f2ff, hemiGround: 0x4a6240, sunColor: 0xfff2d8, sunIntensity: 1.0, clouds: 12 },
    voidY: -20,
    spawns: [
      { x: 0, y: 0.02, z: 8, yaw: 0, team: 'blue' },
      { x: -6, y: 0.02, z: 8, yaw: 0, team: 'blue' },
      { x: 6, y: 0.02, z: 8, yaw: 0, team: 'blue' },
      { x: -3, y: 0.02, z: 12, yaw: 0, team: 'blue' },
      { x: 3, y: 0.02, z: 12, yaw: 0, team: 'blue' },
      { x: 0, y: 0.02, z: -30, yaw: Math.PI, team: 'red' },
      { x: -18, y: 0.02, z: -30, yaw: Math.PI, team: 'red' },
      { x: 18, y: 0.02, z: -30, yaw: Math.PI, team: 'red' },
      { x: -30, y: 0.02, z: 0, yaw: -Math.PI / 2, team: 'red' },
      { x: 30, y: 0.02, z: 0, yaw: Math.PI / 2, team: 'red' },
      { x: 0, y: 0.02, z: 30, yaw: 0, team: 'red' },
      { x: -24, y: 0.02, z: 24, yaw: -Math.PI / 4, team: 'red' },
    ],
    build() {
      const b = []; const S = 128, W = 14;
      box(b, 0, 0, 0, S, S, 1, 'grass'); wallRing(b, S, W);
      // central build pad
      box(b, 0, 0.05, 0, 24, 24, 0.05, 'stone_brick');
      // small cover
      [[-12, -12], [12, -12], [-12, 12], [12, 12]].forEach(([x, z]) => { box(b, x, 1, z, 2, 2, 1, 'cobble'); });
      [[-36, 0], [36, 0], [0, -36], [0, 36]].forEach(([x, z]) => { pillar(b, x, z, 3, 3, 3, 'log'); });
      return b;
    },
  };

  const parkour = {
    id: 'parkour', name: 'Sky Parkour Race', mode: 'parkour', allowBuild: false,
    desc: 'Speedrun or race friends across grass, ice, slime bounce pads & neo-jumps!',
    skyTop: '#2b77db', skyBot: '#c6e6fa', fogColor: 0xc6e6fa, voidY: -18,
    spawns: [
      { x: 0, y: 0.1, z: 0, yaw: 0, team: 'blue' }, { x: -1.5, y: 0.1, z: 0, yaw: 0, team: 'red' },
      { x: 1.5, y: 0.1, z: 0, yaw: 0, team: 'green' }, { x: 0, y: 0.1, z: 1.5, yaw: 0, team: 'yellow' },
    ],
    build() {
      const b = [{ x: 0, y: 0, z: 0, w: 6, d: 6, th: 1, t: 'grass' }];
      const steps = [
        [2, 0, 0, 3, 'stone_brick'], [2.5, 0, 1.5, 2, 'planks'], [2.5, 1, -1.5, 2, 'grass'],
        [2, 0, 0, 4, 'cp'], [3, 0, 0, 2, 'ice'], [3.5, 0, 0, 2, 'ice'],
        [3, 0, 0, 4, 'cp'], [3, -1, 0, 2, 'slime'], [3.5, 2, 0, 3, 'stone_brick'],
        [2, 0, 1.5, 2, 'planks'], [2.5, 0, -1.5, 2, 'planks'], [2, 1, 0, 3, 'gold'], [2.5, 0, 0, 6, 'finish'],
      ];
      let z = -3, x = 0, y = 0;
      for (const [g, dy, xo, w, t] of steps) {
        const d = (t === 'finish') ? 6 : (t === 'cp' ? 4 : 2);
        z -= g; x += xo; y += dy;
        b.push({ x, y, z: z - d / 2, w, d, th: 1, t });
        z -= d;
      }
      return b;
    },
  };

  VOX.Arenas = {
    field, courtyard, sumo, bridge, inferno, frostbite, dunes,
    citadel, foundry, skyway, colosseum, reactor, ffa, ravenhold, survival, parkour,
  };
})(window);
