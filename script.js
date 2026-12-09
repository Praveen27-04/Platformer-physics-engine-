
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

const overlay = $("overlay");
const title = $("overlayTitle");
const message = $("overlayText");
const startBtn = $("startBtn");

let running = false;
let paused = false;
let ended = false;
let soundOn = true;
let audio = null;

let level = 0;
let score = 0;
let lives = 3;
let camera = 0;
let lastTime = 0;
let animation = 0;

const W = canvas.width;
const H = canvas.height;

const GRAVITY = 1500;
const ACCEL = 1900;
const FRICTION = 1800;
const MAX_SPEED = 290;
const JUMP = 620;

const keys = {
  left: false,
  right: false,
  jump: false
};

const player = {
  x: 55, y: 300,
  w: 30, h: 40,
  vx: 0, vy: 0,
  grounded: false,
  jumps: 0,
  invincible: 0
};

let platforms = [];
let coins = [];
let enemies = [];
let particles = [];
let worldWidth = 2400;
let goalX = 2200;

const themes = [
  {
    name: "FOREST",
    sky: ["#38bdf8", "#bbf7d0"],
    ground: "#166534",
    top: "#4ade80",
    decoration: "#14532d"
  },
  {
    name: "CAVE",
    sky: ["#312e81", "#7c3aed"],
    ground: "#334155",
    top: "#94a3b8",
    decoration: "#1e1b4b"
  },
  {
    name: "CASTLE",
    sky: ["#7c2d12", "#f97316"],
    ground: "#78350f",
    top: "#fbbf24",
    decoration: "#451a03"
  }
];

function sound(frequency = 500, duration = 0.09) {
  if (!soundOn) return;

  try {
    audio = audio || new (
      window.AudioContext || window.webkitAudioContext
    )();

    if (audio.state === "suspended") audio.resume();

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.frequency.value = frequency;
    oscillator.type = "square";

    gain.gain.setValueAtTime(0.07, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  } catch (e) {}
}

function updateHUD() {
  $("lives").textContent = lives;
  $("score").textContent = score;
  $("level").textContent = level + 1;
}

function createLevel(index) {
  level = index;
  camera = 0;

  const base = [
    { x: 0, y: 440, w: 600, h: 60 },
    { x: 730, y: 440, w: 430, h: 60 },
    { x: 1300, y: 440, w: 430, h: 60 },
    { x: 1870, y: 440, w: 600, h: 60 },

    { x: 180, y: 350, w: 130, h: 18 },
    { x: 400, y: 290, w: 130, h: 18 },
    { x: 650, y: 350, w: 130, h: 18 },
    { x: 900, y: 330, w: 130, h: 18 },
    { x: 1110, y: 260, w: 140, h: 18 },
    { x: 1400, y: 350, w: 130, h: 18 },
    { x: 1600, y: 290, w: 140, h: 18 },
    { x: 1900, y: 350, w: 150, h: 18 }
  ];

  platforms = base.map(p => ({
    ...p,
    startX: p.x,
    moving: false,
    speed: 0,
    range: 0,
    phase: 0
  }));

  if (index >= 1) {
    platforms.push({
      x: 550, y: 260, w: 120, h: 18,
      startX: 550, moving: true,
      speed: 65, range: 90, phase: 0
    });

    platforms.push({
      x: 1750, y: 230, w: 120, h: 18,
      startX: 1750, moving: true,
      speed: 80, range: 75, phase: 2
    });
  }

  if (index === 2) {
    platforms.push({
      x: 1050, y: 180, w: 130, h: 18,
      startX: 1050, moving: true,
      speed: 90, range: 100, phase: 1
    });
  }

  coins = [];

  for (let i = 0; i < 15; i++) {
    const p = platforms[(i * 3 + 4) % platforms.length];

    coins.push({
      x: p.x + 35 + (i % 3) * 20,
      y: p.y - 30,
      collected: false,
      phase: Math.random() * 6
    });
  }

  enemies = [];

  const enemyPositions = [
    350, 820, 1030, 1450, 1650, 2000
  ];

  enemyPositions.forEach((x, i) => {
    enemies.push({
      x,
      y: 390,
      w: 32,
      h: 30,
      min: x - 65,
      max: x + 75,
      speed: i % 2 ? -75 : 75,
      alive: true,
      phase: Math.random() * 5
    });
  });

  if (index === 2) {
    enemies.push({
      x: 1150, y: 390, w: 35, h: 32,
      min: 1080, max: 1260,
      speed: 95, alive: true, phase: 0
    });
  }

  particles = [];
  worldWidth = 2500;
  goalX = 2290;

  player.x = 55;
  player.y = 330;
  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
  player.jumps = 0;
  player.invincible = 0;

  updateHUD();
  draw();
}

function rectHit(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function jump() {
  if (!running || paused || ended) return;

  if (player.jumps < 2) {
    player.vy = -JUMP * (player.jumps === 0 ? 1 : 0.88);
    player.jumps++;
    player.grounded = false;
    keys.jump = true;
    sound(600 + player.jumps * 100);
    burst(player.x + 15, player.y + 35, "#ffffff", 5);
  }
}

function burst(x, y, color, amount = 8) {
  for (let i = 0; i < amount; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 220,
      vy: (Math.random() - 0.8) * 180,
      life: 0.45,
      color,
      size: 3 + Math.random() * 4
    });
  }
}

