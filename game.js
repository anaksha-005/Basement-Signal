'use strict';

/**
 * Basement Signal (G0242) - Playable Core Gameplay
 * Preserves the Phase 1-4 basement environment, survivor character, and WASD/Arrow movement,
 * adding repeating distress signal clues, audio synthesis, collisions, interactive objects,
 * Level 1 guided tutorial, Level 2 switches & limited battery system, HUD, and win/lose states.
 */
(() => {
  const WORLD = {
    width: 960,
    height: 540,
    tileSize: 48,
    playableBounds: {
      x: 48,
      y: 60,
      width: 864,
      height: 432
    }
  };

  const PALETTE = {
    voidBg: '#050507',
    wallTop: '#111318',
    wallFace: '#232730',
    wallFaceShade: '#191c23',
    wallTrim: '#343a46',
    wallBorder: '#0b0c10',
    floorBase: '#1b1e24',
    floorAlt: '#1e2229',
    floorGrout: '#121419',
    floorStain: 'rgba(8, 10, 12, 0.34)',
    dampPuddle: 'rgba(18, 28, 34, 0.42)',
    crackDark: '#0b0c0f',
    crackHighlight: 'rgba(92, 100, 114, 0.28)',
    pipeDark: '#2c3036',
    pipeMid: '#454b54',
    pipeHighlight: '#676f7a',
    pipeRust: '#5c3322',
    valveRed: '#782822',
    crateWoodDark: '#3b2a1c',
    crateWoodMid: '#523b27',
    crateWoodLight: '#6b4e35',
    crateShadow: 'rgba(0, 0, 0, 0.48)',
    cardboardDark: '#4a3d2d',
    cardboardMid: '#63533e',
    cardboardTape: '#7e6d54',
    metalDark: '#252a31',
    metalMid: '#39414c',
    metalLight: '#55606e',
    doorSteel: '#2f353e',
    doorWood: '#3c2b1e',
    doorFrame: '#161920',
    ledRed: '#c9382e',
    ledAmber: '#d99b43',
    ledGreen: '#58a66b',
    signalRed: '#d9483b',
    signalGlow: 'rgba(217, 72, 59, 0.45)',
    playerOutline: '#0b0d10',
    playerShadow: 'rgba(0, 0, 0, 0.56)',
    playerSkin: '#cfa98c',
    playerSkinShade: '#a68065',
    playerHair: '#241c18',
    playerHairHighlight: '#3d302a',
    playerJacket: '#55634e',
    playerJacketShade: '#3b4536',
    playerJacketHighlight: '#7c8c73',
    playerStrap: '#6d482d',
    playerPants: '#2a3038',
    playerBoots: '#18191d'
  };

  const PLAYER_CONFIG = {
    spriteWidth: 28,
    spriteHeight: 42,
    hitboxWidth: 22,
    hitboxHeight: 16,
    speed: 165,
    defaultFacing: 'down',
    idleBreathSpeed: 3.1,
    walkAnimSpeed: 10.5,
    interactRange: 44,
    pingBoostCost: 6
  };

  const INPUT_BINDINGS = {
    ArrowUp: 'up',
    KeyW: 'up',
    w: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    s: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    a: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    d: 'right'
  };

  const PREVENT_SCROLL_KEYS = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    ' ',
    'Spacebar'
  ]);

  const PERIMETER_WALLS = [
    { id: 'wall-north', x: 0, y: 0, width: 960, height: 60, role: 'north', solid: true },
    { id: 'wall-south', x: 0, y: 492, width: 960, height: 48, role: 'south', solid: true },
    { id: 'wall-west', x: 0, y: 0, width: 48, height: 540, role: 'west', solid: true },
    { id: 'wall-east', x: 912, y: 0, width: 48, height: 540, role: 'east', solid: true }
  ];

  const BASE_DOORS = [
    { id: 'door-north', side: 'north', style: 'steel', x: 426, y: 8, width: 108, height: 52, solid: true },
    { id: 'door-west', side: 'west', style: 'wood', x: 6, y: 222, width: 42, height: 96, solid: true },
    { id: 'door-east', side: 'east', style: 'steel', x: 912, y: 222, width: 42, height: 96, solid: true }
  ];

  const BASE_PIPES = [
    {
      id: 'pipe-north-main',
      points: [[50, 26], [414, 26]],
      radius: 5,
      brackets: [96, 180, 276, 368],
      valveAt: { x: 214, y: 26 }
    },
    {
      id: 'pipe-north-sub',
      points: [[50, 39], [414, 39]],
      radius: 3,
      brackets: [120, 240, 344],
      dripAt: { x: 132, y: 66 }
    },
    {
      id: 'pipe-north-east',
      points: [[546, 30], [888, 30], [888, 72]],
      radius: 4.5,
      brackets: [596, 694, 792]
    },
    {
      id: 'pipe-south-east',
      points: [[548, 498], [904, 498]],
      radius: 4.5,
      brackets: [590, 686, 784, 870],
      valveAt: { x: 646, y: 498 }
    }
  ];

  /**
   * Level definitions for Level 1 (Guided Tutorial) and Level 2 (Breaker Sector).
   */
  const LEVELS = [
    {
      id: 1,
      code: '1/2',
      name: 'ENTRY CELLAR',
      subtitle: 'Guided Tutorial — Follow the Signal',
      isTutorial: true,
      timeLimit: 90,
      startBattery: 100,
      batteryDrainRate: 0.35,
      ambientDarkness: 'rgba(4, 6, 10, 0.28)',
      vignetteStrength: 0.52,
      flashlightEnabled: true,
      flashlightAlpha: 0.14,
      playerStart: { x: 480, y: 132, facing: 'down' },
      walls: [...PERIMETER_WALLS],
      interiorWalls: [],
      doors: [...BASE_DOORS],
      props: [
        // Top-left storage cluster
        { id: 'crate-tl-1', type: 'crate', x: 64, y: 74, width: 58, height: 52, solid: true },
        { id: 'crate-tl-2', type: 'crate', x: 128, y: 72, width: 46, height: 42, solid: true },
        { id: 'box-tl-3', type: 'cardboard', x: 66, y: 132, width: 42, height: 36, solid: true },

        // Top-right utility locker & drum
        { id: 'cabinet-tr-1', type: 'cabinet', x: 758, y: 68, width: 96, height: 40, solid: true },
        { id: 'drum-tr-2', type: 'drum', x: 864, y: 76, width: 36, height: 36, solid: true },

        // Bottom-left storage cluster
        { id: 'crate-bl-1', type: 'crate', x: 64, y: 426, width: 56, height: 52, solid: true },
        { id: 'box-bl-2', type: 'cardboard', x: 126, y: 438, width: 46, height: 40, solid: true },
        { id: 'crate-bl-3', type: 'crate', x: 64, y: 378, width: 40, height: 42, solid: true },

        // Bottom-right storage cluster
        { id: 'crate-br-1', type: 'crate', x: 834, y: 420, width: 62, height: 56, solid: true },
        { id: 'crate-br-2', type: 'crate', x: 778, y: 434, width: 50, height: 42, solid: true },
        { id: 'box-br-3', type: 'cardboard', x: 846, y: 372, width: 48, height: 40, solid: true },

        // Structural concrete support pillars
        { id: 'pillar-left', type: 'pillar', x: 276, y: 186, width: 42, height: 42, solid: true },
        { id: 'pillar-right', type: 'pillar', x: 642, y: 318, width: 42, height: 42, solid: true }
      ],
      interactables: [
        {
          id: 'inspect-crate-tl',
          kind: 'cache',
          label: 'Inspect Crate',
          x: 64,
          y: 74,
          width: 58,
          height: 52,
          solid: false,
          rewardType: 'clue',
          message: 'Damp wooden crate — rusted tools only. Signal is stronger to the southeast.'
        },
        {
          id: 'inspect-cabinet-tr',
          kind: 'cache',
          label: 'Search Utility Locker',
          x: 758,
          y: 68,
          width: 96,
          height: 40,
          solid: false,
          rewardType: 'battery',
          rewardAmount: 25,
          message: 'Utility Locker: Found Spare Battery Cell (+25%)!'
        },
        {
          id: 'inspect-crate-bl',
          kind: 'cache',
          label: 'Inspect Crate',
          x: 64,
          y: 426,
          width: 56,
          height: 52,
          solid: false,
          rewardType: 'clue',
          message: 'Empty shipping box — faint static echoes from across the room.'
        },
        {
          id: 'signal-beacon-1',
          kind: 'beacon',
          label: 'Lock Distress Signal',
          x: 794,
          y: 378,
          width: 34,
          height: 34,
          solid: true
        }
      ],
      conduits: [],
      floorDrain: { x: 458, y: 294, width: 44, height: 44 },
      pipes: [...BASE_PIPES],
      cracks: [
        { points: [[312, 18], [320, 32], [315, 44], [326, 58]] },
        { points: [[618, 22], [628, 34], [624, 47], [634, 56]] },
        { points: [[740, 18], [734, 30], [742, 42]] },
        { points: [[196, 134], [218, 148], [234, 143], [252, 160]] },
        { points: [[376, 366], [398, 356], [412, 368], [434, 362]] },
        { points: [[546, 184], [568, 198], [562, 218], [582, 232]] },
        { points: [[706, 250], [724, 266], [744, 262], [760, 278]] },
        { points: [[164, 336], [182, 344], [190, 360]] }
      ],
      lights: [
        {
          id: 'light-center',
          x: 480,
          y: 266,
          radius: 300,
          colorInner: 'rgba(255, 214, 148, 0.20)',
          colorMid: 'rgba(214, 166, 98, 0.08)',
          flickerSpeed: 0.006,
          flickerAmount: 0.09,
          fixture: 'ceiling'
        },
        {
          id: 'light-north-door',
          x: 480,
          y: 66,
          radius: 170,
          colorInner: 'rgba(232, 164, 114, 0.19)',
          colorMid: 'rgba(176, 74, 52, 0.07)',
          flickerSpeed: 0.011,
          flickerAmount: 0.14,
          fixture: 'north-sconce'
        },
        {
          id: 'light-west-door',
          x: 56,
          y: 270,
          radius: 155,
          colorInner: 'rgba(182, 206, 216, 0.14)',
          colorMid: 'rgba(116, 148, 162, 0.05)',
          flickerSpeed: 0.017,
          flickerAmount: 0.16,
          fixture: 'west-sconce'
        },
        {
          id: 'light-east-door',
          x: 904,
          y: 270,
          radius: 155,
          colorInner: 'rgba(235, 192, 130, 0.14)',
          colorMid: 'rgba(165, 120, 68, 0.05)',
          flickerSpeed: 0.004,
          flickerAmount: 0.05,
          fixture: 'east-sconce'
        }
      ]
    },

    {
      id: 2,
      code: '2/2',
      name: 'BREAKER SECTOR',
      subtitle: 'Flip 3 Breaker Switches & Manage Battery Power',
      isTutorial: false,
      timeLimit: 90,
      startBattery: 100,
      batteryDrainRate: 1.85,
      ambientDarkness: 'rgba(3, 5, 9, 0.54)',
      vignetteStrength: 0.72,
      flashlightEnabled: true,
      flashlightAlpha: 0.24,
      playerStart: { x: 480, y: 132, facing: 'down' },
      walls: [...PERIMETER_WALLS],
      interiorWalls: [
        { id: 'wall-div-west', x: 300, y: 60, width: 28, height: 220, solid: true },
        { id: 'wall-div-east', x: 640, y: 200, width: 28, height: 292, solid: true }
      ],
      doors: [...BASE_DOORS],
      props: [
        // West bay props
        { id: 'crate-l2-w1', type: 'crate', x: 64, y: 382, width: 52, height: 46, solid: true },
        { id: 'crate-l2-w2', type: 'crate', x: 64, y: 434, width: 48, height: 42, solid: true },
        { id: 'box-l2-w3', type: 'cardboard', x: 192, y: 72, width: 46, height: 38, solid: true },
        { id: 'drum-l2-w4', type: 'drum', x: 248, y: 76, width: 34, height: 34, solid: true },

        // Center hall props
        { id: 'crate-l2-c1', type: 'crate', x: 344, y: 72, width: 48, height: 40, solid: true },
        { id: 'pillar-l2-c', type: 'pillar', x: 462, y: 300, width: 42, height: 42, solid: true },
        { id: 'crate-l2-c2', type: 'crate', x: 554, y: 432, width: 54, height: 44, solid: true },

        // East relay sector props
        { id: 'cabinet-l2-e1', type: 'cabinet', x: 706, y: 68, width: 88, height: 40, solid: true },
        { id: 'crate-l2-e2', type: 'crate', x: 838, y: 74, width: 54, height: 46, solid: true }
      ],
      interactables: [
        {
          id: 'switch-1',
          kind: 'switch',
          label: 'Flip West Breaker',
          x: 92,
          y: 66,
          width: 32,
          height: 26,
          solid: true,
          conduitIndex: 0
        },
        {
          id: 'switch-2',
          kind: 'switch',
          label: 'Flip Center Breaker',
          x: 464,
          y: 460,
          width: 34,
          height: 26,
          solid: true,
          conduitIndex: 1
        },
        {
          id: 'switch-3',
          kind: 'switch',
          label: 'Flip East Breaker',
          x: 846,
          y: 446,
          width: 34,
          height: 26,
          solid: true,
          conduitIndex: 2
        },
        {
          id: 'battery-box-west',
          kind: 'cache',
          label: 'Search Supply Box',
          x: 192,
          y: 72,
          width: 46,
          height: 38,
          solid: false,
          rewardType: 'battery',
          rewardAmount: 28,
          message: 'West Supply Box: Found Battery Cell (+28%)!'
        },
        {
          id: 'battery-crate-center',
          kind: 'cache',
          label: 'Search Supply Crate',
          x: 344,
          y: 72,
          width: 48,
          height: 40,
          solid: false,
          rewardType: 'battery',
          rewardAmount: 28,
          message: 'Center Crate: Found Battery Cell (+28%)!'
        },
        {
          id: 'battery-cabinet-east',
          kind: 'cache',
          label: 'Search Relay Locker',
          x: 706,
          y: 68,
          width: 88,
          height: 40,
          solid: false,
          rewardType: 'battery',
          rewardAmount: 28,
          message: 'Relay Locker: Found Battery Cell (+28%)!'
        },
        {
          id: 'decoy-crate-south',
          kind: 'cache',
          label: 'Inspect Crate',
          x: 554,
          y: 432,
          width: 54,
          height: 44,
          solid: false,
          rewardType: 'clue',
          message: 'Broken fuse casings inside — trace the floor cables to the breakers.'
        },
        {
          id: 'signal-beacon-2',
          kind: 'beacon',
          label: 'Lock Distress Signal',
          x: 758,
          y: 244,
          width: 36,
          height: 36,
          solid: true
        }
      ],
      conduits: [
        [[108, 92], [108, 320], [596, 320], [596, 152], [776, 152], [776, 244]],
        [[481, 460], [481, 368], [612, 368], [612, 166], [768, 166], [768, 244]],
        [[863, 446], [863, 262], [794, 262]]
      ],
      floorDrain: { x: 458, y: 204, width: 44, height: 44 },
      pipes: [
        ...BASE_PIPES,
        {
          id: 'pipe-l2-west',
          points: [[68, 180], [286, 180]],
          radius: 3.5,
          brackets: [110, 210]
        }
      ],
      cracks: [
        { points: [[156, 224], [176, 238], [168, 256]] },
        { points: [[396, 226], [418, 236], [432, 228]] },
        { points: [[540, 246], [558, 264], [576, 260]] },
        { points: [[724, 344], [744, 358], [764, 352]] },
        { points: [[204, 396], [224, 410], [242, 404]] }
      ],
      lights: [
        {
          id: 'light-l2-north',
          x: 480,
          y: 88,
          radius: 170,
          colorInner: 'rgba(232, 164, 114, 0.16)',
          colorMid: 'rgba(176, 74, 52, 0.05)',
          flickerSpeed: 0.012,
          flickerAmount: 0.16,
          fixture: 'north-sconce'
        },
        {
          id: 'light-l2-west',
          x: 56,
          y: 270,
          radius: 135,
          colorInner: 'rgba(182, 206, 216, 0.12)',
          colorMid: 'rgba(116, 148, 162, 0.04)',
          flickerSpeed: 0.019,
          flickerAmount: 0.2,
          fixture: 'west-sconce'
        },
        {
          id: 'light-l2-east',
          x: 904,
          y: 270,
          radius: 135,
          colorInner: 'rgba(235, 192, 130, 0.12)',
          colorMid: 'rgba(165, 120, 68, 0.04)',
          flickerSpeed: 0.008,
          flickerAmount: 0.1,
          fixture: 'east-sconce'
        }
      ]
    }
  ];

  /**
   * Procedural Web Audio sound engine for distress signal pings and interaction cues.
   */
  const SoundEngine = {
    ctx: null,
    muted: false,

    unlock() {
      if (this.muted) {
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx();
        } catch (_err) {
          this.ctx = null;
          return;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    playTone({ freq, endFreq = freq, duration = 0.14, type = 'sine', volume = 0.08, delay = 0 }) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },

    playSignalPing(proximity, isJammed = false) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const baseFreq = isJammed ? 270 + proximity * 140 : 420 + proximity * 420;
      const vol = 0.025 + proximity * 0.075;
      this.playTone({ freq: baseFreq, endFreq: baseFreq * 0.92, duration: 0.11, type: isJammed ? 'sawtooth' : 'sine', volume: vol });
      if (proximity > 0.45 && !isJammed) {
        this.playTone({ freq: baseFreq * 1.25, duration: 0.09, type: 'triangle', volume: vol * 0.75, delay: 0.11 });
      }
    },

    playSwitch() {
      this.playTone({ freq: 180, endFreq: 320, duration: 0.12, type: 'square', volume: 0.07 });
      this.playTone({ freq: 520, duration: 0.14, type: 'triangle', volume: 0.05, delay: 0.07 });
    },

    playPickup() {
      this.playTone({ freq: 520, endFreq: 780, duration: 0.11, type: 'triangle', volume: 0.07 });
      this.playTone({ freq: 880, duration: 0.14, type: 'sine', volume: 0.06, delay: 0.08 });
    },

    playInteract() {
      this.playTone({ freq: 240, endFreq: 190, duration: 0.09, type: 'triangle', volume: 0.055 });
    },

    playPingBoost() {
      this.playTone({ freq: 620, endFreq: 980, duration: 0.16, type: 'sine', volume: 0.08 });
    },

    playWin() {
      this.playTone({ freq: 440, duration: 0.14, type: 'triangle', volume: 0.08 });
      this.playTone({ freq: 554.37, duration: 0.14, type: 'triangle', volume: 0.08, delay: 0.11 });
      this.playTone({ freq: 659.25, duration: 0.28, type: 'sine', volume: 0.09, delay: 0.22 });
    },

    playLose() {
      this.playTone({ freq: 240, endFreq: 95, duration: 0.42, type: 'sawtooth', volume: 0.075 });
    }
  };

  const state = {
    canvas: null,
    ctx: null,
    viewWidth: 0,
    viewHeight: 0,
    animationFrameId: null,
    lastTimestamp: null,
    mode: 'title', // 'title' | 'playing' | 'levelComplete' | 'gameOver' | 'victory'
    levelIndex: 0,
    level: null,
    levelStartScore: 0,
    score: 0,
    timeRemaining: 90,
    battery: 100,
    signalStrength: 0,
    signalPulseTimer: 0,
    signalRipples: [],
    switchesActivated: 0,
    totalSwitches: 0,
    interactables: [],
    nearbyInteractable: null,
    tutorialStep: 0,
    distanceMoved: 0,
    hasInspected: false,
    toastMessage: '',
    toastTimer: 0,
    lowBatteryBeepTimer: 0,
    floorTiles: [],
    floorStains: [],
    dustMotes: [],
    player: null,
    input: {
      up: false,
      down: false,
      left: false,
      right: false
    },
    dom: {}
  };

  function seededRandom(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  function pointToRectDistance(px, py, rect) {
    const cx = Math.max(rect.x, Math.min(px, rect.x + rect.width));
    const cy = Math.max(rect.y, Math.min(py, rect.y + rect.height));
    return Math.hypot(px - cx, py - cy);
  }

  function getActiveLevel() {
    return state.level || LEVELS[state.levelIndex] || LEVELS[0];
  }

  /**
   * Collect all solid bounding boxes for collision detection in the current level.
   * @returns {Array<{id: string, kind: string, x: number, y: number, width: number, height: number}>}
   */
  function getColliders() {
    const level = getActiveLevel();
    const colliders = [];

    for (const wall of level.walls) {
      if (wall.solid) {
        colliders.push({ id: wall.id, kind: 'wall', x: wall.x, y: wall.y, width: wall.width, height: wall.height });
      }
    }

    for (const wall of level.interiorWalls) {
      if (wall.solid) {
        colliders.push({ id: wall.id, kind: 'interiorWall', x: wall.x, y: wall.y, width: wall.width, height: wall.height });
      }
    }

    for (const door of level.doors) {
      if (door.solid) {
        colliders.push({ id: door.id, kind: 'door', x: door.x, y: door.y, width: door.width, height: door.height });
      }
    }

    for (const prop of level.props) {
      if (prop.solid) {
        colliders.push({ id: prop.id, kind: prop.type, x: prop.x, y: prop.y, width: prop.width, height: prop.height });
      }
    }

    for (const item of state.interactables) {
      if (item.solid) {
        colliders.push({ id: item.id, kind: item.kind, x: item.x, y: item.y, width: item.width, height: item.height });
      }
    }

    return colliders;
  }

  function buildEnvironmentDetails() {
    const { playableBounds, tileSize } = WORLD;
    const cols = Math.ceil(playableBounds.width / tileSize);
    const rows = Math.ceil(playableBounds.height / tileSize);

    state.floorTiles = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const index = row * cols + col;
        const n = seededRandom(index + 1);
        state.floorTiles.push({
          x: playableBounds.x + col * tileSize,
          y: playableBounds.y + row * tileSize,
          size: tileSize,
          shadeOffset: (n - 0.5) * 8,
          isAlt: (row + col) % 2 === 0
        });
      }
    }

    state.floorStains = [
      { x: 132, y: 74, rx: 22, ry: 12, color: PALETTE.dampPuddle },
      { x: 354, y: 224, rx: 42, ry: 28, color: PALETTE.floorStain },
      { x: 562, y: 344, rx: 52, ry: 30, color: PALETTE.floorStain },
      { x: 744, y: 158, rx: 32, ry: 20, color: PALETTE.floorStain },
      { x: 242, y: 416, rx: 38, ry: 22, color: PALETTE.dampPuddle }
    ];

    state.dustMotes = [];
    for (let i = 0; i < 24; i += 1) {
      state.dustMotes.push({
        baseX: playableBounds.x + 60 + seededRandom(i * 3 + 11) * (playableBounds.width - 120),
        baseY: playableBounds.y + 40 + seededRandom(i * 3 + 29) * (playableBounds.height - 80),
        radius: 0.8 + seededRandom(i * 5 + 7) * 1.4,
        speedX: 0.0004 + seededRandom(i * 7 + 3) * 0.0006,
        speedY: 0.0003 + seededRandom(i * 11 + 5) * 0.0005,
        phase: seededRandom(i * 13 + 17) * Math.PI * 2
      });
    }
  }

  /* =========================================================================
   * Player Module (Creation, Collision Movement, Animation & Rendering)
   * ========================================================================= */

  function createPlayer(startConfig) {
    const start = startConfig || { x: 480, y: 132, facing: 'down' };
    const player = {
      x: start.x,
      y: start.y,
      vx: 0,
      vy: 0,
      speed: PLAYER_CONFIG.speed,
      facing: start.facing || PLAYER_CONFIG.defaultFacing,
      state: 'idle',
      spriteWidth: PLAYER_CONFIG.spriteWidth,
      spriteHeight: PLAYER_CONFIG.spriteHeight,
      hitbox: {
        width: PLAYER_CONFIG.hitboxWidth,
        height: PLAYER_CONFIG.hitboxHeight
      },
      animTime: 0
    };

    clampPlayerToPlayableArea(player);
    return player;
  }

  function getPlayerHitbox(player) {
    return {
      x: player.x - player.hitbox.width / 2,
      y: player.y - player.hitbox.height,
      width: player.hitbox.width,
      height: player.hitbox.height
    };
  }

  function clampPlayerToPlayableArea(player) {
    const bounds = WORLD.playableBounds;
    const halfWidth = player.spriteWidth / 2;
    const minX = bounds.x + halfWidth;
    const maxX = bounds.x + bounds.width - halfWidth;
    const minY = bounds.y + player.spriteHeight;
    const maxY = bounds.y + bounds.height - 4;

    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.y = Math.max(minY, Math.min(maxY, player.y));
  }

  /**
   * Move player smoothly along X and Y independently so they slide along walls and props.
   */
  function movePlayerWithCollisions(player, dx, dy, colliders) {
    if (dx !== 0) {
      const prevX = player.x;
      player.x += dx;
      clampPlayerToPlayableArea(player);
      const box = getPlayerHitbox(player);
      for (const col of colliders) {
        if (rectsOverlap(box, col)) {
          player.x = prevX;
          break;
        }
      }
    }

    if (dy !== 0) {
      const prevY = player.y;
      player.y += dy;
      clampPlayerToPlayableArea(player);
      const box = getPlayerHitbox(player);
      for (const col of colliders) {
        if (rectsOverlap(box, col)) {
          player.y = prevY;
          break;
        }
      }
    }
  }

  function updatePlayer(player, deltaSeconds) {
    if (!player) {
      return;
    }

    if (state.mode !== 'playing') {
      player.vx = 0;
      player.vy = 0;
      player.state = 'idle';
      if (state.mode !== 'paused') {
        player.animTime += deltaSeconds;
      }
      return;
    }

    const rawX = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
    const rawY = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
    const magnitude = Math.hypot(rawX, rawY);

    if (magnitude > 0) {
      const normX = rawX / magnitude;
      const normY = rawY / magnitude;

      player.vx = normX * player.speed;
      player.vy = normY * player.speed;

      const prevX = player.x;
      const prevY = player.y;
      const colliders = getColliders();
      movePlayerWithCollisions(player, player.vx * deltaSeconds, player.vy * deltaSeconds, colliders);

      state.distanceMoved += Math.hypot(player.x - prevX, player.y - prevY);
      player.state = 'moving';

      if (Math.abs(rawX) > Math.abs(rawY)) {
        player.facing = rawX > 0 ? 'right' : 'left';
      } else {
        player.facing = rawY > 0 ? 'down' : 'up';
      }
    } else {
      player.vx = 0;
      player.vy = 0;
      player.state = 'idle';
    }

    player.animTime += deltaSeconds;
  }

  function renderPlayer(ctx, player) {
    if (!player) {
      return;
    }

    const isMoving = player.state === 'moving';
    const breath = isMoving ? 0 : Math.sin(player.animTime * PLAYER_CONFIG.idleBreathSpeed);
    const walkWave = isMoving ? Math.sin(player.animTime * PLAYER_CONFIG.walkAnimSpeed) : 0;
    const walkBob = isMoving ? Math.abs(walkWave) * -1.8 : 0;

    const chestOffsetY = breath * 1.1 + walkBob;
    const headOffsetY = breath * 1.45 + walkBob * 1.15;
    const armSwing = isMoving ? walkWave * 2.2 : breath * 0.85;
    const torsoScaleX = 1 + breath * 0.025;
    const shadowScale = 1 - breath * 0.035 - (isMoving ? Math.abs(walkWave) * 0.04 : 0);

    const leftLegLift = isMoving ? Math.max(0, walkWave) * -2.2 : 0;
    const rightLegLift = isMoving ? Math.max(0, -walkWave) * -2.2 : 0;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Grounded elliptical contact shadow
    ctx.fillStyle = PALETTE.playerShadow;
    ctx.beginPath();
    ctx.ellipse(0, -1, 13 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots & lower legs
    ctx.fillStyle = PALETTE.playerOutline;
    ctx.fillRect(-7, -10 + leftLegLift, 6, 9);
    ctx.fillRect(1, -10 + rightLegLift, 6, 9);

    ctx.fillStyle = PALETTE.playerPants;
    ctx.fillRect(-6, -11 + leftLegLift, 4, 6);
    ctx.fillRect(2, -11 + rightLegLift, 4, 6);

    ctx.fillStyle = PALETTE.playerBoots;
    ctx.fillRect(-6, -5 + leftLegLift, 5, 4);
    ctx.fillRect(1, -5 + rightLegLift, 5, 4);

    // Upper body / survivor jacket
    ctx.save();
    ctx.translate(0, chestOffsetY);
    ctx.scale(torsoScaleX, 1);

    ctx.fillStyle = PALETTE.playerOutline;
    ctx.fillRect(-13, -24 + armSwing, 5, 14);
    ctx.fillRect(8, -24 - armSwing, 5, 14);

    ctx.fillStyle = PALETTE.playerJacketShade;
    ctx.fillRect(-12, -23 + armSwing, 4, 10);
    ctx.fillRect(8, -23 - armSwing, 4, 10);

    ctx.fillStyle = PALETTE.playerSkin;
    ctx.fillRect(-12, -13 + armSwing, 3.5, 3);
    ctx.fillRect(8.5, -13 - armSwing, 3.5, 3);

    ctx.fillStyle = PALETTE.playerOutline;
    ctx.fillRect(-10, -26, 20, 17);

    ctx.fillStyle = PALETTE.playerJacket;
    ctx.fillRect(-9, -25, 18, 15);

    ctx.fillStyle = PALETTE.playerJacketShade;
    ctx.fillRect(-9, -15, 18, 5);

    ctx.fillStyle = PALETTE.playerJacketHighlight;
    ctx.fillRect(-8, -25, 16, 2);

    ctx.strokeStyle = PALETTE.playerStrap;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (player.facing === 'up') {
      ctx.moveTo(7, -24);
      ctx.lineTo(-7, -11);
    } else {
      ctx.moveTo(-7, -24);
      ctx.lineTo(7, -11);
    }
    ctx.stroke();

    if (player.facing !== 'up') {
      ctx.fillStyle = PALETTE.playerJacketShade;
      ctx.fillRect(-1, -24, 2, 13);
    }

    ctx.fillStyle = PALETTE.playerJacketShade;
    ctx.fillRect(-6, -27, 12, 3);

    ctx.restore();

    // Head, hair & facial orientation
    ctx.save();
    ctx.translate(0, headOffsetY);

    ctx.fillStyle = PALETTE.playerOutline;
    ctx.beginPath();
    ctx.arc(0, -33, 8.5, 0, Math.PI * 2);
    ctx.fill();

    if (player.facing === 'up') {
      ctx.fillStyle = PALETTE.playerHair;
      ctx.beginPath();
      ctx.arc(0, -33, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = PALETTE.playerHairHighlight;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -34.2, 6.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      ctx.fillStyle = PALETTE.playerSkin;
      ctx.beginPath();
      ctx.arc(0, -32.5, 7.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.playerSkinShade;
      ctx.beginPath();
      ctx.arc(0, -31.5, 6.8, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.fill();

      ctx.fillStyle = PALETTE.playerHair;
      ctx.beginPath();
      ctx.arc(0, -34, 7.6, Math.PI * 0.92, Math.PI * 2.08);
      ctx.lineTo(6, -32);
      ctx.lineTo(2, -34);
      ctx.lineTo(-2, -32);
      ctx.lineTo(-6, -33);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = PALETTE.playerHairHighlight;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -34.2, 6.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.fillStyle = PALETTE.playerOutline;
      if (player.facing === 'left') {
        ctx.fillRect(-5.0, -32, 1.8, 2.2);
        ctx.fillRect(-1.2, -32, 1.8, 2.2);
      } else if (player.facing === 'right') {
        ctx.fillRect(-0.6, -32, 1.8, 2.2);
        ctx.fillRect(3.2, -32, 1.8, 2.2);
      } else {
        ctx.fillRect(-3.4, -32, 1.8, 2.2);
        ctx.fillRect(1.6, -32, 1.8, 2.2);
      }
    }

    ctx.restore();
    ctx.restore();
  }

  /* =========================================================================
   * Gameplay, Signal Tracking, Switches & Level State Management
   * ========================================================================= */

  function showToast(text, duration = 3.2) {
    state.toastMessage = text;
    state.toastTimer = duration;
  }

  function getBeaconInteractable() {
    return state.interactables.find((item) => item.kind === 'beacon') || null;
  }

  function isBeaconJammed() {
    return state.totalSwitches > 0 && state.switchesActivated < state.totalSwitches;
  }

  /**
   * Determine the primary signal target for visual & audio clues:
   * the distress beacon (or nearest remaining switch if Level 2 beacon is jammed and player boosts).
   */
  function getSignalBeaconCenter() {
    const beacon = getBeaconInteractable();
    if (!beacon) {
      return { x: WORLD.width / 2, y: WORLD.height / 2 };
    }
    return {
      x: beacon.x + beacon.width / 2,
      y: beacon.y + beacon.height / 2
    };
  }

  function getNextObjectiveTarget() {
    if (isBeaconJammed()) {
      const playerCenter = { x: state.player.x, y: state.player.y - 12 };
      let nearest = null;
      let minDist = Infinity;
      for (const item of state.interactables) {
        if (item.kind === 'switch' && !item.activated) {
          const cx = item.x + item.width / 2;
          const cy = item.y + item.height / 2;
          const d = Math.hypot(cx - playerCenter.x, cy - playerCenter.y);
          if (d < minDist) {
            minDist = d;
            nearest = { x: cx, y: cy };
          }
        }
      }
      if (nearest) {
        return nearest;
      }
    }
    return getSignalBeaconCenter();
  }

  function computeSignalStrength() {
    if (!state.player) {
      return 0;
    }
    const target = getSignalBeaconCenter();
    const dist = Math.hypot(target.x - state.player.x, target.y - (state.player.y - 12));
    const maxRange = 640;
    const minRange = 54;
    const normalized = 1 - Math.max(0, Math.min(1, (dist - minRange) / (maxRange - minRange)));
    return Math.round(normalized * 1000) / 1000;
  }

  function emitSignalPulse(origin, maxRadius, color, isBoost = false) {
    state.signalRipples.push({
      x: origin.x,
      y: origin.y,
      radius: 8,
      maxRadius,
      alpha: isBoost ? 0.92 : 0.72,
      color
    });
  }

  function triggerPingBoost() {
    if (state.mode !== 'playing' || !state.player) {
      return;
    }
    if (state.battery <= PLAYER_CONFIG.pingBoostCost) {
      showToast('Not enough battery for a Ping Boost!', 2.0);
      return;
    }

    state.battery = Math.max(0, state.battery - PLAYER_CONFIG.pingBoostCost);
    const target = getNextObjectiveTarget();
    const angle = Math.atan2(target.y - (state.player.y - 14), target.x - state.player.x);

    state.signalRipples.push({
      x: state.player.x,
      y: state.player.y - 14,
      radius: 12,
      maxRadius: 210,
      alpha: 0.95,
      color: isBeaconJammed() ? PALETTE.ledAmber : PALETTE.signalRed,
      guideAngle: angle
    });
    emitSignalPulse(target, 140, isBeaconJammed() ? PALETTE.ledAmber : PALETTE.signalRed, true);
    SoundEngine.playPingBoost();
    showToast(
      isBeaconJammed()
        ? 'Sonar ping directed toward nearest inactive Breaker Switch.'
        : 'Sonar ping locked onto Distress Signal bearing!',
      2.3
    );
    updateHud();
  }

  function findNearbyInteractable() {
    if (!state.player) {
      return null;
    }
    const px = state.player.x;
    const py = state.player.y - 12;

    let closest = null;
    let closestDist = PLAYER_CONFIG.interactRange;

    for (const item of state.interactables) {
      if (item.kind === 'cache' && item.searched) {
        continue;
      }
      if (item.kind === 'switch' && item.activated) {
        continue;
      }
      const dist = pointToRectDistance(px, py, item);
      if (dist <= closestDist) {
        closestDist = dist;
        closest = item;
      }
    }

    return closest;
  }

  function tryInteract() {
    if (state.mode !== 'playing') {
      return;
    }

    const target = findNearbyInteractable();
    if (!target) {
      return;
    }

    state.hasInspected = true;

    if (target.kind === 'cache') {
      target.searched = true;
      if (target.rewardType === 'battery') {
        state.battery = Math.min(100, state.battery + target.rewardAmount);
        state.score += 75;
        SoundEngine.playPickup();
      } else {
        state.score += 50;
        SoundEngine.playInteract();
      }
      showToast(target.message, 3.2);
    } else if (target.kind === 'switch') {
      target.activated = true;
      state.switchesActivated += 1;
      state.score += 150;
      SoundEngine.playSwitch();

      if (state.switchesActivated >= state.totalSwitches) {
        showToast('All 3 Breaker Switches ON! Distress Signal unjammed — locate the Transmitter!', 3.8);
      } else {
        showToast(`Breaker Switch activated (${state.switchesActivated}/${state.totalSwitches}).`, 2.8);
      }
    } else if (target.kind === 'beacon') {
      if (isBeaconJammed()) {
        SoundEngine.playInteract();
        showToast(
          `Signal Jammed! Activate all Breaker Switches first (${state.switchesActivated}/${state.totalSwitches}).`,
          3.2
        );
        return;
      }

      // Level / Game Win!
      const timeBonus = Math.round(state.timeRemaining * 5);
      const batteryBonus = Math.round(state.battery * 3);
      state.score += 500 + timeBonus + batteryBonus;
      SoundEngine.playWin();

      if (state.levelIndex < LEVELS.length - 1) {
        setGameMode('levelComplete', {
          kicker: 'SIGNAL LOCKED // LEVEL 1 COMPLETE',
          title: 'TRANSMISSION TRACED',
          message: 'You located the distress beacon in the Entry Cellar. Deeper power fluctuations have been detected below.',
          stats: [
            `Time Bonus: +${timeBonus}`,
            `Battery Bonus: +${batteryBonus}`,
            `Total Score: ${state.score}`
          ],
          primaryText: 'PROCEED TO LEVEL 2',
          secondaryText: 'RESTART LEVEL 1'
        });
      } else {
        setGameMode('victory', {
          kicker: 'SIGNAL LOCKED // ALL SECTORS CLEARED',
          title: 'DISTRESS SIGNAL RECOVERED',
          message: 'All breaker relays powered and the basement emergency transmission has been secured.',
          stats: [
            `Time Left: ${Math.ceil(state.timeRemaining)}s`,
            `Battery Left: ${Math.ceil(state.battery)}%`,
            `Final Score: ${state.score}`
          ],
          primaryText: 'PLAY AGAIN',
          secondaryText: ''
        });
      }
    }

    updateHud();
  }

  function updateTutorialProgress() {
    const level = getActiveLevel();
    if (!level.isTutorial) {
      return;
    }

    if (state.tutorialStep === 0 && state.distanceMoved >= 55) {
      state.tutorialStep = 1;
    }
    if (state.tutorialStep === 1 && state.signalStrength >= 0.55) {
      state.tutorialStep = 2;
    }
    const beacon = getBeaconInteractable();
    const nearBeacon =
      beacon &&
      pointToRectDistance(state.player.x, state.player.y - 12, beacon) <= PLAYER_CONFIG.interactRange + 26;

    if (state.tutorialStep <= 2 && (state.hasInspected || nearBeacon)) {
      state.tutorialStep = 3;
    }
  }

  function updateGameplay(deltaSeconds) {
    if (state.mode === 'paused') {
      return;
    }

    if (state.toastTimer > 0) {
      state.toastTimer = Math.max(0, state.toastTimer - deltaSeconds);
    }

    // Animate existing ripples even when transitioning
    for (let i = state.signalRipples.length - 1; i >= 0; i -= 1) {
      const ripple = state.signalRipples[i];
      ripple.radius += 170 * deltaSeconds;
      ripple.alpha -= 0.72 * deltaSeconds;
      if (ripple.alpha <= 0 || ripple.radius >= ripple.maxRadius) {
        state.signalRipples.splice(i, 1);
      }
    }

    if (state.mode !== 'playing') {
      return;
    }

    const level = getActiveLevel();

    // Countdown timer & limited battery drain
    state.timeRemaining = Math.max(0, state.timeRemaining - deltaSeconds);
    state.battery = Math.max(0, state.battery - level.batteryDrainRate * deltaSeconds);

    // Check lose conditions
    if (state.battery <= 0) {
      SoundEngine.playLose();
      setGameMode('gameOver', {
        kicker: 'POWER FAILURE // SIGNAL LOST',
        title: 'LOST IN THE DARK',
        message: 'Your flashlight and signal scanner battery ran out before you could lock onto the transmission.',
        stats: [
          `Level Reached: ${level.code}`,
          `Score: ${state.score}`
        ],
        primaryText: `RETRY LEVEL ${level.id}`,
        secondaryText: 'RESTART GAME (LVL 1)'
      });
      return;
    }

    if (state.timeRemaining <= 0) {
      SoundEngine.playLose();
      setGameMode('gameOver', {
        kicker: 'TIME EXPIRED // FREQUENCY FADED',
        title: 'SIGNAL LOST',
        message: 'The repeating distress transmission vanished into static before you reached the source.',
        stats: [
          `Level Reached: ${level.code}`,
          `Score: ${state.score}`
        ],
        primaryText: `RETRY LEVEL ${level.id}`,
        secondaryText: 'RESTART GAME (LVL 1)'
      });
      return;
    }

    // Repeating distress signal pulse timer (faster & louder as you get closer)
    state.signalStrength = computeSignalStrength();
    const pulseInterval = 2.4 - state.signalStrength * 1.7;
    state.signalPulseTimer += deltaSeconds;

    if (state.signalPulseTimer >= pulseInterval) {
      state.signalPulseTimer = 0;
      const beaconCenter = getSignalBeaconCenter();
      const jammed = isBeaconJammed();
      emitSignalPulse(
        beaconCenter,
        95 + state.signalStrength * 115,
        jammed ? PALETTE.ledAmber : PALETTE.signalRed
      );
      SoundEngine.playSignalPing(state.signalStrength, jammed);

      // On Level 1 tutorial, emit a subtle directional arc around the player so guidance is unmistakable
      if (level.isTutorial) {
        const angle = Math.atan2(
          beaconCenter.y - (state.player.y - 14),
          beaconCenter.x - state.player.x
        );
        state.signalRipples.push({
          x: state.player.x,
          y: state.player.y - 14,
          radius: 14,
          maxRadius: 72,
          alpha: 0.68,
          color: PALETTE.signalRed,
          guideAngle: angle
        });
      }
    }

    // Subtle low-battery warning pulse beep in Level 2
    if (!level.isTutorial && state.battery <= 20) {
      state.lowBatteryBeepTimer += deltaSeconds;
      if (state.lowBatteryBeepTimer >= 3.0) {
        state.lowBatteryBeepTimer = 0;
        SoundEngine.playTone({ freq: 165, duration: 0.08, type: 'square', volume: 0.03 });
      }
    }

    state.nearbyInteractable = findNearbyInteractable();
    updateTutorialProgress();
    updateHud();
  }

  /* =========================================================================
   * Level Loading, HUD & Overlay Controls
   * ========================================================================= */

  function loadLevel(levelIndex, preserveScore = false) {
    state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    const level = LEVELS[state.levelIndex];
    state.level = level;

    if (!preserveScore) {
      state.score = 0;
    }
    state.levelStartScore = state.score;

    state.timeRemaining = level.timeLimit;
    state.battery = level.startBattery;
    state.signalPulseTimer = 0.6;
    state.signalRipples = [];
    state.nearbyInteractable = null;
    state.tutorialStep = 0;
    state.distanceMoved = 0;
    state.hasInspected = false;
    state.lowBatteryBeepTimer = 0;
    state.toastMessage = level.isTutorial
      ? 'Level 1: Follow the repeating signal pulses to the Distress Transmitter.'
      : 'Level 2: Flip all 3 Breaker Switches and watch your Battery Power!';
    state.toastTimer = 4.5;

    state.interactables = level.interactables.map((item) => ({
      ...item,
      searched: false,
      activated: false
    }));
    state.totalSwitches = state.interactables.filter((i) => i.kind === 'switch').length;
    state.switchesActivated = 0;

    state.player = createPlayer(level.playerStart);
    state.signalStrength = computeSignalStrength();
    clearInputState();
    updateHud();
  }

  function setGameMode(mode, overlayConfig = null) {
    state.mode = mode;
    clearInputState();

    const { overlay, overlayKicker, overlayTitle, overlayMessage, overlayStats, btnPrimary, btnSecondary, btnPause } =
      state.dom;

    if (btnPause) {
      const canPause = mode === 'playing' || mode === 'paused';
      btnPause.disabled = !canPause;
      btnPause.textContent = mode === 'paused' ? 'RESUME' : 'PAUSE';
      btnPause.setAttribute('aria-pressed', String(mode === 'paused'));
      btnPause.classList.toggle('active', mode === 'paused');
    }

    if (!overlay) {
      return;
    }

    if (mode === 'playing') {
      overlay.classList.add('hidden');
      return;
    }

    overlay.classList.remove('hidden');
    if (overlayConfig) {
      overlayKicker.textContent = overlayConfig.kicker || '';
      overlayTitle.textContent = overlayConfig.title || '';
      overlayMessage.textContent = overlayConfig.message || '';

      overlayStats.innerHTML = '';
      for (const line of overlayConfig.stats || []) {
        const span = document.createElement('span');
        span.textContent = line;
        overlayStats.appendChild(span);
      }

      btnPrimary.textContent = overlayConfig.primaryText || 'CONTINUE';
      if (overlayConfig.secondaryText) {
        btnSecondary.textContent = overlayConfig.secondaryText;
        btnSecondary.classList.remove('hidden');
      } else {
        btnSecondary.classList.add('hidden');
      }
    }
  }

  function startLevel(levelIndex, preserveScore = false) {
    SoundEngine.unlock();
    loadLevel(levelIndex, preserveScore);
    setGameMode('playing');
  }

  function pauseGame(options = {}) {
    if (state.mode !== 'playing') {
      return;
    }

    const isAutoPaused = Boolean(options && options.autoPaused);
    state.lastTimestamp = null;
    clearInputState();

    const level = getActiveLevel();
    const stats = [
      `Level: ${level.code}`,
      `Score: ${state.score}`,
      `Time Left: ${formatTime(state.timeRemaining)}`,
      `Battery: ${Math.max(0, Math.round(state.battery))}%`
    ];
    if (state.totalSwitches > 0) {
      stats.push(`Breakers: ${state.switchesActivated}/${state.totalSwitches}`);
    }

    setGameMode('paused', {
      kicker: `PAUSED // LEVEL ${level.code} — ${level.name}`,
      title: 'GAME PAUSED',
      message: isAutoPaused
        ? 'Game auto-paused when the browser tab became hidden. Press P, Escape, or Resume to continue.'
        : 'Signal tracking and power drain are suspended. Press P, Escape, or Resume to continue.',
      stats,
      primaryText: 'RESUME',
      secondaryText: 'RESTART LEVEL'
    });
  }

  function resumeGame() {
    if (state.mode !== 'paused') {
      return;
    }
    SoundEngine.unlock();
    state.lastTimestamp = null;
    setGameMode('playing');
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      state.lastTimestamp = null;
      clearInputState();
      if (state.mode === 'playing') {
        pauseGame({ autoPaused: true });
      }
    } else {
      state.lastTimestamp = null;
    }
  }

  function togglePause() {
    if (state.mode === 'playing') {
      pauseGame();
    } else if (state.mode === 'paused') {
      resumeGame();
    }
  }

  function restartCurrentLevel() {
    const carriedScore = state.levelIndex > 0 ? state.levelStartScore : 0;
    SoundEngine.unlock();
    loadLevel(state.levelIndex, false);
    state.score = carriedScore;
    state.levelStartScore = carriedScore;
    updateHud();
    setGameMode('playing');
  }

  function restartFullGame() {
    startLevel(0, false);
  }

  function formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function updateHud() {
    const {
      hudLevel,
      hudScore,
      hudTimer,
      hudBatteryFill,
      hudBatteryText,
      hudSignalFill,
      hudSignalText
    } = state.dom;

    const level = getActiveLevel();
    if (!hudLevel) {
      return;
    }

    hudLevel.textContent = level.code;
    hudScore.textContent = String(state.score);
    hudTimer.textContent = formatTime(state.timeRemaining);

    hudTimer.classList.remove('warning', 'critical');
    if (state.timeRemaining <= 10) {
      hudTimer.classList.add('critical');
    } else if (state.timeRemaining <= 25) {
      hudTimer.classList.add('warning');
    }

    const batteryPct = Math.max(0, Math.min(100, Math.round(state.battery)));
    hudBatteryFill.style.width = `${batteryPct}%`;
    hudBatteryText.textContent = `${batteryPct}%`;
    hudBatteryFill.classList.remove('low', 'critical');
    if (batteryPct <= 20) {
      hudBatteryFill.classList.add('critical');
    } else if (batteryPct <= 45) {
      hudBatteryFill.classList.add('low');
    }

    const signalPct = Math.round(state.signalStrength * 100);
    hudSignalFill.style.width = `${signalPct}%`;
    hudSignalText.textContent = `${signalPct}%`;
    hudSignalFill.classList.remove('strong', 'locked');
    if (signalPct >= 82 && !isBeaconJammed()) {
      hudSignalFill.classList.add('locked');
    } else if (signalPct >= 50) {
      hudSignalFill.classList.add('strong');
    }
  }

  /* =========================================================================
   * Environment & Gameplay Canvas Rendering Layers
   * ========================================================================= */

  function resizeCanvas() {
    if (!state.canvas || !state.ctx) {
      return;
    }

    const rect = state.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    state.viewWidth = Math.max(1, Math.floor(rect.width));
    state.viewHeight = Math.max(1, Math.floor(rect.height));

    state.canvas.width = Math.floor(state.viewWidth * dpr);
    state.canvas.height = Math.floor(state.viewHeight * dpr);

    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderFloor(ctx, level) {
    const { playableBounds } = WORLD;

    ctx.fillStyle = PALETTE.floorBase;
    ctx.fillRect(playableBounds.x, playableBounds.y, playableBounds.width, playableBounds.height);

    for (const tile of state.floorTiles) {
      const base = tile.isAlt ? 28 : 25;
      const tone = Math.round(base + tile.shadeOffset);
      ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 8})`;
      ctx.fillRect(tile.x + 1, tile.y + 1, tile.size - 2, tile.size - 2);
    }

    ctx.strokeStyle = PALETTE.floorGrout;
    ctx.lineWidth = 1;
    for (let x = playableBounds.x; x <= playableBounds.x + playableBounds.width; x += WORLD.tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, playableBounds.y);
      ctx.lineTo(x, playableBounds.y + playableBounds.height);
      ctx.stroke();
    }
    for (let y = playableBounds.y; y <= playableBounds.y + playableBounds.height; y += WORLD.tileSize) {
      ctx.beginPath();
      ctx.moveTo(playableBounds.x, y);
      ctx.lineTo(playableBounds.x + playableBounds.width, y);
      ctx.stroke();
    }

    for (const stain of state.floorStains) {
      ctx.save();
      ctx.fillStyle = stain.color;
      ctx.beginPath();
      ctx.ellipse(stain.x, stain.y, stain.rx, stain.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const drain = level.floorDrain;
    if (drain) {
      ctx.fillStyle = '#0c0e12';
      ctx.fillRect(drain.x, drain.y, drain.width, drain.height);
      ctx.strokeStyle = PALETTE.metalMid;
      ctx.lineWidth = 2;
      ctx.strokeRect(drain.x, drain.y, drain.width, drain.height);

      ctx.fillStyle = '#252a32';
      for (let sx = drain.x + 6; sx < drain.x + drain.width - 4; sx += 7) {
        ctx.fillRect(sx, drain.y + 4, 3, drain.height - 8);
      }
    }

    const topShadow = ctx.createLinearGradient(0, playableBounds.y, 0, playableBounds.y + 20);
    topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(playableBounds.x, playableBounds.y, playableBounds.width, 20);
  }

  function renderConduits(ctx, level) {
    if (!level.conduits || level.conduits.length === 0) {
      return;
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    level.conduits.forEach((points, idx) => {
      if (points.length < 2) {
        return;
      }
      const linkedSwitch = state.interactables.find(
        (item) => item.kind === 'switch' && item.conduitIndex === idx
      );
      const active = Boolean(linkedSwitch && linkedSwitch.activated);

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i][0], points[i][1]);
      }
      ctx.stroke();

      ctx.strokeStyle = active ? 'rgba(88, 166, 107, 0.85)' : 'rgba(166, 52, 44, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i][0], points[i][1]);
      }
      ctx.stroke();
    });

    ctx.restore();
  }

  function renderCracks(ctx, level) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const crack of level.cracks) {
      if (crack.points.length < 2) {
        continue;
      }

      ctx.strokeStyle = PALETTE.crackHighlight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(crack.points[0][0] + 1, crack.points[0][1] + 1);
      for (let i = 1; i < crack.points.length; i += 1) {
        ctx.lineTo(crack.points[i][0] + 1, crack.points[i][1] + 1);
      }
      ctx.stroke();

      ctx.strokeStyle = PALETTE.crackDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(crack.points[0][0], crack.points[0][1]);
      for (let i = 1; i < crack.points.length; i += 1) {
        ctx.lineTo(crack.points[i][0], crack.points[i][1]);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  function renderWalls(ctx, level) {
    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(0, 0, WORLD.width, 18);

    const wallFaceGrad = ctx.createLinearGradient(0, 18, 0, 60);
    wallFaceGrad.addColorStop(0, PALETTE.wallFace);
    wallFaceGrad.addColorStop(1, PALETTE.wallFaceShade);
    ctx.fillStyle = wallFaceGrad;
    ctx.fillRect(48, 18, WORLD.width - 96, 42);

    ctx.strokeStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.lineWidth = 1;
    for (let x = 96; x < WORLD.width - 48; x += 64) {
      if (x > 420 && x < 540) {
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x, 60);
      ctx.stroke();
    }

    ctx.fillStyle = PALETTE.wallTrim;
    ctx.fillRect(48, 56, WORLD.width - 96, 4);

    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(0, 0, 48, WORLD.height);
    ctx.fillRect(912, 0, 48, WORLD.height);
    ctx.fillRect(0, 492, WORLD.width, 48);

    // Interior partition walls (Level 2)
    for (const wall of level.interiorWalls) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(wall.x + 5, wall.y + 6, wall.width, wall.height);

      ctx.fillStyle = PALETTE.wallFaceShade;
      ctx.fillRect(wall.x, wall.y, wall.width, wall.height);

      ctx.fillStyle = PALETTE.wallTop;
      ctx.fillRect(wall.x + 2, wall.y + 2, wall.width - 4, wall.height - 10);

      ctx.strokeStyle = PALETTE.wallTrim;
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x + 1, wall.y + 1, wall.width - 2, wall.height - 2);
    }

    ctx.strokeStyle = PALETTE.wallTrim;
    ctx.lineWidth = 2;
    ctx.strokeRect(47, 17, WORLD.width - 94, WORLD.height - 64);

    ctx.strokeStyle = PALETTE.wallBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, WORLD.width - 2, WORLD.height - 2);
  }

  function renderDoors(ctx, level) {
    for (const door of level.doors) {
      if (door.side === 'north') {
        ctx.fillStyle = PALETTE.doorFrame;
        ctx.fillRect(door.x - 4, door.y - 2, door.width + 8, door.height + 2);

        ctx.fillStyle = PALETTE.doorSteel;
        ctx.fillRect(door.x, door.y, door.width, door.height);

        ctx.strokeStyle = '#1b1f26';
        ctx.lineWidth = 2;
        ctx.strokeRect(door.x + 10, door.y + 8, door.width - 20, 16);
        ctx.strokeRect(door.x + 10, door.y + 30, door.width - 20, 16);

        ctx.fillStyle = '#12151a';
        for (let vx = door.x + 22; vx < door.x + door.width - 22; vx += 10) {
          ctx.fillRect(vx, door.y + 12, 5, 8);
        }

        ctx.fillStyle = PALETTE.metalLight;
        ctx.fillRect(door.x + door.width - 16, door.y + 27, 8, 4);
        ctx.fillStyle = PALETTE.ledRed;
        ctx.fillRect(door.x + door.width - 14, door.y + 4, 4, 4);

        ctx.fillStyle = '#252932';
        ctx.fillRect(door.x - 2, 60, door.width + 4, 8);
      } else {
        const isWest = door.side === 'west';
        const frameX = isWest ? door.x : door.x - 2;

        ctx.fillStyle = PALETTE.doorFrame;
        ctx.fillRect(frameX, door.y - 4, door.width + 2, door.height + 8);

        ctx.fillStyle = door.style === 'wood' ? PALETTE.doorWood : PALETTE.doorSteel;
        ctx.fillRect(door.x, door.y, door.width, door.height);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(door.x + 4, door.y + 6, door.width - 8, door.height - 12);

        if (door.style === 'wood') {
          ctx.fillStyle = PALETTE.metalMid;
          ctx.fillRect(door.x + 6, door.y + door.height * 0.45, door.width - 12, 8);
        }

        const thresholdX = isWest ? 48 : 906;
        ctx.fillStyle = '#242831';
        ctx.fillRect(thresholdX, door.y, 6, door.height);

        const handleX = isWest ? door.x + door.width - 8 : door.x + 4;
        ctx.fillStyle = PALETTE.metalLight;
        ctx.fillRect(handleX, door.y + door.height * 0.5 - 3, 4, 6);
      }
    }
  }

  function renderPipes(ctx, level) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const pipe of level.pipes) {
      if (pipe.points.length < 2) {
        continue;
      }

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.lineWidth = pipe.radius * 2 + 2;
      ctx.beginPath();
      ctx.moveTo(pipe.points[0][0], pipe.points[0][1] + 2);
      for (let i = 1; i < pipe.points.length; i += 1) {
        ctx.lineTo(pipe.points[i][0], pipe.points[i][1] + 2);
      }
      ctx.stroke();

      ctx.strokeStyle = PALETTE.pipeMid;
      ctx.lineWidth = pipe.radius * 2;
      ctx.beginPath();
      ctx.moveTo(pipe.points[0][0], pipe.points[0][1]);
      for (let i = 1; i < pipe.points.length; i += 1) {
        ctx.lineTo(pipe.points[i][0], pipe.points[i][1]);
      }
      ctx.stroke();

      ctx.strokeStyle = PALETTE.pipeHighlight;
      ctx.lineWidth = Math.max(1.5, pipe.radius * 0.45);
      ctx.beginPath();
      ctx.moveTo(pipe.points[0][0], pipe.points[0][1] - pipe.radius * 0.35);
      for (let i = 1; i < pipe.points.length; i += 1) {
        ctx.lineTo(pipe.points[i][0], pipe.points[i][1] - pipe.radius * 0.35);
      }
      ctx.stroke();

      const pipeY = pipe.points[0][1];
      if (pipe.brackets) {
        for (const bx of pipe.brackets) {
          ctx.fillStyle = PALETTE.pipeRust;
          ctx.fillRect(bx - 3, pipeY - pipe.radius - 2, 6, pipe.radius * 2 + 4);
          ctx.fillStyle = PALETTE.pipeDark;
          ctx.fillRect(bx - 1, pipeY - pipe.radius - 2, 2, pipe.radius * 2 + 4);
        }
      }

      if (pipe.valveAt) {
        const { x, y } = pipe.valveAt;
        ctx.fillStyle = PALETTE.pipeDark;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = PALETTE.valveRed;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x - 6, y);
        ctx.lineTo(x + 6, y);
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x, y + 6);
        ctx.stroke();
      }

      if (pipe.dripAt) {
        ctx.fillStyle = 'rgba(20, 32, 38, 0.5)';
        ctx.fillRect(pipe.dripAt.x - 2, pipe.points[0][1] + 2, 4, 24);
      }
    }

    ctx.restore();
  }

  function renderProp(ctx, prop) {
    const { x, y, width, height, type } = prop;

    ctx.fillStyle = PALETTE.crateShadow;
    ctx.fillRect(x + 4, y + 6, width, height);

    if (type === 'crate') {
      ctx.fillStyle = PALETTE.crateWoodDark;
      ctx.fillRect(x, y, width, height);

      ctx.fillStyle = PALETTE.crateWoodMid;
      ctx.fillRect(x + 3, y + 3, width - 6, height - 10);

      ctx.strokeStyle = PALETTE.crateWoodDark;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, width - 6, height - 10);
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 4);
      ctx.lineTo(x + width - 4, y + height - 8);
      ctx.stroke();

      ctx.fillStyle = PALETTE.crateWoodLight;
      ctx.fillRect(x + 2, y + 2, width - 4, 2);
    } else if (type === 'cardboard') {
      ctx.fillStyle = PALETTE.cardboardDark;
      ctx.fillRect(x, y, width, height);

      ctx.fillStyle = PALETTE.cardboardMid;
      ctx.fillRect(x + 2, y + 2, width - 4, height - 7);

      ctx.fillStyle = PALETTE.cardboardTape;
      ctx.fillRect(x + 2, y + Math.floor((height - 7) / 2), width - 4, 4);
    } else if (type === 'cabinet') {
      ctx.fillStyle = PALETTE.metalDark;
      ctx.fillRect(x, y, width, height);

      ctx.fillStyle = PALETTE.metalMid;
      ctx.fillRect(x + 3, y + 3, width - 6, height - 8);

      const midX = x + Math.floor(width / 2);
      ctx.fillStyle = PALETTE.metalDark;
      ctx.fillRect(midX - 1, y + 4, 2, height - 10);
      ctx.fillStyle = PALETTE.metalLight;
      ctx.fillRect(midX - 7, y + height - 14, 3, 6);
      ctx.fillRect(midX + 4, y + height - 14, 3, 6);
    } else if (type === 'drum') {
      const cx = x + width / 2;
      const cy = y + height / 2;
      const r = Math.min(width, height) / 2;

      ctx.fillStyle = PALETTE.pipeRust;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.metalMid;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, r - 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = PALETTE.metalLight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, r - 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'pillar') {
      ctx.fillStyle = PALETTE.wallFaceShade;
      ctx.fillRect(x, y, width, height);

      ctx.fillStyle = PALETTE.wallTop;
      ctx.fillRect(x + 2, y + 2, width - 4, height - 12);

      ctx.strokeStyle = PALETTE.wallTrim;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
    }
  }

  function renderInteractableObject(ctx, item, timestamp) {
    const isHighlighted = state.nearbyInteractable && state.nearbyInteractable.id === item.id;

    if (item.kind === 'switch') {
      ctx.fillStyle = PALETTE.crateShadow;
      ctx.fillRect(item.x + 3, item.y + 4, item.width, item.height);

      ctx.fillStyle = PALETTE.metalDark;
      ctx.fillRect(item.x, item.y, item.width, item.height);
      ctx.strokeStyle = isHighlighted ? PALETTE.ledAmber : PALETTE.metalLight;
      ctx.lineWidth = isHighlighted ? 2 : 1.5;
      ctx.strokeRect(item.x, item.y, item.width, item.height);

      // Breaker lever
      ctx.fillStyle = PALETTE.metalLight;
      const leverY = item.activated ? item.y + 6 : item.y + 14;
      ctx.fillRect(item.x + 11, leverY, 10, 5);

      // Status LED
      ctx.fillStyle = item.activated ? PALETTE.ledGreen : PALETTE.ledRed;
      ctx.beginPath();
      ctx.arc(item.x + item.width - 7, item.y + 7, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'beacon') {
      const jammed = isBeaconJammed();
      const blink = Math.sin(timestamp * 0.01) > 0;

      ctx.fillStyle = PALETTE.crateShadow;
      ctx.fillRect(item.x + 4, item.y + 5, item.width, item.height);

      // Radio transmitter housing
      ctx.fillStyle = '#1c2329';
      ctx.fillRect(item.x, item.y, item.width, item.height);
      ctx.fillStyle = '#2d3741';
      ctx.fillRect(item.x + 3, item.y + 3, item.width - 6, item.height - 9);

      ctx.strokeStyle = isHighlighted ? '#f2c16b' : '#4a5766';
      ctx.lineWidth = isHighlighted ? 2 : 1.5;
      ctx.strokeRect(item.x, item.y, item.width, item.height);

      // Speaker grille & frequency dial
      ctx.fillStyle = '#12161b';
      ctx.fillRect(item.x + 6, item.y + 7, 13, 12);
      ctx.fillStyle = jammed ? PALETTE.ledAmber : PALETTE.ledGreen;
      ctx.fillRect(item.x + 22, item.y + 8, 6, 4);

      // Antenna mast & blinking distress LED
      ctx.strokeStyle = PALETTE.metalLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(item.x + item.width - 7, item.y + 4);
      ctx.lineTo(item.x + item.width - 7, item.y - 10);
      ctx.stroke();

      ctx.fillStyle = blink ? (jammed ? PALETTE.ledAmber : PALETTE.signalRed) : '#421614';
      ctx.beginPath();
      ctx.arc(item.x + item.width - 7, item.y - 11, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'cache') {
      // Subtle highlight outline for searchable caches when player is nearby
      if (isHighlighted && !item.searched) {
        ctx.save();
        ctx.strokeStyle = 'rgba(217, 155, 67, 0.85)';
        ctx.lineWidth = 2;
        ctx.strokeRect(item.x - 1, item.y - 1, item.width + 2, item.height + 2);
        ctx.restore();
      } else if (!item.searched && item.rewardType === 'battery') {
        // Subtle green spark dot on battery caches so attentive players spot supplies
        ctx.fillStyle = 'rgba(88, 166, 107, 0.72)';
        ctx.fillRect(item.x + item.width - 6, item.y + 3, 3, 3);
      }
    }
  }

  /**
   * Draw solid props, solid interactables, and the player entity sorted by bottom Y edge
   * while keeping renderPlayer() cleanly separated.
   */
  function renderForegroundEntities(ctx, level, timestamp) {
    const drawList = [];

    for (const prop of level.props) {
      drawList.push({
        sortY: prop.y + prop.height,
        draw: () => renderProp(ctx, prop)
      });
    }

    for (const item of state.interactables) {
      drawList.push({
        sortY: item.kind === 'cache' ? item.y + item.height + 0.5 : item.y + item.height,
        draw: () => renderInteractableObject(ctx, item, timestamp)
      });
    }

    if (state.player) {
      drawList.push({
        sortY: state.player.y,
        draw: () => renderPlayer(ctx, state.player)
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const entry of drawList) {
      entry.draw();
    }
  }

  function renderSignalRipples(ctx) {
    ctx.save();
    for (const ripple of state.signalRipples) {
      ctx.globalAlpha = Math.max(0, ripple.alpha);
      ctx.strokeStyle = ripple.color || PALETTE.signalRed;
      ctx.lineWidth = 2.2;

      ctx.beginPath();
      if (typeof ripple.guideAngle === 'number') {
        ctx.arc(
          ripple.x,
          ripple.y,
          ripple.radius,
          ripple.guideAngle - 0.55,
          ripple.guideAngle + 0.55
        );
      } else {
        ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderFlashlight(ctx, level, player) {
    if (!level.flashlightEnabled || !player || state.battery <= 0) {
      return;
    }

    const facingAngles = {
      right: 0,
      down: Math.PI / 2,
      left: Math.PI,
      up: -Math.PI / 2
    };
    const angle = facingAngles[player.facing] ?? Math.PI / 2;
    const originX = player.x;
    const originY = player.y - 18;
    const length = 195 + (state.battery / 100) * 85;
    const flicker = state.battery < 22 ? 0.68 + 0.32 * Math.sin(player.animTime * 22) : 1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(originX, originY, 8, originX, originY, length);
    grad.addColorStop(0, `rgba(248, 232, 194, ${(level.flashlightAlpha * flicker).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(248, 232, 194, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.arc(originX, originY, length, angle - 0.48, angle + 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderLightsAndAtmosphere(ctx, level, timestamp) {
    ctx.fillStyle = level.ambientDarkness;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const light of level.lights) {
      const wave =
        Math.sin(timestamp * light.flickerSpeed + light.x) * 0.6 +
        Math.sin(timestamp * light.flickerSpeed * 2.7 + light.y) * 0.4;
      const intensity = 1 - light.flickerAmount * 0.5 + wave * light.flickerAmount;

      const grad = ctx.createRadialGradient(
        light.x,
        light.y,
        4,
        light.x,
        light.y,
        light.radius * Math.max(0.85, intensity)
      );
      grad.addColorStop(0, light.colorInner);
      grad.addColorStop(0.45, light.colorMid);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(light.x, light.y, light.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    renderFlashlight(ctx, level, state.player);

    for (const light of level.lights) {
      if (light.fixture === 'north-sconce') {
        ctx.fillStyle = '#4a3228';
        ctx.fillRect(light.x - 8, 4, 16, 6);
        ctx.fillStyle = '#ffcf91';
        ctx.fillRect(light.x - 4, 6, 8, 3);
      } else if (light.fixture === 'west-sconce') {
        ctx.fillStyle = '#c8e0e8';
        ctx.fillRect(44, light.y - 6, 4, 12);
      } else if (light.fixture === 'east-sconce') {
        ctx.fillStyle = '#ffd59c';
        ctx.fillRect(912, light.y - 6, 4, 12);
      }
    }

    ctx.save();
    for (const mote of state.dustMotes) {
      const x = mote.baseX + Math.sin(timestamp * mote.speedX + mote.phase) * 18;
      const y = mote.baseY + Math.cos(timestamp * mote.speedY + mote.phase) * 12;
      const alpha = 0.14 + 0.1 * Math.sin(timestamp * 0.002 + mote.phase);

      ctx.fillStyle = `rgba(218, 214, 198, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const vignette = ctx.createRadialGradient(
      WORLD.width / 2,
      WORLD.height / 2,
      WORLD.height * 0.34,
      WORLD.width / 2,
      WORLD.height / 2,
      WORLD.width * 0.65
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, `rgba(0, 0, 0, ${level.vignetteStrength})`);

    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  /**
   * Draw diegetic interaction prompts, Level 1 tutorial guidance, Level 2 switch status,
   * and live audio-style signal oscilloscope waveform inside the canvas.
   */
  function renderCanvasHud(ctx, level, timestamp) {
    if (state.mode !== 'playing') {
      return;
    }

    ctx.save();

    // Top-left objective / tutorial banner
    const bannerText = level.isTutorial
      ? [
          'TUTORIAL 1/4: Move with WASD or Arrow Keys.',
          'TUTORIAL 2/4: Follow the stronger red Signal Waves & rising Signal %.',
          'TUTORIAL 3/4: Walk up to an object and press E (or Space) to inspect.',
          'TUTORIAL 4/4: Transmitter located! Press E / Space beside it to lock the signal.'
        ][state.tutorialStep]
      : isBeaconJammed()
        ? `OBJECTIVE: Activate Breaker Switches (${state.switchesActivated}/${state.totalSwitches}) to unjam the signal`
        : 'OBJECTIVE: Breakers online! Follow the signal and lock the Transmitter [E]';

    ctx.font = '700 12px "Courier New", Courier, monospace';
    const bannerWidth = Math.min(620, ctx.measureText(bannerText).width + 24);
    ctx.fillStyle = 'rgba(10, 12, 17, 0.82)';
    ctx.fillRect(56, 66, bannerWidth, 24);
    ctx.strokeStyle = level.isTutorial ? 'rgba(217, 155, 67, 0.55)' : 'rgba(201, 56, 46, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(56, 66, bannerWidth, 24);
    ctx.fillStyle = '#e2e6de';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(bannerText, 68, 78);

    // Bottom-left feedback toast
    if (state.toastTimer > 0 && state.toastMessage) {
      const toastWidth = Math.min(620, ctx.measureText(state.toastMessage).width + 24);
      ctx.fillStyle = 'rgba(10, 12, 17, 0.86)';
      ctx.fillRect(56, 460, toastWidth, 24);
      ctx.strokeStyle = 'rgba(88, 166, 107, 0.55)';
      ctx.strokeRect(56, 460, toastWidth, 24);
      ctx.fillStyle = '#dce5db';
      ctx.fillText(state.toastMessage, 68, 472);
    }

    // Bottom-right live signal waveform oscilloscope
    const scopeX = 768;
    const scopeY = 446;
    const scopeW = 136;
    const scopeH = 38;
    ctx.fillStyle = 'rgba(8, 10, 14, 0.86)';
    ctx.fillRect(scopeX, scopeY, scopeW, scopeH);
    ctx.strokeStyle = '#2d3442';
    ctx.strokeRect(scopeX, scopeY, scopeW, scopeH);

    ctx.strokeStyle = isBeaconJammed() ? PALETTE.ledAmber : PALETTE.signalRed;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const amp = 2 + state.signalStrength * 13;
    const pulseBoost = state.signalPulseTimer < 0.25 ? 1.55 : 0.75;
    for (let i = 0; i <= scopeW - 10; i += 4) {
      const wx = scopeX + 5 + i;
      const wave =
        Math.sin(timestamp * 0.025 + i * 0.35) *
        Math.cos(timestamp * 0.008 + i * 0.14) *
        amp *
        pulseBoost;
      const wy = scopeY + scopeH / 2 + Math.max(-15, Math.min(15, wave));
      if (i === 0) {
        ctx.moveTo(wx, wy);
      } else {
        ctx.lineTo(wx, wy);
      }
    }
    ctx.stroke();

    // Nearby interactable prompt floating cleanly above the target object
    if (state.nearbyInteractable) {
      const item = state.nearbyInteractable;
      const promptText =
        item.kind === 'beacon' && isBeaconJammed()
          ? `[E] Jammed (${state.switchesActivated}/${state.totalSwitches})`
          : `[E] ${item.label}`;
      const textW = ctx.measureText(promptText).width + 18;
      const px = Math.max(54, Math.min(WORLD.width - 54 - textW, item.x + item.width / 2 - textW / 2));
      const py = Math.max(66, item.y - 26);

      ctx.fillStyle = 'rgba(12, 14, 20, 0.92)';
      ctx.fillRect(px, py, textW, 20);
      ctx.strokeStyle = PALETTE.ledAmber;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px, py, textW, 20);
      ctx.fillStyle = '#f2e6cf';
      ctx.textAlign = 'center';
      ctx.fillText(promptText, px + textW / 2, py + 10);
    }

    ctx.restore();
  }

  function renderFrame(timestamp) {
    const { ctx, viewWidth, viewHeight } = state;
    if (!ctx || viewWidth === 0 || viewHeight === 0) {
      return;
    }

    const level = getActiveLevel();

    ctx.fillStyle = PALETTE.voidBg;
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    const scale = Math.min(viewWidth / WORLD.width, viewHeight / WORLD.height);
    const offsetX = (viewWidth - WORLD.width * scale) / 2;
    const offsetY = (viewHeight - WORLD.height * scale) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    renderFloor(ctx, level);
    renderConduits(ctx, level);
    renderWalls(ctx, level);
    renderCracks(ctx, level);
    renderDoors(ctx, level);
    renderPipes(ctx, level);
    renderForegroundEntities(ctx, level, timestamp);
    renderSignalRipples(ctx);
    renderLightsAndAtmosphere(ctx, level, timestamp);
    renderCanvasHud(ctx, level, timestamp);

    ctx.restore();
  }

  function loop(timestamp) {
    const deltaSeconds =
      state.lastTimestamp === null
        ? 0
        : Math.min(Math.max((timestamp - state.lastTimestamp) / 1000, 0), 0.1);
    state.lastTimestamp = timestamp;

    updatePlayer(state.player, deltaSeconds);
    updateGameplay(deltaSeconds);
    renderFrame(timestamp);

    state.animationFrameId = window.requestAnimationFrame(loop);
  }

  /* =========================================================================
   * Input & DOM Event Handlers
   * ========================================================================= */

  function getDirectionFromEvent(event) {
    if (event.code && INPUT_BINDINGS[event.code]) {
      return INPUT_BINDINGS[event.code];
    }

    if (typeof event.key === 'string') {
      const normalizedKey = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (INPUT_BINDINGS[normalizedKey]) {
        return INPUT_BINDINGS[normalizedKey];
      }
    }

    return null;
  }

  function clearInputState() {
    state.input.up = false;
    state.input.down = false;
    state.input.left = false;
    state.input.right = false;
  }

  function handlePrimaryOverlayAction() {
    if (state.mode === 'title') {
      startLevel(0, false);
    } else if (state.mode === 'paused') {
      resumeGame();
    } else if (state.mode === 'levelComplete') {
      startLevel(state.levelIndex + 1, true);
    } else if (state.mode === 'gameOver') {
      restartCurrentLevel();
    } else if (state.mode === 'victory') {
      restartFullGame();
    }
  }

  function handleSecondaryOverlayAction() {
    if (state.mode === 'paused') {
      restartCurrentLevel();
    } else {
      restartFullGame();
    }
  }

  function handleKeyDown(event) {
    SoundEngine.unlock();

    if (PREVENT_SCROLL_KEYS.has(event.key) || PREVENT_SCROLL_KEYS.has(event.code)) {
      event.preventDefault();
    }

    const keyLower = typeof event.key === 'string' ? event.key.toLowerCase() : '';
    const isPauseKey =
      event.key === 'Escape' ||
      event.code === 'Escape' ||
      event.code === 'KeyP' ||
      keyLower === 'p';

    if (isPauseKey) {
      if (!event.repeat && (state.mode === 'playing' || state.mode === 'paused')) {
        togglePause();
      }
      return;
    }

    if (state.mode === 'paused') {
      if (!event.repeat && (event.key === 'Enter' || event.code === 'Enter')) {
        resumeGame();
      }
      return;
    }

    if (state.mode !== 'playing') {
      if (event.key === 'Enter' || event.code === 'Enter' || event.code === 'Space') {
        handlePrimaryOverlayAction();
      }
      return;
    }

    const direction = getDirectionFromEvent(event);
    if (direction) {
      state.input[direction] = true;
      return;
    }

    if (event.repeat) {
      return;
    }

    if (event.code === 'KeyE' || keyLower === 'e' || event.code === 'Space' || event.key === ' ') {
      tryInteract();
    } else if (event.code === 'KeyF' || keyLower === 'f') {
      triggerPingBoost();
    } else if (event.code === 'KeyR' || keyLower === 'r') {
      restartCurrentLevel();
    }
  }

  function handleKeyUp(event) {
    const direction = getDirectionFromEvent(event);
    if (direction) {
      state.input[direction] = false;
    }
  }

  function bindTouchControls() {
    const touchButtons = document.querySelectorAll('.touch-btn[data-dir]');
    for (const btn of touchButtons) {
      const dir = btn.getAttribute('data-dir');
      if (!dir) {
        continue;
      }
      const press = (e) => {
        e.preventDefault();
        if (state.mode !== 'playing') {
          return;
        }
        SoundEngine.unlock();
        state.input[dir] = true;
      };
      const release = (e) => {
        e.preventDefault();
        state.input[dir] = false;
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    }

    if (state.dom.touchInteract) {
      state.dom.touchInteract.addEventListener('click', () => {
        SoundEngine.unlock();
        tryInteract();
      });
    }

    if (state.dom.touchPing) {
      state.dom.touchPing.addEventListener('click', () => {
        SoundEngine.unlock();
        triggerPingBoost();
      });
    }
  }

  function cacheDom() {
    state.dom = {
      hudLevel: document.getElementById('hud-level'),
      hudScore: document.getElementById('hud-score'),
      hudTimer: document.getElementById('hud-timer'),
      hudBatteryFill: document.getElementById('hud-battery-fill'),
      hudBatteryText: document.getElementById('hud-battery-text'),
      hudSignalFill: document.getElementById('hud-signal-fill'),
      hudSignalText: document.getElementById('hud-signal-text'),
      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute'),
      btnRestart: document.getElementById('btn-restart'),
      overlay: document.getElementById('game-overlay'),
      overlayKicker: document.getElementById('overlay-kicker'),
      overlayTitle: document.getElementById('overlay-title'),
      overlayMessage: document.getElementById('overlay-message'),
      overlayStats: document.getElementById('overlay-stats'),
      btnPrimary: document.getElementById('btn-primary'),
      btnSecondary: document.getElementById('btn-secondary'),
      touchInteract: document.getElementById('touch-interact'),
      touchPing: document.getElementById('touch-ping')
    };
  }

  function bindUiControls() {
    const { btnPause, btnMute, btnRestart, btnPrimary, btnSecondary } = state.dom;

    if (btnPause) {
      btnPause.addEventListener('click', () => {
        togglePause();
        btnPause.blur();
      });
    }

    if (btnMute) {
      btnMute.addEventListener('click', () => {
        SoundEngine.muted = !SoundEngine.muted;
        if (!SoundEngine.muted) {
          SoundEngine.unlock();
        }
        btnMute.textContent = SoundEngine.muted ? 'SOUND: OFF' : 'SOUND: ON';
        btnMute.setAttribute('aria-pressed', String(SoundEngine.muted));
        btnMute.blur();
      });
    }

    if (btnRestart) {
      btnRestart.addEventListener('click', () => {
        restartCurrentLevel();
        btnRestart.blur();
      });
    }

    if (btnPrimary) {
      btnPrimary.addEventListener('click', () => {
        handlePrimaryOverlayAction();
        btnPrimary.blur();
      });
    }

    if (btnSecondary) {
      btnSecondary.addEventListener('click', () => {
        handleSecondaryOverlayAction();
        btnSecondary.blur();
      });
    }

    bindTouchControls();
  }

  function init() {
    const canvas = document.getElementById('game-canvas');
    if (!(canvas instanceof HTMLCanvasElement)) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    state.canvas = canvas;
    state.ctx = ctx;

    cacheDom();
    buildEnvironmentDetails();
    loadLevel(0, false);
    setGameMode('title', {
      kicker: 'G0242 // EMERGENCY FREQUENCY',
      title: 'BASEMENT SIGNAL',
      message:
        'A repeating distress transmission is echoing from somewhere in the dark basement. Follow the signal pulses and lock onto the transmitter before power or time runs out.',
      stats: ['Level 1: Guided Tutorial', 'Level 2: Breaker Sector'],
      primaryText: 'START SEARCH',
      secondaryText: ''
    });

    resizeCanvas();
    bindUiControls();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearInputState);
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    window.BasementSignal = Object.freeze({
      WORLD,
      LEVELS,
      getColliders,
      rectsOverlap,
      getPlayerHitbox,
      getPlayer: () => state.player,
      getState: () => ({
        mode: state.mode,
        levelIndex: state.levelIndex,
        score: state.score,
        timeRemaining: state.timeRemaining,
        battery: state.battery,
        signalStrength: state.signalStrength,
        switchesActivated: state.switchesActivated,
        totalSwitches: state.totalSwitches,
        tutorialStep: state.tutorialStep
      }),
      startLevel,
      pauseGame,
      resumeGame,
      togglePause,
      tryInteract,
      triggerPingBoost,
      restartFullGame
    });

    state.animationFrameId = window.requestAnimationFrame(loop);
  }

  window.addEventListener('DOMContentLoaded', init);
})();
