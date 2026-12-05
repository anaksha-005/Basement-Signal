'use strict';

/**
 * Basement Signal (G0242) - Phase 4: Player Movement
 * Adds responsive WASD and Arrow key movement with normalized diagonals,
 * arrow-key scroll prevention, and canvas boundary clamping.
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
    ambientDarkness: 'rgba(4, 6, 10, 0.28)',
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

  /**
   * Player movement and animation configuration.
   */
  const PLAYER_CONFIG = {
    startX: 480,
    startY: 132,
    spriteWidth: 28,
    spriteHeight: 42,
    hitboxWidth: 22,
    hitboxHeight: 16,
    speed: 160,
    defaultFacing: 'down',
    idleBreathSpeed: 3.1,
    walkAnimSpeed: 10.5
  };

  /**
   * Supported directional input keys mapped to logical axes.
   */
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
    'ArrowRight'
  ]);

  /**
   * Declarative level geometry and props in logical world coordinates.
   * All solid items expose { x, y, width, height, solid } for Phase 3+ collision checks.
   */
  const LEVEL_DATA = {
    walls: [
      { id: 'wall-north', x: 0, y: 0, width: 960, height: 60, role: 'north', solid: true },
      { id: 'wall-south', x: 0, y: 492, width: 960, height: 48, role: 'south', solid: true },
      { id: 'wall-west', x: 0, y: 0, width: 48, height: 540, role: 'west', solid: true },
      { id: 'wall-east', x: 912, y: 0, width: 48, height: 540, role: 'east', solid: true }
    ],

    doors: [
      {
        id: 'door-north',
        side: 'north',
        style: 'steel',
        x: 426,
        y: 8,
        width: 108,
        height: 52,
        solid: true
      },
      {
        id: 'door-west',
        side: 'west',
        style: 'wood',
        x: 6,
        y: 222,
        width: 42,
        height: 96,
        solid: true
      },
      {
        id: 'door-east',
        side: 'east',
        style: 'steel',
        x: 912,
        y: 222,
        width: 42,
        height: 96,
        solid: true
      }
    ],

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

    floorDrain: {
      x: 458,
      y: 294,
      width: 44,
      height: 44
    },

    pipes: [
      {
        id: 'pipe-north-main',
        points: [
          [50, 26],
          [414, 26]
        ],
        radius: 5,
        brackets: [96, 180, 276, 368],
        valveAt: { x: 214, y: 26 }
      },
      {
        id: 'pipe-north-sub',
        points: [
          [50, 39],
          [414, 39]
        ],
        radius: 3,
        brackets: [120, 240, 344],
        dripAt: { x: 132, y: 66 }
      },
      {
        id: 'pipe-north-east',
        points: [
          [546, 30],
          [888, 30],
          [888, 72]
        ],
        radius: 4.5,
        brackets: [596, 694, 792]
      },
      {
        id: 'pipe-south-east',
        points: [
          [548, 498],
          [904, 498]
        ],
        radius: 4.5,
        brackets: [590, 686, 784, 870],
        valveAt: { x: 646, y: 498 }
      }
    ],

    cracks: [
      // Wall cracks
      { points: [[312, 18], [320, 32], [315, 44], [326, 58]] },
      { points: [[618, 22], [628, 34], [624, 47], [634, 56]] },
      { points: [[740, 18], [734, 30], [742, 42]] },
      // Floor cracks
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
  };

  const state = {
    canvas: null,
    ctx: null,
    viewWidth: 0,
    viewHeight: 0,
    animationFrameId: null,
    lastTimestamp: null,
    floorTiles: [],
    floorStains: [],
    dustMotes: [],
    player: null,
    input: {
      up: false,
      down: false,
      left: false,
      right: false
    }
  };

  /**
   * Deterministic pseudo-random helper so environmental weathering never flickers.
   * @param {number} seed
   * @returns {number} Value in [0, 1)
   */
  function seededRandom(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  /**
   * Collect all solid bounding boxes in world coordinates for Phase 3+ collision detection.
   * @returns {Array<{id: string, kind: string, x: number, y: number, width: number, height: number}>}
   */
  function getColliders() {
    const colliders = [];

    for (const wall of LEVEL_DATA.walls) {
      if (wall.solid) {
        colliders.push({ id: wall.id, kind: 'wall', x: wall.x, y: wall.y, width: wall.width, height: wall.height });
      }
    }

    for (const door of LEVEL_DATA.doors) {
      if (door.solid) {
        colliders.push({ id: door.id, kind: 'door', x: door.x, y: door.y, width: door.width, height: door.height });
      }
    }

    for (const prop of LEVEL_DATA.props) {
      if (prop.solid) {
        colliders.push({ id: prop.id, kind: prop.type, x: prop.x, y: prop.y, width: prop.width, height: prop.height });
      }
    }

    return colliders;
  }

  /**
   * Axis-aligned bounding box overlap check prepared for future player/entity collision.
   * @param {{x: number, y: number, width: number, height: number}} a
   * @param {{x: number, y: number, width: number, height: number}} b
   * @returns {boolean}
   */
  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  /**
   * Precompute deterministic floor tile shades, stains, and drifting dust motes.
   */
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

  /**
   * Resize the canvas drawing buffer to match CSS display dimensions and DPR.
   */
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

  /**
   * Draw tiled concrete floor, weathered stains, and floor drain grate.
   * @param {CanvasRenderingContext2D} ctx
   */
  function renderFloor(ctx) {
    const { playableBounds } = WORLD;

    ctx.fillStyle = PALETTE.floorBase;
    ctx.fillRect(playableBounds.x, playableBounds.y, playableBounds.width, playableBounds.height);

    for (const tile of state.floorTiles) {
      const base = tile.isAlt ? 28 : 25;
      const tone = Math.round(base + tile.shadeOffset);
      ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 8})`;
      ctx.fillRect(tile.x + 1, tile.y + 1, tile.size - 2, tile.size - 2);
    }

    // Subtle grout lines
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

    // Damp patches and grime stains
    for (const stain of state.floorStains) {
      ctx.save();
      ctx.fillStyle = stain.color;
      ctx.beginPath();
      ctx.ellipse(stain.x, stain.y, stain.rx, stain.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Recessed floor drain grate
    const drain = LEVEL_DATA.floorDrain;
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(drain.x, drain.y, drain.width, drain.height);
    ctx.strokeStyle = PALETTE.metalMid;
    ctx.lineWidth = 2;
    ctx.strokeRect(drain.x, drain.y, drain.width, drain.height);

    ctx.fillStyle = '#252a32';
    for (let sx = drain.x + 6; sx < drain.x + drain.width - 4; sx += 7) {
      ctx.fillRect(sx, drain.y + 4, 3, drain.height - 8);
    }

    // Inner ambient wall shadow cast onto the playable floor perimeter
    const topShadow = ctx.createLinearGradient(0, playableBounds.y, 0, playableBounds.y + 20);
    topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(playableBounds.x, playableBounds.y, playableBounds.width, 20);
  }

  /**
   * Draw jagged concrete cracks with subtle edge highlights.
   * @param {CanvasRenderingContext2D} ctx
   */
  function renderCracks(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const crack of LEVEL_DATA.cracks) {
      if (crack.points.length < 2) {
        continue;
      }

      // Highlight edge
      ctx.strokeStyle = PALETTE.crackHighlight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(crack.points[0][0] + 1, crack.points[0][1] + 1);
      for (let i = 1; i < crack.points.length; i += 1) {
        ctx.lineTo(crack.points[i][0] + 1, crack.points[i][1] + 1);
      }
      ctx.stroke();

      // Deep crack crevice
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

  /**
   * Draw perimeter walls with 2.5D north face depth and concrete block seams.
   * @param {CanvasRenderingContext2D} ctx
   */
  function renderWalls(ctx) {
    // North wall: top cut-away cap + visible vertical concrete wall face
    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(0, 0, WORLD.width, 18);

    const wallFaceGrad = ctx.createLinearGradient(0, 18, 0, 60);
    wallFaceGrad.addColorStop(0, PALETTE.wallFace);
    wallFaceGrad.addColorStop(1, PALETTE.wallFaceShade);
    ctx.fillStyle = wallFaceGrad;
    ctx.fillRect(48, 18, WORLD.width - 96, 42);

    // Concrete masonry seams on the north wall face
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

    // Baseboard trim along north wall
    ctx.fillStyle = PALETTE.wallTrim;
    ctx.fillRect(48, 56, WORLD.width - 96, 4);

    // West, East, and South cut-away concrete walls
    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(0, 0, 48, WORLD.height);
    ctx.fillRect(912, 0, 48, WORLD.height);
    ctx.fillRect(0, 492, WORLD.width, 48);

    // Subtle inner rim highlight separating playable area from outer wall tops
    ctx.strokeStyle = PALETTE.wallTrim;
    ctx.lineWidth = 2;
    ctx.strokeRect(47, 17, WORLD.width - 94, WORLD.height - 64);

    // Outer dark border
    ctx.strokeStyle = PALETTE.wallBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, WORLD.width - 2, WORLD.height - 2);
  }

  /**
   * Draw basement doors embedded in the perimeter walls.
   * @param {CanvasRenderingContext2D} ctx
   */
  function renderDoors(ctx) {
    for (const door of LEVEL_DATA.doors) {
      if (door.side === 'north') {
        // Steel frame
        ctx.fillStyle = PALETTE.doorFrame;
        ctx.fillRect(door.x - 4, door.y - 2, door.width + 8, door.height + 2);

        // Heavy steel door leaf
        ctx.fillStyle = PALETTE.doorSteel;
        ctx.fillRect(door.x, door.y, door.width, door.height);

        // Recessed upper and lower panels
        ctx.strokeStyle = '#1b1f26';
        ctx.lineWidth = 2;
        ctx.strokeRect(door.x + 10, door.y + 8, door.width - 20, 16);
        ctx.strokeRect(door.x + 10, door.y + 30, door.width - 20, 16);

        // Vent slats inside upper panel
        ctx.fillStyle = '#12151a';
        for (let vx = door.x + 22; vx < door.x + door.width - 22; vx += 10) {
          ctx.fillRect(vx, door.y + 12, 5, 8);
        }

        // Rivets & handle
        ctx.fillStyle = PALETTE.metalLight;
        ctx.fillRect(door.x + door.width - 16, door.y + 27, 8, 4);
        ctx.fillStyle = PALETTE.ledRed;
        ctx.fillRect(door.x + door.width - 14, door.y + 4, 4, 4);

        // Concrete threshold slab
        ctx.fillStyle = '#252932';
        ctx.fillRect(door.x - 2, 60, door.width + 4, 8);
      } else {
        const isWest = door.side === 'west';
        const frameX = isWest ? door.x : door.x - 2;

        ctx.fillStyle = PALETTE.doorFrame;
        ctx.fillRect(frameX, door.y - 4, door.width + 2, door.height + 8);

        ctx.fillStyle = door.style === 'wood' ? PALETTE.doorWood : PALETTE.doorSteel;
        ctx.fillRect(door.x, door.y, door.width, door.height);

        // Door planks / trim
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(door.x + 4, door.y + 6, door.width - 8, door.height - 12);

        if (door.style === 'wood') {
          // Reinforced crossbar
          ctx.fillStyle = PALETTE.metalMid;
          ctx.fillRect(door.x + 6, door.y + door.height * 0.45, door.width - 12, 8);
        }

        // Threshold strip on playable floor edge
        const thresholdX = isWest ? 48 : 906;
        ctx.fillStyle = '#242831';
        ctx.fillRect(thresholdX, door.y, 6, door.height);

        // Handle
        const handleX = isWest ? door.x + door.width - 8 : door.x + 4;
        ctx.fillStyle = PALETTE.metalLight;
        ctx.fillRect(handleX, door.y + door.height * 0.5 - 3, 4, 6);
      }
    }
  }

  /**
   * Draw rusted industrial pipes, mounting brackets, and valve wheels.
   * @param {CanvasRenderingContext2D} ctx
   */
  function renderPipes(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const pipe of LEVEL_DATA.pipes) {
      if (pipe.points.length < 2) {
        continue;
      }

      // Drop shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.lineWidth = pipe.radius * 2 + 2;
      ctx.beginPath();
      ctx.moveTo(pipe.points[0][0], pipe.points[0][1] + 2);
      for (let i = 1; i < pipe.points.length; i += 1) {
        ctx.lineTo(pipe.points[i][0], pipe.points[i][1] + 2);
      }
      ctx.stroke();

      // Pipe base body
      ctx.strokeStyle = PALETTE.pipeMid;
      ctx.lineWidth = pipe.radius * 2;
      ctx.beginPath();
      ctx.moveTo(pipe.points[0][0], pipe.points[0][1]);
      for (let i = 1; i < pipe.points.length; i += 1) {
        ctx.lineTo(pipe.points[i][0], pipe.points[i][1]);
      }
      ctx.stroke();

      // Metallic highlight streak
      ctx.strokeStyle = PALETTE.pipeHighlight;
      ctx.lineWidth = Math.max(1.5, pipe.radius * 0.45);
      ctx.beginPath();
      ctx.moveTo(pipe.points[0][0], pipe.points[0][1] - pipe.radius * 0.35);
      for (let i = 1; i < pipe.points.length; i += 1) {
        ctx.lineTo(pipe.points[i][0], pipe.points[i][1] - pipe.radius * 0.35);
      }
      ctx.stroke();

      // Mounting brackets / rust collars
      const pipeY = pipe.points[0][1];
      if (pipe.brackets) {
        for (const bx of pipe.brackets) {
          ctx.fillStyle = PALETTE.pipeRust;
          ctx.fillRect(bx - 3, pipeY - pipe.radius - 2, 6, pipe.radius * 2 + 4);
          ctx.fillStyle = PALETTE.pipeDark;
          ctx.fillRect(bx - 1, pipeY - pipe.radius - 2, 2, pipe.radius * 2 + 4);
        }
      }

      // Valve wheel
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

      // Vertical condensation streak down wall below dripping pipe
      if (pipe.dripAt) {
        ctx.fillStyle = 'rgba(20, 32, 38, 0.5)';
        ctx.fillRect(pipe.dripAt.x - 2, pipe.points[0][1] + 2, 4, 24);
      }
    }

    ctx.restore();
  }

  /**
   * Draw an individual storage prop or pillar.
   * Kept modular and sorted by Y-depth so future entities (player) sort naturally.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} prop
   */
  function renderProp(ctx, prop) {
    const { x, y, width, height, type } = prop;

    // Grounded contact shadow
    ctx.fillStyle = PALETTE.crateShadow;
    ctx.fillRect(x + 4, y + 6, width, height);

    if (type === 'crate') {
      ctx.fillStyle = PALETTE.crateWoodDark;
      ctx.fillRect(x, y, width, height);

      // Top lid bevel for 2.5D top-down depth
      ctx.fillStyle = PALETTE.crateWoodMid;
      ctx.fillRect(x + 3, y + 3, width - 6, height - 10);

      // Plank seams and diagonal brace
      ctx.strokeStyle = PALETTE.crateWoodDark;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, width - 6, height - 10);
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 4);
      ctx.lineTo(x + width - 4, y + height - 8);
      ctx.stroke();

      // Subtle top edge highlight
      ctx.fillStyle = PALETTE.crateWoodLight;
      ctx.fillRect(x + 2, y + 2, width - 4, 2);
    } else if (type === 'cardboard') {
      ctx.fillStyle = PALETTE.cardboardDark;
      ctx.fillRect(x, y, width, height);

      ctx.fillStyle = PALETTE.cardboardMid;
      ctx.fillRect(x + 2, y + 2, width - 4, height - 7);

      // Packing tape strip across top
      ctx.fillStyle = PALETTE.cardboardTape;
      ctx.fillRect(x + 2, y + Math.floor((height - 7) / 2), width - 4, 4);
    } else if (type === 'cabinet') {
      ctx.fillStyle = PALETTE.metalDark;
      ctx.fillRect(x, y, width, height);

      ctx.fillStyle = PALETTE.metalMid;
      ctx.fillRect(x + 3, y + 3, width - 6, height - 8);

      // Cabinet door divider & handles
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

      // Top concrete cap
      ctx.fillStyle = PALETTE.wallTop;
      ctx.fillRect(x + 2, y + 2, width - 4, height - 12);

      // Exposed concrete edge
      ctx.strokeStyle = PALETTE.wallTrim;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
    }
  }

  /**
   * Draw all props ordered by bottom Y edge for consistent 2.5D overlap.
   * @param {CanvasRenderingContext2D} ctx
   */
  function renderProps(ctx) {
    const sorted = [...LEVEL_DATA.props].sort(
      (a, b) => a.y + a.height - (b.y + b.height)
    );

    for (const prop of sorted) {
      renderProp(ctx, prop);
    }
  }

  /* =========================================================================
   * Player Character Module (Separated from Basement Environment Rendering)
   * ========================================================================= */

  /**
   * Create the player entity positioned near the basement entrance.
   * Structured with velocity, facing, state, and hitbox fields for Phase 4 movement.
   * @returns {object}
   */
  function createPlayer() {
    const player = {
      x: PLAYER_CONFIG.startX,
      y: PLAYER_CONFIG.startY,
      vx: 0,
      vy: 0,
      speed: PLAYER_CONFIG.speed,
      facing: PLAYER_CONFIG.defaultFacing,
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

  /**
   * Compute the player's ground-level collision box in world coordinates.
   * @param {object} player
   * @returns {{x: number, y: number, width: number, height: number}}
   */
  function getPlayerHitbox(player) {
    return {
      x: player.x - player.hitbox.width / 2,
      y: player.y - player.hitbox.height,
      width: player.hitbox.width,
      height: player.hitbox.height
    };
  }

  /**
   * Ensure the player character and full sprite remain strictly inside the playable floor.
   * @param {object} player
   */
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
   * Resolve a keyboard event into a logical movement direction if bound.
   * @param {KeyboardEvent} event
   * @returns {'up' | 'down' | 'left' | 'right' | null}
   */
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

  /**
   * Handle keydown events for WASD / Arrow movement and prevent arrow-key scrolling.
   * @param {KeyboardEvent} event
   */
  function handleKeyDown(event) {
    if (PREVENT_SCROLL_KEYS.has(event.key) || PREVENT_SCROLL_KEYS.has(event.code)) {
      event.preventDefault();
    }

    const direction = getDirectionFromEvent(event);
    if (direction) {
      state.input[direction] = true;
    }
  }

  /**
   * Handle keyup events for WASD / Arrow movement.
   * @param {KeyboardEvent} event
   */
  function handleKeyUp(event) {
    const direction = getDirectionFromEvent(event);
    if (direction) {
      state.input[direction] = false;
    }
  }

  /**
   * Clear held movement keys if the browser window loses focus.
   */
  function clearInputState() {
    state.input.up = false;
    state.input.down = false;
    state.input.left = false;
    state.input.right = false;
  }

  /**
   * Update player movement, normalized diagonal velocity, facing, and boundary clamping.
   * @param {object} player
   * @param {number} deltaSeconds
   */
  function updatePlayer(player, deltaSeconds) {
    if (!player) {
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
      player.x += player.vx * deltaSeconds;
      player.y += player.vy * deltaSeconds;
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
    clampPlayerToPlayableArea(player);
  }

  /**
   * Draw the 2D horror-survivor character anchored at (player.x, player.y) feet.
   * Preserves the idle breathing animation and adds directional facing and stride feedback.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} player
   */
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

    // Boots & lower legs (anchored firmly on the floor)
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

    // Arms & hands
    ctx.fillStyle = PALETTE.playerOutline;
    ctx.fillRect(-13, -24 + armSwing, 5, 14);
    ctx.fillRect(8, -24 - armSwing, 5, 14);

    ctx.fillStyle = PALETTE.playerJacketShade;
    ctx.fillRect(-12, -23 + armSwing, 4, 10);
    ctx.fillRect(8, -23 - armSwing, 4, 10);

    ctx.fillStyle = PALETTE.playerSkin;
    ctx.fillRect(-12, -13 + armSwing, 3.5, 3);
    ctx.fillRect(8.5, -13 - armSwing, 3.5, 3);

    // Torso outline & jacket body
    ctx.fillStyle = PALETTE.playerOutline;
    ctx.fillRect(-10, -26, 20, 17);

    ctx.fillStyle = PALETTE.playerJacket;
    ctx.fillRect(-9, -25, 18, 15);

    // Jacket shading & shoulder rim highlight for visibility in dim light
    ctx.fillStyle = PALETTE.playerJacketShade;
    ctx.fillRect(-9, -15, 18, 5);

    ctx.fillStyle = PALETTE.playerJacketHighlight;
    ctx.fillRect(-8, -25, 16, 2);

    // Crossbody leather strap & front/back jacket detail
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

    // Turned-up collar
    ctx.fillStyle = PALETTE.playerJacketShade;
    ctx.fillRect(-6, -27, 12, 3);

    ctx.restore();

    // Head, hair & facial direction cues
    ctx.save();
    ctx.translate(0, headOffsetY);

    // Head outline
    ctx.fillStyle = PALETTE.playerOutline;
    ctx.beginPath();
    ctx.arc(0, -33, 8.5, 0, Math.PI * 2);
    ctx.fill();

    if (player.facing === 'up') {
      // Back of head covered by dark hair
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
      // Face
      ctx.fillStyle = PALETTE.playerSkin;
      ctx.beginPath();
      ctx.arc(0, -32.5, 7.2, 0, Math.PI * 2);
      ctx.fill();

      // Chin/cheek shadow
      ctx.fillStyle = PALETTE.playerSkinShade;
      ctx.beginPath();
      ctx.arc(0, -31.5, 6.8, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.fill();

      // Tousled dark hair cap
      ctx.fillStyle = PALETTE.playerHair;
      ctx.beginPath();
      ctx.arc(0, -34, 7.6, Math.PI * 0.92, Math.PI * 2.08);
      ctx.lineTo(6, -32);
      ctx.lineTo(2, -34);
      ctx.lineTo(-2, -32);
      ctx.lineTo(-6, -33);
      ctx.closePath();
      ctx.fill();

      // Subtle hair rim highlight
      ctx.strokeStyle = PALETTE.playerHairHighlight;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -34.2, 6.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      // Eyes oriented with facing direction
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

  /**
   * Draw dim light fixtures, flickering radial pools, dust motes, and horror vignette.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} timestamp
   */
  function renderLightsAndAtmosphere(ctx, timestamp) {
    // Subtle dark mood veil while preserving clear visibility of the floor and obstacles
    ctx.fillStyle = PALETTE.ambientDarkness;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Dim light pools
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const light of LEVEL_DATA.lights) {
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

    // Wall light fixtures
    for (const light of LEVEL_DATA.lights) {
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

    // Slow drifting dust motes inside the dim air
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

    // Soft outer vignette keeping the center playable area clear
    const vignette = ctx.createRadialGradient(
      WORLD.width / 2,
      WORLD.height / 2,
      WORLD.height * 0.36,
      WORLD.width / 2,
      WORLD.height / 2,
      WORLD.width * 0.65
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.52)');

    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  /**
   * Master render pipeline scaled cleanly to the responsive canvas.
   * @param {number} timestamp
   */
  function renderFrame(timestamp) {
    const { ctx, viewWidth, viewHeight } = state;
    if (!ctx || viewWidth === 0 || viewHeight === 0) {
      return;
    }

    ctx.fillStyle = PALETTE.voidBg;
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    const scale = Math.min(viewWidth / WORLD.width, viewHeight / WORLD.height);
    const offsetX = (viewWidth - WORLD.width * scale) / 2;
    const offsetY = (viewHeight - WORLD.height * scale) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    renderFloor(ctx);
    renderWalls(ctx);
    renderCracks(ctx);
    renderDoors(ctx);
    renderPipes(ctx);
    renderProps(ctx);
    renderPlayer(ctx, state.player);
    renderLightsAndAtmosphere(ctx, timestamp);

    ctx.restore();
  }

  /**
   * Animation loop.
   * @param {number} timestamp
   */
  function loop(timestamp) {
    const deltaSeconds =
      state.lastTimestamp === null
        ? 0
        : Math.min(Math.max((timestamp - state.lastTimestamp) / 1000, 0), 0.1);
    state.lastTimestamp = timestamp;

    updatePlayer(state.player, deltaSeconds);
    renderFrame(timestamp);
    state.animationFrameId = window.requestAnimationFrame(loop);
  }

  /**
   * Initialize canvas, static details, player entity, and render loop.
   */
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

    buildEnvironmentDetails();
    state.player = createPlayer();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearInputState);

    // Expose read-only environment and player helpers for upcoming phases without adding signal/wall collision mechanics yet.
    window.BasementSignal = Object.freeze({
      WORLD,
      getColliders,
      rectsOverlap,
      getPlayerHitbox,
      getPlayer: () => state.player
    });

    state.animationFrameId = window.requestAnimationFrame(loop);
  }

  window.addEventListener('DOMContentLoaded', init);
})();