function update(dt) {
  const oldY = player.y;

  // Movement
  if (keys.left) player.vx -= ACCEL * dt;
  if (keys.right) player.vx += ACCEL * dt;

  if (!keys.left && !keys.right) {
    if (player.vx > 0) {
      player.vx = Math.max(0, player.vx - FRICTION * dt);
    } else {
      player.vx = Math.min(0, player.vx + FRICTION * dt);
    }
  }

  player.vx = Math.max(
    -MAX_SPEED,
    Math.min(MAX_SPEED, player.vx)
  );

  // Update moving platforms
  platforms.forEach(p => {
    if (p.moving) {
      const previousX = p.x;
      p.x = p.startX + Math.sin(animation / 700 + p.phase) * p.range;
      p.deltaX = p.x - previousX;
    } else {
      p.deltaX = 0;
    }
  });

  // Horizontal movement
  player.x += player.vx * dt;

  platforms.forEach(p => {
    if (rectHit(player, p)) {
      if (player.vx > 0) {
        player.x = p.x - player.w;
      } else if (player.vx < 0) {
        player.x = p.x + p.w;
      }
      player.vx = 0;
    }
  });

  // Vertical movement
  player.vy += GRAVITY * dt;
  player.vy = Math.min(player.vy, 950);
  player.y += player.vy * dt;
  player.grounded = false;

  platforms.forEach(p => {
    if (!rectHit(player, p)) return;

    if (player.vy > 0 && oldY + player.h <= p.y + 10) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.grounded = true;
      player.jumps = 0;

      if (p.moving) player.x += p.deltaX;
    } else if (player.vy < 0) {
      player.y = p.y + p.h;
      player.vy = 0;
    }
  });

  player.x = Math.max(0, Math.min(worldWidth - player.w, player.x));

  // Coins
  coins.forEach(c => {
    if (c.collected) return;

    const coinBox = {
      x: c.x - 10,
      y: c.y - 10,
      w: 20,
      h: 20
    };

    if (rectHit(player, coinBox)) {
      c.collected = true;
      score += 10;
      updateHUD();
      sound(950, 0.12);
      burst(c.x, c.y, "#facc15", 10);
    }
  });

  // Enemies
  enemies.forEach(e => {
    if (!e.alive) return;

    e.x += e.speed * dt;

    if (e.x < e.min || e.x > e.max) {
      e.speed *= -1;
    }

    const enemyBox = {
      x: e.x, y: e.y, w: e.w, h: e.h
    };

    if (rectHit(player, enemyBox)) {
      if (player.vy > 80 && oldY + player.h <= e.y + 12) {
        e.alive = false;
        player.vy = -380;
        score += 20;
        updateHUD();
        sound(350);
        burst(e.x + 15, e.y + 15, "#fb923c", 12);
      } else if (player.invincible <= 0) {
        loseLife();
      }
    }
  });

  // Goal
  if (player.x > goalX && player.y + player.h < 460) {
    nextLevel();
  }

  // Falling
  if (player.y > H + 150) {
    loseLife();
  }

  player.invincible = Math.max(0, player.invincible - dt);

  // Particles
  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 400 * dt;
    p.life -= dt;
  });

  particles = particles.filter(p => p.life > 0);

  camera = Math.max(
    0,
    Math.min(worldWidth - W, player.x - W * 0.38)
  );
}

