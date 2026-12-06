// VOX ARENA � unified solo, race, duel, team, bot and bridge game loop.
(function (global) {
  const VOX = (global.VOX = global.VOX || {});
  const THREE = global.THREE;
  const P = VOX.Physics;
  const C = VOX.Combat;
  const LG = VOX.LevelGen;

  const PVP_ARENAS = ['field', 'courtyard', 'sumo', 'inferno', 'frostbite', 'dunes', 'citadel', 'foundry', 'skyway', 'colosseum', 'reactor', 'ffa', 'ravenhold'];
  const HOTBAR = [
    { type: 'stone_brick', label: 'Blocks', color: '#8a8f98' },
  ];
  const TEAM_COLORS = ['#35e0e8', '#ff5b5b'];
  const TICK = 1 / 60;
  const TPS = 1 / TICK;
  const WEAPON_SLOTS = [
    { id: 'sword', label: '1 Sword', color: '#4ae8f5' },
    { id: 'spear', label: '2 Spear', color: '#d8dee6' },
    { id: 'grapple', label: '3 Hook', color: '#ffd23f' },
    { id: 'bow', label: '4 Bow', color: '#8be02a' },
    { id: 'missile', label: '5 Missile', color: '#ff7a45' },
  ];
  const BLOCK_SLOT = { id: 'blocks', label: '6 Blocks', color: '#8a8f98', block: true };
  const CREATIVE_BLOCKS = [
    { type: 'stone_brick', label: 'Stone', color: '#8a8f98' },
    { type: 'sandstone', label: 'Sandstone', color: '#cfb981' },
    { type: 'planks', label: 'Planks', color: '#b98a4d' },
    { type: 'light_planks', label: 'Light Wood', color: '#d5bf93' },
    { type: 'light_log', label: 'Light Log', color: '#b79769' },
    { type: 'cobble', label: 'Cobble', color: '#7f8389' },
    { type: 'bricks', label: 'Bricks', color: '#a35b4b' },
    { type: 'quartz', label: 'Quartz', color: '#e5e1d6' },
    { type: 'wool_red', label: 'Red Wool', color: '#d13834' },
    { type: 'wool_blue', label: 'Blue Wool', color: '#3377d6' },
    { type: 'wool_lime', label: 'Lime Wool', color: '#74cb2c' },
    { type: 'gold', label: 'Gold', color: '#e8c53f' },
  ].map((b) => Object.assign({}, b, { id: 'blocks', block: true }));
  const BOT_NAMES = ['Ace', 'Nova', 'Rook', 'Juno', 'Talon', 'Vex', 'Mako', 'Iris', 'Kite', 'Echo'];
  const BOT_COLORS = ['#ff6b5b', '#ffd23f', '#b48cff', '#ff8ccb', '#35e0e8', '#8be02a', '#ff9f43', '#78e8ff', '#ff7fd1', '#b8ff6b'];
  const BOT_SKINS = ['shadow', 'cyber', 'crimson', 'emerald', 'paladin', 'steve'];
  const OFFLINE_BOTS = 10;
  const MAX_PLAYERS = 10;
  const SURVIVAL_MAX_PLAYERS = 5;
  const SURVIVAL_WAVES = 5;
  const SURVIVAL_PREP = 15;
  const SURVIVAL_BOSS_PREP = 12;
  const SURVIVAL_BOSS_WAVE_BOTS = 2;
  const SURVIVAL_BOT_BASE_HP = 8;
  const SURVIVAL_BOT_HP_STEP = 2;
  const SURVIVAL_BOT_MAX_HP = 20;
  const SURVIVAL_BOT_SIGHT = 1e6;
  const SURVIVAL_BOT_MEMORY = 8;
  const SURVIVAL_BOT_BOW_RANGE = 34;

  const SURVIVAL_REVIVE_RANGE = 2.1;
  const PLAYER_MAX_HP = 50;
  const POTION_MAX = 5;
  const POTION_HEAL = 10;
  const POTION_REFILL = 5;
  const POTION_USE_CD = 5;
  const SUPER_BOT_HP = 140;
  const SUPER_BOT_BOW_SPREAD = 0.012;
  const SUPER_BOT_POTION_AT = 0.55;
  const LOADOUT_SLOTS = WEAPON_SLOTS;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const angleTo = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmtTime = (t) => Math.max(0, t).toFixed(2) + 's';
  const clock = (t) => {
    t = Math.max(0, t);
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  };
  const ordinal = (n) => {
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  const makeCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += chars[(Math.random() * chars.length) | 0];
    return s;
  };
  const load = (key, def) => {
    try {
      const v = localStorage.getItem(key);
      return v ? Object.assign({}, def, JSON.parse(v) || {}) : def;
    } catch (e) { return def; }
  };
  const store = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} };

  const App = {
    state: 'loading',
    profile: load('voxarena.profile', { name: 'Player' + ((Math.random() * 90 + 10) | 0), skin: 'steve', color: '#35e0e8' }),
    solo: load('voxarena.solo', { difficulty: 'standard', theme: '', arena: '', survivalArena: 'survival', ffaBots: OFFLINE_BOTS, ffaTime: 300, map: '' }),
    maps: load('voxarena.maps', []),
    settings: load('voxarena.settings', { sens: 1, fov: 75, vol: 0.6, quality: 'high', xh: true, fovk: true, tp: false, invert: false, bob: true }),
    stats: load('voxarena.stats', { runs: 0, finishes: 0, bestTime: 0, kills: 0, deaths: 0, bestKills: 0 }),

    myId: 'local', room: null, netMode: 'offline', serverAvailable: false, ping: 0,
    mode: null, matchPlayers: [], myIndex: 0, scores: {}, raceResults: [], remotes: new Map(), bot: null, bots: [], me: null,
    customBlocks: null, unlimitedBuild: false, botNav: null, lastFfa: null, lastCreative: null,
    keys: {}, jumpPressed: false, sprintDouble: false, lastW: 0,
    mouseLeft: false, mouseRight: false, attackCD: 0, attackBuffer: 0, spearCharge: 0, spearChargeActive: false, useCD: 0, swing: 0, stepT: 0, boostCD: 0,
    selected: 0, thirdPerson: false, hadLock: false, pauseFrom: null, pauseStart: 0, inspectId: null,
    moveT: 0, acc: 0, hudAcc: 0, last: 0, lastStateSent: 0, lastSolo: null, currentSkin: 'steve',
    renderScale: 1, perfT: 0, perfN: 0,
    hitPause: 0, shake: 0, shakeT: 0, shakeDur: 0.18, impactFlash: 0, prevLocal: null,
    lookYaw: 0, lookPitch: 0, targetYaw: 0, targetPitch: 0, lookReady: false, lookIgnoreUntil: 0,
    slidePressed: false, grappleHeld: false, grappleCD: 0, grappleRope: null, swingWeapon: 'sword',
    scoresVisible: false, ffaTime: 300,
    playerHook: null, arrows: [], arrowSeq: 0, missiles: [], missileSeq: 0,
    potions: POTION_MAX, potionCD: 0,
    survival: null, survivalNetAcc: 0, lastSurvivalSync: 0, reviveReqAt: null, downedBodies: null,

    saveProfile() {
      store('voxarena.profile', this.profile);
      store('voxarena.solo', this.solo);
      store('voxarena.maps', this.maps || []);
      store('voxarena.settings', this.settings);
      store('voxarena.stats', this.stats);
    },

    applySettings() {
      VOX.Audio.setVolume(this.settings.vol);
      if (this.world) this.world.setQuality(this.settings.quality);
      if (this.camera) {
        this.camera.fov = this.settings.fov;
        this.camera.updateProjectionMatrix();
      }
      this.applyResolution();
      this.saveProfile();
    },

    applyResolution() {
      if (!this.renderer) return;
      const dpr = global.devicePixelRatio || 1;
      const caps = { low: 1, medium: 1.25, high: 1.5 };
      const cap = caps[this.settings.quality] || 1.25;
      const ratio = Math.max(0.85, Math.min(dpr, cap) * (this.renderScale || 1));
      this.renderer.setPixelRatio(ratio);
    },

    trackPerf(dt) {
      if (this.state !== 'playing' && this.state !== 'countdown' && this.state !== 'finished') {
        this.perfT = 0; this.perfN = 0; return;
      }
      this.perfT += dt;
      this.perfN++;
      if (this.perfT < 1.0) return;
      const avg = this.perfT / this.perfN;
      this.perfT = 0; this.perfN = 0;
      const s = this.renderScale || 1;
      if (avg > 0.026 && s > 0.85) {
        this.renderScale = Math.max(0.85, s - 0.05);
        this.applyResolution();
      } else if (avg < 0.015 && s < 1) {
        this.renderScale = Math.min(1, s + 0.05);
        this.applyResolution();
      }
    },

    init() {
      this.saveProfile();
      this.thirdPerson = !!this.settings.tp;
      this.currentSkin = this.profile.skin;
      this.net = VOX.Net;
      this.setupRenderer();
      this.bindEvents();
      this.applySettings();
      this.world.setTheme(LG.THEMES.meadow);
      this.world.setQuality(this.settings.quality);

      this.net.on('msg', (m) => this.onNet(m));
      this.net.on('peer_join', (d) => this.onPeerJoin(d));
      this.net.on('disconnect', (why) => this.onDisconnect(why));

      VOX.UI.init(this);
      this.state = 'menu';
      this.last = performance.now();
      requestAnimationFrame((t) => this.loop(t));

      const done = () => { VOX.UI.hideLoading(); VOX.UI.showMenu(); const roomCode = this.roomCodeFromLocation(); if (roomCode) setTimeout(() => { if (this.state === 'menu') this.joinRoom(roomCode); }, 350); };
      this.net.detectServer().then((ok) => { this.serverAvailable = !!ok; done(); }).catch(done);
    },

    setupRenderer() {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(global.innerWidth, global.innerHeight);
      this.renderer.autoClear = false;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      document.body.insertBefore(this.renderer.domElement, document.getElementById('hud'));

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(this.settings.fov, global.innerWidth / global.innerHeight, 0.05, 420);
      this.camera.rotation.order = 'YXZ';
      this.world = new VOX.World.WorldView(this.scene);
      this.initGrappleRope();
    },

    bindEvents() {
      global.addEventListener('resize', () => {
        this.camera.aspect = global.innerWidth / global.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(global.innerWidth, global.innerHeight);
      });
      document.addEventListener('keydown', (e) => this.onKey(e, true));
      document.addEventListener('keyup', (e) => this.onKey(e, false));
      this.renderer.domElement.addEventListener('wheel', (e) => this.onWheel(e), { passive: true });
      global.addEventListener('blur', () => {
        this.keys = {}; this.jumpPressed = false; this.mouseLeft = false; this.mouseRight = false;
        this.lookReady = false;
        this.scoresVisible = false;
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.lookReady = false;
          this.keys = {}; this.jumpPressed = false; this.mouseLeft = false; this.mouseRight = false;
          this.scoresVisible = false;
        }
      });
      document.addEventListener('mousemove', (e) => this.onMouseMove(e));
      document.addEventListener('mousedown', (e) => this.onMouseDown(e));
      document.addEventListener('mouseup', (e) => this.onMouseUp(e));
      document.addEventListener('contextmenu', (e) => e.preventDefault());
      document.addEventListener('pointerlockchange', () => this.onPointerLock());
      this.renderer.domElement.addEventListener('click', () => {
        if (this.state === 'playing' || this.state === 'countdown') this.requestLock();
      });
    },

    requestLock() {
      if (document.pointerLockElement === this.renderer.domElement) return;
      try {
        const p = this.renderer.domElement.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    },

    onPointerLock() {
      if (document.pointerLockElement === this.renderer.domElement) {
        this.hadLock = true;
        this.lookReady = false;
        this.lookIgnoreUntil = performance.now() + 110;
        if (this.me) {
          this.targetYaw = this.lookYaw = this.me.yaw;
          this.targetPitch = this.lookPitch = this.me.pitch;
        }
        return;
      }
      this.lookReady = false;
      if (this.hadLock && (this.state === 'playing' || this.state === 'countdown')) this.showPause();
    },

    updateLook(dt) {
      if (!this.me) return;
      const k = 1 - Math.exp(-Math.max(0, dt) * 46);
      this.lookYaw += angleTo(this.lookYaw, this.targetYaw) * k;
      this.lookPitch += (this.targetPitch - this.lookPitch) * k;
      this.lookPitch = clamp(this.lookPitch, -1.55, 1.55);
      if (Math.abs(angleTo(this.lookYaw, this.targetYaw)) < 0.0002) this.lookYaw = this.targetYaw;
      this.me.yaw = this.lookYaw;
      this.me.pitch = this.lookPitch;
    },

    pickInspectTarget() {
      const candidates = [];
      const add = (e) => {
        if (!e || e.id === this.myId || e.dead || e.finished) return;
        candidates.push(e);
      };
      if (this.mode === 'race') {
        this.remotes.forEach((e) => add(e));
        if (this.bot && this.bot.id !== this.myId) add(this.bot);
      } else if (this.mode === 'bot') {
        add(this.bot);
      }
      const target = candidates[0] || null;
      this.inspectId = target ? target.id : null;
      return this.inspectId;
    },

    activeSlots() {
      if (this.mode === 'bridge') return [BLOCK_SLOT];
      const weapons = this.mode === 'race' ? WEAPON_SLOTS.filter((s) => s.id !== 'missile') : WEAPON_SLOTS;
      if (this.mode === 'creative') return weapons.concat(CREATIVE_BLOCKS);
      if (this.allowBuild) return weapons.concat([BLOCK_SLOT]);
      return weapons;
    },

    isBuildSlot() {
      if (this.mode === 'bridge') return true;
      const slot = this.activeSlots()[this.selected];
      return !!(slot && slot.block);
    },

    activeBlockType() {
      if (this.mode === 'bridge') return HOTBAR[0].type;
      const slot = this.activeSlots()[this.selected];
      if (slot && slot.block) return slot.type || HOTBAR[0].type;
      return HOTBAR[0].type;
    },

    selectSlot(n) {
      const slots = this.activeSlots();
      if (!this.me || n < 0 || n >= slots.length) return;
      const slot = slots[n];
      if (n === this.selected && (slot.block || this.me.weapon === slot.id)) return;
      this.selected = n;
      if (slot.block) {
        this.cancelSpearCharge();
      } else {
        if (this.me.weapon !== slot.id) this.cancelSpearCharge();
        this.me.weapon = slot.id;
      }
      this.updateHeldSlot();
      this.buildHud(performance.now());
      VOX.UI.updateHUD(this);
    },

    onWheel(e) {
      if (this.state !== 'playing' && this.state !== 'countdown') return;
      const slots = this.activeSlots();
      if (slots.length < 2) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.selectSlot((this.selected + dir + slots.length) % slots.length);
    },

    onKey(e, down) {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const k = e.code;
      if (down) this.keys[k] = true; else this.keys[k] = false;
      if (k === 'Space') e.preventDefault();
      if (k === 'Tab' && down && (this.state === 'playing' || this.state === 'countdown') && this.isPvp()) e.preventDefault();
      if (!down) {
        if (k === 'Tab') {
          this.scoresVisible = false;
          this.buildHud(performance.now());
          VOX.UI.updateHUD(this);
        }
        if (k === 'KeyW') this.sprintDouble = false;
        if (k === 'KeyE') { this.grappleHeld = false; this.releaseGrapple(); }
        return;
      }
      if (e.repeat) return;
      if (k === 'Escape') {
        if (this.state === 'paused') this.resumeGame();
        else if (this.state === 'playing' || this.state === 'countdown') {
          if (document.pointerLockElement) document.exitPointerLock();
          else this.showPause();
        }
        return;
      }
      if (this.state === 'paused') return;
      if (this.state !== 'playing' && this.state !== 'countdown') return;

      if (k === 'Tab') {
        if (this.isPvp()) {
          this.scoresVisible = true;
          this.buildHud(performance.now());
          VOX.UI.updateHUD(this);
        }
        return;
      }
      if (k === 'Space' && this.state === 'playing') this.jumpPressed = true;
      if (k === 'KeyW') {
        const now = performance.now();
        if (now - this.lastW < 300) this.sprintDouble = true;
        this.lastW = now;
      }
      if (k === 'KeyV') {
        this.thirdPerson = !this.thirdPerson;
        this.settings.tp = this.thirdPerson;
        this.saveProfile();
      }
      if (k === 'KeyR' && this.state === 'playing') this.manualRespawn();
      if (k === 'KeyF' && this.state === 'playing') this.placeBlock();
      if (k === 'KeyG' && this.state === 'playing') this.breakBlock();
      if (k === 'KeyC' && this.state === 'playing') this.slidePressed = true;
      if (k === 'KeyE' && this.state === 'playing') {
        this.grappleHeld = true;
        this.startGrapple();
      }
      if (k === 'KeyI' && this.state === 'playing') {
        this.inspectId = this.pickInspectTarget();
      }
      if (k === 'KeyM' && this.mode === 'creative') this.saveCreativeMap();
      if (k === 'KeyQ' && this.state === 'playing') this.usePotion();
      if (k.indexOf('Digit') === 0) this.selectSlot(+k.slice(5) - 1);
    },

    onMouseMove(e) {
      if (document.pointerLockElement !== this.renderer.domElement || !this.me) return;
      if (this.state !== 'playing' && this.state !== 'countdown') return;
      const now = performance.now();
      if (!this.lookReady) {
        if (now < this.lookIgnoreUntil) return;
        this.lookReady = true;
      }
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      let dx = 0, dy = 0;
      for (let i = 0; i < events.length; i++) {
        const mx = events[i].movementX, my = events[i].movementY;
        if (Number.isFinite(mx)) dx += mx;
        if (Number.isFinite(my)) dy += my;
      }
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      if (Math.abs(dx) > 1600 || Math.abs(dy) > 1600) return;
      const s = 0.0022 * this.settings.sens;
      this.targetYaw -= clamp(dx, -140, 140) * s;
      const pitchDelta = (this.settings.invert ? dy : -dy);
      this.targetPitch = clamp(this.targetPitch + clamp(pitchDelta, -140, 140) * s, -1.55, 1.55);
    },

    onMouseDown(e) {
      if (this.state !== 'playing' && this.state !== 'countdown') return;
      if (document.pointerLockElement !== this.renderer.domElement) { this.requestLock(); return; }
      if (this.state !== 'playing' || !this.me || this.me.dead || this.me.finished) return;
      if (e.button === 0) {
        this.mouseLeft = true;
        if (this.isBuildSlot()) {
          this.breakBlock();
        } else {
          if (this.spearChargeActive) this.cancelSpearCharge();
          if (this.me.weapon === 'grapple') this.startGrapple();
          else if (this.me.weapon === 'bow') this.requestAttack();
          else if (this.canFight()) this.requestAttack();
        }
      } else if (e.button === 2) {
        this.mouseRight = true;
        if (this.isBuildSlot()) this.placeBlock();
        else if (this.me.weapon === 'spear' && this.canFight()) this.startSpearCharge();
      }
    },

    onMouseUp(e) {
      if (e.button === 0) this.mouseLeft = false;
      if (e.button === 2) {
        this.mouseRight = false;
        if (this.spearChargeActive) this.releaseSpearCharge();
      }
    },

    loop(now) {
      requestAnimationFrame((t) => this.loop(t));
      const dt = Math.min(0.1, Math.max(0.0001, (now - this.last) / 1000));
      this.last = now;
      this.ping = this.net.isConnected() ? (this.net.pingMs || 0) : 0;
      if (this.state === 'playing' || this.state === 'countdown') this.updateLook(dt);

      if (this.state === 'countdown') this.updateCountdown(now);
      if (this.state === 'playing' && this.mode === 'ffa' && (!this.multiplayer || this.isHost())) this.checkFfaTimer(now);
      if (this.state === 'playing') {
        this.acc += dt;
        let steps = 0;
        while (this.acc >= TICK && steps < 5) {
          this.acc -= TICK;
          steps++;
          this.fixedStep(TICK);
        }
        this.tickSurvivalNet(dt);
        this.sendState(now);
      }
      if (this.me && (this.state === 'playing' || this.state === 'finished')) this.updateRespawn(now);

      this.syncRigs(dt, now);
      this.render(dt, now);

      if (this.me && (this.state === 'playing' || this.state === 'countdown' || this.state === 'finished')) {
        this.hudAcc += dt;
        if (this.hudAcc >= 0.08) {
          this.hudAcc = 0;
          this.buildHud(now);
          VOX.UI.updateHUD(this);
        }
      }
      this.trackPerf(dt);
    },

    fixedStep(dt) {
      if (!this.me) return;
      this.moveT += dt;
      this.updateMovers();
      this.tickPotions(dt);
      if (this.isSurvival()) this.tickSurvival(dt);
      const st = this.me.st;
      const bx = st.x, by = st.y, bz = st.z;
      if (this.hitPause > 0) {
        this.hitPause = Math.max(0, this.hitPause - dt);
        this.prevLocal = { x: st.x, y: st.y, z: st.z };
        return;
      }
      if (this.spearChargeActive && (this.me.dead || this.me.finished)) this.cancelSpearCharge();
      if (!this.me.dead && !this.me.finished) {
        if (this.me.hookPull) this.updateHookPull();
        this.tickLocal(dt);
      }
      if (this.playerHook) this.tickPlayerHook();
      this.tickArrows();
      this.tickMissiles(dt);
      this.tickCracks(dt);
      if (!this.multiplayer || this.isHost()) {
        for (let i = 0; i < this.bots.length; i++) {
          const bot = this.bots[i];
          if (bot.dead) continue;
          if (this.isSurvival() || bot.superBot) this.tickBot(bot, dt);
          else this.tickSimpleBot(bot, dt);
        }
      }
      for (const entry of this.remotes.values()) {
        if (!entry.bot) C.tickStatus(entry);
        if (entry.hookPull) this.updateBotHookPull(entry);
      }
      const mdx = st.x - bx, mdy = st.y - by, mdz = st.z - bz;
      this.prevLocal = (mdx * mdx + mdy * mdy + mdz * mdz > 6.25)
        ? { x: st.x, y: st.y, z: st.z }
        : { x: bx, y: by, z: bz };
      if (this.attackCD > 0) this.attackCD--;
      if (this.useCD > 0) this.useCD--;
      if (this.boostCD > 0) this.boostCD--;
      if (this.grappleCD > 0) this.grappleCD--;
      if (this.attackBuffer > 0) {
        this.attackBuffer--;
        if (this.attackCD <= 0) {
          this.attackBuffer = 0;
          this.tryAttack();
        }
      }
      if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 5);
    },

    localRenderPos() {
      const st = this.me && this.me.st;
      if (!st) return { x: 0, y: 0, z: 0 };
      const p = this.prevLocal;
      if (!p) return { x: st.x, y: st.y, z: st.z };
      const a = this.state === 'playing' ? clamp(this.acc / TICK, 0, 1) : 1;
      return {
        x: p.x + (st.x - p.x) * a,
        y: p.y + (st.y - p.y) * a,
        z: p.z + (st.z - p.z) * a,
      };
    },

    updateMovers() {
      if (!this.movers || !this.movers.length) return;
      for (let i = 0; i < this.movers.length; i++) {
        const m = this.movers[i], mv = m.mover;
        if (!mv) continue;
        const ox = m.x, oy = m.y, oz = m.z;
        const s = Math.sin(this.moveT * mv.speed + mv.phase);
        m.x = mv.bx + (mv.axis === 'x' ? s * mv.amp : 0);
        m.y = mv.by + (mv.axis === 'y' ? s * mv.amp : 0);
        m.z = mv.bz + (mv.axis === 'z' ? s * mv.amp : 0);
        m._dx = m.x - ox; m._dy = m.y - oy; m._dz = m.z - oz;
      }
    },

    tickLocal(dt) {
      const me = this.me, st = me.st;
      if (this.spearChargeActive) {
        if (!this.mouseRight || me.weapon !== 'spear' || !this.canFight() || this.attackCD > 0) {
          this.cancelSpearCharge();
        } else {
          this.spearCharge = Math.min(C.weapon('spear').chargeMax, this.spearCharge + 1);
        }
      }
      const block = this.isPvp() && !this.isBuildSlot() && this.mouseRight && me.weapon !== 'spear';
      me.block = block;
      const inp = {
        f: !!this.keys.KeyW, b: !!this.keys.KeyS, l: !!this.keys.KeyA, r: !!this.keys.KeyD,
        jumpPressed: this.jumpPressed, jump: !!this.keys.Space,
        slide: !!this.keys.KeyC, slidePressed: this.slidePressed,
        sneak: !!this.keys.ShiftLeft || !!this.keys.ShiftRight,
        sprintKey: !!(this.keys.ControlLeft || this.keys.ControlRight || this.sprintDouble),
        yaw: me.yaw, slow: block ? 0.62 : 1,
      };
      this.jumpPressed = false;
      this.slidePressed = false;
      if (st.stun > 0) {
        inp.f = inp.b = inp.l = inp.r = false;
        inp.jumpPressed = inp.jump = inp.slide = inp.slidePressed = false;
        inp.sprintKey = false;
        me.block = false;
      }

      const ev = P.tick(st, inp, this.pworld, this.voidY);
      C.tickStatus(me);
      if (st.ground && st.y > (this.voidY || -20) + 1) {
        me.lastSafe = { x: st.x, y: st.y, z: st.z };
      }

      if (st.on && st.on.mover) {
        st.x += st.on._dx || 0; st.y += st.on._dy || 0; st.z += st.on._dz || 0;
      }
      if (ev.jumped) VOX.Audio.play(ev.airJumped ? 'doubleJump' : 'jump');
      if (ev.slid) {
        VOX.Audio.play('slide');
        this.world.spark(st.x, st.y + 0.1, st.z, 0xc9d8e8, 7, 2.2);
      }
      if (ev.bounced) {
        VOX.Audio.play('bounce');
        this.world.spark(st.x, st.y + 0.2, st.z, 0x7cf05a, 8, 4);
      }
      if (ev.landed && ev.landSpeed < -0.08) {
        if (ev.landSpeed < -0.16) {
          VOX.Audio.play('land');
          this.world.spark(st.x, st.y + 0.1, st.z, 0xd9c6a0, 6, 2.4);
        }
      }

      const speed = Math.hypot(st.vx, st.vz) * TPS;
      if (st.ground && speed > 1.2) {
        this.stepT -= dt;
        if (this.stepT <= 0) { this.stepT = st.sprint ? 0.2 : 0.3; VOX.Audio.play('step'); }
      } else this.stepT = 0;

      if (st.on && st.on.t === 'speed') {
        const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
        st.boostT = 45;
        st.vx = clamp(st.vx + fx * 0.017, -0.46, 0.46);
        st.vz = clamp(st.vz + fz * 0.017, -0.46, 0.46);
        if (this.boostCD <= 0) {
          this.boostCD = 72;
          VOX.Audio.play('boost');
          this.world.spark(st.x, st.y + 0.1, st.z, 0x35e0e8, 6, 3);
        }
      }

      this.checkHazards();
      if (this.mode === 'solo' || this.mode === 'race') {
        this.checkCheckpoints();
        this.checkFinish();
        if (ev.fell) this.raceFall(false);
      } else if (this.mode === 'bridge') {
        if (ev.fell) this.bridgeFall();
      } else if (this.isPvp()) {
        if (ev.fell) this.pvpDeath('void', me.lastAttacker);
      }
    },

    updateRespawn(now) {
      const me = this.me;
      if (!me) return;
      if (me.dead && !me.downed && now >= me.deadUntil) {
        me.dead = false;
        me.hp = this.maxHpOf(me);
        me.invuln = 60;
        me.lastHit = 0;
        me.lastAttacker = null;
        this.placeAtSpawn();
        if (this.localRig) this.localRig.root.visible = this.thirdPerson;
        VOX.Audio.play('respawn');
      }
      for (let i = 0; i < this.bots.length; i++) {
        const bot = this.bots[i];
        if (bot.dead && now >= bot.deadUntil && this.state === 'playing' && this.mode !== 'survival') this.respawnBot(bot);
      }
    },

    checkCheckpoints() {
      const me = this.me;
      if (!this.level || !this.level.checkpoints || me.finished) return;
      const st = me.st;
      for (let i = 0; i < this.level.checkpoints.length; i++) {
        const b = this.level.checkpoints[i];
        if (b.cpIndex !== me.cp) continue;
        if (Math.abs(st.x - b.x) < b.w / 2 + 0.55 &&
            Math.abs(st.z - b.z) < b.d / 2 + 0.55 &&
            st.y > b.y - 1.2 && st.y < b.y + 2.2) {
          me.cp++;
          this.spawnPoint = { x: b.x, y: b.y + 0.02, z: b.z, yaw: 0 };
          me.hp = C.MAX_HP;
          VOX.Audio.play('cp');
          this.world.spark(b.x, b.y + 0.4, b.z, 0x35e0e8, 14, 3.5);
          VOX.UI.toast('Checkpoint ' + me.cp + ' / ' + this.cpTotal, '#35e0e8');
          break;
        }
      }
    },

    checkFinish() {
      const me = this.me;
      if (me.finished || !this.level || !this.level.finishBox) return;
      const b = this.level.finishBox, st = me.st;
      if (Math.abs(st.x - b.x) < b.w / 2 + 0.4 &&
          Math.abs(st.z - b.z) < b.d / 2 + 0.4 &&
          st.y > b.y - 1.4 && st.y < b.y + 2.4) {
        const t = (performance.now() - this.matchStart) / 1000;
        me.finished = true;
        me.finishTime = t;
        me.hp = C.MAX_HP;
        this.onLocalFinish(t);
      }
    },

    checkHazards() {
      if (!this.hazards || !this.hazards.length) return;
      const st = this.me.st;
      for (let i = 0; i < this.hazards.length; i++) {
        const b = this.hazards[i], th = b.th || 1;
        if (st.x + 0.3 > b.x - b.w / 2 && st.x - 0.3 < b.x + b.w / 2 &&
            st.y + 1.7 > b.y - th && st.y < b.y &&
            st.z + 0.3 > b.z - b.d / 2 && st.z - 0.3 < b.z + b.d / 2) {
          this.world.spark(st.x, st.y + 0.4, st.z, 0xff7a30, 18, 4);
          if (this.isPvp()) this.pvpDeath('void', null);
          else if (this.mode === 'bridge') this.bridgeFall();
          else this.raceFall(true);
          break;
        }
      }
    },

    raceFall(hazard) {
      const me = this.me;
      if (!me || me.finished) return;
      this.cancelSpearCharge();
      me.falls = (me.falls || 0) + 1;
      VOX.Audio.play(hazard ? 'hurt' : 'fall');
      this.world.spark(me.st.x, me.st.y + 0.4, me.st.z, hazard ? 0xff7a30 : 0x9fd8ff, 10, 3);
      this.placeAtSpawn();
      VOX.Audio.play('respawn');
      const where = me.cp > 0 ? ' checkpoint ' + me.cp + '/' + this.cpTotal : ' the start';
      VOX.UI.toast((hazard ? 'Burned! Back to' : 'Fell! Back to') + where, '#ff7a45');
    },

    bridgeFall() {
      this.cancelSpearCharge();
      VOX.Audio.play('fall');
      this.placeAtSpawn();
      VOX.UI.toast('Back to the bridge', '#8be02a');
    },

    isPvp() { return this.mode === 'duel' || this.mode === 'team' || this.mode === 'bot' || this.mode === 'ffa' || this.mode === 'creative' || this.mode === 'survival'; },

    isRace() { return this.mode === 'race'; },

    isSurvival() { return this.mode === 'survival'; },

    isCoop() { return this.mode === 'survival'; },

    canFight() { return this.isPvp() || this.isRace(); },

    isEnemy(p) {
      if (!this.me || !p) return false;
      if (p.id === this.me.id) return false;
      if (this.mode === 'team') return (p.team & 1) !== (this.me.team & 1);
      if (this.mode === 'survival') return !!p.bot;
      return true;
    },

    maxHpOf(p) {
      if (this.mode === 'survival' && p && !p.bot) return PLAYER_MAX_HP;
      return C.MAX_HP;
    },

    impactFrames(crit, allowPause) {
      const survival = this.mode === 'survival';
      const power = crit ? 1.45 : 1;
      this.shake = Math.max(this.shake || 0, (survival ? 0.055 : 0.17) * power);
      this.shakeT = Math.max(this.shakeT || 0, survival ? 0.08 : this.shakeDur);
      this.impactFlash = Math.max(this.impactFlash || 0, crit ? 0.12 : 0.075);
      if (allowPause && !this.multiplayer && !survival) {
        this.hitPause = Math.max(this.hitPause || 0, crit ? 0.05 : 0.04);
      }
    },

    requestAttack() {
      const me = this.me;
      if (!me || me.dead || me.finished || me.st.stun > 0 || this.state !== 'playing' || !this.canFight() || this.isBuildSlot()) return;
      if (this.attackCD > 0) {
        this.attackBuffer = 10;
        return;
      }
      this.tryAttack();
    },

    tryAttack() {
      const me = this.me;
      if (!me || me.dead || me.finished || me.st.stun > 0 || this.attackCD > 0 || this.isBuildSlot()) return;
      const w = C.weapon(me.weapon);
      if (w.id === 'bow') {
        this.fireBow();
        return;
      }
      if (w.id === 'missile') {
        this.fireMissile();
        return;
      }
      this.attackCD = w.cooldown;
      this.attackBuffer = 0;
      this.swing = 1;
      VOX.Audio.play(w.id === 'spear' ? 'spear' : 'swing');
      if (w.id === 'spear') {
        const target = this.pickSpearTarget(w);
        if (target) this.spearDash(target, w);
      }
      const eye = C.eye(me.st, !!this.keys.ShiftLeft);
      const dir = C.dirFrom(me.yaw, me.pitch);
      const hits = [];
      for (const entry of this.remotes.values()) {
        if (entry.dead || !this.isEnemy(entry)) continue;
        const t = C.hitTest(eye, dir, entry.st, w.reach, w.cone);
        if (t >= 0) hits.push({ entry, t });
      }
      hits.sort((a, b) => a.t - b.t);
      for (let i = 0; i < Math.min(w.maxHits, hits.length); i++) this.hitTarget(hits[i].entry, w);
      this.interceptMissiles(eye, dir, w.reach, w.cone, this.myId);
      me.st.vx -= Math.sin(me.yaw) * 0.012;
      me.st.vz -= Math.cos(me.yaw) * 0.012;
    },

    pickSpearTarget(w, range, cone) {
      const me = this.me;
      const eye = C.eye(me.st, !!this.keys.ShiftLeft);
      const dir = C.dirFrom(me.yaw, me.pitch);
      let best = null;
      const maxRange = range || w.dashRange || w.reach;
      const maxCone = cone === undefined ? Math.max(w.cone, 0.82) : cone;
      for (const entry of this.remotes.values()) {
        if (entry.dead || !this.isEnemy(entry)) continue;
        const t = C.hitTest(eye, dir, entry.st, maxRange, maxCone);
        if (t < 0 || this.lineBlocked(eye, dir, t - 0.3)) continue;
        if (!best || t < best.t) best = { entry: entry, t: t };
      }
      return best ? best.entry : null;
    },

    startSpearCharge() {
      const me = this.me;
      if (!me || me.dead || me.finished || me.st.stun > 0 || this.state !== 'playing') return;
      if (!this.canFight() || this.isBuildSlot() || me.weapon !== 'spear' || this.attackCD > 0) return;
      if (this.spearChargeActive) return;
      this.spearChargeActive = true;
      this.spearCharge = 0;
      VOX.Audio.play('spearCharge');
    },

    cancelSpearCharge() {
      this.spearChargeActive = false;
      this.spearCharge = 0;
    },

    releaseSpearCharge() {
      if (!this.spearChargeActive) return;
      const me = this.me;
      const w = C.weapon('spear');
      const charge = this.spearCharge;
      this.spearChargeActive = false;
      this.spearCharge = 0;
      if (!me || me.dead || me.finished || this.state !== 'playing' || !this.canFight() || me.weapon !== 'spear') return;
      if (charge < w.chargeMin) {
        VOX.Audio.play('miss');
        return;
      }
      const target = this.pickSpearTarget(w, w.chargeRange, 0.74);
      if (!target) {
        VOX.Audio.play('miss');
        return;
      }
      const ratio = clamp((charge - w.chargeMin) / Math.max(1, w.chargeMax - w.chargeMin), 0, 1);
      const hitW = {
        id: 'spear', reach: w.reach,         damage: Math.round(w.damage + (w.chargeDamage - w.damage) * ratio),
        kb: w.kb + (w.chargeKb - w.kb) * ratio, block: w.block,
        stun: Math.round((w.stun || 18) + ((w.chargeStun || 42) - (w.stun || 18)) * ratio),
      };
      this.attackCD = w.chargeCooldown;
      this.attackBuffer = 0;
      this.swing = 1;
      VOX.Audio.play('spearDash');
      this.spearChargeDash(target, hitW, ratio);
    },

    spearChargeDash(target, hitW, ratio) {
      const me = this.me, st = me.st;
      const dx = target.st.x - st.x, dz = target.st.z - st.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.001) return;
      const ux = dx / dist, uz = dz / dist;
      const stop = 1.35;
      const step = 0.18;
      const maxSteps = Math.min(70, Math.ceil(Math.max(0, dist - stop) / step));
      let x = st.x, z = st.z, moved = false;
      for (let i = 0; i < maxSteps; i++) {
        const nx = x + ux * step, nz = z + uz * step;
        if (P.boxHit(this.pworld, nx, st.y, nz)) break;
        x = nx;
        z = nz;
        moved = true;
        if (Math.hypot(target.st.x - x, target.st.z - z) <= stop) break;
      }
      if (moved) {
        st.x = x;
        st.z = z;
        st.vx += ux * (0.06 + ratio * 0.05);
        st.vz += uz * (0.06 + ratio * 0.05);
        st.vy = Math.max(st.vy, 0.018);
        this.world.spark(x, st.y + 0.8, z, 0xd8dee6, 10, 3.2);
      }
      const remain = Math.hypot(target.st.x - st.x, target.st.z - st.z);
      if (remain > Math.min(hitW.reach, 3.8)) return;
      const yaw = Math.atan2(-(target.st.x - st.x), -(target.st.z - st.z));
      this.hitTarget(target, hitW, yaw);
    },

    spearDash(target) {
      const me = this.me, st = me.st;
      const dx = target.st.x - st.x, dz = target.st.z - st.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 1.55) return;
      const ux = dx / dist, uz = dz / dist;
      const stop = 1.45;
      const step = 0.16;
      const maxSteps = Math.min(36, Math.ceil((dist - stop) / step));
      let x = st.x, z = st.z, moved = false;
      for (let i = 0; i < maxSteps; i++) {
        const nx = x + ux * step, nz = z + uz * step;
        if (P.boxHit(this.pworld, nx, st.y, nz)) break;
        x = nx;
        z = nz;
        moved = true;
        if (Math.hypot(target.st.x - x, target.st.z - z) <= stop) break;
      }
      if (!moved) return;
      st.x = x;
      st.z = z;
      st.vx += ux * 0.055;
      st.vz += uz * 0.055;
      st.vy = Math.max(st.vy, 0.015);
      this.world.spark(x, st.y + 0.8, z, 0xd8dee6, 8, 2.8);
    },

    lineBlocked(origin, dir, maxDist) {
      if (maxDist <= 0) return false;
      const hit = P.raycastWorld(this.pworld, origin, dir, maxDist, { includeWalls: true });
      return !!(hit && hit.t < maxDist - 0.25);
    },

    hitTarget(target, weapon, yawOverride) {
      const me = this.me;
      const w = weapon || C.weapon(me.weapon);
      const yaw = yawOverride === undefined ? me.yaw : yawOverride;
      const crit = C.crit(me.st);
      const dmg = P.dmgOf(w.damage, crit);
      let kb = w.kb;
      if (me.st.sprint && me.st.kb) { kb *= 1.9; me.st.kb = false; }
      if (crit) kb *= 1.15;
      this.world.spark(target.st.x, target.st.y + 1.1, target.st.z, crit ? 0xffd23f : 0xff5c5c, crit ? 12 : 7, 3);
      target.hitFlash = 12;
      target.swing = 0.7;
      this.impactFrames(crit, true);
      VOX.Audio.play('impact');

      if (target.ghost || (target.bot && this.multiplayer && !this.isHost())) {
        this.net.send({
          type: 'survival_hit', botId: target.id, dmg: dmg, crit: crit,
          weapon: w.id, stun: w.id === 'spear' ? (w.stun || 18) : 0,
          by: this.myId, id: this.myId,
        });
        VOX.Audio.play(crit ? 'crit' : 'hit');
        return;
      }

      if (this.isRace()) {
        const kx = Math.sin(yaw) * kb, kz = Math.cos(yaw) * kb;
        target.st.vx -= kx;
        target.st.vz -= kz;
        target.st.vy = 0.11;
        target.lastAttacker = me.id;
        if (this.multiplayer) {
          this.net.send({ type: 'bump', victim: target.id, by: this.myId, kb: kb, yaw: yaw });
        }
        VOX.Audio.play(crit ? 'crit' : 'hit');
        return;
      }

      if (this.multiplayer && !target.bot) {
        this.net.send({
          type: 'hit', victim: target.id, dmg: dmg, crit: crit, kb: kb, yaw: yaw,
          by: this.myId, weapon: w.id, stun: w.id === 'spear' ? (w.stun || 18) : 0,
        });
        VOX.Audio.play(crit ? 'crit' : 'hit');
        return;
      }
        const applied = C.applyDamage(target, dmg);
        if (applied > 0) {
          const st = target.st;
          if (w.id === 'spear') C.stun(target, w.stun || 18);
          const kbMult = this.isSurvival() ? 0.35 : 1;
          st.vx -= Math.sin(yaw) * kb * kbMult;
          st.vz -= Math.cos(yaw) * kb * kbMult;
          st.vy = 0.135 * kbMult;
          target.lastAttacker = me.id;
          target.lastWeapon = w.id;
          target.lastHitAt = performance.now();
          VOX.Audio.play(crit ? 'crit' : 'hit');
          if (target.hp <= 0) this.onBotDeath(target, this.myId);
        } else VOX.Audio.play('hit');
    },

    receiveHit(msg) {
      const me = this.me;
      if (!me || me.dead || me.finished || this.state !== 'playing') return;
      const w = C.weapon(msg.weapon);
      let dmg = msg.dmg || w.damage || C.BASE_DAMAGE;
      if (me.block) dmg = Math.max(1, Math.round(dmg * (C.weapon(me.weapon).block || C.SWORD_BLOCK_MULT)));
      const applied = C.applyDamage(me, dmg);
      if (applied <= 0) return;
      if (msg.stun > 0) C.stun(me, +msg.stun || 0);
      me.lastAttacker = msg.by || null;
      const kbMult = this.isSurvival() ? 0.35 : 1;
      const kb = (msg.kb || w.kb || 0.135) * kbMult;
      me.st.vx -= Math.sin(msg.yaw || 0) * kb;
      me.st.vz -= Math.cos(msg.yaw || 0) * kb;
      me.st.vy = (msg.vy || 0.135) * kbMult;
      me.hitFlash = 12;
      this.impactFrames(!!msg.crit, false);
      if (me.block) VOX.Audio.play('block');
      else VOX.Audio.play(msg.crit ? 'crit' : 'hurt');
      VOX.Audio.play('impact');
      this.world.spark(me.st.x, me.st.y + 1.2, me.st.z, 0xff5c5c, 8, 3);
      if (me.hp <= 0) this.pvpDeath('kill', msg.by);
    },

    receiveBump(msg) {
      const me = this.me;
      if (!me || me.dead || me.finished || !this.isRace() || this.state !== 'playing') return;
      const kb = msg.kb || 0.1;
      me.st.vx -= Math.sin(msg.yaw || 0) * kb;
      me.st.vz -= Math.cos(msg.yaw || 0) * kb;
      me.st.vy = msg.vy || 0.11;
      me.hitFlash = 12;
      me.lastAttacker = msg.by || null;
      this.impactFrames(false, false);
      VOX.Audio.play('hit');
      this.world.spark(me.st.x, me.st.y + 1.2, me.st.z, 0xffd23f, 7, 3);
    },

    fireBow() {
      const me = this.me;
      if (!me || me.dead || me.finished || me.st.stun > 0 || this.state !== 'playing') return;
      const w = C.weapon('bow');
      this.attackCD = w.cooldown;
      this.attackBuffer = 0;
      this.swing = 1;
      VOX.Audio.play('bow');
      const eye = C.eye(me.st, !!this.keys.ShiftLeft);
      const dir = C.dirFrom(me.yaw, me.pitch);
      const a = {
        aid: this.myId + ':' + (++this.arrowSeq),
        x: eye.x + dir.x * 0.55,
        y: eye.y + dir.y * 0.55,
        z: eye.z + dir.z * 0.55,
        vx: dir.x * w.speed,
        vy: dir.y * w.speed,
        vz: dir.z * w.speed,
        ttl: w.ttl,
        owner: this.myId,
        remote: false,
        mesh: null,
      };
      this.spawnArrow(a);
      this.arrows.push(a);
      if (this.multiplayer) {
        this.net.send({
          type: 'arrow', aid: a.aid, owner: this.myId,
          x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, ttl: a.ttl,
        });
      }
    },

    spawnArrow(a) {
      const mesh = VOX.Player.makeArrow();
      mesh.scale.setScalar(1.08);
      mesh.rotation.order = 'YXZ';
      this.scene.add(mesh);
      a.mesh = mesh;
      this.syncArrowMesh(a);
    },

    syncArrowMesh(a) {
      if (!a.mesh) return;
      a.mesh.position.set(a.x, a.y, a.z);
      const speed = Math.hypot(a.vx, a.vy, a.vz);
      if (speed > 1e-5) {
        a.mesh.rotation.y = Math.atan2(-a.vx, -a.vz);
        a.mesh.rotation.x = Math.asin(clamp(a.vy / speed, -1, 1));
      }
    },

    entById(id) {
      if (this.me && this.me.id === id) return this.me;
      return this.remotes ? this.remotes.get(id) || null : null;
    },

    isEnemyOf(owner, other) {
      if (!owner || !other || owner.id === other.id) return false;
      if (this.mode === 'team') return (owner.team & 1) !== (other.team & 1);
      if (this.mode === 'survival') {
        const ownerBot = !!owner.bot;
        const otherBot = !!other.bot;
        return ownerBot !== otherBot;
      }
      return true;
    },

    pointInSolid(x, y, z) {
      const blocks = this.pworld || [];
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const th = b.th === undefined ? 1 : b.th;
        if (x > b.x - b.w / 2 && x < b.x + b.w / 2 &&
            y > b.y - th && y < b.y &&
            z > b.z - b.d / 2 && z < b.z + b.d / 2) return true;
      }
      return false;
    },

    tickArrows() {
      if (!this.arrows || !this.arrows.length) return;
      const w = C.weapon('bow');
      for (let i = this.arrows.length - 1; i >= 0; i--) {
        const a = this.arrows[i];
        if (--a.ttl <= 0) {
          this.finishArrow(a, true);
          continue;
        }
        const speed = Math.hypot(a.vx, a.vy, a.vz);
        if (speed < 0.01) {
          this.finishArrow(a, true);
          continue;
        }
        if (this.pointInSolid(a.x, a.y, a.z)) {
          this.world.spark(a.x, a.y, a.z, 0xe9eff7, 5, 1.8);
          this.finishArrow(a, true);
          continue;
        }
        const dir = { x: a.vx / speed, y: a.vy / speed, z: a.vz / speed };
        const travel = Math.max(0.1, speed * 1.05);
        if (!a.remote) {
          const im = this.missileHitAlong({ x: a.x, y: a.y, z: a.z }, dir, travel, a.owner);
          if (im) {
            a.x += dir.x * im.t;
            a.y += dir.y * im.t;
            a.z += dir.z * im.t;
            this.syncArrowMesh(a);
            this.interceptMissile(im.m, a.owner);
            this.finishArrow(a, true);
            continue;
          }
        }
        const worldHit = P.raycastWorld(this.pworld, { x: a.x, y: a.y, z: a.z }, dir, travel, { includeWalls: true });
        const blockT = (worldHit && worldHit.t <= travel) ? worldHit.t : Infinity;
        let hitT = blockT;
        let target = null;
        if (!a.remote) {
          const owner = this.entById(a.owner);
          const candidates = [];
          if (this.me && !this.me.dead && !this.me.finished) candidates.push(this.me);
          for (const entry of this.remotes.values()) candidates.push(entry);
          for (let j = 0; j < candidates.length; j++) {
            const entry = candidates[j];
            if (entry.dead || !this.isEnemyOf(owner, entry)) continue;
            const t = C.hitTest({ x: a.x, y: a.y, z: a.z }, dir, entry.st, travel, w.cone);
            if (t >= 0 && t < hitT) {
              hitT = t;
              target = entry;
            }
          }
        }
        if (target && hitT < blockT) {
          a.x += dir.x * hitT;
          a.y += dir.y * hitT;
          a.z += dir.z * hitT;
          this.syncArrowMesh(a);
          this.arrowHit(target, a, w);
          this.finishArrow(a, true);
          continue;
        }
        if (blockT < Infinity) {
          a.x += dir.x * blockT;
          a.y += dir.y * blockT;
          a.z += dir.z * blockT;
          this.world.spark(a.x, a.y, a.z, 0xe9eff7, 5, 1.8);
          this.finishArrow(a, true);
          continue;
        }
        a.x += a.vx;
        a.y += a.vy;
        a.z += a.vz;
        a.vy -= w.gravity;
        this.syncArrowMesh(a);
      }
    },

    arrowHit(target, a, w) {
      const byId = a.owner || this.myId;
      const yaw = Math.atan2(-a.vx, -a.vz);
      this.world.spark(target.st.x, target.st.y + 1.1, target.st.z, 0xffd23f, 7, 2.8);
      target.hitFlash = 10;
      if (target === this.me || byId === this.myId) this.impactFrames(false, true);
      VOX.Audio.play('arrow');
      if (this.isRace()) {
        const kb = w.kb;
        target.st.vx -= Math.sin(yaw) * kb;
        target.st.vz -= Math.cos(yaw) * kb;
        target.st.vy = w.kbVy || 0.1;
        if (this.multiplayer) {
          this.net.send({ type: 'bump', victim: target.id, by: byId, kb: kb, vy: w.kbVy || 0.1, yaw: yaw });
        }
        VOX.Audio.play('hit');
        return;
      }
      if (target.ghost || (target.bot && this.multiplayer && !this.isHost())) {
        let gdmg = w.damage;
        if (a && a.dmgMult) gdmg = Math.max(1, Math.round(gdmg * a.dmgMult));
        this.net.send({
          type: 'survival_hit', botId: target.id, dmg: gdmg, crit: false,
          weapon: 'bow', by: this.myId, id: this.myId,
        });
        VOX.Audio.play('hit');
        return;
      }
      let sendDmg = w.damage;
      if (a && a.dmgMult) sendDmg = Math.max(1, Math.round(sendDmg * a.dmgMult));
      if (this.multiplayer && target !== this.me && !target.bot && byId !== this.myId) {
        this.net.send({
          type: 'hit', victim: target.id, dmg: sendDmg, crit: false,
          kb: w.kb, vy: w.kbVy || 0.135, yaw: yaw, by: byId, weapon: 'bow',
        });
        VOX.Audio.play('hit');
        return;
      }
      if (this.multiplayer && byId === this.myId && !target.bot) {
        this.net.send({
          type: 'hit', victim: target.id, dmg: sendDmg, crit: false,
          kb: w.kb, vy: w.kbVy || 0.135, yaw: yaw, by: byId, weapon: 'bow',
        });
        VOX.Audio.play('hit');
        return;
      }
      let dmg = w.damage;
      if (a && a.dmgMult) dmg = Math.max(1, Math.round(dmg * a.dmgMult));
      if (target.block) dmg = Math.max(1, Math.round(dmg * (w.block || C.SWORD_BLOCK_MULT)));
      const applied = C.applyDamage(target, dmg);
      if (applied > 0) {
        const kbMult = this.isSurvival() ? 0.35 : 1;
        target.st.vx -= Math.sin(yaw) * w.kb * kbMult;
        target.st.vz -= Math.cos(yaw) * w.kb * kbMult;
        target.st.vy = (w.kbVy || 0.11) * kbMult;
        target.lastAttacker = byId;
        target.lastWeapon = 'bow';
        target.lastHitAt = performance.now();
        this.noteBotAlert(target, byId, this.entById(byId), true);
        VOX.Audio.play('hit');
        if (target.hp <= 0) {
          if (target === this.me) this.pvpDeath('kill', byId);
          else this.onBotDeath(target, byId);
        }
      } else VOX.Audio.play('hit');
    },

    finishArrow(a, notify) {
      if (a.mesh) {
        this.scene.remove(a.mesh);
        a.mesh.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material.dispose) o.material.dispose();
        });
        a.mesh = null;
      }
      const i = this.arrows.indexOf(a);
      if (i >= 0) this.arrows.splice(i, 1);
      if (notify && this.multiplayer && !a.remote) {
        this.net.send({ type: 'arrow_end', aid: a.aid, owner: this.myId });
      }
    },

    fireMissile() {
      const me = this.me;
      if (!me || me.dead || me.finished || me.st.stun > 0 || this.state !== 'playing') return;
      const w = C.weapon('missile');
      const target = this.pickMissileTarget(w);
      this.attackCD = w.cooldown;
      this.attackBuffer = 0;
      this.swing = 1;
      this.launchMissile(me, target, { player: true });
      VOX.Audio.play('missile');
    },

    pickMissileTarget(w) {
      const me = this.me;
      const eye = C.eye(me.st, !!this.keys.ShiftLeft);
      const dir = C.dirFrom(me.yaw, me.pitch);
      let best = null, bestT = Infinity;
      for (const entry of this.remotes.values()) {
        if (entry.dead || entry.finished || !this.isEnemy(entry)) continue;
        const t = C.hitTest(eye, dir, entry.st, w.reach, w.cone);
        if (t < 0 || t >= bestT) continue;
        if (this.lineBlocked(eye, dir, Math.max(0, t - 0.35))) continue;
        best = entry;
        bestT = t;
      }
      return best;
    },

    launchMissile(owner, target, opts) {
      if (!owner || !owner.st || owner.dead) return null;
      const w = C.weapon('missile');
      const o = opts || {};
      const eye = C.eye(owner.st, false);
      const dir = C.dirFrom(owner.yaw || 0, owner.pitch || 0);
      const locked = o.locked === undefined ? Math.random() < w.lockChance : !!o.locked;
      const bias = o.bias || (locked ? { x: 0, y: 0, z: 0 } : {
        x: (Math.random() * 2 - 1) * 4.8,
        y: (Math.random() * 2 - 1) * 2.2,
        z: (Math.random() * 2 - 1) * 4.8,
      });
      const targetSt = target && target.st ? target.st : null;
      const aim = targetSt
        ? { x: targetSt.x - eye.x, y: targetSt.y + 1 - eye.y, z: targetSt.z - eye.z }
        : { x: dir.x, y: dir.y, z: dir.z };
      const len = Math.hypot(aim.x, aim.y, aim.z) || 1;
      const speed = o.speed || w.speed;
      const aid = (o.aidPrefix || owner.id) + ':m' + (++this.missileSeq);
      const m = {
        aid: aid, owner: owner.id, targetId: target ? target.id : null,
        x: o.x === undefined ? eye.x + (aim.x / len) * 0.65 : o.x,
        y: o.y === undefined ? eye.y + (aim.y / len) * 0.65 : o.y,
        z: o.z === undefined ? eye.z + (aim.z / len) * 0.65 : o.z,
        vx: o.vx === undefined ? (aim.x / len) * speed : o.vx,
        vy: o.vy === undefined ? (aim.y / len) * speed : o.vy,
        vz: o.vz === undefined ? (aim.z / len) * speed : o.vz,
        ttl: o.ttl === undefined ? w.ttl : o.ttl,
        age: 0, diveT: 0, kind: o.sub ? 'sub' : 'parent',
        bias: bias, locked: locked, remote: false, mesh: null,
        dmgMult: o.dmgMult === undefined ? 1 : o.dmgMult,
      };
      this.spawnMissile(m);
      this.missiles.push(m);
      this.sendMissile(m);
      return m;
    },

    sendMissile(m) {
      if (!m || m.remote || !this.multiplayer) return;
      if (m.owner !== this.myId && !this.isHost()) return;
      this.net.send({
        type: 'missile', aid: m.aid, owner: m.owner, targetId: m.targetId,
        kind: m.kind, x: m.x, y: m.y, z: m.z, vx: m.vx, vy: m.vy, vz: m.vz,
        ttl: m.ttl, bias: m.bias, locked: m.locked, dmgMult: m.dmgMult,
      });
    },

    spawnMissile(m) {
      if (!THREE || !this.scene) return;
      const mesh = VOX.Player.makeMissile();
      mesh.scale.setScalar(m.kind === 'sub' ? 0.68 : 1.08);
      mesh.rotation.order = 'YXZ';
      this.scene.add(mesh);
      m.mesh = mesh;
      this.syncMissileMesh(m);
    },

    syncMissileMesh(m) {
      if (!m.mesh) return;
      m.mesh.position.set(m.x, m.y, m.z);
      const speed = Math.hypot(m.vx, m.vy, m.vz);
      if (speed > 1e-5) {
        m.mesh.rotation.y = Math.atan2(-m.vx, -m.vz);
        m.mesh.rotation.x = Math.asin(clamp(m.vy / speed, -1, 1));
      }
    },

    raySphereT(o, d, c, r) {
      const ox = c.x - o.x, oy = c.y - o.y, oz = c.z - o.z;
      const t = ox * d.x + oy * d.y + oz * d.z;
      const d2 = ox * ox + oy * oy + oz * oz - t * t;
      const r2 = r * r;
      if (d2 > r2) return -1;
      const th = Math.sqrt(Math.max(0, r2 - d2));
      const t0 = t - th;
      if (t0 >= 0) return t0;
      const t1 = t + th;
      return t1 >= 0 ? t1 : -1;
    },

    missileHitAlong(origin, dir, travel, byId) {
      let best = null, bestT = travel + 0.01;
      for (let i = 0; i < this.missiles.length; i++) {
        const m = this.missiles[i];
        if (!m || m.owner === byId) continue;
        const owner = this.entById(m.owner);
        const actor = this.entById(byId);
        if (!owner || !actor || !this.isEnemyOf(actor, owner)) continue;
        const t = this.raySphereT(origin, dir, m, m.kind === 'sub' ? 0.42 : 0.56);
        if (t >= 0 && t < bestT && !this.lineBlocked(origin, dir, Math.max(0, t - 0.12))) { bestT = t; best = m; }
      }
      return best ? { m: best, t: bestT } : null;
    },

    interceptMissiles(origin, dir, reach, cone, byId) {
      if (!this.missiles || !this.missiles.length) return 0;
      let n = 0;
      for (let i = this.missiles.length - 1; i >= 0; i--) {
        const m = this.missiles[i];
        if (!m || m.owner === byId) continue;
        const owner = this.entById(m.owner);
        const actor = this.entById(byId);
        if (!owner || !actor || !this.isEnemyOf(actor, owner)) continue;
        const t = this.raySphereT(origin, dir, m, m.kind === 'sub' ? 0.46 : 0.6);
        if (t >= 0 && t <= reach && !this.lineBlocked(origin, dir, Math.max(0, t - 0.12))) {
          this.interceptMissile(m, byId);
          n++;
        }
      }
      return n;
    },

    interceptMissile(m, byId) {
      if (!m) return;
      if (m.remote) {
        this.finishMissile(m, false);
        this.net.send({ type: 'missile_intercept', aid: m.aid, by: byId || this.myId });
      } else {
        this.finishMissile(m, true);
      }
      this.world.spark(m.x, m.y, m.z, 0xffd23f, 12, 3.6);
      VOX.Audio.play('missileHit');
    },

    tickMissiles(dt) {
      if (!this.missiles || !this.missiles.length) return;
      const w = C.weapon('missile');
      for (let i = this.missiles.length - 1; i >= 0; i--) {
        const m = this.missiles[i];
        if (!m) continue;
        if (--m.ttl <= 0) { this.finishMissile(m, true); continue; }
        m.age += dt;
        let target = m.targetId ? this.entById(m.targetId) : null;
        if (target && (target.dead || target.finished)) target = null;
        if (target && target.st) {
          const tx = target.st.x + (m.bias ? m.bias.x : 0);
          const ty = target.st.y + (m.kind === 'sub' ? 0.55 : 1.05) + (m.bias ? m.bias.y : 0);
          const tz = target.st.z + (m.bias ? m.bias.z : 0);
          let dx = tx - m.x, dy = ty - m.y, dz = tz - m.z;
          const dl = Math.hypot(dx, dy, dz) || 1;
          dx /= dl; dy /= dl; dz /= dl;
          const speed = Math.hypot(m.vx, m.vy, m.vz) || w.speed;
          if (m.kind === 'parent' && dl < w.splitRange) {
            m.diveT = (m.diveT || 0) + dt;
            dy -= 0.22;
          }
          const turn = m.kind === 'sub' ? w.subTurn : w.turn;
          m.vx += (dx * speed - m.vx) * turn;
          m.vy += (dy * speed - m.vy) * turn;
          m.vz += (dz * speed - m.vz) * turn;
          if (!m.remote && m.kind === 'parent' && (dl < 3.4 || (m.diveT || 0) > 0.55)) {
            this.splitMissile(m, target);
            continue;
          }
          if (!m.remote && m.kind === 'sub') {
            const rx = target.st.x - m.x, ry = target.st.y + 0.9 - m.y, rz = target.st.z - m.z;
            if (Math.hypot(rx, ry, rz) < w.subRadius * 0.82) {
              this.explodeMissile(m, { x: target.st.x, y: target.st.y + 0.9, z: target.st.z }, target);
              continue;
            }
          }
        }
        if (m.kind === 'sub') m.vy -= w.subGravity;
        const speed = Math.hypot(m.vx, m.vy, m.vz);
        if (speed < 0.01) { this.finishMissile(m, true); continue; }
        const dir = { x: m.vx / speed, y: m.vy / speed, z: m.vz / speed };
        const travel = Math.max(0.1, speed * 1.08);
        const worldHit = P.raycastWorld(this.pworld, { x: m.x, y: m.y, z: m.z }, dir, travel, { includeWalls: true });
        if (worldHit) {
          const point = { x: m.x + dir.x * worldHit.t, y: m.y + dir.y * worldHit.t, z: m.z + dir.z * worldHit.t };
          if (m.remote) this.finishMissile(m, false);
          else if (m.kind === 'parent') this.splitMissile(m, target, point);
          else this.explodeMissile(m, point, target);
          continue;
        }
        if (!m.remote) {
          const actor = this.entById(m.owner);
          const candidates = [];
          if (this.me && !this.me.dead && !this.me.finished) candidates.push(this.me);
          for (const entry of this.remotes.values()) if (!entry.dead && !entry.finished) candidates.push(entry);
          for (let j = 0; j < candidates.length; j++) {
            const entry = candidates[j];
            if (!actor || !this.isEnemyOf(actor, entry)) continue;
            const t = C.hitTest({ x: m.x, y: m.y, z: m.z }, dir, entry.st, travel, 0.22);
            if (t < 0) continue;
            const point = { x: m.x + dir.x * t, y: m.y + dir.y * t, z: m.z + dir.z * t };
            if (m.kind === 'parent') this.splitMissile(m, entry, point);
            else this.explodeMissile(m, point, entry);
            break;
          }
          if (!this.missiles.includes(m)) continue;
        }
        m.x += m.vx;
        m.y += m.vy;
        m.z += m.vz;
        this.syncMissileMesh(m);
      }
    },

    splitMissile(m, target, at) {
      if (!m || m.remote || m.kind !== 'parent') return;
      const w = C.weapon('missile');
      const point = at || { x: m.x, y: m.y, z: m.z };
      this.world.spark(point.x, point.y, point.z, 0xff8b3d, 18, 4.2);
      VOX.Audio.play('missileSplit');
      this.finishMissile(m, true);
      for (let i = 0; i < w.splitCount; i++) {
        const a = (i / w.splitCount) * Math.PI * 2 + Math.random() * 0.7;
        const r = 0.7 + Math.random() * 1.1;
        const bias = {
          x: (m.bias ? m.bias.x : 0) + Math.cos(a) * (0.55 + Math.random() * 1.05),
          y: (m.bias ? m.bias.y : 0) + Math.random() * 0.8,
          z: (m.bias ? m.bias.z : 0) + Math.sin(a) * (0.55 + Math.random() * 1.05),
        };
        const sub = {
          aid: m.owner + ':s' + (++this.missileSeq),
          owner: m.owner, targetId: m.targetId,
          x: point.x + Math.cos(a) * r, y: point.y + 0.8 + Math.random() * 0.8, z: point.z + Math.sin(a) * r,
          vx: Math.cos(a) * 0.06, vy: 0.01 + Math.random() * 0.03, vz: Math.sin(a) * 0.06,
          ttl: w.subTtl, age: 0, diveT: 1, kind: 'sub',
          bias: bias, locked: m.locked, remote: false, mesh: null, dmgMult: m.dmgMult,
        };
        this.spawnMissile(sub);
        this.missiles.push(sub);
        this.sendMissile(sub);
      }
    },

    explodeMissile(m, point, hitTarget) {
      if (!m || m.remote) return;
      const w = C.weapon('missile');
      const owner = this.entById(m.owner);
      const at = point || { x: m.x, y: m.y, z: m.z };
      this.world.spark(at.x, at.y, at.z, 0xff6b3d, 20, 4.6);
      VOX.Audio.play('missileHit');
      if (owner) {
        const candidates = [];
        if (this.me && !this.me.dead && !this.me.finished) candidates.push(this.me);
        for (const entry of this.remotes.values()) if (!entry.dead && !entry.finished) candidates.push(entry);
        const seen = new Set();
        for (let i = 0; i < candidates.length; i++) {
          const entry = candidates[i];
          if (seen.has(entry.id) || !this.isEnemyOf(owner, entry)) continue;
          seen.add(entry.id);
          const d = Math.hypot(entry.st.x - at.x, entry.st.y + 0.9 - at.y, entry.st.z - at.z);
          if (d > w.subRadius) continue;
          this.combatHit(m.owner, owner, entry, w.subDamage, w, false);
        }
      }
      this.finishMissile(m, true);
    },

    finishMissile(m, notify) {
      if (!m) return;
      if (m.mesh) {
        this.scene.remove(m.mesh);
        m.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        m.mesh = null;
      }
      const i = this.missiles ? this.missiles.indexOf(m) : -1;
      if (i >= 0) this.missiles.splice(i, 1);
      if (notify && this.multiplayer && !m.remote && (m.owner === this.myId || this.isHost())) {
        this.net.send({ type: 'missile_end', aid: m.aid, owner: m.owner });
      }
    },

    onRemoteMissile(msg) {
      if (!msg || !msg.aid || msg.owner === this.myId) return;
      if (this.missiles && this.missiles.some((m) => m.aid === msg.aid)) return;
      const m = {
        aid: msg.aid, owner: msg.owner || msg.id, targetId: msg.targetId || null,
        kind: msg.kind === 'sub' ? 'sub' : 'parent',
        x: msg.x, y: msg.y, z: msg.z,
        vx: msg.vx || 0, vy: msg.vy || 0, vz: msg.vz || 0,
        ttl: msg.ttl || 90, age: 0, diveT: 0,
        bias: msg.bias || { x: 0, y: 0, z: 0 }, locked: msg.locked !== false,
        remote: true, mesh: null, dmgMult: msg.dmgMult || 1,
      };
      this.spawnMissile(m);
      this.missiles.push(m);
    },

    onRemoteMissileEnd(msg) {
      if (!msg || !msg.aid || !this.missiles) return;
      for (let i = this.missiles.length - 1; i >= 0; i--) {
        if (this.missiles[i].aid === msg.aid) this.finishMissile(this.missiles[i], false);
      }
    },

    onMissileIntercept(msg) {
      if (!msg || !msg.aid || !this.missiles) return;
      for (let i = this.missiles.length - 1; i >= 0; i--) {
        if (this.missiles[i].aid === msg.aid) this.finishMissile(this.missiles[i], true);
      }
    },

    showBlockCrack(b) {
      if (!THREE || !this.scene || !b) return;
      let fx = b.crackFx;
      const th = b.th || 1;
      if (!fx || fx.box !== b) {
        const boxGeo = new THREE.BoxGeometry(1.03, th + 0.03, 1.03);
        const edges = new THREE.EdgesGeometry(boxGeo);
        boxGeo.dispose();
        const mesh = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
          color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false,
        }));
        mesh.position.set(b.x, b.y - th / 2, b.z);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        fx = { box: b, mesh: mesh, ttl: 0.55 };
        b.crackFx = fx;
        if (!this.cracks) this.cracks = [];
        this.cracks.push(fx);
      }
      const p = clamp((b.breakDamage || 0) / (b.breakMax || 180), 0, 1);
      fx.ttl = 0.55;
      fx.mesh.material.color.setHex(p > 0.66 ? 0xff3b30 : p > 0.33 ? 0xff7a45 : 0xffd23f);
      fx.mesh.material.opacity = 0.55 + 0.35 * p;
      fx.mesh.scale.setScalar(1 + 0.035 * p + Math.sin(performance.now() * 0.06) * 0.015);
    },

    removeCrackFx(fx) {
      if (!fx) return;
      if (this.scene) this.scene.remove(fx.mesh);
      if (fx.mesh.geometry) fx.mesh.geometry.dispose();
      if (fx.mesh.material) fx.mesh.material.dispose();
      if (fx.box && fx.box.crackFx === fx) delete fx.box.crackFx;
      if (this.cracks) {
        const i = this.cracks.indexOf(fx);
        if (i >= 0) this.cracks.splice(i, 1);
      }
    },

    clearBlockCrack(b) {
      if (b && b.crackFx) this.removeCrackFx(b.crackFx);
    },

    clearAllCracks() {
      if (!this.cracks) return;
      while (this.cracks.length) this.removeCrackFx(this.cracks[this.cracks.length - 1]);
    },

    tickCracks(dt) {
      if (!this.cracks) return;
      for (let i = this.cracks.length - 1; i >= 0; i--) {
        const fx = this.cracks[i];
        fx.ttl -= dt;
        fx.mesh.rotation.y += dt * 0.9;
        const p = clamp((fx.box.breakDamage || 0) / (fx.box.breakMax || 180), 0, 1);
        fx.mesh.material.opacity = Math.max(0, fx.ttl / 0.55) * (0.55 + 0.35 * p);
        if (fx.ttl <= 0) this.removeCrackFx(fx);
      }
    },

    onRemoteArrow(msg) {
      if (!msg || !msg.aid || msg.owner === this.myId) return;
      if (this.arrows.some((a) => a.aid === msg.aid)) return;
      const a = {
        aid: msg.aid, x: msg.x, y: msg.y, z: msg.z,
        vx: msg.vx || 0, vy: msg.vy || 0, vz: msg.vz || 0,
        ttl: msg.ttl || 90, owner: msg.owner || msg.id, remote: true, mesh: null,
      };
      this.spawnArrow(a);
      this.arrows.push(a);
    },

    onRemoteArrowEnd(msg) {
      if (!msg || !msg.aid) return;
      for (let i = this.arrows.length - 1; i >= 0; i--) {
        if (this.arrows[i].aid === msg.aid) this.finishArrow(this.arrows[i], false);
      }
    },

    pvpDeath(cause, byId) {
      const me = this.me;
      if (!me || me.dead) return;
      this.cancelSpearCharge();
      me.lastAttacker = byId || me.lastAttacker || null;
      if (this.mode === 'survival') {
        me.dead = true;
        me.downed = true;
        me.hp = 0;
        me.deadUntil = Infinity;
        me.reviveT = 0;
        const death = this.survivalBodyGround({ x: me.st.x, y: me.st.y, z: me.st.z }, me.lastSafe);
        me.deathPos = death || { x: me.st.x, y: me.st.y, z: me.st.z };
        me.st.x = me.deathPos.x; me.st.y = me.deathPos.y + 0.02; me.st.z = me.deathPos.z;
        me.st.vx = me.st.vy = me.st.vz = 0; me.st.grapple = null;
        me.hookPull = null; this.playerHook = null; this.grappleHeld = false;
        this.attackBuffer = 0; this.attackCD = 0; this.cancelSpearCharge();
        if (this.localRig) this.localRig.root.visible = false;
        VOX.Audio.play('kill');
        this.world.spark(me.deathPos.x, me.deathPos.y + 0.5, me.deathPos.z, 0xff5c5c, 16, 4);
        VOX.UI.toast('Downed! Walk over a teammate to revive', '#ff5b5b');
        this.spawnDownedBody(this.myId, me.deathPos, this.colorOf(this.myId));
        this.hitPause = 0;
        this.shake = 0;
        this.shakeT = 0;
        this.impactFlash = 0;
        if (this.survival) this.survival.downed[this.myId] = me.deathPos;
        this.checkSurvivalFail();
        return;
      }
      me.dead = true;
      me.hp = 0;
      me.deadUntil = performance.now() + 1500;
      if (this.localRig) this.localRig.root.visible = false;
      VOX.Audio.play('kill');
      this.world.spark(me.st.x, me.st.y + 1, me.st.z, 0xff5c5c, 16, 4);
      VOX.UI.toast('Knocked out', '#ff5b5b', byId ? 'by ' + this.nameOf(byId) : '');
      this.placeAtSpawn();
      if (this.multiplayer) {
        if (this.isHost()) this.hostResolveDeath(this.myId, me.lastAttacker, cause);
        else this.net.send({ type: 'death', by: me.lastAttacker || null, cause: cause });
      } else if (this.mode === 'bot' && this.bot) {
        const killer = byId || this.bot.id;
        this.addScore(killer, 'kills');
        this.addScore(this.myId, 'deaths');
        this.setScores(this.scores);
        this.killFeed(killer, this.myId, cause);
        if (this.scores[killer].kills >= 5) this.endBotMatch(false);
      } else if (this.mode === 'ffa' || this.mode === 'creative') {
        if (byId && this.scores[byId] && byId !== this.myId) this.addScore(byId, 'kills');
        this.addScore(this.myId, 'deaths');
        this.setScores(this.scores);
        if (byId) this.killFeed(byId, this.myId, cause);
      }
    },

    rescueWaveBot(bot) {
      if (!bot || !bot.waveEnemy) return false;
      const safe = bot.lastSafe || bot.spawnPos || null;
      if (!safe || !Number.isFinite(safe.x) || !Number.isFinite(safe.y) || !Number.isFinite(safe.z)) return false;
      if (safe.y < (this.basinY || this.voidY + 2)) return false;
      const floor = this.botCellFloor(Math.floor(safe.x), Math.floor(safe.z), safe.y + 0.6);
      if (floor === null) return false;
      const st = bot.st;
      bot.voidRescues = (bot.voidRescues || 0) + 1;
      st.x = safe.x; st.y = floor + 0.2; st.z = safe.z;
      st.vx = 0; st.vy = 0; st.vz = 0;
      st.ground = false; st.on = null; st.kb = false;
      st.grapple = null; st.slideT = 0; st.boostT = 0;
      bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
      bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
      bot.spawnDelay = Math.max(bot.spawnDelay || 0, 0.45);
      bot.hookPull = null;
      this.world.spark(st.x, st.y + 0.6, st.z, 0x35e0e8, 12, 2.8);
      VOX.Audio.play('cp', 'bot');
      return true;
    },

    onBotDeath(bot, killerId) {
      if (!bot || bot.dead) return;
      bot.dead = true;
      bot.hp = 0;
      bot.deadUntil = performance.now() + 1400;
      bot.hookPull = null;
      bot.hookTargetId = null;
      bot.hookTtl = 0;
      bot.st.grapple = null;
      if (bot.rig) bot.rig.root.visible = false;
      if (bot.rope) bot.rope.visible = false;
      VOX.Audio.play('kill');
      const killer = killerId && killerId !== bot.id ? killerId : null;
      this.addScore(bot.id, 'deaths');
      if (killer) this.addScore(killer, 'kills');
      this.setScores(this.scores);
      this.killFeed(killer, bot.id, bot.lastWeapon || 'kill');
      if (this.multiplayer && this.isHost() && !this.isSurvival()) {
        this.net.send({
          type: 'kill', victim: bot.id, killer: killer || null,
          cause: bot.lastWeapon || 'kill', scores: this.scoresSnapshot(),
        });
      }
      if (killer === this.myId) {
        VOX.UI.toast('Knockout!', '#ffd23f', this.scores[this.myId].kills + ' KOs');
      }
      if (this.mode === 'bot') {
        if (this.scores[this.myId].kills >= 5) this.endBotMatch(true);
        else if (this.bot && this.scores[this.bot.id].kills >= 5) this.endBotMatch(false);
      }
    },

    addScore(id, field) {
      if (!this.scores[id]) this.scores[id] = { kills: 0, deaths: 0 };
      this.scores[id][field] = (this.scores[id][field] || 0) + 1;
    },

    setScores(sc) {
      this.scores = {};
      const keys = Object.keys(sc || {});
      for (let i = 0; i < keys.length; i++) {
        const s = sc[keys[i]] || {};
        this.scores[keys[i]] = { kills: s.kills || 0, deaths: s.deaths || 0 };
      }
      const mine = this.scores[this.myId];
      if (mine) {
        const dk = mine.kills - (this._statK || 0);
        const dd = mine.deaths - (this._statD || 0);
        if (dk > 0) this.stats.kills += dk;
        if (dd > 0) this.stats.deaths += dd;
        this._statK = mine.kills;
        this._statD = mine.deaths;
        if (dk > 0 || dd > 0) this.saveProfile();
      }
    },

    scoresSnapshot() {
      const out = {};
      Object.keys(this.scores || {}).forEach((id) => {
        out[id] = { kills: this.scores[id].kills || 0, deaths: this.scores[id].deaths || 0 };
      });
      return out;
    },

    nameOf(id) {
      const p = this.matchPlayers.find((x) => x.id === id);
      if (p) return p.name;
      if (id === this.myId) return this.profile.name;
      if (id === 'bot') return 'Trainer Bot';
      return 'Player';
    },

    colorOf(id) {
      const p = this.matchPlayers.find((x) => x.id === id);
      if (p && this.mode === 'team') return TEAM_COLORS[p.team & 1];
      return p ? (p.color || '#e9eff7') : '#e9eff7';
    },

    killFeed(killerId, victimId, cause) {
      const kn = killerId ? esc(this.nameOf(killerId)) : 'The void';
      const vn = esc(this.nameOf(victimId));
      const kc = killerId ? this.colorOf(killerId) : '#8b98a8';
      VOX.UI.killfeed('<b style="color:' + kc + '">' + kn + '</b> knocked out <b>' + vn + '</b>');
      if (killerId === this.myId) VOX.UI.toast('Knockout!', '#ffd23f');
    },

    hostResolveDeath(victimId, byId, cause) {
      if (!this.isHost() || this.state !== 'playing') return;
      if (!this.scores[victimId]) return;
      this.addScore(victimId, 'deaths');
      if (byId && this.scores[byId] && byId !== victimId) this.addScore(byId, 'kills');
      this.setScores(this.scores);
      this.killFeed(byId, victimId, cause);
      this.net.send({ type: 'kill', victim: victimId, killer: byId || null, cause: cause, scores: this.scoresSnapshot() });
      this.checkHostWin();
    },

    checkHostWin() {
      if (!this.multiplayer || !this.isHost()) return;
      if (this.mode === 'duel') {
        for (const id in this.scores) if (this.scores[id].kills >= 5) return this.hostEndMatch(id, null);
      } else if (this.mode === 'team') {
        for (const t of [0, 1]) if (this.teamKills(t) >= 15) return this.hostEndMatch(null, t);
      }
    },

    checkFfaTimer(now) {
      if (!this.matchStart || this.state !== 'playing') return;
      const remain = (this.ffaTime || 300) * 1000 - (now - this.matchStart);
      if (remain > 0) return;
      let best = -1; const winners = [];
      this.matchPlayers.forEach((p) => {
        const k = (this.scores[p.id] || {}).kills || 0;
        if (k > best) { best = k; winners.length = 0; winners.push(p.id); }
        else if (k === best) winners.push(p.id);
      });
      if (!winners.length) return;
      const winnerId = winners.length === 1 ? winners[0] : null;
      const title = winnerId ? this.nameOf(winnerId) + ' WINS' : 'DRAW';
      if (this.multiplayer) this.hostEndMatch(winnerId, null, title);
      else this.endPvpMatch({
        mode: this.mode, winnerId: winnerId, scores: this.scoresSnapshot(), title: title,
      });
    },

    tickSurvival(dt) {
      if (this.mode !== 'survival' || this.state !== 'playing' || !this.survival) return;
      const sv = this.survival;
      if (sv.complete || sv.failed) return;
      this.checkSurvivalRevives(dt);
      this.tickBossWarning();
      if (!this.survivalAuthority()) {
        if (!sv.active) sv.prepLeft = Math.max(0, sv.prepLeft - dt);
        return;
      }
      if (sv.prepLeft > 0 && !sv.active) {
        sv.prepLeft = Math.max(0, sv.prepLeft - dt);
        if (sv.prepLeft === 0) this.startSurvivalWave();
        return;
      }
      if (sv.active) {
        const alive = this.survivalAliveCount();
        if (alive <= 0) {
          sv.active = false;
          if ((sv.wave || 0) >= (sv.maxWaves || SURVIVAL_WAVES)) {
            this.endSurvival(true);
          } else {
            const bossNext = ((sv.wave || 0) + 1) >= (sv.maxWaves || SURVIVAL_WAVES);
            sv.bossNext = bossNext;
            sv._bossWarnSec = null;
            sv.prepLeft = bossNext ? SURVIVAL_BOSS_PREP : SURVIVAL_PREP;
            this.broadcastSurvivalSync(true);
            this.broadcastSurvivalBots(true);
            if (bossNext) {
              VOX.UI.toast('Wave cleared! APEX super bots incoming', '#ff3b3b', 'FINAL WAVE');
              VOX.Audio.play('cp');
            } else {
              VOX.UI.toast('Wave cleared! Prepare', '#8be02a');
            }
          }
        }
      }
    },

    tickBossWarning() {
      const sv = this.survival;
      if (!sv) return;
      if (!sv.bossNext || sv.active || sv.complete || sv.failed) {
        if (sv._bossWarnSec !== null && sv._bossWarnSec !== undefined) {
          sv._bossWarnSec = null;
          VOX.UI.hideCountdown();
        }
        return;
      }
      const sec = Math.max(0, Math.ceil(sv.prepLeft || 0));
      if (sv._bossWarnSec === sec) return;
      sv._bossWarnSec = sec;
      VOX.UI.setCountdown('APEX IN ' + sec);
      if (sec <= 5 || sec === 10 || sec === Math.ceil(SURVIVAL_BOSS_PREP)) {
        VOX.UI.toast('APEX SUPER BOTS IN ' + sec + 's', '#ff3b3b', 'FINAL WAVE');
        VOX.Audio.play('cp');
      }
    },

    clearSurvivalEnemies() {
      const entries = [];
      const ids = new Set();
      for (let i = this.bots.length - 1; i >= 0; i--) {
        const bot = this.bots[i];
        if (!bot || !bot.waveEnemy) continue;
        entries.push(bot);
        ids.add(bot.id);
        this.bots.splice(i, 1);
      }
      entries.forEach((e) => {
        if (e.rig) { try { this.scene.remove(e.rig.root); } catch (err) {} }
        if (e.rope) {
          try { this.scene.remove(e.rope); } catch (err) {}
          if (e.rope.geometry) e.rope.geometry.dispose();
          if (e.rope.material) e.rope.material.dispose();
        }
      });
      ids.forEach((id) => this.remotes.delete(id));
      this.botNav = null;
    },

    survivalBotPayload(bot) {
      const st = bot.st;
      return {
        id: bot.id, name: bot.name, skin: bot.skin, color: bot.color,
        x: st.x, y: st.y, z: st.z, vx: st.vx || 0, vz: st.vz || 0,
        yaw: bot.yaw || 0, pitch: bot.pitch || 0, hp: Math.max(0, bot.hp),
        maxHp: bot.maxHp || C.MAX_HP, weapon: bot.weapon || 'sword',
        swing: bot.swing || 0, block: !!bot.block, dead: !!bot.dead,
        ground: !!st.ground, sprint: !!st.sprint,
      };
    },

    broadcastSurvivalSync(force) {
      if (!this.multiplayer || !this.isHost() || !this.survival) return;
      const now = performance.now();
      if (!force && now - (this.lastSurvivalSync || 0) < 700) return;
      this.lastSurvivalSync = now;
      const sv = this.survival;
      this.net.send({
        type: 'survival_sync', wave: sv.wave || 0, maxWaves: sv.maxWaves || SURVIVAL_WAVES,
        prepLeft: sv.prepLeft || 0, active: !!sv.active, complete: !!sv.complete,
        failed: !!sv.failed, bossNext: !!sv.bossNext, alive: this.survivalAliveCount(),
      });
    },

    broadcastSurvivalBots(force) {
      if (!this.multiplayer || !this.isHost() || !this.survival) return;
      const bots = [];
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (b && b.bot && b.waveEnemy) bots.push(this.survivalBotPayload(b));
      }
      this.net.send({ type: 'survival_bots', bots: bots });
    },

    tickSurvivalNet(dt) {
      if (!this.multiplayer || !this.isHost() || !this.survival || this.state !== 'playing') return;
      this.survivalNetAcc = (this.survivalNetAcc || 0) + dt;
      if (this.survivalNetAcc < 0.1) return;
      this.survivalNetAcc = 0;
      this.broadcastSurvivalBots();
      this.broadcastSurvivalSync(false);
    },

    onSurvivalSync(msg) {
      if (!this.survival || this.survivalAuthority()) return;
      const sv = this.survival;
      if (!msg) return;
      if (msg.wave !== undefined) sv.wave = Math.max(0, msg.wave | 0);
      if (msg.maxWaves !== undefined) sv.maxWaves = Math.max(1, msg.maxWaves | 0);
      if (msg.prepLeft !== undefined) sv.prepLeft = Math.max(0, +msg.prepLeft || 0);
      if (msg.active !== undefined) sv.active = !!msg.active;
      if (msg.complete !== undefined) sv.complete = !!msg.complete;
      if (msg.failed !== undefined) sv.failed = !!msg.failed;
      if (msg.bossNext !== undefined) sv.bossNext = !!msg.bossNext;
    },

    onSurvivalBots(msg) {
      if (!this.survival || this.survivalAuthority() || this.state !== 'playing' || !msg || !Array.isArray(msg.bots)) return;
      const seen = new Set();
      for (let i = 0; i < msg.bots.length; i++) {
        const b = msg.bots[i];
        if (!b || !b.id) continue;
        seen.add(b.id);
        let e = this.remotes.get(b.id);
        if (!e) {
          const p = {
            id: b.id, name: b.name || ('Wave Bot ' + (i + 1)), bot: true,
            skin: b.skin, color: b.color, team: 1,
          };
          e = this.makeRemote(p, { x: b.x, y: b.y, z: b.z, yaw: b.yaw || 0 });
          e.bot = true;
          e.ghost = true;
          e.waveEnemy = true;
          e.spawnPos = { x: b.x, y: b.y, z: b.z };
          e.lastSafe = { x: b.x, y: b.y, z: b.z };
          this.remotes.set(b.id, e);
        }
        e.ghost = true;
        e.waveEnemy = true;
        e.target.x = b.x; e.target.y = b.y; e.target.z = b.z;
        e.st.x = b.x; e.st.y = b.y; e.st.z = b.z;
        e.st.vx = b.vx || 0; e.st.vz = b.vz || 0;
        e.st.ground = !!b.ground; e.st.sprint = !!b.sprint;
        e.vx = b.vx || 0; e.vz = b.vz || 0;
        e.yaw = b.yaw || 0; e.targetYaw = b.yaw || 0;
        e.pitch = b.pitch || 0;
        e.weapon = b.weapon || 'sword';
        e.swing = Math.max(0, b.swing || 0);
        e.block = !!b.block;
        e.hp = Math.max(0, +b.hp || 0);
        e.maxHp = Math.max(1, +b.maxHp || C.MAX_HP);
        e.dead = !!b.dead;
        if (e.rig) {
          e.rig.root.visible = !e.dead;
          const now = performance.now();
          if (!e.dead && (!e._labelAt || now - e._labelAt > 300)) {
            e._labelAt = now;
            e.rig.setLabel(e.name, e.hp, e.maxHp);
          }
        }
      }
      const remove = [];
      this.remotes.forEach((e, id) => {
        if (e && e.ghost && e.waveEnemy && !seen.has(id)) remove.push(id);
      });
      for (let i = 0; i < remove.length; i++) this.removeSurvivalGhost(remove[i]);
    },

    removeSurvivalGhost(id) {
      const e = this.remotes.get(id);
      if (!e || !e.ghost) return;
      if (e.rig) {
        try { this.scene.remove(e.rig.root); } catch (err) {}
        if (e.rig.dispose) { try { e.rig.dispose(); } catch (err) {} }
      }
      if (e.rope) {
        try { this.scene.remove(e.rope); } catch (err) {}
        if (e.rope.geometry) { try { e.rope.geometry.dispose(); } catch (err) {} }
        if (e.rope.material) { try { e.rope.material.dispose(); } catch (err) {} }
      }
      this.remotes.delete(id);
    },

    clearSurvivalGhosts() {
      const ids = [];
      this.remotes.forEach((e, id) => { if (e && e.ghost) ids.push(id); });
      for (let i = 0; i < ids.length; i++) this.removeSurvivalGhost(ids[i]);
    },

    onSurvivalBotHp(msg) {
      if (!msg || !msg.botId || !this.multiplayer || this.isHost()) return;
      const e = this.remotes.get(msg.botId);
      if (!e || !e.ghost) return;
      if (msg.hp !== undefined) e.hp = Math.max(0, +msg.hp || 0);
      if (msg.maxHp !== undefined) e.maxHp = Math.max(1, +msg.maxHp || e.maxHp);
      if (msg.dead !== undefined) e.dead = !!msg.dead;
      if (msg.hit) { e.hitFlash = 12; e.swing = Math.max(e.swing || 0, 0.5); }
      if (e.rig) {
        e.rig.root.visible = !e.dead;
        e.rig.setLabel(e.name, e.hp, e.maxHp);
      }
    },

    getBotById(id) {
      if (!id) return null;
      const e = this.remotes.get(id);
      if (e && e.bot) return e;
      const list = this.bots || [];
      for (let i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
      return e || null;
    },

    onSurvivalHit(msg) {
      if (!this.multiplayer || !this.isHost() || !msg || !msg.botId) return;
      if (this.state !== 'playing') return;
      const bot = this.getBotById(msg.botId);
      if (!bot || !bot.bot || bot.dead) return;
      if (this.isSurvival() && !bot.waveEnemy) return;
      const shooterId = msg.id || msg.by;
      const shooter = shooterId === this.myId ? this.me : this.remotes.get(shooterId);
      if (!shooter || shooter.dead || shooter.downed) return;
      if (this.mode === 'team' && (shooter.team & 1) === (bot.team & 1)) return;
      const w = C.weapon(msg.weapon || 'sword');
      const dist = Math.hypot(bot.st.x - shooter.st.x, bot.st.z - shooter.st.z);
      const maxDist = w.id === 'bow' ? Math.max(SURVIVAL_BOT_BOW_RANGE, 42) : Math.max(w.reach || 3, 5);
      if (dist > maxDist + 3) return;
      const eye = C.eye(shooter.st, false);
      const target = { x: bot.st.x, y: bot.st.y + 1, z: bot.st.z };
      const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      if (this.lineBlocked(eye, { x: dx / len, y: dy / len, z: dz / len }, Math.max(0, len - 0.5))) return;
      let dmg = Math.max(1, Math.min(30, Math.round(+msg.dmg || w.damage)));
      if (msg.crit) dmg = Math.max(1, Math.round(dmg * 1.5));
      const applied = C.applyDamage(bot, dmg);
      if (applied <= 0) return;
      if (msg.stun > 0) C.stun(bot, +msg.stun || 0);
      bot.lastAttacker = shooterId || null;
      bot.lastHitAt = performance.now();
      bot.hitFlash = 12;
      const yaw = Math.atan2(-(bot.st.x - shooter.st.x), -(bot.st.z - shooter.st.z));
      const kbMult = this.isSurvival() ? 0.35 : 1;
      bot.st.vx -= Math.sin(yaw) * (w.kb || 0.1) * kbMult;
      bot.st.vz -= Math.cos(yaw) * (w.kb || 0.1) * kbMult;
      this.noteBotAlert(bot, shooterId, shooter, w.id === 'bow');
      this.world.spark(bot.st.x, bot.st.y + 1.1, bot.st.z, 0xffd23f, 7, 2.6);
      if (bot.hp <= 0) this.onBotDeath(bot, shooterId || null);
      this.net.send({ type: 'survival_bot_hp', botId: bot.id, hp: Math.max(0, bot.hp), maxHp: bot.maxHp, dead: !!bot.dead, hit: true });
      if (this.isSurvival()) this.broadcastSurvivalBots(true);
    },

    onSurvivalReviveReq(msg) {
      if (!this.multiplayer || !this.isHost() || !this.survival || !msg || !msg.target) return;
      const target = msg.target === this.myId ? this.me : this.remotes.get(msg.target);
      const requesterId = msg.id || msg.by;
      const requester = requesterId === this.myId ? this.me : this.remotes.get(requesterId);
      if (!target || !target.downed || !requester || requester.dead || requester.downed) return;
      const pos = this.downedBodyPos(target);
      if (!pos) return;
      const d = Math.hypot(requester.st.x - pos.x, requester.st.z - pos.z);
      if (d > SURVIVAL_REVIVE_RANGE + 0.8 || Math.abs(requester.st.y - pos.y) > 4.2) return;
      this.reviveSurvivalPlayer(msg.target, { broadcast: true, by: requesterId });
    },

    onSurvivalRevive(msg) {
      if (!msg || !msg.target || this.survivalAuthority()) return;
      const hasPos = Number.isFinite(+msg.x) && Number.isFinite(+msg.y) && Number.isFinite(+msg.z);
      this.reviveSurvivalPlayer(msg.target, {
        broadcast: false, fromNet: true,
        pos: hasPos ? { x: +msg.x, y: +msg.y, z: +msg.z } : null,
        hp: msg.hp,
      });
    },

    startSurvivalWave() {
      if (!this.survivalAuthority()) return;
      const sv = this.survival;
      if (!sv) return;
      this.clearSurvivalEnemies();
      this.hitPause = 0;
      this.shake = 0;
      this.shakeT = 0;
      this.impactFlash = 0;
      sv.wave = (sv.wave || 0) + 1;
      sv.active = true;
      sv.prepLeft = 0;
      sv.bossNext = false;
      sv._bossWarnSec = null;
      VOX.UI.hideCountdown();
      this.spawnSurvivalEnemies(sv.wave);
      this.broadcastSurvivalSync(true);
      this.broadcastSurvivalBots(true);
      if ((sv.wave || 0) >= (sv.maxWaves || SURVIVAL_WAVES)) {
        VOX.UI.toast('APEX SUPER BOTS EMERGING!', '#ff3b3b', 'FINAL WAVE');
      } else {
        VOX.UI.toast('Wave ' + sv.wave + ' / ' + (sv.maxWaves || SURVIVAL_WAVES), '#ff7a45');
      }
      VOX.Audio.play('cp');
    },

    survivalWaveCount(wave) {
      return Math.min(14, 2 + wave + Math.floor(wave / 2));
    },

    findSurvivalSpawn(arena, i) {
      const spawns = (arena && arena.spawns) || [{ x: 0, y: 0.02, z: -30, yaw: Math.PI }];
      const enemySpawns = spawns.filter((s, idx) => idx >= 5 || s.team === 'red');
      const pool = enemySpawns.length ? enemySpawns : spawns;
      const base = pool[i % pool.length];
      const jitters = [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]];
      for (let j = 0; j < pool.length; j++) {
        const s = pool[(i + j) % pool.length];
        for (let k = 0; k < jitters.length; k++) {
          const dx = jitters[k][0], dz = jitters[k][1];
          const cand = this.sanitizeSpawn({ x: s.x + dx, y: s.y, z: s.z + dz, yaw: s.yaw || Math.PI });
          if (this.isSafeGround(cand.x, cand.y, cand.z)) return cand;
        }
      }
      for (let j = 0; j < pool.length; j++) {
        const cand = this.sanitizeSpawn(pool[(i + j) % pool.length]);
        if (this.isSafeGround(cand.x, cand.y, cand.z)) return cand;
      }
      const fallback = this.sanitizeSpawn(base);
      for (let r = 1; r <= 16; r++) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const cand = this.sanitizeSpawn({
            x: fallback.x + Math.cos(ang) * r,
            y: fallback.y, z: fallback.z + Math.sin(ang) * r,
            yaw: fallback.yaw,
          });
          if (this.isSafeGround(cand.x, cand.y, cand.z)) return cand;
        }
      }
      return this.findSolidSpawnNear(fallback.x, fallback.z, fallback.yaw || 0);
    },

    findSolidSpawnNear(nearX, nearZ, yaw) {
      const blocks = this.pworld || [];
      let best = null, bestD = Infinity;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (!b || b.mover || b.isEnclosure || b.t === 'wall') continue;
        const th = b.th === undefined ? 1 : b.th;
        if (!(th > 0) || !(b.w > 0) || !(b.d > 0)) continue;
        if (P.boxHit(this.pworld, b.x, b.y + 0.06, b.z)) continue;
        if (P.boxHit(this.pworld, b.x, b.y + 1.45, b.z)) continue;
        const d = Math.hypot(b.x - nearX, b.z - nearZ);
        if (d < bestD) {
          bestD = d;
          best = { x: b.x, y: b.y + 0.02, z: b.z, yaw: yaw || 0 };
        }
      }
      return best;
    },

    isSafeGround(x, y, z) {
      if (!isFinite(y) || y < (this.voidY || -20) + 1) return false;
      const blocks = this.pworld || [];
      let top = -Infinity;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.mover) continue;
        const th = b.th === undefined ? 1 : b.th;
        if (x <= b.x - b.w / 2 + 0.3 || x >= b.x + b.w / 2 - 0.3) continue;
        if (z <= b.z - b.d / 2 + 0.3 || z >= b.z + b.d / 2 - 0.3) continue;
        if (b.y <= y + 0.5 && b.y - th >= y - 2.5 && b.y > top) top = b.y;
      }
      if (!isFinite(top)) return false;
      if (P.boxHit(this.pworld, x, top + 0.06, z)) return false;
      if (P.boxHit(this.pworld, x, top + 1.55, z)) return false;
      return true;
    },

    survivalHumans() {
      const now = performance.now();
      if (this._survivalHumans && now - (this._survivalHumansAt || 0) < 100) return this._survivalHumans;
      const list = [];
      const me = this.me;
      if (me && me.st && !me.finished && !me.dead && !me.downed) list.push(me);
      if (this.remotes) {
        this.remotes.forEach((e) => {
          if (e && !e.bot && !e.dead && !e.finished && !e.downed && e.st) list.push(e);
        });
      }
      this._survivalHumans = list;
      this._survivalHumansAt = now;
      return list;
    },

    survivalIntel() {
      if (!this.isSurvival()) return null;
      if (!this._survivalIntel) this._survivalIntel = {
        target: null, anchor: null, breaches: [], alive: [], aliveAt: 0,
        pressers: null, pressAt: 0, pressersBy: {}, pressAtBy: {},
      };
      const intel = this._survivalIntel;
      const now = performance.now();
      const me = this.me;
      if (me && me.st && this.state === 'playing' && !me.finished) {
        const src = me.downed && me.deathPos ? me.deathPos : me.st;
        intel.target = { x: src.x, y: src.y, z: src.z, at: now };
      }
      if (now - (intel.aliveAt || 0) > 120) {
        intel.alive = this.bots.filter((b) => b.bot && !b.dead && b.waveEnemy);
        intel.aliveAt = now;
      }
      return intel;
    },

    survivalPressers(intel, targetEnt) {
      if (!this.isSurvival() || !intel) return null;
      const now = performance.now();
      const target = targetEnt && targetEnt.st ? targetEnt.st : (intel.target || (this.me && this.me.st ? this.me.st : null));
      const key = targetEnt && targetEnt.id ? targetEnt.id : 'default';
      if (!intel.pressersBy) intel.pressersBy = {};
      if (!intel.pressAtBy) intel.pressAtBy = {};
      if (intel.pressersBy[key] && now - (intel.pressAtBy[key] || 0) < 250) return intel.pressersBy[key];
      const alive = (intel.alive && intel.alive.length) ? intel.alive : this.bots.filter((b) => b.bot && !b.dead && b.waveEnemy);
      if (!target) {
        const empty = new Set();
        intel.pressersBy[key] = empty; intel.pressAtBy[key] = now;
        return empty;
      }
      const humans = Math.max(1, this.survivalHumans().length);
      const maxPress = Math.max(1, Math.min(3, Math.ceil(alive.length / humans)));
      const rank = (b) => Math.hypot(b.st.x - target.x, b.st.z - target.z);
      const sorted = alive.slice().sort((a, b) => rank(a) - rank(b));
      const picked = new Set();
      const previous = intel.pressersBy[key];
      if (previous) {
        for (let i = 0; i < sorted.length && picked.size < maxPress; i++) {
          if (previous.has(sorted[i].id) && rank(sorted[i]) < 10 + maxPress * 1.5) picked.add(sorted[i].id);
        }
      }
      for (let i = 0; i < sorted.length && picked.size < maxPress; i++) picked.add(sorted[i].id);
      intel.pressersBy[key] = picked;
      intel.pressAtBy[key] = now;
      intel.pressers = picked;
      intel.pressAt = now;
      return picked;
    },

    botRingGoal(bot, target) {
      const ai = bot.ai;
      if (ai.ringAngle === undefined) {
        const n = parseInt(String(bot.id).replace(/\D/g, '') || '0', 10) || 0;
        ai.ringAngle = (n * 2.399963) % (Math.PI * 2);
        ai.ringRadius = 7 + (n % 3) * 2.8;
      }
      return {
        x: target.x + Math.cos(ai.ringAngle) * ai.ringRadius,
        y: target.y,
        z: target.z + Math.sin(ai.ringAngle) * ai.ringRadius,
      };
    },

    survivalRole(bot) {
      if (!this.isSurvival() || !bot || !bot.bot) return 'rush';
      const intel = this.survivalIntel();
      const alive = (intel && intel.alive && intel.alive.length) ? intel.alive : this.bots.filter((b) => b.bot && !b.dead && b.waveEnemy);
      if (alive.length <= 1) return 'rush';
      const sorted = alive.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      const idx = Math.max(0, sorted.findIndex((b) => b.id === bot.id));
      const targetEnt = bot.botTarget || this.botAlertEntity(bot) || this.botPickTarget(bot);
      const target = targetEnt && targetEnt.st ? targetEnt.st : null;
      if (!target) return 'rush';
      const dx = target.x - bot.st.x, dz = target.z - bot.st.z;
      const dy = target.y - bot.st.y;
      const dist = Math.hypot(dx, dz);
      const voidAhead = dist > 0.1 ? this.botVoidAhead(bot, dx / dist, dz / dist) : false;
      const clear = this.botLineClear(bot.st, target);
      let closeAttackers = 0, myCloseRank = 0;
      const myD = dist;
      for (let i = 0; i < alive.length; i++) {
        const b = alive[i];
        const d = Math.hypot(b.st.x - target.x, b.st.z - target.z);
        if (d < 4.8) closeAttackers++;
        if (d < myD) myCloseRank++;
      }
      if (closeAttackers > 3 && myCloseRank >= 3 && dy < 2.5) {
        return idx % 3 === 0 ? 'archer' : 'support';
      }
      if (dy > 1.5 || voidAhead) {
        if (idx === 0) return 'builder';
        if (idx % 4 === 1) return 'grappler';
        return 'rush';
      }
      if (!clear) {
        if (idx % 4 === 1) return 'grappler';
        return 'breaker';
      }
      if (idx % 5 === 0) return 'archer';
      if (idx % 5 === 1) return 'grappler';
      return 'rush';
    },

    botUnstuck(bot) {
      const st = bot.st;
      if (!P.boxHit(this.pworld, st.x, st.y, st.z)) return false;
      for (let r = 1; r <= 4; r++) {
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          const nx = st.x + Math.cos(ang) * r * 0.9;
          const nz = st.z + Math.sin(ang) * r * 0.9;
          for (let dy = 2; dy >= -2; dy--) {
            const ny = st.y + dy;
            if (ny < (this.voidY || -20) + 1) continue;
            if (P.boxHit(this.pworld, nx, ny, nz)) continue;
            const floor = this.botCellFloor(Math.floor(nx), Math.floor(nz), ny + 1);
            if (floor === null) continue;
            const fy = floor + 0.02;
            if (fy < (this.basinY || this.voidY + 2) + 0.5) continue;
            if (!P.boxHit(this.pworld, nx, fy, nz) && !P.boxHit(this.pworld, nx, fy + 1.4, nz)) {
              st.x = nx; st.y = fy; st.z = nz; st.vx = st.vy = st.vz = 0;
              return true;
            }
          }
        }
      }
      st.y += 1.2; st.vx = st.vy = st.vz = 0;
      return true;
    },

    spawnSurvivalEnemies(wave) {
      const bossWave = wave >= (this.survival ? (this.survival.maxWaves || SURVIVAL_WAVES) : SURVIVAL_WAVES);
      const count = bossWave ? SURVIVAL_BOSS_WAVE_BOTS : this.survivalWaveCount(wave);
      const arena = this.arena || VOX.Arenas.survival;
      for (let i = 0; i < count; i++) {
        const id = 'sw' + wave + '_' + i;
        const old = this.remotes.get(id);
        if (old && old.rig) { try { this.scene.remove(old.rig.root); } catch (e) {} }
        if (old && old.rope) { try { this.scene.remove(old.rope); old.rope.geometry.dispose(); old.rope.material.dispose(); } catch (e) {} }
        const spawn = this.findSurvivalSpawn(arena, i);
        if (!spawn) continue;
        const p = {
          id: id, name: bossWave ? ('APEX BOSS ' + (i + 1)) : ('Wave Bot ' + (i + 1)), bot: true,
          super: bossWave,
          skin: bossWave ? 'shadow' : BOT_SKINS[(wave + i) % BOT_SKINS.length],
          color: bossWave ? '#ff3b3b' : BOT_COLORS[(wave + i) % BOT_COLORS.length],
          team: 1,
        };
        const entry = this.makeRemote(p, spawn);
        entry.bot = true;
        entry.waveEnemy = true;
        entry.waveBoss = bossWave;
        entry.dmgMult = bossWave ? 1 : 0.8;
        entry.spawnPos = { x: spawn.x, y: spawn.y, z: spawn.z };
        entry.lastSafe = { x: spawn.x, y: spawn.y, z: spawn.z };
        entry.spawnDelay = bossWave ? (1.2 + i * 0.7) : (0.9 + i * 0.28);
        entry.weapon = ['sword', 'spear', 'bow', 'missile', 'grapple'][(wave + i) % 5];
        if (bossWave) {
          entry.maxHp = SUPER_BOT_HP;
          entry.potions = POTION_MAX;
          entry.potionCD = 0;
          entry.potionUseCD = 0;
        } else {
          entry.maxHp = Math.min(SURVIVAL_BOT_MAX_HP, SURVIVAL_BOT_BASE_HP + Math.max(0, wave - 1) * SURVIVAL_BOT_HP_STEP);
          entry.potions = 0;
          entry.potionCD = 0;
          entry.potionUseCD = 0;
        }
        entry.hp = entry.maxHp;
        this.remotes.set(id, entry);
        this.bots.push(entry);
      }
      this.botNav = null;
    },

    survivalBodyGround(pos, lastSafe) {
      const src = pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z)
        ? pos : (lastSafe || null);
      if (!src) return null;
      const blocks = this.pworld || [];
      let best = null;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (!b || b.mover || b.isEnclosure || b.t === 'wall') continue;
        const th = b.th === undefined ? 1 : b.th;
        if (!(th > 0) || !(b.w > 0) || !(b.d > 0)) continue;
        if (src.x <= b.x - b.w / 2 || src.x >= b.x + b.w / 2) continue;
        if (src.z <= b.z - b.d / 2 || src.z >= b.z + b.d / 2) continue;
        const top = b.y;
        if (top > src.y + 0.7 || top < src.y - 12) continue;
        if (P.boxHit(this.pworld, src.x, top + 0.25, src.z)) continue;
        if (P.boxHit(this.pworld, src.x, top + 0.9, src.z)) continue;
        if (best === null || top > best) best = top;
      }
      if (best !== null) return { x: src.x, y: best + 0.03, z: src.z };
      if (lastSafe && Number.isFinite(lastSafe.y)) return { x: lastSafe.x, y: lastSafe.y + 0.03, z: lastSafe.z };
      return { x: src.x, y: src.y + 0.02, z: src.z };
    },

    downedBodyPos(e) {
      if (!e) return null;
      if (e.deathPos) return e.deathPos;
      return { x: e.st.x, y: e.st.y, z: e.st.z };
    },

    spawnDownedBody(id, pos, color) {
      if (!pos) return;
      if (!this.downedBodies) this.downedBodies = {};
      if (this.downedBodies[id]) {
        const old = this.downedBodies[id];
        if (old.root) old.root.position.set(pos.x, pos.y, pos.z);
        old.baseY = pos.y;
        return;
      }
      const root = new THREE.Group();
      const mats = [];
      const parts = [];
      const add = (w, h, d, x, y, z, tone) => {
        const mat = new THREE.MeshLambertMaterial({ color: tone || color || '#e9eff7' });
        mats.push(mat);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        root.add(mesh);
        parts.push(mesh);
        return mesh;
      };
      add(0.62, 0.22, 1.02, 0, 0.12, 0.08, color || '#e9eff7');
      add(0.34, 0.3, 0.34, 0, 0.16, -0.66, color || '#e9eff7');
      add(0.18, 0.16, 0.7, -0.4, 0.1, 0.18, color || '#e9eff7');
      add(0.18, 0.16, 0.7, 0.4, 0.1, 0.18, color || '#e9eff7');
      add(0.2, 0.16, 0.78, -0.17, 0.09, 0.84, color || '#e9eff7');
      add(0.2, 0.16, 0.78, 0.17, 0.09, 0.84, color || '#e9eff7');
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x8be02a, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.82, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      root.add(ring);
      mats.push(ringMat);
      root.position.set(pos.x, pos.y, pos.z);
      root.rotation.y = 0.35;
      this.scene.add(root);
      this.downedBodies[id] = {
        root: root, parts: parts, mats: mats, ring: ring, t: 0,
        baseY: pos.y, color: color || '#e9eff7',
      };
    },

    updateDownedBodies(dt) {
      if (!this.downedBodies) return;
      Object.keys(this.downedBodies).forEach((id) => {
        const body = this.downedBodies[id];
        if (!body || !body.root) return;
        body.t += dt;
        const breathe = Math.sin(body.t * 2.1);
        const arm = Math.sin(body.t * 1.35);
        if (body.parts[0]) body.parts[0].scale.y = 1 + breathe * 0.035;
        if (body.parts[2]) body.parts[2].rotation.z = 0.08 + arm * 0.08;
        if (body.parts[3]) body.parts[3].rotation.z = -0.08 - arm * 0.08;
        if (body.parts[1]) body.parts[1].rotation.z = breathe * 0.05;
        if (body.ring) {
          const s = 1 + Math.sin(body.t * 3.2) * 0.08;
          body.ring.scale.set(s, s, s);
          if (body.ring.material) body.ring.material.opacity = 0.35 + (Math.sin(body.t * 3.2) + 1) * 0.12;
        }
      });
    },

    removeDownedBody(id) {
      if (!this.downedBodies) return;
      const body = this.downedBodies[id];
      if (!body) return;
      if (body.root) {
        this.scene.remove(body.root);
        body.root.traverse((child) => {
          if (child.geometry) { try { child.geometry.dispose(); } catch (e) {} }
        });
        if (body.mats) {
          for (let i = 0; i < body.mats.length; i++) {
            try { body.mats[i].dispose(); } catch (e) {}
          }
        }
      }
      delete this.downedBodies[id];
    },

    clearDownedBodies() {
      if (!this.downedBodies) return;
      Object.keys(this.downedBodies).forEach((id) => this.removeDownedBody(id));
    },

    checkSurvivalRevives(dt) {
      if (this.mode !== 'survival' || !this.me) return;
      const me = this.me;
      if (me.dead || me.downed) return;
      for (const [id, e] of this.remotes.entries()) {
        if (e.bot || !e.downed) continue;
        const pos = this.downedBodyPos(e);
        if (!pos) continue;
        const d = Math.hypot(me.st.x - pos.x, me.st.z - pos.z);
        if (d >= SURVIVAL_REVIVE_RANGE || Math.abs(me.st.y - pos.y) >= 4.0) continue;
        if (this.multiplayer && !this.isHost()) {
          if (!this.reviveReqAt) this.reviveReqAt = {};
          const now = performance.now();
          if (now - (this.reviveReqAt[id] || 0) < 400) continue;
          this.reviveReqAt[id] = now;
          this.net.send({ type: 'survival_revive_req', target: id, by: this.myId });
        } else {
          this.reviveSurvivalPlayer(id, { broadcast: true, by: this.myId });
        }
      }
    },

    reviveSurvivalPlayer(id, opts) {
      opts = opts || {};
      if (!this.survival) return;
      const target = id === this.myId ? this.me : this.remotes.get(id);
      if (!target || !target.downed) return;
      if (id !== this.myId && target.bot) return;
      const raw = opts.pos || this.downedBodyPos(target) || target.st;
      const ground = this.survivalBodyGround(raw, target.lastSafe) || { x: raw.x, y: raw.y, z: raw.z };
      const hp = Math.max(1, Math.round(+opts.hp || PLAYER_MAX_HP * 0.6));
      if (id === this.myId) {
        const me = this.me;
        me.downed = false; me.dead = false; me.hp = Math.min(PLAYER_MAX_HP, hp);
        me.invuln = 60; me.reviveT = 0; me.deadUntil = 0;
        me.st.x = ground.x; me.st.y = ground.y + 0.02; me.st.z = ground.z;
        me.st.vx = me.st.vy = me.st.vz = 0; me.st.grapple = null; me.st.ground = true;
        me.st.on = null; me.st.slideT = 0; me.st.boostT = 0;
        me.hookPull = null; me.deathPos = null;
        me.lastSafe = { x: ground.x, y: ground.y, z: ground.z };
        this.playerHook = null;
        this.hitPause = 0; this.attackBuffer = 0; this.attackCD = 0;
        this.spearChargeActive = false; this.spearCharge = 0;
        this.prevLocal = { x: ground.x, y: ground.y, z: ground.z };
        if (this.localRig) this.localRig.root.visible = this.thirdPerson;
        VOX.UI.toast('Revived!', '#8be02a');
      } else {
        const e = target;
        e.downed = false; e.dead = false; e.hp = Math.min(PLAYER_MAX_HP, hp); e.reviveT = 0; e.deadUntil = 0;
        e.st.x = ground.x; e.st.y = ground.y + 0.02; e.st.z = ground.z;
        e.st.vx = e.st.vy = e.st.vz = 0; e.st.grapple = null; e.st.ground = true;
        e.deathPos = null;
        e.cur.x = ground.x; e.cur.y = ground.y; e.cur.z = ground.z;
        e.target.x = ground.x; e.target.y = ground.y; e.target.z = ground.z;
        e.lastSafe = { x: ground.x, y: ground.y, z: ground.z };
        if (e.rig) e.rig.root.visible = true;
        VOX.UI.toast('Revived ' + e.name, '#8be02a');
      }
      if (this.survival && this.survival.downed) delete this.survival.downed[id];
      this.removeDownedBody(id);
      VOX.Audio.play('respawn');
      if (opts.broadcast && this.multiplayer && this.isHost()) {
        this.net.send({
          type: 'survival_revive', target: id, x: ground.x, y: ground.y, z: ground.z,
          hp: hp, by: opts.by || this.myId,
        });
      }
    },

    checkSurvivalFail() {
      if (this.mode !== 'survival' || !this.survival || this.state !== 'playing') return;
      if (this.multiplayer && !this.isHost()) return;
      const players = this.matchPlayers.filter((p) => !p.bot);
      const allDown = players.length > 0 && players.every((p) => {
        if (p.id === this.myId) return !!this.me && this.me.downed;
        const e = this.remotes.get(p.id);
        return e ? !!e.downed : true;
      });
      if (allDown) this.endSurvival(false);
    },

    endSurvival(win) {
      if (!this.survival || this.state === 'finished') return;
      if (this.multiplayer && !this.isHost()) return;
      this.survival.complete = !!win;
      this.survival.failed = !win;
      this.survival.active = false;
      this.hitPause = 0;
      this.shake = 0;
      this.shakeT = 0;
      this.impactFlash = 0;
      this.clearSurvivalEnemies();
      const title = win ? 'SURVIVAL COMPLETE' : 'SURVIVAL FAILED';
      const result = {
        mode: 'survival', winnerId: win ? this.myId : null, scores: this.scoresSnapshot(), title: title,
        survival: { wave: this.survival.wave, maxWaves: this.survival.maxWaves, win: !!win },
      };
      if (this.multiplayer) this.net.send({ type: 'match_over', result: result });
      this.endPvpMatch(result);
    },

    hostEndMatch(winnerId, winnerTeam, title) {
      const result = {
        mode: this.mode, winnerId: winnerId, winnerTeam: winnerTeam,
        scores: this.scoresSnapshot(),
        title: title || (winnerTeam !== null && winnerTeam !== undefined
          ? (winnerTeam === 0 ? 'CYAN TEAM WINS' : 'RED TEAM WINS')
          : (this.nameOf(winnerId) + ' WINS')),
      };
      if (this.multiplayer && this.net.isConnected()) this.net.send({ type: 'match_over', result: result });
      this.endPvpMatch(result);
    },

    endPvpMatch(result) {
      if (this.state === 'finished') return;
      this.state = 'finished';
      if (this.isSurvival()) {
        this.clearSurvivalGhosts();
        this.clearDownedBodies();
        if (this.isHost()) this.clearSurvivalEnemies();
      }
      const mine = this.scores[this.myId] || { kills: 0, deaths: 0 };
      if (mine.kills > this.stats.bestKills) { this.stats.bestKills = mine.kills; this.saveProfile(); }
      this.showPvpResults(result);
    },

    endBotMatch(win) {
      if (this.state === 'finished') return;
      this.state = 'finished';
      const mine = this.scores[this.myId] || { kills: 0, deaths: 0 };
      if (mine.kills > this.stats.bestKills) { this.stats.bestKills = mine.kills; this.saveProfile(); }
      this.showPvpResults({
        mode: 'bot', winnerId: win ? this.myId : (this.bot ? this.bot.id : null),
        scores: this.scoresSnapshot(),
      });
    },

    noteBotAlert(bot, shooterId, shooter, ranged) {
      if (!this.isSurvival() || !bot || !bot.bot || !shooterId || shooterId === bot.id || !shooter) return;
      bot.alert = {
        id: shooterId,
        x: shooter.st.x, y: shooter.st.y, z: shooter.st.z,
        until: performance.now() + SURVIVAL_BOT_MEMORY * 1000,
        ranged: !!ranged,
      };
      bot.lastAttacker = shooterId;
    },

    botAlertEntity(bot) {
      if (!bot || !bot.alert || bot.alert.until <= performance.now()) return null;
      if (this.me && this.me.id === bot.alert.id && !this.me.dead && !this.me.finished && !this.me.downed) return this.me;
      const e = this.remotes.get(bot.alert.id);
      if (e && !e.dead && !e.finished && !e.downed && !e.bot) return e;
      return null;
    },

    botPickTarget(bot) {
      let best = null, bestScore = 1e9;
      const survival = this.isSurvival() && bot && bot.bot;
      const superBot = !!(bot && bot.superBot);
      const alerted = (survival || superBot) ? this.botAlertEntity(bot) : null;
      const useLoad = survival || superBot;
      const load = new Map();
      if (useLoad && this.bots) {
        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (!b || !b.bot || b === bot || !b.botTargetId) continue;
          load.set(b.botTargetId, (load.get(b.botTargetId) || 0) + 1);
        }
      }
      const consider = (e) => {
        if (!e || e === bot || e.id === bot.id || e.dead || e.finished) return;
        if (this.mode === 'survival' && bot.bot && e.bot) return;
        if (this.mode === 'survival' && bot.bot && e.downed) return;
        if (this.mode === 'team' && e.team !== undefined && bot.team !== undefined && (e.team & 1) === (bot.team & 1)) return;
        const d = Math.hypot(e.st.x - bot.st.x, e.st.z - bot.st.z);
        if ((this.mode === 'survival' || superBot) && bot.bot && d > SURVIVAL_BOT_SIGHT) return;
        let score = d;
        if (useLoad) score += (load.get(e.id) || 0) * (survival ? 6 : 4.5);
        if (alerted && e === alerted) score -= survival ? 5 : 3;
        if (score < bestScore) { bestScore = score; best = e; }
      };
      if (this.me && !this.me.dead && !this.me.finished) consider(this.me);
      for (let i = 0; i < this.bots.length; i++) consider(this.bots[i]);
      if (this.isSurvival() || superBot) {
        this.remotes.forEach((e) => { if (e && !e.bot) consider(e); });
      }
      if (useLoad) bot.botTargetId = best ? best.id : null;
      return best;
    },

    botBuildNav() {
      const cells = new Map();
      const world = this.pworld || [];
      for (let i = 0; i < world.length; i++) {
        const b = world[i];
        const th = b.th || 1;
        if (b.mover) continue;
        if (!(th > 0) || !(b.w > 0) || !(b.d > 0)) continue;
        const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2;
        const z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
        for (let cx = Math.floor(x0); cx < Math.ceil(x1); cx++) {
          if (cx + 0.5 <= x0 || cx + 0.5 >= x1) continue;
          for (let cz = Math.floor(z0); cz < Math.ceil(z1); cz++) {
            if (cz + 0.5 <= z0 || cz + 0.5 >= z1) continue;
            const key = cx + ',' + cz;
            let tops = cells.get(key);
            if (!tops) { tops = []; cells.set(key, tops); }
            tops.push(b.y);
          }
        }
      }
      cells.forEach((tops) => tops.sort((a, b) => b - a));
      this.botNav = { cells: cells };
    },

    botCellFloor(cx, cz, fromY) {
      if (!this.botNav) this.botBuildNav();
      const tops = this.botNav.cells.get(cx + ',' + cz);
      if (!tops) return null;
      let best = null;
      for (let i = 0; i < tops.length; i++) {
        const top = tops[i];
        if (top <= fromY + 1.06 && top >= fromY - 2.6 && (best === null || top > best)) best = top;
      }
      return best;
    },

    botCellOpen(cx, cz, top) {
      return !P.boxHit(this.pworld, cx + 0.5, top + 0.04, cz + 0.5);
    },

    botFindPath(bot, target) {
      if (!this.botNav) this.botBuildNav();
      const st = bot.st;
      const sx = Math.floor(st.x), sz = Math.floor(st.z);
      const gx = target.st.x, gy = target.st.y, gz = target.st.z;
      let sy = st.y;
      if (!st.ground) {
        const f = this.botCellFloor(sx, sz, st.y + 0.65);
        if (f !== null) sy = f;
      }
      const h = (x, y, z) => Math.hypot(x + 0.5 - gx, y - gy, z + 0.5 - gz);
      const start = { x: sx, z: sz, y: sy, g: 0, f: h(sx, sy, sz), parent: null, jump: false, closed: false };
      const open = [start];
      const seen = new Map();
      seen.set(sx + ',' + sz + ',' + Math.round(sy * 4), 0);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      let best = start, bestH = start.f, goal = null;
      for (let iter = 0; iter < 560 && open.length; iter++) {
        let oi = 0;
        for (let i = 1; i < open.length; i++) if (open[i].f < open[oi].f) oi = i;
        const cur = open.splice(oi, 1)[0];
        if (cur.closed) continue;
        cur.closed = true;
        const hd = h(cur.x, cur.y, cur.z);
        if (hd < bestH) { bestH = hd; best = cur; }
        if (Math.hypot(cur.x + 0.5 - gx, cur.z + 0.5 - gz) <= 1.55 && Math.abs(cur.y - gy) <= 2.35) {
          goal = cur;
          break;
        }
        for (let d = 0; d < dirs.length; d++) {
          const nx = cur.x + dirs[d][0], nz = cur.z + dirs[d][1];
          if (Math.abs(nx) > 72 || Math.abs(nz) > 72) continue;
          const floor = this.botCellFloor(nx, nz, cur.y);
          if (floor === null) continue;
          if (floor - cur.y > 1.06 || floor - cur.y < -2.6) continue;
          if (!this.botCellOpen(nx, nz, floor)) continue;
          if (d >= 4) {
            const fa = this.botCellFloor(nx, cur.z, cur.y);
            const fb = this.botCellFloor(cur.x, nz, cur.y);
            if (fa === null || fb === null) continue;
            if (Math.abs(fa - cur.y) > 1.06 || Math.abs(fb - cur.y) > 1.06) continue;
          }
          const key = nx + ',' + nz + ',' + Math.round(floor * 4);
          const g = cur.g + (d >= 4 ? 1.414 : 1) + Math.abs(floor - cur.y) * 0.22;
          const prev = seen.get(key);
          if (prev !== undefined && prev <= g + 1e-6) continue;
          seen.set(key, g);
          open.push({
            x: nx, z: nz, y: floor, g: g, f: g + h(nx, floor, nz),
            parent: cur, jump: floor > cur.y + 0.32, closed: false,
          });
        }
      }
      const end = goal || best;
      if (!end || end === start) return [];
      const path = [];
      let node = end;
      while (node && node !== start) {
        path.push({ x: node.x + 0.5, y: node.y, z: node.z + 0.5, jump: !!node.jump });
        node = node.parent;
      }
      path.reverse();
      return path;
    },

    botSafeStep(bot, ux, uz, distance) {
      const st = bot.st;
      const len = Math.hypot(ux, uz) || 1;
      const reach = distance || 1.05;
      const cx = Math.floor(st.x + (ux / len) * reach);
      const cz = Math.floor(st.z + (uz / len) * reach);
      const floor = this.botCellFloor(cx, cz, st.y);
      if (floor === null || floor > st.y + 1.06 || floor < st.y - 2.4) return false;
      return this.botCellOpen(cx, cz, floor);
    },

    botAheadFloor(bot, ux, uz, reach) {
      const st = bot.st;
      const len = Math.hypot(ux, uz) || 1;
      const r = reach || 0.95;
      const cx = Math.floor(st.x + (ux / len) * r);
      const cz = Math.floor(st.z + (uz / len) * r);
      return this.botCellFloor(cx, cz, st.y);
    },

    botVoidAhead(bot, ux, uz) {
      const st = bot.st;
      const len = Math.hypot(ux, uz) || 1;
      const drop = st.ground ? 2.4 : 4.8;
      for (let r = 0.9; r <= 2.4; r += 0.5) {
        const floor = this.botCellFloor(Math.floor(st.x + (ux / len) * r), Math.floor(st.z + (uz / len) * r), st.y, drop);
        if (floor !== null && floor >= st.y - drop && floor <= st.y + 1.2) return false;
      }
      return true;
    },

    botJumpLands(bot, ux, uz) {
      const st = bot.st;
      const len = Math.hypot(ux, uz) || 1;
      const drop = st.ground ? 2.3 : 4.8;
      for (let r = 0.95; r <= 3.2; r += 0.45) {
        const cx = Math.floor(st.x + (ux / len) * r);
        const cz = Math.floor(st.z + (uz / len) * r);
        const floor = this.botCellFloor(cx, cz, st.y, drop);
        if (floor === null) continue;
        if (floor < st.y - drop || floor > st.y + 1.15) continue;
        return this.botCellOpen(cx, cz, floor);
      }
      return false;
    },

    botAdvanced(bot) {
      return this.isSurvival() || !!(bot && bot.superBot);
    },

    botCanPlace(bot) {
      if (!this.allowBuild) return false;
      if (this.mode === 'survival') return !!(bot && bot.superBot);
      return true;
    },

    botHasBlockSupport(cx, top, cz) {
      if (P.boxHit(this.pworld, cx + 0.5, top - 1.01, cz + 0.5)) return true;
      const sides = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
      for (let i = 0; i < 4; i++) {
        const sx = cx + sides[i][0], sz = cz + sides[i][1];
        if (P.boxHit(this.pworld, sx + 0.5, top - 0.5, sz + 0.5)) return true;
      }
      return false;
    },

    botPlace(bot, ux, uz, cover) {
      if (!this.botCanPlace(bot) || bot.cd.build > 0) return false;
      if (bot.waveEnemy && !bot.st.ground) return false;
      const st = bot.st;
      const len = Math.hypot(ux, uz) || 1;
      const off = cover ? 1.65 : 1.15;
      const cx = Math.floor(st.x + (ux / len) * off);
      const cz = Math.floor(st.z + (uz / len) * off);
      if (cx === Math.floor(st.x) && cz === Math.floor(st.z)) return false;
      const base = cover ? Math.floor(st.y + 0.1) + 2 : Math.floor(st.y + 0.3);
      const top = base;
      const cell = [cx, top - 1, cz];
      if (!this.botHasBlockSupport(cx, top, cz)) return false;
      const players = [];
      if (this.me && !this.me.dead) players.push(this.me.st);
      for (let i = 0; i < this.bots.length; i++) if (!this.bots[i].dead) players.push(this.bots[i].st);
      if (!P.canPlaceBlock(this.pworld, cell, players)) return false;
      const b = { x: cx + 0.5, y: top, z: cz + 0.5, w: 1, d: 1, th: cover ? 2 : 1, t: 'stone_brick' };
      bot.cd.build = 0.55;
      this.addBlockObject(b);
      if (this.multiplayer && this.isHost()) this.net.send({ type: 'block_place', b: b });
      VOX.Audio.play('place');
      this.world.spark(b.x, b.y - 0.5, b.z, 0xe9eff7, 5, 2);
      return true;
    },

    botBuildToward(bot, target) {
      if (!this.botAdvanced(bot) || !bot || !target || bot.cd.build > 0) return false;
      const st = bot.st;
      const dx = target.st.x - st.x, dz = target.st.z - st.z;
      const len = Math.hypot(dx, dz) || 1;
      const cx = Math.floor(st.x + (dx / len) * 1.3);
      const cz = Math.floor(st.z + (dz / len) * 1.3);
      if (cx === Math.floor(st.x) && cz === Math.floor(st.z)) return false;
      const top = Math.floor(st.y + 0.1) + 1;
      const cell = [cx, top - 1, cz];
      if (!this.botHasBlockSupport(cx, top, cz)) return false;
      const players = [];
      if (this.me && !this.me.dead) players.push(this.me.st);
      for (let i = 0; i < this.bots.length; i++) if (!this.bots[i].dead) players.push(this.bots[i].st);
      if (!P.canPlaceBlock(this.pworld, cell, players)) return false;
      const b = { x: cx + 0.5, y: top, z: cz + 0.5, w: 1, d: 1, th: 1, t: 'stone_brick' };
      this.addBlockObject(b);
      if (this.multiplayer && this.isHost()) this.net.send({ type: 'block_place', b: b });
      bot.cd.build = 0.42;
      VOX.Audio.play('place');
      this.world.spark(b.x, b.y - 0.5, b.z, 0xe9eff7, 5, 2);
      return true;
    },

    botBridgeToward(bot, target, dirX, dirZ) {
      if (!this.botAdvanced(bot) || !bot || !target || bot.cd.build > 0 || !bot.st.ground) return false;
      const st = bot.st;
      const dx = dirX !== undefined ? dirX : target.st.x - st.x;
      const dz = dirZ !== undefined ? dirZ : target.st.z - st.z;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len, uz = dz / len;
      const players = [];
      if (this.me && !this.me.dead) players.push(this.me.st);
      for (let i = 0; i < this.bots.length; i++) if (!this.bots[i].dead) players.push(this.bots[i].st);
      for (let r = 0.85; r <= 2.8; r += 0.65) {
        const cx = Math.floor(st.x + ux * r);
        const cz = Math.floor(st.z + uz * r);
        const floor = this.botCellFloor(cx, cz, st.y);
        if (floor !== null && floor >= st.y - 1.2) continue;
        const top = Math.floor(st.y + 0.05);
        const cell = [cx, top - 1, cz];
        if (!this.botHasBlockSupport(cx, top, cz)) continue;
        if (!P.canPlaceBlock(this.pworld, cell, players)) continue;
        const b = { x: cx + 0.5, y: top, z: cz + 0.5, w: 1, d: 1, th: 1, t: 'stone_brick' };
        this.addBlockObject(b);
        if (this.multiplayer && this.isHost()) this.net.send({ type: 'block_place', b: b });
        bot.cd.build = 0.18;
        VOX.Audio.play('place', 'bot');
        this.world.spark(b.x, b.y - 0.5, b.z, 0xe9eff7, 5, 2);
        return true;
      }
      return false;
    },

    botAirBridge(bot, target) {
      if (bot.waveEnemy) return false;
      if (!this.botAdvanced(bot) || !bot || !target || !target.st || bot.cd.build > 0 || bot.st.ground) return false;
      const st = bot.st;
      const dx = target.st.x - st.x, dz = target.st.z - st.z;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len, uz = dz / len;
      const players = [];
      if (this.me && !this.me.dead) players.push(this.me.st);
      for (let i = 0; i < this.bots.length; i++) if (!this.bots[i].dead) players.push(this.bots[i].st);
      const top = Math.floor(st.y - 0.05);
      if (top < 0) return false;
      for (let r = 0.85; r <= 2.6; r += 0.55) {
        const cx = Math.floor(st.x + ux * r), cz = Math.floor(st.z + uz * r);
        if (cx === Math.floor(st.x) && cz === Math.floor(st.z)) continue;
        const cell = [cx, top - 1, cz];
        if (!this.botHasBlockSupport(cx, top, cz)) continue;
        if (P.boxHit(this.pworld, cx + 0.5, top - 0.5, cz + 0.5)) continue;
        if (!P.canPlaceBlock(this.pworld, cell, players)) continue;
        const b = { x: cx + 0.5, y: top, z: cz + 0.5, w: 1, d: 1, th: 1, t: 'stone_brick' };
        this.addBlockObject(b);
        if (this.multiplayer && this.isHost()) this.net.send({ type: 'block_place', b: b });
        bot.cd.build = 0.22;
        VOX.Audio.play('place', 'bot');
        this.world.spark(b.x, b.y - 0.5, b.z, 0xe9eff7, 4, 1.6);
        return true;
      }
      return false;
    },

    botTryBreakBlock(bot, target, maxDist) {
      if (!this.botAdvanced(bot) || !bot || !target) return false;
      if (bot.cd.break > 0) return true;
      const eye = C.eye(bot.st, false);
      const dx = target.st.x - eye.x, dy = (target.st.y + 1.0) - eye.y, dz = target.st.z - eye.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const dir = { x: dx / len, y: dy / len, z: dz / len };
      const hit = P.raycastWorld(this.pworld, eye, dir, maxDist || 7, { includeWalls: false });
      if (!hit || !hit.box || !hit.box.placed || hit.box.isEnclosure || hit.box.t === 'wall') return false;
      return this.botBreakBlock(bot, hit.box);
    },

    botBreakCeiling(bot) {
      if (!this.botAdvanced(bot) || !bot || bot.cd.break > 0) return false;
      const st = bot.st;
      const eye = { x: st.x, y: st.y + 1.7, z: st.z };
      const hit = P.raycastWorld(this.pworld, eye, { x: 0, y: 1, z: 0 }, 2.4, { includeWalls: false });
      if (!hit || !hit.box || !hit.box.placed || hit.box.isEnclosure || hit.box.t === 'wall') return false;
      return this.botBreakBlock(bot, hit.box);
    },

    botBreakBlock(bot, b) {
      if (!b) return false;
      if (bot.cd.break > 0) return true;
      if (b.breakMax == null) b.breakMax = 180;
      b.breakDamage = (b.breakDamage || 0) + 36;
      bot.cd.break = 0.4;
      this.showBlockCrack(b);
      this.world.spark(b.x, b.y - 0.5, b.z, 0xff7a45, 7, 2);
      VOX.Audio.play('crack');
      if (b.breakDamage >= b.breakMax) {
        this.world.spark(b.x, b.y - 0.5, b.z, 0xffd23f, 14, 3.4);
        VOX.Audio.play('break');
        this.clearBlockCrack(b);
        this.removeBlockObject(b);
        if (this.multiplayer && this.isHost()) this.net.send({ type: 'block_break', b: { x: b.x, y: b.y, z: b.z, t: b.t } });
        this.botNav = null;
      }
      return true;
    },

    botFrontBlock(bot, targetSt, maxDist) {
      if (!bot || !targetSt) return null;
      const st = bot.st;
      const dx = targetSt.x - st.x, dz = targetSt.z - st.z;
      const flat = Math.hypot(dx, dz);
      if (flat < 0.15) return null;
      const dir = { x: dx / flat, y: 0, z: dz / flat };
      let best = null, bestT = Infinity;
      for (let i = 0; i < 3; i++) {
        const eye = { x: st.x, y: st.y + 0.4 + i * 0.6, z: st.z };
        const hit = P.raycastWorld(this.pworld, eye, dir, maxDist, { includeWalls: false });
        if (!hit || !hit.box) continue;
        const b = hit.box;
        if (!b.placed || b.isEnclosure || b.t === 'wall' || b.mover) continue;
        if (hit.t < bestT) { bestT = hit.t; best = b; }
      }
      return best;
    },

    combatHit(byId, byEnt, target, dmg, w, crit) {
      if (!target || !byEnt || target.dead || target.finished || target.id === byId) return 0;
      let amount = Math.max(1, Math.round(dmg));
      if (target.block) amount = Math.max(1, Math.round(amount * (C.weapon(target.weapon).block || C.SWORD_BLOCK_MULT)));
      if (this.multiplayer && target !== this.me && !target.bot) {
        const yaw = Math.atan2(-(target.st.x - byEnt.st.x), -(target.st.z - byEnt.st.z));
        this.net.send({
          type: 'hit', victim: target.id, dmg: amount, crit: !!crit,
          kb: (w && w.kb) || 0.135, yaw: yaw, by: byId,
          weapon: (w && w.id) || 'sword',
          stun: w && w.id === 'spear' ? (w.stun || 18) : 0,
        });
        target.hitFlash = 12;
        this.world.spark(target.st.x, target.st.y + 1.1, target.st.z, crit ? 0xffd23f : 0xff5c5c, crit ? 12 : 7, 3);
        return amount;
      }
      const applied = C.applyDamage(target, amount);
      if (applied <= 0) return 0;
      if (w && w.id === 'spear') C.stun(target, w.stun || 18);
      const yaw = Math.atan2(-(target.st.x - byEnt.st.x), -(target.st.z - byEnt.st.z));
      const kbMult = this.isSurvival() ? 0.35 : 1;
      const kb = ((w && w.kb) || 0.135) * kbMult;
      target.st.vx -= Math.sin(yaw) * kb;
      target.st.vz -= Math.cos(yaw) * kb;
      target.st.vy = 0.135 * kbMult;
      target.lastAttacker = byId;
      target.lastWeapon = w ? w.id : 'sword';
      target.lastHitAt = performance.now();
      this.noteBotAlert(target, byId, byEnt, !!w && w.id === 'bow');
      target.hitFlash = 12;
      this.world.spark(target.st.x, target.st.y + 1.1, target.st.z, crit ? 0xffd23f : 0xff5c5c, crit ? 12 : 7, 3);
      if (target === this.me) {
        this.impactFrames(!!crit, true);
        if (target.block) VOX.Audio.play('block');
        else VOX.Audio.play('hurt');
        VOX.Audio.play('impact');
        if (target.hp <= 0) this.pvpDeath('kill', byId);
      } else {
        target.swing = Math.max(target.swing || 0, 0.65);
        VOX.Audio.play(crit ? 'crit' : 'hit');
        if (target.hp <= 0) this.onBotDeath(target, byId);
      }
      return applied;
    },

    botHook(bot, target) {
      if (!bot || !target || bot.cd.hook > 0) return false;
      if (!this.botLineClear(bot.st, target.st)) return false;
      bot.cd.hook = this.isSurvival() ? 4.8 : 7.5;
      bot.hookTargetId = target.id;
      bot.hookTtl = 0.55;
      const h = { by: bot.id, x: bot.st.x, y: bot.st.y + 1.1, z: bot.st.z, ttl: 30 };
      if (target === this.me) this.me.hookPull = h;
      else {
        target.hookPull = h;
        if (this.multiplayer && this.isHost() && !target.bot) {
          this.net.send({ type: 'hook', victim: target.id, by: bot.id, x: h.x, y: h.y, z: h.z, ttl: 24 });
        }
      }
      VOX.Audio.play('hookHit', 'bot');
      this.world.spark(target.st.x, target.st.y + 1.1, target.st.z, 0x35e0e8, 8, 2.6);
      return true;
    },

    botAttack(bot, target, dist, clear) {
      if (!clear || bot.block || bot.st.stun > 0) return false;
      const aim = Math.atan2(-(target.st.x - bot.st.x), -(target.st.z - bot.st.z));
      if (Math.abs(angleTo(bot.yaw, aim)) > 0.72) return false;
      const dmgMult = bot.dmgMult != null ? bot.dmgMult : 1;
      const cd = bot.cd;
      if (dist < 3.05 && cd.sword <= 0) {
        const w = C.weapon('sword');
        const crit = C.crit(bot.st);
        cd.sword = 0.85 + Math.random() * 0.35;
        bot.swing = 1;
        VOX.Audio.play('swing');
        this.combatHit(bot.id, bot, target, Math.max(1, Math.round(P.dmgOf(w.damage, crit) * dmgMult)), w, crit);
        return true;
      }
      if (dist >= 3.05 && dist <= 6.35 && cd.spear <= 0) {
        const w = C.weapon('spear');
        cd.spear = 1.35 + Math.random() * 0.3;
        bot.swing = 1;
        VOX.Audio.play('spear');
        const dx = target.st.x - bot.st.x, dz = target.st.z - bot.st.z;
        const len = Math.hypot(dx, dz) || 1;
        const ux = dx / len, uz = dz / len;
        let x = bot.st.x, z = bot.st.z;
        const steps = Math.min(32, Math.floor(Math.max(0, len - 1.5) / 0.18));
        for (let i = 0; i < steps; i++) {
          const nx = x + ux * 0.18, nz = z + uz * 0.18;
          if (P.boxHit(this.pworld, nx, bot.st.y, nz)) break;
          const floor = this.botCellFloor(Math.floor(nx), Math.floor(nz), bot.st.y);
          if (floor === null || Math.abs(floor - bot.st.y) > 1.2) break;
          x = nx; z = nz;
        }
        if (Math.hypot(x - bot.st.x, z - bot.st.z) > 0.1) {
          bot.st.x = x; bot.st.z = z;
          this.world.spark(x, bot.st.y + 0.7, z, 0xd8dee6, 8, 2.6);
        }
        const remain = Math.hypot(target.st.x - bot.st.x, target.st.z - bot.st.z);
        if (remain <= 5.8) this.combatHit(bot.id, bot, target, Math.max(1, Math.round((w.damage + 2) * dmgMult)), w, false);
        return true;
      }
      if (dist > 8 && dist <= 44 && cd.missile <= 0 && Math.random() < (bot.superBot ? 0.12 : 0.055)) {
        const w = C.weapon('missile');
        cd.missile = (bot.superBot ? 8.5 : 12.5) + Math.random() * (bot.superBot ? 3 : 5);
        bot.weapon = 'missile';
        bot.swing = 1;
        this.launchMissile(bot, target, { player: false });
        VOX.Audio.play('missile', 'bot');
        return true;
      }
      const bowRange = (this.isSurvival() || bot.superBot) ? SURVIVAL_BOT_BOW_RANGE : 28;
      if (dist > 5.6 && dist <= bowRange && cd.bow <= 0) {
        const w = C.weapon('bow');
        const eye = C.eye(bot.st, false);
        const ticks = Math.max(1, dist / Math.max(0.2, w.speed));
        const lead = bot.superBot ? 1 : 0.55;
        const tx = target.st.x + (target.st.vx || 0) * ticks * lead;
        const tz = target.st.z + (target.st.vz || 0) * ticks * lead;
        const ty = target.st.y + 1 + 0.5 * w.gravity * ticks * (ticks + 1);
        const dx = tx - eye.x, dy = ty - eye.y, dz = tz - eye.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        const dir = { x: dx / len, y: dy / len, z: dz / len };
        const spread = bot.superBot ? SUPER_BOT_BOW_SPREAD : (this.isSurvival() ? 0.1 : 0);
        if (spread > 0) {
          dir.x += (Math.random() * 2 - 1) * spread;
          dir.y += (Math.random() * 2 - 1) * spread * 0.5;
          dir.z += (Math.random() * 2 - 1) * spread;
          const slen = Math.hypot(dir.x, dir.y, dir.z) || 1;
          dir.x /= slen; dir.y /= slen; dir.z /= slen;
        }
        const muzzle = { x: eye.x + dir.x * 0.55, y: eye.y + dir.y * 0.55, z: eye.z + dir.z * 0.55 };
        if (this.lineBlocked(eye, dir, Math.min(1.0, dist))) return false;
        if (this.pointInSolid(muzzle.x, muzzle.y, muzzle.z)) return false;
        if (this.lineBlocked(muzzle, dir, Math.max(0, Math.min(dist - 0.7, bowRange)))) return false;
        const a = {
          aid: bot.id + ':' + (++this.arrowSeq),
          x: muzzle.x, y: muzzle.y, z: muzzle.z,
          vx: dir.x * w.speed, vy: dir.y * w.speed, vz: dir.z * w.speed,
          ttl: w.ttl, owner: bot.id, remote: false, mesh: null, dmgMult: dmgMult,
        };
        this.spawnArrow(a);
        this.arrows.push(a);
        if (this.multiplayer && this.isHost()) {
          this.net.send({
            type: 'arrow', aid: a.aid, owner: bot.id,
            x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, ttl: a.ttl,
          });
        }
        cd.bow = bot.superBot ? (0.85 + Math.random() * 0.2) : (1.4 + Math.random() * 0.4);
        bot.swing = 1;
        VOX.Audio.play('bow');
        return true;
      }
      return false;
    },

    botGrapple(bot, target, dist, clear) {
      if (bot.cd.grapple > 0 || dist < 7 || clear) return false;
      const st = bot.st;
      const eye = C.eye(st, false);
      const dir = { x: target.st.x - st.x, y: 0.12, z: target.st.z - st.z };
      const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
      dir.x /= len; dir.y /= len; dir.z /= len;
      const hit = P.raycastWorld(this.pworld, eye, dir, 28, { includeWalls: true });
      if (!hit || hit.t < 0.9) return false;
      const anchor = this.botGrappleAnchor(eye, dir, hit);
      if (!anchor) return false;
      st.grapple = anchor;
      st.vx += dir.x * 0.11;
      st.vy += 0.05;
      st.vz += dir.z * 0.11;
      bot.cd.grapple = 5.5;
      if (this.grappleRope) this.grappleRope.visible = true;
      VOX.Audio.play('grapple');
      this.world.spark(anchor.x, anchor.y, anchor.z, 0x35e0e8, 7, 2.5);
      return true;
    },

    botGrappleAnchor(eye, dir, hit) {
      if (!hit || !hit.box) return null;
      let t = hit.t - 0.18;
      if (t < 0.3) t = hit.t - 0.06;
      if (t < 0.12) return null;
      for (let i = 0; i < 10; i++) {
        const px = eye.x + dir.x * t;
        const py = eye.y + dir.y * t;
        const pz = eye.z + dir.z * t;
        if (!P.boxHit(this.pworld, px, py, pz)) return { x: px, y: py, z: pz };
        t -= 0.12;
        if (t < 0.12) return null;
      }
      return null;
    },

    updateBotHookPull(entry) {
      const h = entry.hookPull;
      if (!h || entry.dead) { entry.hookPull = null; return; }
      h.ttl--;
      if (h.ttl <= 0) { entry.hookPull = null; return; }
      let src = this.remotes.get(h.by);
      if (!src && h.by === this.myId && this.me) src = this.me;
      const sx = src ? src.st.x : h.x;
      const sy = src ? src.st.y + 1.1 : h.y;
      const sz = src ? src.st.z : h.z;
      const dx = sx - entry.st.x;
      const dy = sy - (entry.st.y + 1.1);
      const dz = sz - entry.st.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 1.8) {
        const pull = 0.18 / Math.max(1, dist);
        entry.st.vx += dx * pull;
        entry.st.vz += dz * pull;
        entry.st.vy += Math.max(-0.012, dy * pull * 0.6);
      }
    },

    ensureBotRope(bot) {
      if (bot.rope || !THREE) return bot.rope;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0x35e0e8, transparent: true, opacity: 0.85, depthWrite: false });
      const rope = new THREE.Line(geo, mat);
      rope.visible = false;
      rope.frustumCulled = false;
      this.scene.add(rope);
      bot.rope = rope;
      return rope;
    },

    updateBotRope(bot) {
      const rope = this.ensureBotRope(bot);
      if (!rope) return;
      let point = bot.st.grapple;
      if (bot.hookTtl > 0 && bot.hookTargetId) {
        let t = this.remotes.get(bot.hookTargetId);
        if (!t && bot.hookTargetId === this.myId) t = this.me;
        if (t && !t.dead) point = { x: t.st.x, y: t.st.y + 1.1, z: t.st.z };
        else bot.hookTtl = 0;
      }
      if (!point || bot.dead) { rope.visible = false; return; }
      const pos = rope.geometry.attributes.position;
      pos.setXYZ(0, bot.st.x, bot.st.y + 1.45, bot.st.z);
      pos.setXYZ(1, point.x, point.y, point.z);
      pos.needsUpdate = true;
      rope.visible = true;
    },

    botHuntGoal(bot, target) {
      if ((!this.isSurvival() && !(bot && bot.superBot)) || !bot || !bot.bot) return null;
      const alert = bot.alert && bot.alert.until > performance.now() ? bot.alert : null;
      if (target && target.st) return target.st;
      if (alert) return { x: alert.x, y: alert.y, z: alert.z };
      return null;
    },

    botSearchGoal(bot, goal, dt) {
      if (!bot || !bot.ai || !goal) return null;
      const st = bot.st;
      const ai = bot.ai;
      ai.searchT = (ai.searchT || 0) - dt;
      if (!ai.searchGoal || ai.searchT <= 0 ||
          Math.hypot(ai.searchGoal.x - st.x, ai.searchGoal.z - st.z) < 1.3) {
        const base = Math.atan2(goal.z - st.z, goal.x - st.x);
        const angle = base + (Math.random() * 2 - 1) * 1.25;
        const range = 6 + Math.random() * 8;
        ai.searchGoal = {
          x: clamp(st.x + Math.cos(angle) * range, -58, 58),
          y: st.y,
          z: clamp(st.z + Math.sin(angle) * range, -58, 58),
        };
        ai.searchT = 2.1 + Math.random() * 0.9;
      }
      return ai.searchGoal;
    },

    botTowerUp(bot, goal) {
      if (!this.botAdvanced(bot) || !bot || !bot.bot || !goal || bot.cd.tower > 0) return false;
      const st = bot.st;
      if (goal.y - st.y < 1.2 || goal.y - st.y > 80) return false;
      if (Math.hypot(goal.x - st.x, goal.z - st.z) > 4.5) return false;
      if (st.ground || st.y < 1.05) return false;
      const cell = [Math.floor(st.x), Math.floor(st.y) - 1, Math.floor(st.z)];
      if (cell[1] < 0) return false;
      if (!this.botHasBlockSupport(cell[0], cell[1] + 1, cell[2])) return false;
      const players = [];
      if (this.me && !this.me.dead) players.push(this.me.st);
      for (let i = 0; i < this.bots.length; i++) if (!this.bots[i].dead) players.push(this.bots[i].st);
      if (!P.canPlaceBlock(this.pworld, cell, players)) return false;
      const b = { x: cell[0] + 0.5, y: cell[1] + 1, z: cell[2] + 0.5, w: 1, d: 1, th: 1, t: 'stone_brick' };
      this.addBlockObject(b);
      if (this.multiplayer && this.isHost()) this.net.send({ type: 'block_place', b: b });
      VOX.Audio.play('place');
      this.world.spark(b.x, b.y - 0.5, b.z, 0xe9eff7, 4, 1.5);
      bot.cd.tower = 0.22;
      this.botNav = null;
      return true;
    },

    botGrappleTo(bot, goal, dist) {
      if (!this.botAdvanced(bot) || !bot || !bot.bot || !goal || bot.cd.grapple > 0 || dist < 4) return false;
      const st = bot.st;
      const eye = C.eye(st, false);
      const dx = goal.x - eye.x, dy = goal.y + 0.4 - eye.y, dz = goal.z - eye.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const dir = { x: dx / len, y: dy / len, z: dz / len };
      const structures = this.pworld.filter((b) => b && b.placed && b.t !== 'wall' && !b.isEnclosure);
      const hit = P.raycastWorld(structures, eye, dir, 34, { includeWalls: true });
      if (!hit || hit.t < 1.5 || !hit.box) return false;
      const anchor = this.botGrappleAnchor(eye, dir, hit);
      if (!anchor) return false;
      st.grapple = anchor;
      st.vx += dir.x * 0.14;
      st.vy += Math.max(0.04, dir.y * 0.12);
      st.vz += dir.z * 0.14;
      bot.cd.grapple = 6;
      this.ensureBotRope(bot).visible = true;
      VOX.Audio.play('grapple');
      this.world.spark(anchor.x, anchor.y, anchor.z, 0x35e0e8, 6, 2.4);
      return true;
    },

    tickBotPotions(bot, dt) {
      if (!bot || !bot.bot) return;
      const maxHp = bot.maxHp || C.MAX_HP;
      const maxPot = bot.superBot ? POTION_MAX : 0;
      if (maxPot <= 0) return;
      if (bot.potions === undefined) bot.potions = maxPot;
      if (bot.potionCD === undefined) bot.potionCD = 0;
      if (bot.potionUseCD === undefined) bot.potionUseCD = 0;
      bot.potionUseCD = Math.max(0, bot.potionUseCD - dt);
      const threshold = bot.superBot ? SUPER_BOT_POTION_AT : 0.5;
      if (bot.hp > 0 && bot.hp < maxHp * threshold && bot.potions > 0 && bot.potionUseCD <= 0) {
        bot.potions--;
        bot.hp = Math.min(maxHp, bot.hp + POTION_HEAL);
        bot.potionUseCD = POTION_USE_CD;
        bot.hitFlash = 6;
        this.world.spark(bot.st.x, bot.st.y + 1, bot.st.z, 0x8be02a, 8, 2.4);
        VOX.Audio.play('cp', 'bot');
        if (bot.potions < maxPot && bot.potionCD <= 0) bot.potionCD = POTION_REFILL;
      }
      if (bot.potions < maxPot) {
        bot.potionCD = Math.max(0, (bot.potionCD || 0) - dt);
        if (bot.potionCD <= 0) {
          bot.potions = Math.min(maxPot, (bot.potions || 0) + 1);
          bot.potionCD = bot.potions < maxPot ? POTION_REFILL : 0;
        }
      } else bot.potionCD = 0;
    },

    tickBot(bot, dt) {
      const st = bot.st;
      if (!bot || bot.dead || this.state !== 'playing') return;
      C.tickStatus(bot);
      for (const k in bot.cd) bot.cd[k] = Math.max(0, bot.cd[k] - dt);
      if (bot.hookTtl > 0) {
        bot.hookTtl -= dt;
        if (bot.hookTtl <= 0) bot.hookTargetId = null;
      }
      const ai = bot.ai || (bot.ai = {
        strafe: Math.random() < 0.5 ? 1 : -1,
        strafeT: 0.6 + Math.random() * 0.8,
        dodgeCD: 0, jumpHold: 0, stuckT: 0, stuckN: 0,
        path: [], pathT: 0, pathGoal: null, forcePath: false,
        searchGoal: null, searchT: 0, blockT: 0, lastX: st.x, lastZ: st.z,
      });
      const adv = this.botAdvanced(bot);
      if (bot.bot) this.tickBotPotions(bot, dt);
      ai.strafeT -= dt;
      ai.dodgeCD = Math.max(0, ai.dodgeCD - dt);
      ai.pathT = Math.max(0, ai.pathT - dt);
      if (ai.strafeT <= 0) {
        ai.strafe *= -1;
        ai.strafeT = 0.6 + Math.random() * 0.7;
      }
      if (ai.blockT > 0) {
        ai.blockT = Math.max(0, ai.blockT - dt);
        bot.block = true;
      } else bot.block = false;

      if (st.grapple) {
        if (ai.grappleX === undefined) { ai.grappleX = st.x; ai.grappleZ = st.z; ai.grappleT = 0; }
        if (Math.hypot(st.x - ai.grappleX, st.z - ai.grappleZ) > 0.6) {
          ai.grappleX = st.x; ai.grappleZ = st.z; ai.grappleT = 0;
        } else {
          ai.grappleT = (ai.grappleT || 0) + dt;
          if (ai.grappleT > 1.0) { st.grapple = null; ai.grappleT = 0; ai.grappleX = st.x; ai.grappleZ = st.z; }
        }
      } else {
        ai.grappleT = 0; ai.grappleX = st.x; ai.grappleZ = st.z;
      }

      if (bot.spawnDelay > 0) {
        bot.spawnDelay = Math.max(0, bot.spawnDelay - dt);
        bot.block = false;
        const evSpawn = P.tick(st, { yaw: bot.yaw, slow: 1 }, this.pworld, this.voidY);
        if (evSpawn.fell || st.y < (this.basinY || this.voidY + 2)) {
          if (!this.rescueWaveBot(bot)) this.onBotDeath(bot, bot.lastAttacker || null);
          else return;
        }
        bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
        bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
        bot.targetYaw = bot.yaw;
        bot.weapon = 'sword';
        bot.swing = Math.max(0, bot.swing - dt * 5);
        this.updateBotRope(bot);
        this.updateBotLabel(bot);
        return;
      }

      const target = this.botPickTarget(bot);
      if (!target) {
        const ev0 = P.tick(st, { yaw: bot.yaw, slow: 1 }, this.pworld, this.voidY);
        if (ev0.fell || st.y < (this.basinY || this.voidY + 2)) this.onBotDeath(bot, bot.lastAttacker || null);
        bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
        bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
        bot.targetYaw = bot.yaw;
        this.updateBotRope(bot);
        this.updateBotLabel(bot);
        return;
      }

      const huntGoal = this.botHuntGoal(bot, target);
      const dx = target.st.x - st.x, dz = target.st.z - st.z;
      const dist = Math.hypot(dx, dz);
      const dy = target.st.y - st.y;
      const aimYaw = Math.atan2(-dx, -dz);
      const clear = this.botLineClear(st, target.st);
      const lowHp = bot.superBot ? bot.hp < (bot.maxHp || C.MAX_HP) * 0.35 : bot.hp <= 6;
      const frontBlock = !clear ? this.botFrontBlock(bot, target.st, 2.6) : null;
      const breakFront = !!frontBlock;
      const needPath = !breakFront && (!clear || Math.abs(dy) > 1.1);
      const verticalGoal = adv && !!huntGoal && huntGoal.y - st.y > 1.3;
      const towerMode = adv && verticalGoal && dist < 6.5;
      const forceAdvance = adv && !towerMode && !clear;
      const useSearch = false;
      let searchGoal = null;
      if (useSearch && !ai.path.length) searchGoal = this.botSearchGoal(bot, huntGoal || target.st, dt);
      const pathTarget = searchGoal ? { st: { x: searchGoal.x, y: st.y, z: searchGoal.z } } : target;
      const pathX = pathTarget.st.x, pathZ = pathTarget.st.z;

      if (needPath && ai.path.length) {
        while (ai.path.length && Math.hypot(ai.path[0].x - st.x, ai.path[0].z - st.z) < 0.55) ai.path.shift();
      }
      if (!needPath && !useSearch) ai.path.length = 0;
      if ((needPath || useSearch) && ai.pathT <= 0) {
        const goalMoved = !ai.pathGoal || Math.hypot(pathX - ai.pathGoal.x, pathZ - ai.pathGoal.z) > 3.2;
        if (!ai.path.length || goalMoved || ai.forcePath) {
          ai.path = this.botFindPath(bot, pathTarget);
          ai.pathGoal = { x: pathX, z: pathZ };
          ai.pathT = 0.6 + Math.random() * 0.25;
          ai.forcePath = false;
        }
      }

      const next = ai.path[0] || null;
      const movePoint = next || searchGoal;
      const moveDist = movePoint ? Math.hypot(movePoint.x - st.x, movePoint.z - st.z) : dist;
      let moveYaw = aimYaw;
      if (forceAdvance || breakFront) {
        moveYaw = aimYaw;
      } else if (!towerMode && movePoint && moveDist > 0.55) {
        moveYaw = Math.atan2(-(movePoint.x - st.x), -(movePoint.z - st.z));
      }
      bot.yaw += angleTo(bot.yaw, moveYaw) * Math.min(1, dt * 11);
      if (Math.abs(angleTo(bot.yaw, aimYaw)) < 0.12 && clear) {
        bot.pitch = clamp(Math.atan2(target.st.y + 1.2 - (st.y + 1.55), Math.max(0.2, dist)), -1, 1);
      } else bot.pitch *= 0.9;
      bot.targetYaw = bot.yaw;

      const fx = -Math.sin(bot.yaw), fz = -Math.cos(bot.yaw);
      const rx = Math.cos(bot.yaw), rz = -Math.sin(bot.yaw);
      let f = false, b = false, l = false, r = false;
      let wantJump = false;

      const orbit = () => {
        if (adv) {
          if (this.botSafeStep(bot, fx, fz, 0.9)) f = true;
          else if (ai.strafe > 0 && this.botSafeStep(bot, rx, rz, 0.9)) r = true;
          else if (this.botSafeStep(bot, -rx, -rz, 0.9)) l = true;
          return;
        }
        if (ai.strafe > 0 && this.botSafeStep(bot, rx, rz, 0.9)) r = true;
        else if (ai.strafe < 0 && this.botSafeStep(bot, -rx, -rz, 0.9)) l = true;
        else if (this.botSafeStep(bot, -rx, -rz, 0.9)) l = true;
        else if (this.botSafeStep(bot, rx, rz, 0.9)) r = true;
      };

      const bridgeAhead = () => {
        const ux = movePoint ? movePoint.x - st.x : dx;
        const uz = movePoint ? movePoint.z - st.z : dz;
        if (this.botAdvanced(bot) && this.botBridgeToward(bot, target, ux, uz)) {
          ai.forcePath = true;
          ai.pathT = 0;
          return true;
        }
        if (this.botPlace(bot, ux, uz, false)) {
          ai.forcePath = true;
          ai.pathT = 0;
          return true;
        }
        return false;
      };

      if (breakFront) {
        this.botBreakBlock(bot, frontBlock);
        f = true;
      } else if (towerMode) {
        if (st.grapple) st.grapple = null;
        if (dist < 4.3) {
          f = b = l = r = false;
          if (st.ground) {
            wantJump = true;
            if (P.boxHit(this.pworld, st.x, st.y + 1.8, st.z)) this.botBreakCeiling(bot);
          }
          if (!st.ground) {
            this.botTowerUp(bot, huntGoal);
            if (P.boxHit(this.pworld, st.x, st.y + 1.8, st.z)) this.botBreakCeiling(bot);
          }
        } else {
          if (this.botSafeStep(bot, fx, fz, 0.9)) f = true;
          else if (this.botSafeStep(bot, rx, rz, 0.9)) r = true;
          else if (this.botSafeStep(bot, -rx, -rz, 0.9)) l = true;
          if (st.ground && this.botJumpLands(bot, fx, fz)) wantJump = true;
        }
      } else {
        if (verticalGoal && dist > 4 && !st.grapple) this.botGrappleTo(bot, huntGoal, dist);

        if (lowHp && dist < 8 && !verticalGoal) {
          if (this.botSafeStep(bot, -fx, -fz, 0.9)) b = true;
          else orbit();
        } else if (next && moveDist > 0.55) {
          const voidAhead = this.botVoidAhead(bot, fx, fz);
          if (voidAhead) {
            if (bridgeAhead()) f = true;
            else if (this.botGrappleTo(bot, huntGoal, dist) || this.botGrapple(bot, target, dist, false)) f = true;
            else if (this.botSafeStep(bot, rx, rz, 0.9)) r = true;
            else if (this.botSafeStep(bot, -rx, -rz, 0.9)) l = true;
          } else {
            f = true;
            if (next.jump && st.ground && this.botJumpLands(bot, fx, fz)) wantJump = true;
            const floor = this.botCellFloor(Math.floor(next.x), Math.floor(next.z), st.y);
            if (floor !== null && floor > st.y + 0.3 && st.ground && this.botJumpLands(bot, fx, fz)) wantJump = true;
          }
        } else if (searchGoal && moveDist > 2.7) {
          if (!this.botVoidAhead(bot, fx, fz)) f = true;
          else if (bridgeAhead()) f = true;
          else this.botGrappleTo(bot, huntGoal, dist) || this.botGrapple(bot, target, dist, false);
        } else if (moveDist > 2.55) {
          const voidAhead = this.botVoidAhead(bot, fx, fz);
          if (!voidAhead && this.botSafeStep(bot, fx, fz, 0.95)) {
            f = true;
            const ahead = this.botAheadFloor(bot, fx, fz, 0.95);
            if (st.ground && ahead !== null && ahead > st.y + 0.35 && this.botJumpLands(bot, fx, fz)) wantJump = true;
          } else if (this.mode === 'survival' && this.botTryBreakBlock(bot, target)) {
            f = true;
          } else if (voidAhead && this.botGrappleTo(bot, huntGoal, dist)) {
            f = true;
          } else if (!bridgeAhead()) {
            if (this.botSafeStep(bot, rx, rz, 0.9)) r = true;
            else if (this.botSafeStep(bot, -rx, -rz, 0.9)) l = true;
            else if (st.ground && !voidAhead && this.botJumpLands(bot, fx, fz)) wantJump = true;
          }
        } else if (moveDist < 1.45) {
          if (this.botSafeStep(bot, -fx, -fz, 0.9)) b = true;
          else orbit();
        }

      if (adv && !st.ground && !towerMode && !breakFront && dist > 2.2 && st.vy < 0.03 &&
          (this.botVoidAhead(bot, dx, dz) || this.botVoidAhead(bot, fx, fz))) {
        if (this.botAirBridge(bot, target)) f = true;
      }

      if (adv && forceAdvance) {
        const voidAhead = this.botVoidAhead(bot, fx, fz);
        if (!voidAhead && this.botSafeStep(bot, fx, fz, 0.9)) f = true;
        else if (this.botTryBreakBlock(bot, target, 7)) f = true;
        else if (voidAhead && bridgeAhead()) f = true;
        else if (this.botBuildToward(bot, target)) f = true;
        else if (!st.ground && this.botAirBridge(bot, target)) f = true;
        else if (voidAhead && this.botGrappleTo(bot, huntGoal, dist)) f = true;
        else if (this.botSafeStep(bot, rx, rz, 0.9)) r = true;
        else if (this.botSafeStep(bot, -rx, -rz, 0.9)) l = true;
        else if (st.ground && !voidAhead && this.botJumpLands(bot, fx, fz)) wantJump = true;
      } else if (!adv && dist < 3.6 && clear && !lowHp && !searchGoal) {
        orbit();
        if (dist > 2.15) f = true;
      }

        if (st.ground && dist < 3.2 && target.swing > 0.28 && ai.dodgeCD <= 0) {
          ai.dodgeCD = 1.0;
          ai.strafe *= -1;
          if (Math.random() < 0.55 && bot.cd.block <= 0) {
            ai.blockT = 0.32;
            bot.cd.block = 1.4;
            bot.block = true;
          } else wantJump = true;
        }

        if (st.ground && dy > 0.8 && dist < 5 && this.botSafeStep(bot, fx, fz, 1.0)) wantJump = true;
        if (!st.ground && st.vy < 0 && dy > 0.5 && st.airJumps > 0 && ai.dodgeCD <= 0) {
          wantJump = true;
          ai.dodgeCD = 0.8;
        }
      }

      if (!breakFront && !towerMode && needPath && !ai.path.length && dist > 3.2) {
        if (adv) {
          const voidAhead = this.botVoidAhead(bot, fx, fz);
          if (voidAhead && bridgeAhead()) {
            ai.forcePath = true;
            ai.pathT = 0;
          } else if (!this.botTryBreakBlock(bot, target, 7) && !this.botBuildToward(bot, target)) {
            if (!this.botGrappleTo(bot, huntGoal, dist) && voidAhead) this.botGrapple(bot, target, dist, false);
          }
        } else {
          this.botGrapple(bot, target, dist, clear);
          if (!this.botTryBreakBlock(bot, target) && st.ground) this.botPlace(bot, dx, dz, false);
        }
        ai.forcePath = true;
        ai.pathT = 0;
      }

      if (bot.superBot && clear && !bot.block && target && !target.downed && bot.cd.hook <= 0 &&
          dist > 5.5 && dist < 30) {
        this.botHook(bot, target);
      }
      if (!bot.block && (!adv || clear)) {
        this.botAttack(bot, target, dist, clear);
      }
      if (adv && !clear && dist < 24) this.botTryBreakBlock(bot, target, 7);

      if (!this.isSurvival() && st.ground && bot.cd.cover <= 0 && dist > 2.2 && dist < 12 &&
          (lowHp || target.weapon === 'bow' || target.swing > 0.55)) {
        if (this.botPlace(bot, dx, dz, true)) bot.cd.cover = 2.8 + Math.random() * 1.4;
      }

      ai.stuckT += dt;
      if (ai.stuckT >= 0.55) {
        const moved = Math.hypot(st.x - ai.lastX, st.z - ai.lastZ);
        if (moved < 0.1 && (f || b || l || r)) {
          ai.stuckN++;
          ai.forcePath = true;
          ai.pathT = 0;
          ai.strafe *= -1;
          if (st.ground) wantJump = true;
          if (ai.stuckN >= 2) {
            if (adv) this.botTryBreakBlock(bot, target);
            else this.botPlace(bot, dx, dz, false);
            ai.searchGoal = null;
            ai.searchT = 0;
          }
          if (ai.stuckN >= 3) ai.stuckN = 0;
        } else ai.stuckN = 0;
        ai.lastX = st.x;
        ai.lastZ = st.z;
        ai.stuckT = 0;
      }

      if (wantJump) ai.jumpHold = 0.18;
      else ai.jumpHold = Math.max(0, ai.jumpHold - dt);

      const inp = {
        f: f, b: b, l: l, r: r,
        jumpPressed: wantJump && (!towerMode || st.ground),
        jump: ai.jumpHold > 0, sneak: false,
        sprintKey: moveDist > (bot.superBot ? 2.6 : 4.2) && !lowHp && !bot.block,
        yaw: bot.yaw, slow: 1,
      };
      if (st.stun > 0) {
        inp.f = inp.b = inp.l = inp.r = false;
        inp.jumpPressed = inp.jump = inp.sprintKey = false;
      }
      if (bot.waveEnemy && st.ground && inp.f && !st.grapple && this.botVoidAhead(bot, fx, fz) &&
          !this.botSafeStep(bot, fx, fz, 0.95)) {
        if (!this.botBridgeToward(bot, target)) {
          inp.f = false;
          inp.sprintKey = false;
          inp.b = true;
        }
      }
      if (inp.jumpPressed && this.botVoidAhead(bot, fx, fz) && !this.botJumpLands(bot, fx, fz)) {
        inp.jumpPressed = false;
        inp.jump = false;
      }
      const ev = P.tick(st, inp, this.pworld, this.voidY);
      if (st.on && st.on.mover) {
        st.x += st.on._dx || 0; st.y += st.on._dy || 0; st.z += st.on._dz || 0;
      }
      if (ev.fell || st.y < (this.basinY || this.voidY + 2)) {
        if (this.rescueWaveBot(bot)) return;
        this.onBotDeath(bot, bot.lastAttacker || null);
        return;
      }
      if (bot.waveEnemy && st.ground && !this.botVoidAhead(bot, fx, fz)) {
        bot.lastSafe = { x: st.x, y: st.y, z: st.z };
      }
      bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
      bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
      bot.weapon = dist > 5.6 ? (clear ? 'bow' : 'spear') : dist > 3.05 && clear ? 'spear' : 'sword';
      if (bot.cd.missile > 7) bot.weapon = 'missile';
      if (bot.block || st.stun > 0) bot.weapon = 'sword';
      bot.swing = Math.max(0, bot.swing - dt * 5);
      this.updateBotRope(bot);
      this.updateBotLabel(bot);
    },

    botStep(bot, dt, inp, target, clear) {
      const st = bot.st;
      const ev = P.tick(st, inp, this.pworld, this.voidY);
      if (st.on && st.on.mover) {
        st.x += st.on._dx || 0; st.y += st.on._dy || 0; st.z += st.on._dz || 0;
      }
      if (this.isSurvival() && st.ground) {
        const gf = this.botCellFloor(Math.floor(st.x), Math.floor(st.z), st.y, 1.4);
        if (gf !== null && Math.abs(gf - st.y) < 0.5) {
          if (st.on && st.on.placed) {
            bot.solidT = 0;
          } else {
            bot.lastSafe = { x: st.x, y: st.y, z: st.z };
            bot.solidT = (bot.solidT || 0) + dt;
            if (bot.solidT > 3) { bot.fallN = 0; bot.fallFirst = 0; }
          }
        }
      }
      if (ev.fell || st.y < (this.basinY || this.voidY + 2)) {
        const now = performance.now();
        if (this.isSurvival() && bot.lastSafe && now - (bot.lastHitAt || 0) > 1800 &&
            bot.lastSafe.y > (this.voidY || -20) + 1.5) {
          if (!bot.fallFirst) bot.fallFirst = now;
          bot.fallN = (bot.fallN || 0) + 1;
          let safe = null;
          if (bot.fallN >= 2 && now - bot.fallFirst < 8000 && bot.ai && bot.ai.presser &&
              target && target.st && target !== bot && !target.downed) {
            for (let r = 2.2; r <= 4.2 && !safe; r += 1.0) {
              for (let a = 0; a < 8 && !safe; a++) {
                const ang = a * Math.PI / 4;
                const px = target.st.x + Math.cos(ang) * r;
                const pz = target.st.z + Math.sin(ang) * r;
                const spot = this.findSolidSpawnNear(px, pz, bot.yaw);
                if (spot && Math.hypot(spot.x - target.st.x, spot.z - target.st.z) > 1.4) safe = spot;
              }
            }
          }
          if (!safe) {
            safe = bot.lastSafe;
            const gf = this.botCellFloor(Math.floor(safe.x), Math.floor(safe.z), safe.y + 0.8, 5.5);
            if (gf !== null && !P.boxHit(this.pworld, safe.x, gf + 0.04, safe.z) &&
                !P.boxHit(this.pworld, safe.x, gf + 1.6, safe.z)) {
              safe = { x: safe.x, y: gf + 0.02, z: safe.z };
            } else {
              const alt = this.findSolidSpawnNear(safe.x, safe.z, bot.yaw);
              if (alt) safe = alt;
            }
          }
          st.x = safe.x; st.y = safe.y + 0.05; st.z = safe.z;
          st.vx = st.vy = st.vz = 0; st.grapple = null; st.on = null;
          bot.ai.stuckN = 0; bot.ai.path.length = 0; bot.ai.pathT = 0;
          bot.ai.jumpHold = 0; bot.ai.searchGoal = null; bot.ai.searchT = 0;
          if (!safe.placed) bot.lastSafe = { x: safe.x, y: safe.y, z: safe.z };
          this.world.spark(st.x, st.y + 1, st.z, 0x8be02a, 10, 2.5);
        } else {
          this.onBotDeath(bot, bot.lastAttacker || null);
          return;
        }
      }
      const dist = target && target.st ? Math.hypot(target.st.x - st.x, target.st.z - st.z) : 0;
      bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
      bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
      bot.weapon = dist > 5.6 ? (clear ? 'bow' : 'spear') : dist > 3.05 && clear ? 'spear' : 'sword';
      if (bot.cd.missile > 7) bot.weapon = 'missile';
      if (bot.block || st.stun > 0) bot.weapon = 'sword';
      bot.swing = Math.max(0, bot.swing - dt * 5);
      this.updateBotRope(bot);
      this.updateBotLabel(bot);
    },

    tickSimpleBot(bot, dt) {
      const st = bot.st;
      if (!bot || bot.dead || this.state !== 'playing') return;
      if (bot.hp <= 0) { this.onBotDeath(bot, bot.lastAttacker || null); return; }
      C.tickStatus(bot);
      for (const k in bot.cd) bot.cd[k] = Math.max(0, bot.cd[k] - dt);
      if (bot.hookTtl > 0) {
        bot.hookTtl -= dt;
        if (bot.hookTtl <= 0) bot.hookTargetId = null;
      }
      if (!bot.ai) bot.ai = { strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0.6 + Math.random() * 0.8, simpleTarget: null, simpleAt: 0 };
      const ai = bot.ai;
      const now = performance.now();
      let target = ai.simpleTarget;
      if (!target || target.dead || target.finished || target.downed || !target.st || now - (ai.simpleAt || 0) > 600) {
        target = this.botPickTarget(bot);
        ai.simpleTarget = target;
        ai.simpleAt = now;
      }
      if (!target) {
        const ev0 = P.tick(st, { yaw: bot.yaw, slow: 1 }, this.pworld, this.voidY);
        if (ev0.fell || st.y < (this.basinY || this.voidY + 2)) this.onBotDeath(bot, bot.lastAttacker || null);
        bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
        bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
        this.updateBotLabel(bot);
        return;
      }

      const dx = target.st.x - st.x, dz = target.st.z - st.z;
      const dist = Math.hypot(dx, dz);
      const want = Math.atan2(-dx, -dz);
      bot.yaw += angleTo(bot.yaw, want) * Math.min(1, dt * 12);
      bot.pitch = clamp(Math.atan2(target.st.y + 1.4 - (st.y + 1.5), Math.max(0.1, dist)) * 0.6, -1, 1);
      bot.targetYaw = bot.yaw;

      const fx = -Math.sin(bot.yaw), fz = -Math.cos(bot.yaw);
      const rx = Math.cos(bot.yaw), rz = -Math.sin(bot.yaw);
      ai.strafeT = (ai.strafeT || 0) - dt;
      if (ai.strafeT <= 0) {
        ai.strafe *= -1;
        ai.strafeT = 0.7 + Math.random() * 0.8;
      }
      const safe = this.groundAhead(st.x + fx * 0.8, st.z + fz * 0.8, st.y);
      const blocked = P.boxHit(this.pworld, st.x + fx * 0.6, st.y, st.z + fz * 0.6);
      const inp = {
        f: dist > 1.9 && safe, b: false,
        l: !safe && dist > 1.2 && ai.strafe > 0,
        r: !safe && dist > 1.2 && ai.strafe < 0,
        jumpPressed: blocked || (st.ground && dist > 3 && Math.random() < 0.012),
        jump: false, sneak: false, sprintKey: dist > 5, yaw: bot.yaw, slow: 1,
        strafe: dist < 4 ? ai.strafe : 0,
      };
      if (st.stun > 0) {
        inp.f = inp.b = inp.l = inp.r = false;
        inp.jumpPressed = inp.jump = inp.sprintKey = false;
        inp.strafe = 0;
      }
      const ev = P.tick(st, inp, this.pworld, this.voidY);
      if (st.on && st.on.mover) {
        st.x += st.on._dx || 0; st.y += st.on._dy || 0; st.z += st.on._dz || 0;
      }
      if (ev.fell || st.y < (this.basinY || this.voidY + 2)) { this.onBotDeath(bot, bot.lastAttacker || null); return; }
      bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
      bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
      bot.weapon = 'sword';
      if (bot.cd.missile > 7) bot.weapon = 'missile';
      bot.swing = Math.max(0, bot.swing - dt * 5);
      if (st.stun <= 0 && dist > 8 && dist < 40 && bot.cd.missile <= 0 &&
          Math.abs(angleTo(bot.yaw, want)) < 0.9 && this.botLineClear(st, target.st) && Math.random() < 0.02) {
        bot.cd.missile = 13 + Math.random() * 5;
        bot.weapon = 'missile';
        bot.swing = 1;
        this.launchMissile(bot, target, { player: false });
        VOX.Audio.play('missile', 'bot');
      }
      if (st.stun <= 0 && dist < 3.05 && bot.cd.sword <= 0 && Math.abs(angleTo(bot.yaw, want)) < 0.9) {
        const w = C.weapon('sword');
        bot.cd.sword = 0.85 + Math.random() * 0.3;
        bot.swing = 1;
        VOX.Audio.play('swing', 'bot');
        this.combatHit(bot.id, bot, target, Math.max(1, Math.round(w.damage)), w, false);
      }
      this.updateBotLabel(bot);
    },

    botLineClear(st, target) {
      const eye = { x: st.x, y: st.y + 1.55, z: st.z };
      const tx = target.x - eye.x, ty = target.y + 1 - eye.y, tz = target.z - eye.z;
      const len = Math.hypot(tx, ty, tz);
      if (len < 0.3) return true;
      return !this.lineBlocked(eye, { x: tx / len, y: ty / len, z: tz / len }, Math.max(0, len - 0.45));
    },

    groundAhead(x, z, y) {
      for (let i = 0; i < this.pworld.length; i++) {
        const b = this.pworld[i], th = b.th || 1;
        if (x > b.x - b.w / 2 && x < b.x + b.w / 2 &&
            z > b.z - b.d / 2 && z < b.z + b.d / 2 &&
            b.y <= y + 0.35 && b.y - th >= y - 3.2) return true;
      }
      return false;
    },

    respawnBot(bot) {
      if (!bot) return;
      const idx = this.matchPlayers.findIndex((p) => p.id === bot.id);
      const s = this.spawnFor(idx < 0 ? 0 : idx);
      const st = bot.st;
      st.x = s.x; st.y = s.y; st.z = s.z;
      st.vx = st.vy = st.vz = 0; st.ground = false; st.on = null; st.kb = true;
      st.slideT = 0; st.slideCD = 0; st.boostT = 0; st.grapple = null;
      st.airJumps = P.CFG.airJumps; st.coyote = 0; st.jumpCut = false;
      st.jumpBuffer = 0; st.jcd = 0;
      bot.target.x = st.x; bot.target.y = st.y; bot.target.z = st.z;
      bot.cur.x = st.x; bot.cur.y = st.y; bot.cur.z = st.z;
      bot.hp = bot.maxHp || C.MAX_HP; bot.invuln = 60; bot.lastHit = 0; bot.dead = false;
      bot.lastAttacker = null; bot.alert = null; bot.spawnDelay = 0;
      bot.botTargetId = null;
      bot.potions = bot.superBot ? POTION_MAX : 0; bot.potionCD = 0; bot.potionUseCD = 0;
      bot.hookPull = null; bot.hookTargetId = null; bot.hookTtl = 0;
      bot.block = false; bot.swing = 0; bot.weapon = 'sword'; bot.attackCD = 99;
      bot.yaw = s.yaw || 0; bot.targetYaw = bot.yaw; bot.pitch = 0; bot.ai = null;
      for (const k in bot.cd) bot.cd[k] = 0;
      if (bot.rig) bot.rig.root.visible = true;
      if (bot.rope) bot.rope.visible = false;
      this.updateBotLabel(bot);
    },

    updateBotLabel(bot) {
      if (!bot.rig) return;
      const now = performance.now();
      if (!bot._labelAt || now - bot._labelAt > 300) {
        bot._labelAt = now;
        bot.rig.setLabel(bot.name, Math.max(0, bot.hp), bot.maxHp || C.MAX_HP);
      }
    },

    placeBlock() {
      if (!this.allowBuild || this.useCD > 0 || !this.me || this.me.dead) return;
      if (!this.unlimitedBuild && this.mode !== 'bridge' && this.mode !== 'survival' && !this.isPvp() && this.placedCount >= 120) return;
      this.useCD = this.mode === 'creative' ? 2 : 5;
      const eye = C.eye(this.me.st, false);
      const dir = C.dirFrom(this.me.yaw, this.me.pitch);
      const hit = P.raycastWorld(this.pworld, eye, dir, P.CFG.reach);
      if (!hit) return;
      if (this.mode === 'survival' && hit.box && hit.box.placed && hit.box.breakDamage > 0) {
        this.clearBlockCrack(hit.box);
        hit.box.breakDamage = 0;
        VOX.Audio.play('place');
        this.world.spark(hit.box.x, hit.box.y - 0.5, hit.box.z, 0x8be02a, 8, 2.2);
        VOX.UI.toast('Patched block', '#8be02a');
        return;
      }
      const players = [];
      if (this.me) players.push(this.me.st);
      this.remotes.forEach((e) => { if (!e.dead) players.push(e.st); });
      if (!P.canPlaceBlock(this.pworld, hit.placeCell, players)) return;
      const cell = hit.placeCell;
      const b = { x: cell[0] + 0.5, y: cell[1] + 1, z: cell[2] + 0.5, w: 1, d: 1, th: 1, t: this.activeBlockType() };
      this.addBlockObject(b);
      VOX.Audio.play('place');
      this.world.spark(b.x, b.y - 0.5, b.z, 0xffffff, 4, 2);
      if (this.multiplayer) this.net.send({ type: 'block_place', b: b });
    },

    breakBlock() {
      if (!this.allowBuild || this.useCD > 0 || !this.me || this.me.dead) return;
      this.useCD = 5;
      const eye = C.eye(this.me.st, false);
      const dir = C.dirFrom(this.me.yaw, this.me.pitch);
      const hit = P.raycastWorld(this.pworld, eye, dir, P.CFG.reach);
      if (!hit || !hit.box) return;
      const b = hit.box;
      if (!b.placed || b.t === 'wall' || b.isStart || b.isFinish || b.isEnclosure || b.mover) return;
      this.world.spark(b.x, b.y - 0.5, b.z, 0xd9c6a0, 8, 2.5);
      VOX.Audio.play('break');
      this.removeBlockObject(b);
      if (this.multiplayer) this.net.send({ type: 'block_break', b: { x: b.x, y: b.y, z: b.z, t: b.t } });
    },

    addBlockObject(b) {
      b.placed = true;
      if (this.mode === 'survival' && b.t !== 'wall' && !b.isEnclosure) {
        b.breakMax = b.breakMax || 180;
        b.breakDamage = b.breakDamage || 0;
      }
      this.blocks.push(b);
      this.pworld.push(b);
      this.world.addBox(b);
      this.placedCount = (this.placedCount || 0) + 1;
      if (this.botNav && b.w === 1 && b.d === 1) {
        const key = Math.floor(b.x) + ',' + Math.floor(b.z);
        let tops = this.botNav.cells.get(key);
        if (!tops) { tops = []; this.botNav.cells.set(key, tops); }
        tops.push(b.y);
        tops.sort((a, c) => c - a);
      } else {
        this.botNav = null;
      }
    },

    removeBlockObject(b) {
      let i = this.pworld.indexOf(b);
      if (i >= 0) this.pworld.splice(i, 1);
      i = this.blocks.indexOf(b);
      if (i >= 0) this.blocks.splice(i, 1);
      if (!this.world.removeBox(b)) {
        this.world.build(this.blocks, this.theme);
        this.world.setQuality(this.settings.quality);
      }
      this.placedCount = Math.max(0, (this.placedCount || 0) - 1);
      this.botNav = null;
    },

    onRemotePlace(b) {
      if (!this.allowBuild || !b) return;
      this.addBlockObject(Object.assign({}, b));
      VOX.Audio.play('place');
    },

    onRemoteBreak(d) {
      if (!this.allowBuild || !d) return;
      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        if (!b.placed) continue;
        if (Math.abs(b.x - d.x) < 0.01 && Math.abs(b.y - d.y) < 0.01 &&
            Math.abs(b.z - d.z) < 0.01 && b.t === d.t) {
          this.removeBlockObject(b);
          VOX.Audio.play('break');
          break;
        }
      }
    },

    updateHeldSlot() {
      if (this.isBuildSlot()) {
        const type = this.activeBlockType();
        if (this.viewmodel) this.viewmodel.setSlot(1, type);
        if (this.localRig) this.localRig.setHeldSlot(1, type);
        return;
      }
      const weapon = (this.me && this.me.weapon) || 'sword';
      if (this.viewmodel && this.viewmodel.setWeapon) this.viewmodel.setWeapon(weapon);
      if (this.localRig && this.localRig.setWeapon) this.localRig.setWeapon(weapon);
    },

    initGrappleRope() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0x35e0e8, transparent: true, opacity: 0.92, depthWrite: false });
      this.grappleRope = new THREE.Line(geo, mat);
      this.grappleRope.visible = false;
      this.grappleRope.frustumCulled = false;
      this.scene.add(this.grappleRope);
    },

    startGrapple() {
      const me = this.me;
      if (!me || me.dead || me.finished || me.st.stun > 0 || this.state !== 'playing' || me.st.grapple || this.playerHook) return;
      if (this.grappleCD > 0) return;
      const eye = C.eye(me.st, !!this.keys.ShiftLeft);
      const dir = C.dirFrom(me.yaw, me.pitch);
      if (this.canFight()) {
        const target = this.pickHookTarget(eye, dir, 80);
        if (target) {
          this.startPlayerHook(target);
          return;
        }
      }
      const hit = P.raycastWorld(this.pworld, eye, dir, 30);
      if (!hit) {
        this.grappleCD = 6;
        VOX.Audio.play('miss');
        return;
      }
      const px = eye.x + dir.x * Math.max(0.4, hit.t - 0.08);
      const py = eye.y + dir.y * Math.max(0.4, hit.t - 0.08);
      const pz = eye.z + dir.z * Math.max(0.4, hit.t - 0.08);
      me.st.grapple = { x: px, y: py, z: pz };
      me.st.vx += dir.x * 0.12;
      me.st.vy += Math.max(0, dir.y) * 0.08;
      me.st.vz += dir.z * 0.12;
      if (this.grappleRope) this.grappleRope.visible = true;
      VOX.Audio.play('grapple');
      this.world.spark(px, py, pz, 0x35e0e8, 7, 2.5);
    },

    pickHookTarget(eye, dir, maxDist) {
      let best = null;
      for (const entry of this.remotes.values()) {
        if (entry.dead || !this.isEnemy(entry)) continue;
        const t = C.hitTest(eye, dir, entry.st, maxDist, 0.9);
        if (t < 0 || this.lineBlocked(eye, dir, t - 0.3)) continue;
        if (!best || t < best.t) best = { entry: entry, t: t };
      }
      return best ? best.entry : null;
    },

    startPlayerHook(target) {
      const me = this.me;
      if (!me || !target) return;
      const ttl = 16;
      this.playerHook = { id: target.id, ttl: ttl };
      this.grappleCD = ttl;
      me.st.grapple = null;
      if (this.grappleRope) this.grappleRope.visible = true;
      VOX.Audio.play('hookHit');
      this.world.spark(target.st.x, target.st.y + 1.1, target.st.z, 0x35e0e8, 9, 3);
      if (this.multiplayer && target.id !== 'bot') {
        this.net.send({
          type: 'hook', victim: target.id, by: this.myId, ttl: ttl,
          x: me.st.x, y: me.st.y + 1.1, z: me.st.z,
        });
      }
    },

    tickPlayerHook() {
      const hook = this.playerHook;
      if (!hook) return;
      const me = this.me;
      if (!me || this.state !== 'playing' || me.dead) {
        this.releaseGrapple(false);
        return;
      }
      hook.ttl--;
      const target = this.remotes.get(hook.id);
      if (!target || target.dead || hook.ttl <= 0) {
        this.releaseGrapple();
        return;
      }
      const tst = target.st;
      const dx = me.st.x - tst.x;
      const dy = (me.st.y + 1.1) - (tst.y + 1.1);
      const dz = me.st.z - tst.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 2.5) {
        const pull = 0.18 / Math.max(1, dist);
        tst.vx += dx * pull;
        tst.vz += dz * pull;
        tst.vy += Math.max(-0.012, dy * pull * 0.6);
      }
    },

    updateHookPull() {
      const me = this.me;
      if (!me || !me.hookPull) return;
      if (this.state !== 'playing' || me.dead) { me.hookPull = null; return; }
      const h = me.hookPull;
      h.ttl--;
      if (h.ttl <= 0) { me.hookPull = null; return; }
      const src = this.remotes.get(h.by);
      const sx = src ? src.st.x : h.x;
      const sy = src ? src.st.y + 1.1 : h.y;
      const sz = src ? src.st.z : h.z;
      const dx = sx - me.st.x;
      const dy = sy - (me.st.y + 1.1);
      const dz = sz - me.st.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 1.8) {
        const len = dist || 1;
        if (this.lineBlocked({ x: sx, y: sy, z: sz }, { x: dx / len, y: dy / len, z: dz / len }, Math.max(0, dist - 0.6))) {
          me.hookPull = null;
          return;
        }
        const pull = 0.18 / Math.max(1, dist);
        me.st.vx += dx * pull;
        me.st.vz += dz * pull;
        me.st.vy += Math.max(-0.012, dy * pull * 0.6);
      }
    },

    receiveHook(msg) {
      const me = this.me;
      if (!me || me.dead || me.finished || this.state !== 'playing' || !this.canFight()) return;
      if (!msg || msg.by === this.myId) return;
      const sx = Number.isFinite(msg.x) ? msg.x : me.st.x;
      const sy = Number.isFinite(msg.y) ? msg.y : me.st.y + 1.1;
      const sz = Number.isFinite(msg.z) ? msg.z : me.st.z;
      const hdx = me.st.x - sx, hdy = (me.st.y + 1.1) - sy, hdz = me.st.z - sz;
      const hlen = Math.hypot(hdx, hdy, hdz) || 1;
      if (this.lineBlocked({ x: sx, y: sy, z: sz }, { x: hdx / hlen, y: hdy / hlen, z: hdz / hlen }, Math.max(0, hlen - 0.6))) return;
      me.hookPull = {
        by: msg.by || null,
        x: sx, y: sy, z: sz,
        ttl: Math.max(1, Math.min(60, msg.ttl || 32)),
      };
      me.hitFlash = 8;
      VOX.Audio.play('hookHit');
      this.world.spark(me.st.x, me.st.y + 1.1, me.st.z, 0x35e0e8, 7, 2.5);
    },

    receiveHookEnd(msg) {
      const me = this.me;
      if (!me || !me.hookPull) return;
      if (msg && msg.by && me.hookPull.by && msg.by !== me.hookPull.by) return;
      me.hookPull = null;
    },

    releaseGrapple(cooldown) {
      const me = this.me;
      if (this.playerHook) {
        const hook = this.playerHook;
        this.playerHook = null;
        if (this.multiplayer && hook.id !== 'bot') {
          this.net.send({ type: 'hook_end', victim: hook.id, by: this.myId });
        }
      }
      if (me && me.st) me.st.grapple = null;
      if (this.grappleRope) this.grappleRope.visible = false;
      if (cooldown !== false) this.grappleCD = Math.max(this.grappleCD || 0, 6);
    },

    updateGrappleVisual(rp) {
      const me = this.me;
      const rope = this.grappleRope;
      if (!rope) return;
      let g = me && me.st && me.st.grapple;
      if (this.playerHook) {
        const target = this.remotes.get(this.playerHook.id);
        if (target && !target.dead) g = { x: target.st.x, y: target.st.y + 1.1, z: target.st.z };
      }
      if (!g || this.state !== 'playing') { rope.visible = false; return; }
      const pos = rope.geometry.attributes.position;
      pos.setXYZ(0, rp.x, rp.y + 1.5, rp.z);
      pos.setXYZ(1, g.x, g.y, g.z);
      pos.needsUpdate = true;
      rope.visible = true;
    },

    selfPlayer(id) {
      return { id: id || this.myId, name: this.profile.name, skin: this.profile.skin, color: this.profile.color, team: 0 };
    },

    spawnFor(index) {
      if (this.level && (this.mode === 'solo' || this.mode === 'race')) {
        const s = this.level.spawns[index] || this.level.spawns[0];
        return { x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0 };
      }
      const arena = this.arena;
      if (!arena) return { x: 0, y: 2, z: 0, yaw: 0 };
      let si = index;
      if (this.mode === 'team') {
        const meP = this.matchPlayers[index];
        const team = meP ? (meP.team & 1) : 0;
        const same = this.matchPlayers.filter((p) => (p.team & 1) === team);
        const k = same.indexOf(meP);
        si = (team === 0 ? 0 : 1) + (k > 0 ? 2 : 0);
      }
      let s = arena.spawns[si];
      if (!s) {
        const total = Math.max(arena.spawns.length, this.matchPlayers.length || index + 1);
        const ang = (index / total) * Math.PI * 2;
        const rad = 28 + (index % 2) * 3;
        s = { x: Math.sin(ang) * rad, y: 2, z: Math.cos(ang) * rad, yaw: ang };
      }
      const spawn = { x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0 };
      return this.isPvp() ? this.sanitizeSpawn(spawn) : spawn;
    },

    sanitizeSpawn(spawn) {
      const x = spawn.x, z = spawn.z;
      let y = spawn.y, groundTop = -Infinity;
      const blocks = this.pworld || [];
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const th = b.th === undefined ? 1 : b.th;
        if (x <= b.x - b.w / 2 + 0.3 || x >= b.x + b.w / 2 - 0.3) continue;
        if (z <= b.z - b.d / 2 + 0.3 || z >= b.z + b.d / 2 - 0.3) continue;
        if (b.y <= y + 0.25 && b.y > groundTop) groundTop = b.y;
      }
      if (isFinite(groundTop)) y = Math.max(y, groundTop + 0.02);
      for (let pass = 0; pass < 10; pass++) {
        let blocked = false;
        for (let i = 0; i < blocks.length; i++) {
          const b = blocks[i];
          const th = b.th === undefined ? 1 : b.th;
          if (x <= b.x - b.w / 2 + 0.25 || x >= b.x + b.w / 2 - 0.25) continue;
          if (z <= b.z - b.d / 2 + 0.25 || z >= b.z + b.d / 2 - 0.25) continue;
          if (b.y - th < y + 1.9 && b.y > y + 0.2) { blocked = true; break; }
        }
        if (!blocked) break;
        y += 0.5;
      }
      return { x: x, y: y, z: z, yaw: spawn.yaw || 0 };
    },

    encloseMap(blocks) {
      if (!blocks || !blocks.length) return;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const th = b.th === undefined ? 1 : b.th;
        minX = Math.min(minX, b.x - b.w / 2);
        maxX = Math.max(maxX, b.x + b.w / 2);
        minZ = Math.min(minZ, b.z - b.d / 2);
        maxZ = Math.max(maxZ, b.z + b.d / 2);
        minY = Math.min(minY, b.y - th);
        maxY = Math.max(maxY, b.y);
      }
      if (!isFinite(minX)) return;

      const arenaId = this.arena ? this.arena.id : 'parkour';
      const palettes = {
        sky: { top: 'grass', wall: 'stone_brick' },
        courtyard: { top: 'grass', wall: 'stone_brick' },
        sumo: { top: 'planks', wall: 'stone_brick' },
        bridge: { top: 'wool_blue', wall: 'stone_brick' },
        inferno: { top: 'netherrack', wall: 'nether_brick' },
        frostbite: { top: 'snow', wall: 'prismarine' },
        citadel: { top: 'deepslate', wall: 'stone_brick' },
        dunes: { top: 'sandstone', wall: 'sandstone' },
        parkour: { top: (this.theme && this.theme.ground) || 'grass', wall: (this.theme && this.theme.accent) || 'stone_brick' },
      };
      const pal = palettes[arenaId] || palettes.parkour;
      const safeFloor = this.isPvp() && this.mode !== 'bridge';
      const margin = 6;
      const x0 = minX - margin, x1 = maxX + margin;
      const z0 = minZ - margin, z1 = maxZ + margin;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const baseTop = safeFloor ? minY - 0.05 : Math.max(this.voidY + 1, minY - 5);
      const baseTh = 2;
      const triggerTh = 1.2;
      const triggerTop = baseTop + triggerTh;
      const rimTop = baseTop + 3.5;
      const barrierTop = maxY + 8;
      const wallW = 1;

      blocks.push({
        x: cx, y: baseTop, z: cz, w: x1 - x0, d: z1 - z0, th: baseTh,
        t: pal.top, isEnclosure: true,
      });
      if (!safeFloor) {
        blocks.push({
          x: cx, y: triggerTop, z: cz, w: x1 - x0 - 2, d: z1 - z0 - 2, th: triggerTh,
          t: 'wall', hazard: true, isBasin: true, isEnclosure: true,
        });
      }

      const addRim = (x, z, w, d) => {
        blocks.push({ x: x, y: rimTop, z: z, w: w, d: d, th: rimTop - baseTop, t: pal.wall, isEnclosure: true });
        if (barrierTop > rimTop) {
          blocks.push({ x: x, y: barrierTop, z: z, w: w, d: d, th: barrierTop - rimTop, t: 'wall', isEnclosure: true });
        }
      };
      const sideD = z1 - z0;
      const endW = x1 - x0 - wallW;
      addRim(x0, cz, wallW, sideD);
      addRim(x1, cz, wallW, sideD);
      addRim(cx, z0, endW, wallW);
      addRim(cx, z1, endW, wallW);

      this.basinY = safeFloor ? this.voidY - 1 : triggerTop;
      this.enclosure = {
        baseTop: baseTop, rimTop: rimTop, wallTop: maxY + 10,
        x0: x0, x1: x1, z0: z0, z1: z1, wallType: pal.wall,
      };
    },

    setupMatch(config) {
      this.cleanupMatch();
      this.matchConfig = config;
      this.mode = config.mode;
      this.downedBodies = {};
      VOX.Audio.suppressNonLocal = this.isSurvival();
      this.ffaTime = config.ffaTime === 600 ? 600 : (config.ffaTime || 300);
      this.scoresVisible = false;
      this.matchPlayers = config.players.map((p) => Object.assign({}, p));
      this.myIndex = Math.max(0, this.matchPlayers.findIndex((p) => p.id === this.myId));
      this.scores = {};
      this.matchPlayers.forEach((p) => { this.scores[p.id] = { kills: 0, deaths: 0 }; });
      this._statK = 0;
      this._statD = 0;
      this.raceResults = [];
      this.placedCount = 0;
      this.selected = config.mode === 'creative' ? 4 : 0;
      this.customBlocks = null;
      this.unlimitedBuild = config.mode === 'creative';
      this.botNav = null;
      this.inspectId = null;
      this.swing = 0;
      this.attackCD = 0;
      this.attackBuffer = 0;
      this.spearCharge = 0;
      this.spearChargeActive = false;
      this.useCD = 0;
      this.boostCD = 0;
      this.grappleCD = 0;
      this.playerHook = null;
      this.arrows = [];
      this.arrowSeq = 0;
      this.missiles = [];
      this.missileSeq = 0;
      this.cracks = [];
      this.slidePressed = false;
      this.grappleHeld = false;
      this.hitPause = 0;
      this.shake = 0;
      this.shakeT = 0;
      this.impactFlash = 0;
      this.moveT = 0;
      this.acc = 0;
      this.stepT = 0;
      this.hudAcc = 0;
      this.lastStateSent = 0;
      this.level = null;
      this.arena = null;
      this.potions = POTION_MAX;
      this.potionCD = 0;
      this.survival = null;

      const mode = config.mode;
      this.multiplayer = (mode === 'race' || mode === 'duel' || mode === 'team' || mode === 'ffa' || mode === 'creative' || mode === 'survival') && this.net.isConnected();
      let blocks;
      if (mode === 'survival') {
        this.survival = Object.assign({
          wave: 0, maxWaves: SURVIVAL_WAVES, prep: SURVIVAL_PREP, prepLeft: SURVIVAL_PREP,
          active: false, complete: false, failed: false, downed: {},
          bossNext: false, _bossWarnSec: null,
        }, config.survival || {});
        this.survival.downed = this.survival.downed || {};
      }

      if (mode === 'solo' || mode === 'race') {
        const level = LG.generate(config.seed >>> 0, {
          difficulty: config.difficulty || 'standard',
          theme: config.theme || '',
        });
        this.level = level;
        blocks = level.blocks;
        this.theme = level.theme;
        this.levelName = level.name;
        this.cpTotal = level.checkpoints.length;
        this.voidY = P.CFG.voidY;
        this.allowBuild = false;
      } else {
        const arena = VOX.Arenas[config.arena] || VOX.Arenas.field;
        this.arena = arena;
        blocks = arena.build();
        if (config.customBlocks && config.customBlocks.length) {
          for (let i = 0; i < config.customBlocks.length; i++) {
            blocks.push(Object.assign({}, config.customBlocks[i], { placed: true }));
          }
          this.customBlocks = config.customBlocks.map((b) => Object.assign({}, b));
        }
        this.theme = arena.theme;
        this.levelName = arena.name;
        this.cpTotal = 0;
        this.voidY = arena.voidY;
        this.allowBuild = mode === 'bridge' || this.isPvp();
        this.unlimitedBuild = mode === 'creative' || mode === 'survival' || this.isPvp();
      }

      if (this.arena && this.arena.noEnclose) {
        this.basinY = this.voidY - 1;
        this.enclosure = null;
      } else {
        this.encloseMap(blocks);
      }

      this.blocks = blocks;
      this.pworld = blocks.filter((b) => !b.hazard);
      this.hazards = blocks.filter((b) => b.hazard);
      this.movers = blocks.filter((b) => b.mover);
      this.world.build(blocks, this.theme);
      if (this.level && this.enclosure) this.world.buildEnclosure(this.enclosure, this.enclosure.wallType);
      this.world.setQuality(this.settings.quality);

      const meInfo = this.matchPlayers[this.myIndex] || this.selfPlayer(this.myId);
      this.me = {
        id: this.myId, name: meInfo.name, skin: meInfo.skin, color: meInfo.color,
        team: meInfo.team & 1,
        st: P.createState(0, 2, 0), yaw: 0, pitch: 0,
        hp: this.mode === 'survival' ? PLAYER_MAX_HP : C.MAX_HP, invuln: 0, lastHit: 0, hitFlash: 0,
        dead: false, deadUntil: 0, downed: false, reviveT: 0, lastAttacker: null,
        cp: 0, falls: 0, finished: false, finishTime: 0,
        block: false, swing: 0, weapon: 'sword',
      };
      const spawn = this.spawnFor(this.myIndex);
      this.spawnPoint = { x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw };
      this.me.yaw = spawn.yaw;
      this.placeAtSpawn();

      this.localRig = VOX.Player.createPlayerRig({
        skin: this.profile.skin, name: this.profile.name,
        teamColor: this.myTeamColor(), showTag: true, swordTier: 'diamond',
      });
      this.localRig.root.position.set(spawn.x, spawn.y, spawn.z);
      if (mode === 'bridge') this.localRig.setHeldSlot(1, HOTBAR[0].type);
      else if (this.localRig.setWeapon) this.localRig.setWeapon('sword');
      this.scene.add(this.localRig.root);
      this.localRig.root.visible = this.thirdPerson;

      this.viewmodel = VOX.Player.createViewmodel(this.profile.skin);
      if (this.viewmodel.holder) this.viewmodel.holder.scale.setScalar(0.46);
      if (mode === 'bridge') this.viewmodel.setSlot(1, HOTBAR[0].type);
      else if (this.viewmodel.setWeapon) this.viewmodel.setWeapon('sword');
      if (mode === 'creative') this.updateHeldSlot();

      this.remotes = new Map();
      this.bot = null;
      this.bots = [];
      for (let i = 0; i < this.matchPlayers.length; i++) {
        const p = this.matchPlayers[i];
        if (p.id === this.myId) continue;
        const entry = this.makeRemote(p, this.spawnFor(i));
        this.remotes.set(p.id, entry);
        if (mode === 'bot' || p.bot) {
          entry.bot = true;
          entry.superBot = !!p.super;
          if (this.multiplayer && !this.isHost()) {
            entry.ghost = true;
          } else {
            this.bots.push(entry);
          }
          if (mode === 'bot' && !this.bot && !entry.ghost) this.bot = entry;
        }
      }

      this.state = mode === 'bridge' ? 'playing' : 'countdown';
      this.countdownEnd = performance.now() + 3300;
      this.lastCount = 99;
      this.matchStart = mode === 'bridge' ? performance.now() : 0;
      this.thirdPerson = !!this.settings.tp;

      VOX.UI.setHudMode(mode);
      VOX.UI.showHud(true);
      VOX.UI.hideOverlay();
      VOX.UI.hideCountdown();
      this.hud = {};
      this.buildHud(performance.now());
      VOX.UI.updateHUD(this);
      this.requestLock();
    },

    makeRemote(p, spawn) {
      const color = this.mode === 'team' ? TEAM_COLORS[p.team & 1] : (p.color || '#e9eff7');
      const rig = VOX.Player.createPlayerRig({
        skin: p.skin, name: p.name, teamColor: color, showTag: true, swordTier: 'iron',
      });
      rig.root.position.set(spawn.x, spawn.y, spawn.z);
      this.scene.add(rig.root);
      const st = P.createState(spawn.x, spawn.y, spawn.z);
      const isBot = !!p.bot;
      const superBot = !!p.super;
      const botHp = superBot ? SUPER_BOT_HP : ((this.mode === 'survival' && !isBot) ? PLAYER_MAX_HP : C.MAX_HP);
      return {
        id: p.id, name: p.name, skin: p.skin, color: color, team: p.team & 1,
        st: st, rig: rig, hp: botHp, maxHp: botHp,
        invuln: 0, lastHit: 0, hitFlash: 0,
        dead: false, deadUntil: 0, downed: false, reviveT: 0, lastAttacker: null,
        yaw: spawn.yaw || 0, targetYaw: spawn.yaw || 0, pitch: 0, swing: 0, block: false, weapon: 'sword',
        cur: { x: spawn.x, y: spawn.y, z: spawn.z },
        target: { x: spawn.x, y: spawn.y, z: spawn.z },
        vx: 0, vz: 0, ground: true, sprint: false,
        cp: 0, finished: false, finishTime: 0, _labelAt: 0,
        bot: isBot, superBot: superBot, botTargetId: null,
        potions: superBot ? POTION_MAX : 0, potionCD: 0, potionUseCD: 0,
        ai: null, alert: null, hookPull: null, hookTargetId: null, hookTtl: 0,
        breakTarget: null, breakT: 0, spawnDelay: 0,
        cd: { sword: 0, spear: 0, bow: 0, missile: 0, hook: 0, grapple: 0, build: 0, block: 0, cover: 0, break: 0, tower: 0 },
      };
    },

    myTeamColor() {
      if (this.mode === 'team') return TEAM_COLORS[this.me ? (this.me.team & 1) : 0];
      return this.profile.color;
    },

    placeAtSpawn() {
      if (!this.me) return;
      const s = this.spawnPoint, st = this.me.st;
      st.x = s.x; st.y = s.y; st.z = s.z;
      st.vx = st.vy = st.vz = 0;
      this.me.lastSafe = { x: s.x, y: s.y, z: s.z };
      st.ground = false; st.on = null; st.sprint = false; st.kb = true;
      this.me.yaw = s.yaw || 0;
      this.me.pitch = 0;
      this.lookYaw = this.targetYaw = this.me.yaw;
      this.lookPitch = this.targetPitch = 0;
      this.prevLocal = { x: s.x, y: s.y, z: s.z };
      this.acc = 0;
      st.slideT = 0;
      st.slideCD = 0;
      st.boostT = 0;
      st.grapple = null;
      st.airJumps = P.CFG.airJumps;
      st.coyote = 0;
      st.jumpCut = false;
      st.jumpBuffer = 0;
      st.jcd = 0;
      this.me.hookPull = null;
      this.slidePressed = false;
      this.grappleHeld = false;
      this.releaseGrapple(false);
    },

    manualRespawn() {
      if (!this.me) return;
      if (this.isSurvival()) {
        VOX.UI.toast('Survival: survive the wave', '#ffd23f');
        return;
      }
      if (this.isPvp()) {
        if (!this.me.dead) this.pvpDeath('manual', null);
      } else {
        this.cancelSpearCharge();
        this.placeAtSpawn();
        VOX.Audio.play('respawn');
        VOX.UI.toast('Respawned', '#8be02a');
      }
    },

    usePotion() {
      const me = this.me;
      if (!me || this.state !== 'playing' || me.dead || me.downed || me.finished) return;
      if (!this.isPvp()) return;
      if ((this.potions || 0) <= 0) { VOX.UI.toast('No potions', '#ff5b5b'); return; }
      const maxHp = this.maxHpOf(me);
      if (me.hp >= maxHp) { VOX.UI.toast('HP full', '#8be02a'); return; }
      this.potions--;
      me.hp = Math.min(maxHp, me.hp + POTION_HEAL);
      VOX.UI.toast('Healed +' + POTION_HEAL, '#8be02a', this.potions + '/' + POTION_MAX);
      VOX.Audio.play('cp');
      this.world.spark(me.st.x, me.st.y + 1, me.st.z, 0x8be02a, 10, 2.5);
      if (this.potions < POTION_MAX && this.potionCD <= 0) this.potionCD = POTION_REFILL;
    },

    tickPotions(dt) {
      if (!this.isPvp()) return;
      if (this.potions >= POTION_MAX) { this.potionCD = 0; return; }
      this.potionCD -= dt;
      if (this.potionCD <= 0) {
        this.potions = Math.min(POTION_MAX, (this.potions || 0) + 1);
        if (this.potions < POTION_MAX) this.potionCD = POTION_REFILL;
        else this.potionCD = 0;
      }
    },

    startSolo() {
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      const seed = LG.randomSeed();
      this.lastSolo = { seed: seed, difficulty: this.solo.difficulty, theme: this.solo.theme };
      this.setupMatch({
        mode: 'solo', seed: seed, difficulty: this.solo.difficulty, theme: this.solo.theme,
        players: [this.selfPlayer('local')],
      });
    },

    retrySolo() {
      if (!this.lastSolo) return this.startSolo();
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      this.setupMatch({
        mode: 'solo', seed: this.lastSolo.seed, difficulty: this.lastSolo.difficulty,
        theme: this.lastSolo.theme, players: [this.selfPlayer('local')],
      });
    },

    startBot() {
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      const seed = LG.randomSeed();
      const arena = this.solo.arena && VOX.Arenas[this.solo.arena] ? this.solo.arena : PVP_ARENAS[seed % PVP_ARENAS.length];
      this.setupMatch({
        mode: 'bot', seed: seed, arena: arena, difficulty: 'insane',
        players: [
          this.selfPlayer('local'),
          {
            id: 'bot', name: 'APEX (Insane)', skin: 'shadow', color: '#ff3b3b',
            team: 1, bot: true, super: true,
          },
        ],
      });
    },

    restartBot() { this.startBot(); },

    startFfaBots() {
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      const seed = LG.randomSeed();
      const players = [this.selfPlayer('local')];
      for (let i = 0; i < OFFLINE_BOTS; i++) {
        players.push({
          id: 'bot' + (i + 1),
          name: BOT_NAMES[i % BOT_NAMES.length],
          skin: BOT_SKINS[i % BOT_SKINS.length],
          color: BOT_COLORS[i % BOT_COLORS.length],
          team: i % 2,
          bot: true,
        });
      }
      const arena = this.solo.arena && VOX.Arenas[this.solo.arena] ? this.solo.arena : 'ffa';
      this.lastFfa = { seed: seed, ffaTime: this.solo.ffaTime || 300, arena: arena };
      this.setupMatch({
        mode: 'ffa', seed: seed, arena: arena,
        ffaTime: this.lastFfa.ffaTime,
        players: players,
      });
    },

    restartFfa() {
      if (!this.lastFfa) return this.startFfaBots();
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      const players = [this.selfPlayer('local')];
      for (let i = 0; i < OFFLINE_BOTS; i++) {
        players.push({
          id: 'bot' + (i + 1),
          name: BOT_NAMES[i % BOT_NAMES.length],
          skin: BOT_SKINS[i % BOT_SKINS.length],
          color: BOT_COLORS[i % BOT_COLORS.length],
          team: i % 2,
          bot: true,
        });
      }
      this.setupMatch({
        mode: 'ffa', seed: this.lastFfa.seed, arena: this.lastFfa.arena || 'ffa',
        ffaTime: this.lastFfa.ffaTime || 300,
        players: players,
      });
    },

    startSurvival(arenaId) {
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      const seed = LG.randomSeed();
      const arena = arenaId && VOX.Arenas[arenaId] && VOX.Arenas[arenaId].mode === 'pvp' ? arenaId : (this.solo.survivalArena || 'survival');
      this.lastSurvival = { seed: seed, arena: arena };
      this.setupMatch({
        mode: 'survival', seed: seed, arena: arena,
        players: [this.selfPlayer('local')],
      });
    },

    restartSurvival() {
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      const seed = (this.lastSurvival && this.lastSurvival.seed) || LG.randomSeed();
      const arena = (this.lastSurvival && this.lastSurvival.arena) || this.solo.survivalArena || 'survival';
      this.lastSurvival = { seed: seed, arena: arena };
      this.setupMatch({
        mode: 'survival', seed: seed, arena: arena,
        players: [this.selfPlayer('local')],
      });
    },

    startBridge() {
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      const seed = LG.randomSeed();
      this.setupMatch({
        mode: 'bridge', seed: seed, arena: 'bridge',
        players: [this.selfPlayer('local')],
      });
    },

    startCreative(mapId) {
      this.leaveNet();
      this.myId = 'local';
      this.netMode = 'offline';
      if (!Array.isArray(this.maps)) this.maps = [];
      const map = mapId ? this.maps.find((m) => m && m.id === mapId) : null;
      this.lastCreative = map ? { mapId: map.id } : null;
      this.setupMatch({
        mode: 'creative', seed: LG.randomSeed(), arena: 'field',
        players: [this.selfPlayer('local')],
        customBlocks: map && Array.isArray(map.blocks) ? map.blocks : null,
      });
      if (map) VOX.UI.toast('Loaded ' + map.name, '#35e0e8');
      else VOX.UI.toast('Creative field', '#8be02a');
    },

    creativeBlocks() {
      return (this.blocks || []).filter((b) => b && b.placed && !b.isEnclosure && !b.mover && b.t !== 'wall');
    },

    saveCreativeMap(name) {
      if (this.mode !== 'creative') return null;
      if (!Array.isArray(this.maps)) this.maps = [];
      const blocks = this.creativeBlocks().map((b) => ({
        x: b.x, y: b.y, z: b.z, w: b.w, d: b.d, th: b.th, t: b.t,
      }));
      if (!blocks.length) {
        VOX.UI.toast('Place some blocks first', '#ffd23f');
        return null;
      }
      if (blocks.length > 1200) {
        VOX.UI.toast('Build is too large to save (1200 blocks max)', '#ff5b5b');
        return null;
      }
      const label = String(name || global.prompt('Map name', 'My Build') || '').trim().slice(0, 24);
      if (!label) return null;
      let map = this.maps.find((m) => m && m.name === label);
      if (!map) {
        map = { id: 'map' + Date.now().toString(36), name: label, arena: 'field', blocks: blocks, updated: Date.now() };
        this.maps.unshift(map);
      } else {
        map.blocks = blocks;
        map.arena = 'field';
        map.updated = Date.now();
      }
      if (this.maps.length > 24) this.maps.length = 24;
      this.lastCreative = { mapId: map.id };
      this.saveProfile();
      VOX.UI.toast('Saved map "' + label + '"', '#8be02a');
      return map;
    },

    deleteCreativeMap(id) {
      if (!Array.isArray(this.maps)) return;
      this.maps = this.maps.filter((m) => !m || m.id !== id);
      this.saveProfile();
      VOX.UI.showMenu();
    },

    playerInfo() {
      return { name: this.profile.name, skin: this.profile.skin, color: this.profile.color };
    },

    isHost() { return !!this.room && this.room.hostId === this.myId; },

    survivalAuthority() {
      return this.mode !== 'survival' || !this.multiplayer || this.isHost();
    },

    survivalAliveCount() {
      if (this.mode !== 'survival') return 0;
      if (this.survivalAuthority()) {
        let n = 0;
        for (let i = 0; i < this.bots.length; i++) if (this.bots[i] && this.bots[i].waveEnemy && !this.bots[i].dead) n++;
        return n;
      }
      let n = 0;
      this.remotes.forEach((e) => { if (e && e.ghost && e.waveEnemy && !e.dead) n++; });
      return n;
    },

    survivalGhostList() {
      const list = [];
      this.remotes.forEach((e) => { if (e && e.ghost && e.waveEnemy) list.push(e); });
      return list;
    },

    roomCodeFromLocation() {
      const raw = new URLSearchParams(global.location.search).get('room') || (global.location.hash || '').replace(/^#/, '');
      const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!code || code.length < 3 || code.length > 8) return null;
      return code;
    },

    inviteLink() {
      if (!this.room) return '';
      return global.location.origin + global.location.pathname + '?room=' + String(this.room.code).toUpperCase();
    },

    roomSnapshot() {
      if (!this.room) return null;
      return {
        code: this.room.code, mode: this.room.mode,
        difficulty: this.room.difficulty, theme: this.room.theme,
        arena: this.room.arena || '', seed: this.room.seed, hostId: this.room.hostId,
        ffaTime: this.room.ffaTime || 300,
        players: this.room.players.map((p) => ({
          id: p.id, name: p.name, skin: p.skin, color: p.color, team: p.team,
          ready: !!p.ready, host: p.id === this.room.hostId,
          kills: p.kills || 0, deaths: p.deaths || 0,
        })),
      };
    },

    applyRoomSnapshot(snap) {
      if (!snap) return;
      this.room = {
        code: snap.code,
        mode: snap.mode || 'race',
        difficulty: snap.difficulty || 'standard',
        theme: snap.theme || '',
        arena: snap.arena || '',
        seed: (snap.seed >>> 0) || LG.randomSeed(),
        hostId: snap.hostId || null,
        ffaTime: snap.ffaTime === 600 ? 600 : 300,
        players: (snap.players || []).map((p) => Object.assign({}, p)),
      };
      this.room.me = this.room.players.find((p) => p.id === this.myId) || null;
    },

    assignTeams() {
      if (!this.room) return;
      const ps = this.room.players;
      if (this.room.mode !== 'team') {
        const team = this.room.mode === 'survival' ? 0 : null;
        ps.forEach((p, i) => { p.team = team === null ? (i % 2) : team; });
        return;
      }
      ps.forEach((p) => { if (p.team !== 0 && p.team !== 1) p.team = -1; });
      const counts = [0, 0];
      ps.forEach((p) => { if (p.team === 0 || p.team === 1) counts[p.team]++; });
      ps.forEach((p) => {
        if (p.team !== -1) return;
        const t = counts[0] <= counts[1] ? 0 : 1;
        p.team = t; counts[t]++;
      });
      for (const t of [0, 1]) {
        while (counts[t] > 2) {
          const movers = ps.filter((p) => p.team === t && p.id !== this.room.hostId);
          const p = movers[movers.length - 1] || ps.filter((x) => x.team === t)[ps.filter((x) => x.team === t).length - 1];
          if (!p) break;
          p.team = 1 - t; counts[t]--; counts[1 - t]++;
        }
      }
    },

    setPlayerTeam(id, team) {
      if (!this.room || !this.isHost() || this.room.mode !== 'team') return;
      const p = this.room.players.find((x) => x.id === id);
      if (!p) return;
      team = team === 1 ? 1 : 0;
      if ((p.team & 1) === team) return;
      const onTeam = this.room.players.filter((x) => x.id !== id && (x.team & 1) === team);
      if (onTeam.length >= 2) {
        const swap = onTeam[onTeam.length - 1];
        swap.team = 1 - team;
      }
      p.team = team;
      this.broadcastLobby();
      this.refreshLobby();
    },

    requestTeam(id, team) {
      if (!this.room || this.room.mode !== 'team') return;
      if (this.isHost()) this.setPlayerTeam(id || this.myId, team);
      else this.net.send({ type: 'team_req', id: id || this.myId, team: team === 1 ? 1 : 0 });
    },

    upsertPlayer(id, info) {
      if (!this.room || !id) return;
      let p = this.room.players.find((x) => x.id === id);
      if (!p) {
        if (this.room.players.length >= MAX_PLAYERS) return;
        p = { id: id, name: 'Friend', skin: 'steve', color: '#ffd23f', team: 0, ready: false };
        this.room.players.push(p);
      }
      if (info.name) p.name = String(info.name).slice(0, 16);
      if (info.skin) p.skin = info.skin;
      if (info.color) p.color = info.color;
      p.host = id === this.room.hostId;
      this.assignTeams();
    },

    broadcastLobby() {
      if (!this.isHost() || !this.room) return;
      this.net.send({ type: 'lobby', room: this.roomSnapshot() });
    },

    refreshLobby() {
      if (this.state === 'lobby' && this.room) {
        this.room.me = this.room.players.find((p) => p.id === this.myId) || null;
        VOX.UI.showLobby();
      }
    },

    async createRoom() {
      if (this.busy) return;
      this.busy = true;
      try {
        this.leaveNet();
        this.cleanupMatch();
        VOX.UI.showConnecting('Creating room�');
        const code = makeCode();
        let res;
        if (this.serverAvailable) {
          try {
            res = await this.net.connectWS(undefined, code, this.playerInfo());
            this.netMode = 'LAN';
          } catch (e) {
            this.net.disconnect();
            res = await this.net.hostPeer(this.playerInfo(), code);
            this.netMode = 'PeerJS';
          }
        } else {
          res = await this.net.hostPeer(this.playerInfo(), code);
          this.netMode = 'PeerJS';
        }
        this.myId = res.id;
        this.room = {
          code: res.room || code,
          mode: 'race',
          difficulty: this.solo.difficulty || 'standard',
          theme: this.solo.theme || '',
          arena: '',
          ffaTime: 300,
          seed: LG.randomSeed(),
          hostId: this.myId,
          players: [Object.assign(this.selfPlayer(this.myId), { host: true, ready: true })],
          me: null,
        };
        this.room.me = this.room.players[0];
        this.state = 'lobby';
        this.busy = false;
        if (this.serverAvailable) {
          this.net.send({ type: 'hello', name: this.profile.name, skin: this.profile.skin, color: this.profile.color });
        }
        VOX.UI.showLobby();
      } catch (e) {
        this.busy = false;
        this.leaveNet();
        this.state = 'menu';
        VOX.UI.showMenu();
        VOX.UI.toast(e && e.message ? e.message : 'Could not create room', '#ff5b5b');
      }
    },

    async joinRoom(code) {
      if (this.busy) return;
      this.busy = true;
      const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      try {
        this.leaveNet();
        this.cleanupMatch();
        VOX.UI.showConnecting('Joining ' + clean + '�');
        let res;
        if (this.serverAvailable) {
          try {
            res = await this.net.connectWS(undefined, clean, this.playerInfo());
            this.netMode = 'LAN';
          } catch (e) {
            this.net.disconnect();
            res = await this.net.joinPeer(clean, this.playerInfo());
            this.netMode = 'PeerJS';
          }
        } else {
          res = await this.net.joinPeer(clean, this.playerInfo());
          this.netMode = 'PeerJS';
        }
        this.myId = res.id;
        if (res.room && res.room.players) {
          this.applyRoomSnapshot(res.room);
        } else {
          this.room = {
            code: res.room || clean, mode: 'race', difficulty: 'standard', theme: '', arena: '',
            ffaTime: 300, seed: LG.randomSeed(), hostId: res.isHost ? this.myId : null,
            players: [Object.assign(this.selfPlayer(this.myId), { host: !!res.isHost, ready: true })],
            me: null,
          };
          this.room.me = this.room.players[0];
        }
        if (!this.room.players.find((p) => p.id === this.myId)) {
          this.room.players.push(Object.assign(this.selfPlayer(this.myId), { ready: false }));
        }
        this.room.me = this.room.players.find((p) => p.id === this.myId) || null;
        this.state = 'lobby';
        this.busy = false;
        this.net.send({ type: 'hello', name: this.profile.name, skin: this.profile.skin, color: this.profile.color });
        VOX.UI.showLobby();
      } catch (e) {
        this.busy = false;
        this.leaveNet();
        this.state = 'menu';
        VOX.UI.showJoin();
        const msg = document.getElementById('joinMsg');
        if (msg) msg.innerHTML = '<div class="notice bad">' + esc(e && e.message ? e.message : 'Could not join room') + '</div>';
        const inp = document.getElementById('joinCode');
        if (inp) inp.value = clean;
      }
    },

    onPeerJoin(d) {
      if (!this.room || !this.isHost()) return;
      if (this.state !== 'lobby') {
        try {
          this.net.sendToClient(d.client.id, { type: 'room_closed' });
          setTimeout(() => { try { d.conn.close(); } catch (e) {} }, 180);
        } catch (e) {}
        return;
      }
      if (this.room.players.length >= MAX_PLAYERS) {
        try {
          this.net.sendToClient(d.client.id, { type: 'room_full' });
          setTimeout(() => { try { d.conn.close(); } catch (e) {} }, 180);
        } catch (e) {}
        return;
      }
      const id = d.client.id;
      this.upsertPlayer(id, { name: d.client.name, skin: d.client.skin, color: d.client.color });
      this.net.sendToClient(id, {
        type: 'welcome', id: id, isHost: false,
        hostId: this.room.hostId, room: this.roomSnapshot(),
      });
      this.broadcastLobby();
      this.refreshLobby();
    },

    setRoomMode(mode) {
      if (!this.isHost() || !this.room) return;
      this.room.mode = mode;
      this.assignTeams();
      this.broadcastLobby();
      this.refreshLobby();
    },

    setRoomOptions(o) {
      if (!this.isHost() || !this.room) return;
      if (o && o.ffaTime !== undefined) o.ffaTime = o.ffaTime === 600 ? 600 : 300;
      Object.assign(this.room, o);
      this.broadcastLobby();
      this.refreshLobby();
    },

    toggleReady() {
      if (!this.room || this.isHost()) return;
      const me = this.room.players.find((p) => p.id === this.myId);
      if (!me) return;
      me.ready = !me.ready;
      this.room.me = me;
      this.net.send({ type: 'ready', ready: !!me.ready });
      this.refreshLobby();
    },

    fillMatchBots(config) {
      if (!config || !Array.isArray(config.players)) return config;
      const mode = config.mode;
      const target = mode === 'team' ? 4 : (mode === 'duel' ? 2 : 0);
      if (!target) return config;
      let n = 0;
      while (config.players.length < target) {
        n++;
        let team = 1;
        if (mode === 'team') {
          const t0 = config.players.filter((p) => (p.team & 1) === 0).length;
          const t1 = config.players.filter((p) => (p.team & 1) === 1).length;
          team = t1 < t0 ? 1 : (t0 < t1 ? 0 : (n % 2));
        }
        config.players.push({
          id: 'superbot' + n,
          name: 'APEX-' + String(n).padStart(2, '0'),
          skin: 'shadow', color: '#ff3b3b', team: team,
          bot: true, super: true,
        });
      }
      return config;
    },

    startMatch() {
      if (!this.isHost() || !this.room) return;
      const mode = this.room.mode;
      const n = this.room.players.length;
      if (mode === 'race' && n < 1) return;
      if (mode === 'survival' && (n < 1 || n > 5)) return;
      if (mode === 'duel' && n < 1) return;
      if (mode === 'team' && n < 1) return;
      if (mode === 'ffa' && n < 2) return;
      if (mode === 'team') {
        const c0 = this.room.players.filter((p) => (p.team & 1) === 0).length;
        const c1 = this.room.players.filter((p) => (p.team & 1) === 1).length;
        if (c0 > 2 || c1 > 2) return;
      }
      if (!this.room.players.every((p) => p.id === this.room.hostId || p.ready)) return;
      this.assignTeams();
      const seed = this.room.seed >>> 0;
      const picked = this.room.arena && VOX.Arenas[this.room.arena] ? this.room.arena : '';
      const arena = mode === 'ffa' ? (picked || 'ffa')
        : mode === 'survival' ? (picked || 'survival')
        : (mode === 'duel' || mode === 'team') ? (picked || PVP_ARENAS[seed % PVP_ARENAS.length]) : null;
      const config = {
        mode: mode, seed: seed, difficulty: this.room.difficulty, theme: this.room.theme,
        arena: arena, ffaTime: this.room.ffaTime || 300,
        players: this.room.players.map((p) => ({
          id: p.id, name: p.name, skin: p.skin, color: p.color, team: p.team & 1,
        })),
      };
      this.fillMatchBots(config);
      this.multiplayer = true;
      this.net.send({ type: 'start', match: config });
      this.beginNetMatch(config);
    },

    hostRematch() {
      if (!this.isHost() || !this.room) return;
      if (this.raceTimeout) { clearTimeout(this.raceTimeout); this.raceTimeout = null; }
      const mode = this.room.mode;
      const seed = this.room.seed >>> 0;
      const picked = this.room.arena && VOX.Arenas[this.room.arena] ? this.room.arena : '';
      const arena = mode === 'ffa' ? (picked || 'ffa')
        : mode === 'survival' ? (picked || 'survival')
        : (mode === 'duel' || mode === 'team') ? (picked || PVP_ARENAS[seed % PVP_ARENAS.length]) : null;
      const config = {
        mode: mode, seed: seed, difficulty: this.room.difficulty, theme: this.room.theme,
        arena: arena, ffaTime: this.room.ffaTime || 300,
        players: this.room.players.map((p) => ({
          id: p.id, name: p.name, skin: p.skin, color: p.color, team: p.team & 1,
        })),
      };
      this.fillMatchBots(config);
      this.multiplayer = true;
      this.net.send({ type: 'start', match: config });
      this.beginNetMatch(config);
    },

    rematchOffline() {
      if (this.mode === 'solo') return this.retrySolo();
      if (this.mode === 'bot') return this.restartBot();
      if (this.mode === 'survival') return this.restartSurvival();
      if (this.mode === 'ffa') return this.restartFfa();
      this.startBridge();
    },

    beginNetMatch(config) {
      this.multiplayer = true;
      this.matchConfig = config;
      this.setupMatch(config);
    },

    updateCountdown(now) {
      if (!this.countdownEnd) return;
      const rem = (this.countdownEnd - now) / 1000;
      const n = Math.min(3, Math.ceil(rem));
      if (n !== this.lastCount) {
        this.lastCount = n;
        if (n > 0) {
          VOX.UI.setCountdown(String(n));
          VOX.Audio.play('count');
        } else this.beginPlay();
      }
    },

    beginPlay() {
      this.state = 'playing';
      this.matchStart = performance.now();
      this.acc = 0;
      this.countdownEnd = 0;
      VOX.UI.setCountdown(null);
      VOX.UI.toast('GO!', '#8be02a');
      VOX.Audio.play('go');
      if (this.mode === 'solo') { this.stats.runs++; this.saveProfile(); }
      if (this.mode === 'survival' && this.survival) {
        this.survivalNetAcc = 0;
        if (this.survivalAuthority()) {
          this.survival.prepLeft = SURVIVAL_PREP;
          this.survival.active = false;
          this.survival.wave = 0;
          this.survival.complete = false;
          this.survival.failed = false;
          this.lastSurvivalSync = 0;
          VOX.UI.toast('Prep time: build your fort!', '#35e0e8');
          if (this.multiplayer) this.broadcastSurvivalSync(true);
        }
      }
      this.buildHud(performance.now());
      VOX.UI.updateHUD(this);
    },

    onNet(msg) {
      if (!msg || !msg.type) return;
      const t = msg.type;
      if (t === 'hello') {
        if (this.isHost()) {
          if (this.state !== 'lobby') {
            this.net.sendTo(msg.id, { type: 'room_closed' });
            return;
          }
          const maxP = this.room && this.room.mode === 'survival' ? 5 : MAX_PLAYERS;
          if (this.room.players.length >= maxP && !this.room.players.find((p) => p.id === msg.id)) {
            this.net.sendTo(msg.id, { type: 'room_full' });
            return;
          }
          this.upsertPlayer(msg.id, { name: msg.name, skin: msg.skin, color: msg.color });
          this.net.sendTo(msg.id, {
            type: 'welcome', id: msg.id, isHost: false,
            hostId: this.room.hostId, room: this.roomSnapshot(),
          });
          this.broadcastLobby();
          this.refreshLobby();
        }
        return;
      }
      if (t === 'lobby') {
        if (this.state === 'lobby' && msg.room) {
          this.applyRoomSnapshot(msg.room);
          VOX.UI.showLobby();
        }
        return;
      }
      if (t === 'ready') {
        if (this.isHost() && this.state === 'lobby') {
          const p = this.room.players.find((x) => x.id === msg.id);
          if (p) { p.ready = !!msg.ready; this.broadcastLobby(); this.refreshLobby(); }
        }
        return;
      }
      if (t === 'team_req') {
        if (this.isHost() && this.state === 'lobby') this.setPlayerTeam(msg.id, msg.team);
        return;
      }
      if (t === 'player_joined') {
        if (this.isHost()) this.net.send({ type: 'hello', name: this.profile.name, skin: this.profile.skin, color: this.profile.color });
        return;
      }
      if (t === 'start') {
        if (msg.match) this.beginNetMatch(msg.match);
        return;
      }
      if (t === 'state') { this.onRemoteState(msg); return; }
      if (t === 'survival_sync') { this.onSurvivalSync(msg); return; }
      if (t === 'survival_bots') { this.onSurvivalBots(msg); return; }
      if (t === 'survival_bot_hp') { this.onSurvivalBotHp(msg); return; }
      if (t === 'survival_hit') { this.onSurvivalHit(msg); return; }
      if (t === 'survival_revive_req') { this.onSurvivalReviveReq(msg); return; }
      if (t === 'survival_revive') { this.onSurvivalRevive(msg); return; }
      if (t === 'hit') {
        if (msg.victim === this.myId) this.receiveHit(msg);
        return;
      }
      if (t === 'bump') {
        if (msg.victim === this.myId) this.receiveBump(msg);
        return;
      }
      if (t === 'arrow') {
        this.onRemoteArrow(msg);
        return;
      }
      if (t === 'arrow_end') {
        this.onRemoteArrowEnd(msg);
        return;
      }
      if (t === 'missile') {
        this.onRemoteMissile(msg);
        return;
      }
      if (t === 'missile_end') {
        this.onRemoteMissileEnd(msg);
        return;
      }
      if (t === 'missile_intercept') {
        this.onMissileIntercept(msg);
        return;
      }
      if (t === 'hook') {
        if (msg.victim === this.myId) this.receiveHook(msg);
        return;
      }
      if (t === 'hook_end') {
        if (msg.victim === this.myId) this.receiveHookEnd(msg);
        return;
      }
      if (t === 'death') {
        if (this.isHost() && this.state === 'playing') {
          this.hostResolveDeath(msg.id, msg.by || null, msg.cause || 'kill');
        }
        return;
      }
      if (t === 'kill') {
        if (this.state !== 'playing') return;
        if (msg.scores) this.setScores(msg.scores);
        this.killFeed(msg.killer, msg.victim, msg.cause);
        return;
      }
      if (t === 'match_over') {
        if (msg.result) this.endPvpMatch(msg.result);
        return;
      }
      if (t === 'finish') {
        if (this.isHost() && this.state === 'playing') this.recordFinish(msg.id, msg.time, msg.falls);
        return;
      }
      if (t === 'finish_list') {
        if (msg.results) this.raceResults = msg.results;
        return;
      }
      if (t === 'race_over') {
        if (msg.result) {
          this.state = 'finished';
          this.raceResults = msg.result.results || [];
          this.showRaceResults(msg.result);
        }
        return;
      }
      if (t === 'block_place') {
        if (msg.b) {
          for (const b of this.blocks) {
            if (Math.abs(b.x - msg.b.x) < 0.01 && Math.abs(b.y - msg.b.y) < 0.01 && Math.abs(b.z - msg.b.z) < 0.01) return;
          }
          this.onRemotePlace(msg.b);
        }
        return;
      }
      if (t === 'block_break') {
        if (msg.b) this.onRemoteBreak(msg.b);
        return;
      }
      if (t === 'player_left') {
        if (msg.id) this.removePlayer(msg.id);
        if (this.isHost() && this.state === 'lobby') this.broadcastLobby();
        return;
      }
      if (t === 'host_changed') {
        if (this.room) {
          this.room.hostId = msg.hostId || msg.id || null;
          if (this.room.me) this.room.me.host = this.room.me.id === this.room.hostId;
          if (this.state === 'lobby') this.refreshLobby();
          else if (this.room.hostId === this.myId) VOX.UI.toast('You are the host now', '#ffd23f');
        }
        return;
      }
      if (t === 'room_full') {
        VOX.UI.toast('Room is full', '#ff5b5b');
        this.leaveRoom();
        return;
      }
      if (t === 'room_closed') {
        VOX.UI.toast(msg.reason === 'host_left' ? 'Host ended the match' : 'Room is not accepting players', '#ff5b5b');
        this.leaveRoom();
        return;
      }
      if (t === 'welcome') {
        if (msg.room && this.state === 'lobby' && !this.room) this.applyRoomSnapshot(msg.room);
        return;
      }
    },

    onDisconnect(why) {
      if (this.state !== 'lobby' && this.state !== 'playing' && this.state !== 'countdown') return;
      VOX.UI.toast(why || 'Connection lost', '#ff5b5b');
      this.leaveRoom();
    },

    onRemoteState(msg) {
      if (!this.me || !this.remotes) return;
      const id = msg.sid || msg.id;
      if (!id || id === this.myId) return;
      const e = this.remotes.get(id);
      if (!e) return;
      if (msg.dead !== undefined) e.dead = !!msg.dead;
      if (Number.isFinite(msg.dx) && Number.isFinite(msg.dy) && Number.isFinite(msg.dz)) {
        e.deathPos = { x: msg.dx, y: msg.dy, z: msg.dz };
      }
      if (Number.isFinite(msg.sx) && Number.isFinite(msg.sy) && Number.isFinite(msg.sz)) {
        e.lastSafe = { x: msg.sx, y: msg.sy, z: msg.sz };
      }
      if (msg.downed !== undefined) {
        const wasDowned = !!e.downed;
        e.downed = !!msg.downed;
        if (this.mode === 'survival' && this.survival) {
          if (e.downed) {
            const raw = e.deathPos || { x: e.st.x, y: e.st.y, z: e.st.z };
            const ground = this.survivalBodyGround(raw, e.lastSafe) || raw;
            e.deathPos = ground;
            this.survival.downed[id] = ground;
            if (e.rig) e.rig.root.visible = false;
            this.spawnDownedBody(id, ground, this.colorOf(id));
          } else {
            delete this.survival.downed[id];
            e.deathPos = null;
            this.removeDownedBody(id);
            if (e.rig && !e.dead) e.rig.root.visible = true;
          }
        }
        if (this.mode === 'survival' && wasDowned !== e.downed) this.checkSurvivalFail();
      }
      if (msg.hp !== undefined) e.hp = msg.hp;
      if (msg.cp !== undefined) e.cp = msg.cp;
      if (msg.finished !== undefined) e.finished = !!msg.finished;
      if (msg.finishTime !== undefined) e.finishTime = msg.finishTime;
      e.target.x = msg.x; e.target.y = msg.y; e.target.z = msg.z;
      e.st.x = msg.x; e.st.y = msg.y; e.st.z = msg.z;
      e.st.vx = msg.vx || 0; e.st.vz = msg.vz || 0;
      e.st.ground = !!msg.ground;
      e.st.sprint = !!msg.sprint;
      e.vx = msg.vx || 0; e.vz = msg.vz || 0;
      e.targetYaw = msg.yaw || 0;
      e.pitch = msg.pitch || 0;
      e.swing = Math.max(0, msg.swing || 0);
      e.block = !!msg.block;
      e.weapon = msg.weapon || 'sword';
      e.st.slideT = msg.slide ? 1 : 0;
      if (e.rig) e.rig.root.visible = !e.dead && !e.downed;
    },

    sendState(now) {
      if (!this.multiplayer || !this.me || this.state !== 'playing') return;
      if (now - this.lastStateSent < 55) return;
      this.lastStateSent = now;
      const me = this.me, st = me.st;
      this.net.send({
        type: 'state', sid: this.myId,
        x: st.x, y: st.y, z: st.z, vx: st.vx, vz: st.vz,
        yaw: me.yaw, pitch: me.pitch, sprint: !!st.sprint, ground: !!st.ground,
        dead: !!me.dead, downed: !!me.downed, hp: Math.max(0, me.hp), cp: me.cp,
        finished: !!me.finished, finishTime: me.finishTime,
        dx: me.deathPos ? me.deathPos.x : null, dy: me.deathPos ? me.deathPos.y : null, dz: me.deathPos ? me.deathPos.z : null,
        sx: me.lastSafe ? me.lastSafe.x : null, sy: me.lastSafe ? me.lastSafe.y : null, sz: me.lastSafe ? me.lastSafe.z : null,
        swing: this.swing, block: !!me.block,
        weapon: me.weapon, slide: st.slideT > 0,
      });
      if (this.isHost()) {
        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (!b || !b.bot || b.ghost) continue;
          if (this.isSurvival() && b.waveEnemy) continue;
          const bs = b.st;
          this.net.send({
            type: 'state', sid: b.id, bot: true,
            x: bs.x, y: bs.y, z: bs.z, vx: bs.vx, vz: bs.vz,
            yaw: b.yaw, pitch: b.pitch, sprint: !!bs.sprint, ground: !!bs.ground,
            dead: !!b.dead, downed: false, hp: Math.max(0, b.hp),
            finished: false, finishTime: 0,
            swing: b.swing, block: !!b.block, weapon: b.weapon, slide: false,
          });
        }
      }
    },

    removePlayer(id) {
      if (this.room) {
        this.room.players = this.room.players.filter((p) => p.id !== id);
        this.room.me = this.room.players.find((p) => p.id === this.myId) || null;
      }
      this.removeDownedBody(id);
      if (this.survival && this.survival.downed) delete this.survival.downed[id];
      const e = this.remotes && this.remotes.get(id);
      if (e) {
        if (e.rig) {
          this.scene.remove(e.rig.root);
          if (e.rig.dispose) e.rig.dispose();
        }
        if (e.rope) {
          this.scene.remove(e.rope);
          if (e.rope.geometry) e.rope.geometry.dispose();
          if (e.rope.material) e.rope.material.dispose();
        }
        this.remotes.delete(id);
        if (this.bot === e) this.bot = null;
        const bi = this.bots.indexOf(e);
        if (bi >= 0) this.bots.splice(bi, 1);
      }
      if (this.mode === 'race') {
        const p = this.matchPlayers.find((x) => x.id === id);
        if (p) p.left = true;
      }
      if (this.state === 'playing' && this.isPvp() && this.mode === 'duel') {
        const rem = this.matchPlayers.find((p) => p.id !== id && p.id !== this.myId);
        if (this.isHost()) this.hostEndMatch(this.matchPlayers.find((p) => p.id !== id) ? this.matchPlayers.find((p) => p.id !== id).id : this.myId, null);
      }
    },

    leaveNet() {
      if (this.room && this.room.players) {
        const meP = this.room.players.find((p) => p.id === this.myId);
        if (meP) meP.ready = false;
      }
      if (this.net) this.net.disconnect();
      this.myId = 'local';
      this.netMode = 'offline';
      this.room = null;
    },

    leaveRoom() {
      if (this.raceTimeout) { clearTimeout(this.raceTimeout); this.raceTimeout = null; }
      this.cleanupMatch();
      this.leaveNet();
      this.state = 'menu';
      this.mode = null;
      this.me = null;
      VOX.UI.hideCountdown();
      VOX.UI.showMenu();
    },

    toMenu() {
      this.leaveRoom();
    },

    toLobby() {
      if (this.raceTimeout) { clearTimeout(this.raceTimeout); this.raceTimeout = null; }
      this.cleanupMatch();
      if (!this.room) return this.leaveRoom();
      this.state = 'lobby';
      VOX.UI.showHud(false);
      VOX.UI.hideCountdown();
      this.refreshLobby();
    },

    recordFinish(id, time, falls) {
      if (!this.isHost() || this.state !== 'playing') return;
      if (this.raceResults.find((r) => r.id === id)) return;
      const p = this.matchPlayers.find((x) => x.id === id);
      this.raceResults.push({
        id: id, name: p ? p.name : this.nameOf(id), color: p ? p.color : '#e9eff7',
        time: time, falls: falls || 0,
      });
      this.raceResults.sort((a, b) => a.time - b.time);
      this.net.send({ type: 'finish_list', results: this.raceResults });
      if (!this.raceTimeout) {
        this.raceTimeout = setTimeout(() => this.hostEndRace(), 90000);
      }
      this.checkRaceDone();
    },

    checkRaceDone() {
      if (!this.isHost() || this.state !== 'playing') return;
      if (this.raceResults.length >= this.matchPlayers.length) this.hostEndRace();
    },

    hostEndRace() {
      if (!this.isHost() || this.state === 'finished') return;
      if (this.raceTimeout) { clearTimeout(this.raceTimeout); this.raceTimeout = null; }
      const results = this.raceResults.map((r) => Object.assign({}, r));
      this.matchPlayers.forEach((p) => {
        if (!results.find((r) => r.id === p.id)) {
          results.push({ id: p.id, name: p.name, color: p.color, time: null, falls: 0, dnf: true });
        }
      });
      results.sort((a, b) => (a.dnf ? 1e9 : a.time) - (b.dnf ? 1e9 : b.time));
      const result = { mode: 'race', results: results };
      this.state = 'finished';
      this.net.send({ type: 'race_over', result: result });
      this.raceResults = results;
      this.showRaceResults(result);
    },

    onLocalFinish(t) {
      const me = this.me;
      if (this.mode === 'solo') {
        this.state = 'finished';
        this.stats.finishes = (this.stats.finishes || 0) + 1;
        const isBest = !this.stats.bestTime || t < this.stats.bestTime;
        if (isBest) this.stats.bestTime = t;
        this.saveProfile();
        VOX.Audio.play('win');
        this.showSoloResults(t, isBest);
        return;
      }
      if (this.mode !== 'race') return;
      this.stats.finishes = (this.stats.finishes || 0) + 1;
      this.saveProfile();
      VOX.Audio.play('win');
      VOX.UI.toast('Finished!', '#ffd23f', fmtTime(t));
      if (this.multiplayer) {
        if (this.isHost()) this.recordFinish(this.myId, t, me.falls);
        else this.net.send({ type: 'finish', time: t, falls: me.falls });
      }
    },

    showPause() {
      this.cancelSpearCharge();
      if (this.state !== 'paused') {
        this.pauseFrom = (this.state === 'countdown') ? 'countdown' : 'playing';
        this.state = 'paused';
        this.pauseStart = performance.now();
      }
      if (document.pointerLockElement) document.exitPointerLock();
      VOX.UI.showHud(false);
      VOX.UI.hideCountdown();
      const ov = document.getElementById('overlay');
      ov.style.display = 'flex';
      ov.innerHTML =
        '<div class="shell" style="max-width:460px;margin:auto"><div class="panel"><h2>Paused</h2>' +
        '<p class="sub">' + esc(this.levelName || '') + (this.room ? ' � room ' + esc(this.room.code) : '') + '</p>' +
        '<div class="actions"><button class="pri" id="pauseResume">Resume</button>' +
        (this.mode === 'creative' ? '<button id="pauseSaveMap">Save Map</button>' : '') +
        '<button id="pauseSettings">Settings</button>' +
        '<button id="pauseControls">Controls</button>' +
        '<button class="danger" id="pauseLeave">' + (this.room ? 'Leave Room' : 'Quit to Menu') + '</button></div>' +
        '<div class="notice" style="margin-top:12px">' + (this.mode === 'creative' ? 'Unlimited blocks. Press M or Save Map to store this build.' : (this.mode === 'race' || this.mode === 'solo' ? 'The timer is paused.' : 'The match is paused.')) + '</div></div></div>';
      document.getElementById('pauseResume').onclick = () => this.resumeGame();
      const saveMap = document.getElementById('pauseSaveMap');
      if (saveMap) saveMap.onclick = () => this.saveCreativeMap();
      document.getElementById('pauseSettings').onclick = () => VOX.UI.showSettings(() => this.showPause());
      document.getElementById('pauseControls').onclick = () => VOX.UI.showControls(() => this.showPause());
      document.getElementById('pauseLeave').onclick = () => this.leaveRoom();
    },

    resumeGame() {
      if (this.state !== 'paused') return;
      const now = performance.now();
      const delta = now - this.pauseStart;
      if (this.pauseFrom === 'countdown' && this.countdownEnd) this.countdownEnd += delta;
      if (this.matchStart) this.matchStart += delta;
      this.state = this.pauseFrom || 'playing';
      if (this.state === 'countdown') this.lastCount = 99;
      VOX.UI.hideOverlay();
      VOX.UI.showHud(true);
      this.last = now;
      this.requestLock();
      VOX.UI.toast('Resumed', '#8be02a');
    },

    cleanupMatch() {
      if (this.raceTimeout) { clearTimeout(this.raceTimeout); this.raceTimeout = null; }
      if (this.localRig) {
        this.scene.remove(this.localRig.root);
        this.localRig = null;
      }
      if (this.remotes) {
        this.remotes.forEach((e) => {
          if (e.rig) this.scene.remove(e.rig.root);
          if (e.rope) {
            this.scene.remove(e.rope);
            if (e.rope.geometry) e.rope.geometry.dispose();
            if (e.rope.material) e.rope.material.dispose();
          }
        });
        this.remotes = new Map();
      }
      this.clearDownedBodies();
      this.bot = null;
      this.bots = [];
      this.botNav = null;
      this.viewmodel = null;
      this.releaseGrapple(false);
      this.playerHook = null;
      if (this.arrows) {
        for (let i = this.arrows.length - 1; i >= 0; i--) this.finishArrow(this.arrows[i], false);
        this.arrows = [];
      }
      if (this.missiles) {
        for (let i = this.missiles.length - 1; i >= 0; i--) this.finishMissile(this.missiles[i], false);
        this.missiles = [];
      }
      this.clearAllCracks();
      this.attackBuffer = 0;
      this.cancelSpearCharge();
      this.inspectId = null;
      this.grappleHeld = false;
      this.slidePressed = false;
      this.me = null;
      this.level = null;
      this.arena = null;
      this.movers = [];
      this.blocks = [];
      this.pworld = [];
      this.hazards = [];
      this.customBlocks = null;
      this.unlimitedBuild = false;
      this.basinY = null;
      this.enclosure = null;
      this.hud = {};
      this.mouseLeft = false;
      this.mouseRight = false;
      this.jumpPressed = false;
      if (this.world) this.world.clear();
      VOX.UI.showHud(false);
      VOX.UI.hideCountdown();
      const hint = document.getElementById('hint');
      if (hint) hint.style.display = 'none';
    },

    teamKills(team) {
      let n = 0;
      (this.matchPlayers || []).forEach((p) => {
        if ((p.team & 1) === (team & 1) && this.scores[p.id]) n += this.scores[p.id].kills || 0;
      });
      return n;
    },

    raceProgress(z, finished) {
      if (finished) return 100;
      if (!this.level || !this.level.finishZ) return 0;
      return clamp((-z / Math.abs(this.level.finishZ)) * 100, 0, 99.5);
    },

    buildHud(now) {
      const me = this.me;
      if (!me) return;
      const pvp = this.isPvp();
      let time = 0, timeLow = false;
      if (this.mode === 'solo' || this.mode === 'race') {
        if (me.finished) time = me.finishTime;
        else if (this.state === 'playing') time = (now - this.matchStart) / 1000;
      } else if (this.mode === 'ffa') {
        const limit = this.ffaTime || 300;
        time = this.state === 'playing' && this.matchStart
          ? Math.max(0, limit - (now - this.matchStart) / 1000)
          : limit;
        timeLow = time <= 30;
      } else if (this.state === 'playing' && this.matchStart) {
        time = (now - this.matchStart) / 1000;
      }
      const h = {
        time: pvp ? clock(time) : fmtTime(time),
        timeLow: timeLow,
        levelName: this.levelName || 'VOX Arena',
        cpText: (this.mode === 'solo' || this.mode === 'race')
          ? 'CP ' + me.cp + ' / ' + this.cpTotal + (me.falls ? ' � falls ' + me.falls : '')
          : '',
        pos: 'X ' + me.st.x.toFixed(1) + ' � Y ' + me.st.y.toFixed(1) + ' � Z ' + me.st.z.toFixed(1),
        speed: (Math.hypot(me.st.vx, me.st.vz) * TPS).toFixed(1) + ' m/s',
        ping: this.multiplayer ? (this.ping ? this.ping + ' ms' : (this.netMode || '')) : '',
        hotbar: null,
        build: null,
        racebars: null,
        hint: '',
        crosshair: !!this.settings.xh,
        chargeActive: false,
        charge: 0,
        chargeReady: false,
      };
      if (pvp) {
        h.hp = me.hp;
        h.maxHp = this.maxHpOf(me);
        h.potions = this.potions;
        h.potionMax = POTION_MAX;
        h.potionCD = Math.max(0, this.potionCD || 0);
        const mine = this.scores[this.myId] || { kills: 0, deaths: 0 };
        if (this.mode === 'ffa') {
          let best = 0;
          this.matchPlayers.forEach((p) => { best = Math.max(best, (this.scores[p.id] || {}).kills || 0); });
          h.scoreText = 'KOs ' + mine.kills + ' | leader ' + best + ' | Potions ' + h.potions + '/' + h.potionMax;
        } else if (this.mode === 'team') {
          h.scoreText = 'CYAN ' + this.teamKills(0) + ' � ' + this.teamKills(1) + ' RED � you ' + mine.kills + ' KO � Potions ' + h.potions + '/' + h.potionMax;
        } else if (this.mode === 'bot') {
          const b = this.scores.bot || { kills: 0 };
          h.scoreText = 'KOs ' + mine.kills + ' / 5 � Bot ' + (b.kills || 0) + ' / 5 � Potions ' + h.potions + '/' + h.potionMax;
        } else if (this.mode === 'creative') {
          h.scoreText = 'Creative � ' + this.creativeBlocks().length + ' blocks';
          h.time = 'CREATIVE';
        } else if (this.mode === 'survival') {
          const sv = this.survival || {};
          const alive = this.survivalAliveCount();
          if (sv.prepLeft > 0 && !sv.active) {
            const secs = Math.ceil(sv.prepLeft);
            h.time = sv.bossNext ? 'APEX ' + secs : clock(secs);
            h.scoreText = (sv.bossNext
              ? 'Final wave � APEX super bots in ' + secs + 's'
              : 'Prep � Wave ' + ((sv.wave || 0) + 1) + '/' + (sv.maxWaves || SURVIVAL_WAVES))
              + ' � Potions ' + h.potions + '/' + h.potionMax;
          } else {
            h.time = 'W' + (sv.wave || 0) + '/' + (sv.maxWaves || SURVIVAL_WAVES);
            h.scoreText = 'Enemies ' + alive + ' � Potions ' + h.potions + '/' + h.potionMax;
          }
        } else {
          let opp = null;
          this.matchPlayers.forEach((p) => { if (p.id !== this.myId) opp = this.scores[p.id]; });
          h.scoreText = 'KOs ' + mine.kills + ' / 5' + (opp ? ' � rival ' + opp.kills + ' / 5' : '') + ' � Potions ' + h.potions + '/' + h.potionMax;
        }
      }
      if (pvp && this.scoresVisible) {
        h.scoreboard = this.matchPlayers.map((p) => {
          const s = this.scores[p.id] || { kills: 0, deaths: 0 };
          return {
            name: p.name, color: this.colorOf(p.id),
            kills: s.kills || 0, deaths: s.deaths || 0,
            me: p.id === this.myId,
          };
        }).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      }
      if (this.mode === 'race') {
        h.racebars = this.matchPlayers.map((p, i) => {
          if (p.id === this.myId) {
            return { name: this.profile.name, progress: this.raceProgress(me.st.z, me.finished), me: true, color: this.profile.color };
          }
          const e = this.remotes && this.remotes.get(p.id);
          return {
            name: p.name,
            progress: e ? this.raceProgress(e.st.z, e.finished) : 0,
            me: false,
            color: p.color || '#e9eff7',
          };
        });
      }
      if (this.mode === 'bridge') {
        h.hotbar = [{ label: 'Blocks', color: BLOCK_SLOT.color, selected: true }];
        h.hint = '<kbd>LMB</kbd> break placed blocks | <kbd>RMB</kbd> place blocks | <kbd>C</kbd> slide | <kbd>Space</kbd>x2 jump | <kbd>E</kbd> hook';
      } else {
        const slots = this.activeSlots();
        h.hotbar = slots.map((s, i) => ({ label: s.label, color: s.color, selected: i === this.selected }));
        if (this.mode === 'creative') {
          h.hint = '<kbd>1-9</kbd> / wheel: slots | <kbd>LMB</kbd> break | <kbd>RMB</kbd> place | <kbd>M</kbd> save map | <kbd>Space</kbd>x2 jump';
        } else if (this.mode === 'survival') {
          h.hint = '<kbd>1-5</kbd> weapons | <kbd>6</kbd> blocks | <kbd>Q</kbd> heal | <kbd>LMB</kbd> attack / break placed blocks | <kbd>RMB</kbd> guard / place block | <kbd>C</kbd> slide | <kbd>E</kbd> grapple | revive by standing on teammate';
        } else if (pvp) {
          h.hint = '<kbd>1-5</kbd> weapons' + (this.allowBuild ? ' | <kbd>6</kbd> blocks' : '') +
            ' | <kbd>Q</kbd> heal | <kbd>LMB</kbd> attack / break placed blocks | <kbd>RMB</kbd> spear charge / guard / place block | <kbd>Tab</kbd> scores | <kbd>C</kbd> slide | <kbd>Space</kbd>x2 jump';
        } else if (this.mode === 'race') {
          h.hint = '<kbd>1-4</kbd> weapons | <kbd>LMB</kbd> bump rivals | <kbd>RMB</kbd> spear charge | <kbd>C</kbd> slide | <kbd>E</kbd> grapple';
        } else {
          h.hint = '<kbd>1-4</kbd> sword / spear / hook / bow | <kbd>Space</kbd>x2 jump | <kbd>C</kbd> slide | <kbd>E</kbd> grapple | <kbd>R</kbd> retry';
        }
      }
      if (this.spearChargeActive) {
        const sw = C.weapon('spear');
        h.chargeActive = true;
        h.charge = this.spearCharge / sw.chargeMax;
        h.chargeReady = this.spearCharge >= sw.chargeMin;
      }
      if (me.dead) h.crosshair = false;
      this.hud = h;
    },

    showSoloResults(t, isBest) {
      const self = this;
      const cpDone = this.me ? Math.min(this.me.cp, this.cpTotal) : 0;
      VOX.UI.showResults({
        title: 'COURSE COMPLETE',
        subtitle: this.levelName + ' � seed ' + (this.level ? this.level.seed : ''),
        note: isBest ? '<div class="notice good" style="margin-bottom:12px">New personal best!</div>' : '',
        stats: [
          { value: fmtTime(t), label: 'this run' },
          { value: fmtTime(this.stats.bestTime || t), label: 'personal best' },
          { value: String(this.me ? this.me.falls : 0), label: 'falls' },
          { value: cpDone + ' / ' + this.cpTotal, label: 'checkpoints' },
        ],
        actions: [
          { label: 'Run Same Seed', fn: () => this.retrySolo(), pri: true },
          { label: 'New Course', fn: () => this.startSolo() },
          { label: 'Menu', fn: () => this.leaveRoom() },
        ],
      });
      this.saveProfile();
    },

    showRaceResults(result) {
      const rows = (result.results || this.raceResults || []).map((r, i) => ({
        rank: i + 1, name: r.name, tag: r.id === this.myId ? 'you' : '',
        value: r.dnf ? 'DNF' : fmtTime(r.time),
        first: i === 0 && !r.dnf,
      }));
      const mine = (result.results || []).find((r) => r.id === this.myId);
      const place = (result.results || []).findIndex((r) => r.id === this.myId) + 1;
      const actions = [];
      if (this.room && this.isHost()) {
        actions.push({ label: 'Rematch', fn: () => this.hostRematch(), pri: true });
        actions.push({
          label: 'New Course',
          fn: () => {
            if (!this.room) return;
            this.room.seed = LG.randomSeed();
            this.broadcastLobby();
            this.hostRematch();
          },
        });
        actions.push({ label: 'Lobby', fn: () => this.toLobby() });
      } else if (this.room) {
        actions.push({ label: 'Back to Lobby', fn: () => this.toLobby(), pri: true });
        actions.push({ label: 'Leave', fn: () => this.leaveRoom() });
      } else {
        actions.push({ label: 'Menu', fn: () => this.leaveRoom(), pri: true });
      }
      VOX.UI.showResults({
        title: place === 1 && mine && !mine.dnf ? 'YOU WIN' : 'RACE RESULTS',
        subtitle: this.levelName + ' � ' + (this.room ? 'room ' + this.room.code : 'race'),
        rows: rows,
        stats: [
          { value: mine && !mine.dnf ? fmtTime(mine.time) : 'DNF', label: 'your time' },
          { value: place ? ordinal(place) : '�', label: 'placement' },
          { value: String(mine ? mine.falls : 0), label: 'falls' },
        ],
        actions: actions,
      });
    },

    showPvpResults(result) {
      const scores = result.scores || this.scoresSnapshot();
      const list = this.matchPlayers
        .map((p) => ({ p: p, s: scores[p.id] || { kills: 0, deaths: 0 } }))
        .sort((a, b) => b.s.kills - a.s.kills || a.s.deaths - b.s.deaths);
      const rows = list.map((r, i) => ({
        rank: i + 1, name: r.p.name, tag: r.p.id === this.myId ? 'you' : '',
        value: r.s.kills + ' KO � ' + r.s.deaths + ' deaths', first: i === 0,
      }));
      const mine = scores[this.myId] || { kills: 0, deaths: 0 };
      let title = result.title || 'MATCH RESULTS';
      if (!result.title) {
        if (result.winnerTeam !== undefined && result.winnerTeam !== null) {
          title = (result.winnerTeam === 0 ? 'CYAN TEAM' : 'RED TEAM') + ' WINS';
        } else if (result.winnerId) title = this.nameOf(result.winnerId) + ' WINS';
        else if (this.mode === 'ffa') title = 'DRAW';
      }
      const actions = [];
      if (this.mode === 'bot') {
        actions.push({ label: 'Rematch Bot', fn: () => this.restartBot(), pri: true });
        actions.push({ label: 'Menu', fn: () => this.leaveRoom() });
      } else if (this.mode === 'survival' && !this.multiplayer) {
        actions.push({ label: 'Retry Survival', fn: () => this.restartSurvival(), pri: true });
        actions.push({ label: 'Menu', fn: () => this.leaveRoom() });
      } else if (this.mode === 'ffa' && !this.multiplayer) {
        actions.push({ label: 'Rematch FFA', fn: () => this.restartFfa(), pri: true });
        actions.push({ label: 'Menu', fn: () => this.leaveRoom() });
      } else if (this.room && this.isHost()) {
        actions.push({ label: 'Rematch', fn: () => this.hostRematch(), pri: true });
        actions.push({ label: 'Lobby', fn: () => this.toLobby() });
      } else if (this.room) {
        actions.push({ label: 'Back to Lobby', fn: () => this.toLobby(), pri: true });
        actions.push({ label: 'Leave', fn: () => this.leaveRoom() });
      } else {
        actions.push({ label: 'Menu', fn: () => this.leaveRoom(), pri: true });
      }
      const sv = result.survival || this.survival || {};
      VOX.UI.showResults({
        title: title,
        subtitle: this.mode === 'survival'
          ? 'Wave ' + (sv.wave || 0) + ' / ' + (sv.maxWaves || SURVIVAL_WAVES)
          : (this.levelName || '') + (this.mode === 'ffa'
          ? ' � most KOs in ' + Math.round((this.ffaTime || 300) / 60) + ' min'
          : ' � first to ' + (this.mode === 'team' ? '15 team KOs' : '5 KOs')),
        rows: rows,
        stats: this.mode === 'survival' ? [
          { value: String(sv.wave || 0) + '/' + String(sv.maxWaves || SURVIVAL_WAVES), label: 'waves' },
          { value: String(mine.kills), label: 'your knockouts' },
          { value: String(this.bots.filter((b) => b.dead).length), label: 'bots defeated' },
        ] : this.mode === 'ffa' ? [
          { value: String(mine.kills), label: 'your knockouts' },
          { value: String(mine.deaths), label: 'your deaths' },
          { value: Math.round((this.ffaTime || 300) / 60) + ' min', label: 'match timer' },
        ] : [
          { value: String(mine.kills), label: 'your knockouts' },
          { value: String(mine.deaths), label: 'your deaths' },
          { value: String(this.teamKills ? this.teamKills(0) + '-' + this.teamKills(1) : '-'), label: 'cyan-red' },
        ],
        actions: actions,
      });
    },

    syncRigs(dt, now) {
      const me = this.me;
      if (me && this.localRig) {
        const st = me.st;
        const rp = this.localRenderPos();
        this.localRig.root.position.set(rp.x, rp.y, rp.z);
        const speed = Math.hypot(st.vx, st.vz) * TPS;
        this.localRig.animate(dt, {
          speed: speed, yaw: me.yaw, pitch: me.pitch,
          sneak: !!this.keys.ShiftLeft || !!this.keys.ShiftRight,
          sprint: !!st.sprint, ground: !!st.ground, slide: st.slideT > 0,
          swing: this.swing, block: !!me.block, weapon: this.isBuildSlot() ? null : me.weapon,
        });
        this.localRig.root.visible = this.thirdPerson && !me.dead;
        if (this.localRig.setHurtFlash) this.localRig.setHurtFlash(me.hitFlash > 0 || me.st.stun > 0 ? 1 : 0);
      }
      if (this.remotes) {
        const shadowLimit = this.settings.quality === 'low' ? 0 : this.settings.quality === 'medium' ? 2 : 4;
        let shadowUsed = 0;
        this.remotes.forEach((e) => {
          if (!e.rig) return;
          const k = Math.min(1, dt * 16);
          e.cur.x += (e.target.x - e.cur.x) * k;
          e.cur.y += (e.target.y - e.cur.y) * k;
          e.cur.z += (e.target.z - e.cur.z) * k;
          e.yaw += angleTo(e.yaw, e.targetYaw || 0) * Math.min(1, dt * 18);
          e.rig.root.position.set(e.cur.x, e.cur.y, e.cur.z);
          const distSq = (e.cur.x - me.st.x) * (e.cur.x - me.st.x) + (e.cur.z - me.st.z) * (e.cur.z - me.st.z);
          const shadow = shadowUsed < shadowLimit && !e.dead && distSq < 256;
          if (shadow) shadowUsed++;
          if (e.rig.setShadowEnabled) e.rig.setShadowEnabled(shadow);
          if (e.rig.nameSprite) e.rig.nameSprite.visible = !e.dead && distSq < 900;
          const speed = Math.hypot(e.vx || 0, e.vz || 0) * TPS;
          e.swing = Math.max(0, (e.swing || 0) - dt * 5);
          e.rig.animate(dt, {
            speed: speed, yaw: e.yaw, pitch: e.pitch || 0,
            sneak: false, sprint: !!e.st.sprint, ground: !!e.st.ground, slide: !!e.st.slideT,
            swing: e.swing, block: !!e.block, weapon: this.mode === 'bridge' ? null : e.weapon,
          });
          e.rig.root.visible = !e.dead;
          if (e.rig.setHurtFlash) e.rig.setHurtFlash(e.hitFlash > 0 || e.st.stun > 0 ? 1 : 0);
          if (e.hitFlash > 0) e.hitFlash--;
          if (!e._labelAt || now - e._labelAt > 400) {
            e._labelAt = now;
            e.rig.setLabel(e.name, Math.max(0, e.hp), e.maxHp || C.MAX_HP);
          }
        });
      }
    },

    render(dt, now) {
      const me = this.me;
      if (!me) {
        const c = this.camera;
        const a = now * 0.00012;
        c.position.set(Math.sin(a) * 16, 8, Math.cos(a) * 16);
        c.lookAt(0, 2, 0);
        if (this.world) this.world.update(dt, c, null);
        this.renderer.clear();
        this.renderer.render(this.scene, c);
        return;
      }
      const st = me.st;
      const rp = this.localRenderPos();
      const sneak = !!this.keys.ShiftLeft || !!this.keys.ShiftRight;
      const sliding = st.slideT > 0;
      const eyeY = rp.y + (sliding ? 1.02 : sneak ? 1.52 : 1.62);
      const speed = Math.hypot(st.vx, st.vz) * TPS;
      let bobX = 0, bobY = 0;
      if (this.settings.bob && st.ground && !sliding && speed > 0.4) {
        const t = now * 0.001 * (st.sprint ? 14 : 10);
        bobX = Math.cos(t) * 0.02 * Math.min(1, speed / 7);
        bobY = Math.abs(Math.sin(t)) * 0.016 * Math.min(1, speed / 7);
      }
      this.updateGrappleVisual(rp);
      if (this.inspectId) {
        const inspectTarget = this.remotes.get(this.inspectId) || (this.mode === 'bot' && this.bot && this.bot.id === this.inspectId ? this.bot : null);
        if (inspectTarget && !inspectTarget.dead && !inspectTarget.finished) {
          const it = inspectTarget.cur || inspectTarget.st;
          const inspectEyeY = it.y + (it.slideT > 0 ? 1.02 : 0) + 1.62;
          this.camera.position.set(it.x, inspectEyeY, it.z);
          this.camera.rotation.set(inspectTarget.pitch || 0, inspectTarget.yaw || 0, 0);
        } else {
          this.inspectId = null;
        }
      }
      if (!this.inspectId && !this.thirdPerson) {
        this.camera.position.set(rp.x + bobX, eyeY + bobY, rp.z);
        this.camera.rotation.set(me.pitch, me.yaw, sliding ? -0.06 : 0);
      } else if (!this.inspectId && this.thirdPerson) {
        const dir = C.dirFrom(me.yaw, me.pitch);
        const tx = rp.x, ty = eyeY - 0.2, tz = rp.z;
        this.camera.position.set(tx - dir.x * 4.2, ty - dir.y * 4.2 + 0.9, tz - dir.z * 4.2);
        this.camera.lookAt(tx, ty, tz);
      }
      if (this.shakeT > 0) {
        this.shakeT = Math.max(0, this.shakeT - dt);
        const amp = this.shake * (this.shakeT / this.shakeDur);
        this.camera.position.x += (Math.random() * 2 - 1) * amp;
        this.camera.position.y += (Math.random() * 2 - 1) * amp;
        this.camera.position.z += (Math.random() * 2 - 1) * amp;
      }
      if (this.impactFlash > 0) this.impactFlash = Math.max(0, this.impactFlash - dt);
      const speedFov = this.settings.fovk ? Math.min(7, Math.max(0, speed - 5) * 0.7) : 0;
      const targetFov = this.settings.fov + speedFov + (sliding ? 3 : 0) + (this.impactFlash > 0 ? 1.5 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
        this.camera.updateProjectionMatrix();
      }
      if (this.world) this.world.update(dt, this.camera, { x: rp.x, y: rp.y, z: rp.z });
      this.updateDownedBodies(dt);
      if (this.renderer.shadowMap.enabled) {
        this._shadowFrame = (this._shadowFrame || 0) + 1;
        this.renderer.shadowMap.needsUpdate = this._shadowFrame === 1 || (this._shadowFrame & 1) === 0;
      }
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      if (!this.thirdPerson && this.viewmodel && !me.dead) {
        this.viewmodel.update(dt, this.camera.aspect, {
          speed: speed, ground: !!st.ground, sprint: !!st.sprint,
          swing: this.swing || 0, block: !!me.block, eat: 0,
          slide: sliding, weapon: this.isBuildSlot() ? null : me.weapon,
        });
        this.renderer.clearDepth();
        this.renderer.render(this.viewmodel.scene, this.viewmodel.camera);
      }
    }
  };

  VOX.App = App;
})(window);