function loseLife() {
  if (player.invincible > 0 || ended) return;

  lives--;
  updateHUD();
  sound(180, 0.25);

  if (lives <= 0) {
    finishGame(false);
    return;
  }

  player.x = Math.max(55, player.x - 100);
  player.y = 280;
  player.vx = 0;
  player.vy = 0;
  player.jumps = 0;
  player.invincible = 1.6;
}

function nextLevel() {
  if (level < 2) {
    sound(850, 0.2);
    createLevel(level + 1);
    $("status").textContent = "LEVEL " + (level + 1);
  } else {
    finishGame(true);
  }
}

function finishGame(won) {
  running = false;
  ended = true;

  $("status").textContent = won ? "VICTORY" : "GAME OVER";

  title.textContent = won ? "🏆 YOU WON!" : "GAME OVER";
  message.textContent = won
    ? "Amazing! Final score: " + score
    : "Your adventure has ended. Score: " + score;

  startBtn.textContent = "PLAY AGAIN";
  overlay.style.display = "flex";

  if (won) sound(1000, 0.4);
}

function drawBackground() {
  const t = themes[level];

  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, t.sky[0]);
  gradient.addColorStop(1, t.sky[1]);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  // Distant hills
  ctx.fillStyle = t.decoration;

  for (let i = 0; i < 8; i++) {
    const x = (i * 200 - camera * 0.2) % 1600;

    ctx.beginPath();
    ctx.arc(x, 420, 130, Math.PI, 0);
    ctx.fill();
  }

  // Floating decorations
  for (let i = 0; i < 12; i++) {
    const x = (i * 130 - camera * 0.4) % 1100;

    ctx.fillStyle = "#ffffff55";
    ctx.beginPath();
    ctx.arc(x < 0 ? x + 1100 : x, 65 + (i % 4) * 35, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlatforms() {
  const t = themes[level];

  platforms.forEach(p => {
    const x = p.x - camera;

    if (x + p.w < 0 || x > W) return;

    ctx.fillStyle = t.ground;
    ctx.fillRect(x, p.y, p.w, p.h);

    ctx.fillStyle = t.top;
    ctx.fillRect(x, p.y, p.w, 7);

    if (p.moving) {
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(x + 8, p.y + 8, p.w - 16, 3);
    }

    ctx.fillStyle = "#00000022";
    for (let i = 12; i < p.w; i += 28) {
      ctx.fillRect(x + i, p.y + 12, 5, 5);
    }
  });
}

function drawCoins() {
  coins.forEach(c => {
    if (c.collected) return;

    const x = c.x - camera;
    const bob = Math.sin(animation / 150 + c.phase) * 4;

    ctx.fillStyle = "#ca8a04";
    ctx.beginPath();
    ctx.arc(x, c.y + bob, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(x, c.y + bob, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 2, c.y - 5 + bob, 3, 7);
  });
}

function drawEnemies() {
  enemies.forEach(e => {
    if (!e.alive) return;

    const x = e.x - camera;
    const wobble = Math.sin(animation / 90) * 2;

    ctx.fillStyle = level === 1 ? "#a78bfa" : "#dc2626";
    ctx.fillRect(x, e.y + wobble, e.w, e.h);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + 7, e.y + 7 + wobble, 6, 7);
    ctx.fillRect(x + 21, e.y + 7 + wobble, 6, 7);

    ctx.fillStyle = "#111827";
    ctx.fillRect(x + 9, e.y + 9 + wobble, 3, 4);
    ctx.fillRect(x + 23, e.y + 9 + wobble, 3, 4);

    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(x + 7, e.y + 24 + wobble, 18, 4);
  });
}

function drawPlayer() {
  const x = player.x - camera;

  if (player.invincible > 0 && Math.floor(animation / 100) % 2 === 0) {
    return;
  }

  // Shadow
  ctx.fillStyle = "#00000033";
  ctx.fillRect(x - 4, player.y + 39, 38, 5);

  // Body
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(x + 4, player.y + 10, 23, 25);

  // Head
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(x + 3, player.y, 25, 16);

  // Hair
  ctx.fillStyle = "#78350f";
  ctx.fillRect(x + 2, player.y, 25, 6);

  // Eyes
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + 19, player.y + 7, 5, 5);

  ctx.fillStyle = "#111827";
  ctx.fillRect(x + 21, player.y + 8, 2, 3);

  // Legs
  ctx.fillStyle = "#1e3a8a";
  ctx.fillRect(x + 5, player.y + 34, 9, 7);
  ctx.fillRect(x + 18, player.y + 34, 9, 7);

  // Scarf
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(x - 3, player.y + 15, 8, 5);
}

function drawGoal() {
  const x = goalX - camera;

  ctx.fillStyle = "#475569";
  ctx.fillRect(x, 310, 7, 130);

  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.moveTo(x + 7, 310);
  ctx.lineTo(x + 65, 332);
  ctx.lineTo(x + 7, 355);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Arial";
  ctx.fillText("FINISH", x - 5, 295);
}

function drawParticles() {
  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / 0.45);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - camera, p.y, p.size, p.size);
  });

  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  drawPlatforms();
  drawCoins();
  drawEnemies();
  drawGoal();
  drawPlayer();
  drawParticles();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 16px Arial";
  ctx.fillText(themes[level].name + " WORLD", 18, 28);
}

function gameLoop(timestamp) {
  if (!running) return;

  if (!lastTime) lastTime = timestamp;

  const dt = Math.min((timestamp - lastTime) / 1000, 0.04);
  lastTime = timestamp;
  animation += dt * 1000;

  if (!paused && !ended) {
    update(dt);
    draw();
  }

  if (running) {
    requestAnimationFrame(gameLoop);
  }
}

function startGame() {
  if (running && !paused) return;

  if (ended) {
    score = 0;
    lives = 3;
    createLevel(0);
  }

  ended = false;
  paused = false;
  running = true;

  overlay.style.display = "none";
  $("status").textContent = "PLAYING";
  $("pauseBtn").textContent = "Ⅱ PAUSE";

  lastTime = 0;
  cancelAnimationFrame(0);
  requestAnimationFrame(gameLoop);
}

function togglePause() {
  if (!running || ended) return;

  paused = !paused;

  $("status").textContent = paused ? "PAUSED" : "PLAYING";
  $("pauseBtn").textContent = paused ? "▶ RESUME" : "Ⅱ PAUSE";

  if (!paused) lastTime = 0;
}

function restartGame() {
  running = false;
  paused = false;
  ended = false;

  score = 0;
  lives = 3;

  keys.left = false;
  keys.right = false;
  keys.jump = false;

  createLevel(0);

  title.textContent = "PIXEL JUMP";
  message.textContent = "Explore. Jump. Collect. Survive.";
  startBtn.textContent = "START ADVENTURE";

  $("status").textContent = "READY";

  overlay.style.display = "flex";
}

// Keyboard
document.addEventListener("keydown", e => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(e.code)) {
    e.preventDefault();
  }

  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;

  if (
    ["Space", "ArrowUp", "KeyW"].includes(e.code) &&
    !e.repeat && !keys.jump
  ) {
    jump();
  }
});

document.addEventListener("keyup", e => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;

  if (["Space", "ArrowUp", "KeyW"].includes(e.code)) {
    keys.jump = false;
  }
});

// Mobile controls
function hold(button, press, release) {
  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    press();
  });

  button.addEventListener("pointerup", e => {
    e.preventDefault();
    release();
  });

  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

hold($("leftBtn"), () => keys.left = true, () => keys.left = false);
hold($("rightBtn"), () => keys.right = true, () => keys.right = false);
hold($("jumpBtn"), jump, () => keys.jump = false);

// Buttons
startBtn.addEventListener("click", startGame);
$("pauseBtn").addEventListener("click", togglePause);
$("restartBtn").addEventListener("click", restartGame);

$("soundBtn").addEventListener("click", () => {
  soundOn = !soundOn;
  $("soundBtn").textContent = soundOn ? "🔊 SOUND" : "🔇 MUTED";
  if (soundOn) sound(700);
});

// Initialize
createLevel(0);
draw();
