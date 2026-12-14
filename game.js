const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const homePage = document.getElementById("home-page");
const gamePage = document.getElementById("game-page");
const resultScreen = document.getElementById("result-screen");
const keys = new Set();
const rainCanvas = document.getElementById("rain");
const rainContext = rainCanvas.getContext("2d");
let rainDrops = [];
let rainWidth = 0;
let rainHeight = 0;

const floorY = 488;
const jumpSpeed = 12.5;
const platforms = [
  { x: 0, y: floorY, w: 960, h: 52 },
  { x: 125, y: 365, w: 225, h: 18 },
  { x: 610, y: 365, w: 225, h: 18 },
  { x: 370, y: 280, w: 220, h: 18 }
];

const fighters = [
  {
    name: "P1", x: 250, y: 410, w: 34, h: 48, color: "#e99b5b",
    facing: 1, left: "KeyA", right: "KeyD", jump: "KeyW", attackKey: "KeyS",
    heavyAttackKey: "KeyF",
    damage: 0, stocks: 3, vx: 0, vy: 0, grounded: false, stun: 0, invulnerable: 0,
    jumpsUsed: 0,
    attack: { timer: 0, cooldown: 0, hit: new Set() },
    heavyAttack: { timer: 0, cooldown: 0, hit: new Set() },
    heavyOrb: null
  },
  {
    name: "P2", x: 676, y: 410, w: 34, h: 48, color: "#61c5d5",
    facing: -1, left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", attackKey: "ArrowDown",
    heavyAttackKeys: ["ShiftLeft", "ShiftRight"],
    damage: 0, stocks: 3, vx: 0, vy: 0, grounded: false, stun: 0, invulnerable: 0,
    jumpsUsed: 0,
    attack: { timer: 0, cooldown: 0, hit: new Set() },
    heavyAttack: { timer: 0, cooldown: 0, hit: new Set() },
    heavyOrb: null
  }
];

let playing = false;
let matchWinner = "";
let announcement = "";
let announcementTimer = 0;
let previousKeys = new Set();

function updateHud() {
  for (let i = 0; i < fighters.length; i += 1) {
    const fighter = fighters[i];
    document.getElementById(`p${i + 1}-damage`).textContent = `${Math.floor(fighter.damage)}%`;
    document.getElementById(`p${i + 1}-stocks`).textContent =
      `${"♥ ".repeat(fighter.stocks).trim()}${fighter.stocks === 0 ? "—" : ""}`;
  }
}

function showAnnouncement(text, frames = 100) {
  announcement = text;
  announcementTimer = frames;
}

function anyNewlyPressed(codes) {
  return codes.some((code) => keys.has(code) && !previousKeys.has(code));
}

function resetFighter(fighter, index) {
  fighter.x = index === 0 ? 250 : 676;
  fighter.y = 410;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.jumpsUsed = 0;
  fighter.damage = 0;
  fighter.stun = 0;
  fighter.invulnerable = 100;
  fighter.attack.timer = 0;
  fighter.attack.cooldown = 0;
  fighter.attack.hit.clear();
  fighter.heavyAttack.timer = 0;
  fighter.heavyAttack.cooldown = 0;
  fighter.heavyAttack.hit.clear();
  fighter.heavyOrb = null;
}

function startMatch() {
  fighters.forEach(resetFighter);
  fighters.forEach((fighter) => fighter.stocks = 3);
  matchWinner = "";
  keys.clear();
  previousKeys.clear();
  updateHud();
  showAnnouncement("FIGHT!", 75);
  playing = true;
  homePage.classList.add("hidden");
  gamePage.classList.remove("hidden");
  resultScreen.classList.add("hidden");
}

function showHome() {
  playing = false;
  keys.clear();
  previousKeys.clear();
  gamePage.classList.add("hidden");
  homePage.classList.remove("hidden");
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y;
}

function moveFighter(fighter) {
  if (fighter.stun > 0) fighter.stun -= 1;
  if (fighter.invulnerable > 0) fighter.invulnerable -= 1;
  if (fighter.attack.cooldown > 0) fighter.attack.cooldown -= 1;
  if (fighter.attack.timer > 0) fighter.attack.timer -= 1;
  if (fighter.heavyAttack.cooldown > 0) fighter.heavyAttack.cooldown -= 1;
  if (fighter.heavyAttack.timer > 0) fighter.heavyAttack.timer -= 1;
  if (fighter.heavyAttack.timer === 22 && !fighter.heavyOrb) {
    fighter.heavyOrb = {
      x: fighter.x + fighter.w / 2 + fighter.facing * 24,
      y: fighter.y + fighter.h * 0.53,
      vx: fighter.facing * 5,
      radius: 9,
      distance: 0,
      maxDistance: 96
    };
  }

  if (fighter.stun === 0) {
    if (keys.has(fighter.left)) {
      fighter.vx -= fighter.grounded ? 0.72 : 0.42;
      fighter.facing = -1;
    }
    if (keys.has(fighter.right)) {
      fighter.vx += fighter.grounded ? 0.72 : 0.42;
      fighter.facing = 1;
    }
    if (keys.has(fighter.jump) && !previousKeys.has(fighter.jump) &&
        (fighter.grounded || fighter.jumpsUsed < 2)) {
      fighter.vy = -jumpSpeed;
      fighter.jumpsUsed = fighter.grounded ? 1 : fighter.jumpsUsed + 1;
      fighter.grounded = false;
    }
    if (keys.has(fighter.attackKey) && !previousKeys.has(fighter.attackKey) &&
        fighter.attack.cooldown === 0) {
      fighter.attack.timer = 18;
      fighter.attack.cooldown = 38;
      fighter.attack.hit.clear();
    }
    const heavyAttackKeys = fighter.heavyAttackKeys || [fighter.heavyAttackKey];
    if (anyNewlyPressed(heavyAttackKeys) && fighter.heavyAttack.cooldown === 0) {
      fighter.heavyAttack.timer = 30;
      fighter.heavyAttack.cooldown = 75;
      fighter.heavyAttack.hit.clear();
    }
  }

  fighter.vx *= fighter.grounded ? 0.78 : 0.97;
  fighter.vx = Math.max(-7, Math.min(7, fighter.vx));
  fighter.vy = Math.min(fighter.vy + 0.55, 13);

  const oldBottom = fighter.y + fighter.h;
  fighter.x += fighter.vx;
  fighter.y += fighter.vy;
  fighter.grounded = false;
  for (const platform of platforms) {
    if (overlap(fighter, platform) && fighter.vy >= 0 && oldBottom <= platform.y + 8) {
      fighter.y = platform.y - fighter.h;
      fighter.vy = 0;
      fighter.grounded = true;
      fighter.jumpsUsed = 0;
    }
  }

  fighter.x = Math.max(-70, Math.min(canvas.width - fighter.w + 70, fighter.x));
}

function tryHit(attacker, defender) {
  tryAttackHit(attacker, defender, attacker.attack, {
    activeStart: 7, activeEnd: 14, width: 52, height: 30, damage: 9, baseForce: 4.3, stun: 15
  });
}

function tryAttackHit(attacker, defender, attack, config) {
  if (attack.timer < config.activeStart || attack.timer > config.activeEnd ||
      attack.hit.has(defender) || defender.invulnerable > 0) return;
  const hitbox = {
    x: attacker.facing > 0 ? attacker.x + attacker.w : attacker.x - config.width,
    y: attacker.y + (attacker.h - config.height) / 2,
    w: config.width,
    h: config.height
  };
  if (!overlap(hitbox, defender)) return;

  applyAttackHit(attacker, defender, attack, config);
}

function applyAttackHit(attacker, defender, attack, config) {
  attack.hit.add(defender);
  const direction = defender.x + defender.w / 2 >= attacker.x + attacker.w / 2 ? 1 : -1;
  defender.damage += config.damage;
  const force = config.baseForce + defender.damage * 0.105;
  defender.vx = direction * force;
  defender.vy = -Math.min(11, 4.5 + defender.damage * 0.035);
  defender.stun = config.stun;
  defender.grounded = false;
  showAnnouncement(`${attacker.name} lands a ${attack === attacker.heavyAttack ? "heavy hit" : "hit"}!`, 36);
  updateHud();
}

function updateHeavyOrb(attacker, defender) {
  const orb = attacker.heavyOrb;
  if (!orb) return;

  orb.x += orb.vx;
  orb.distance += Math.abs(orb.vx);
  const orbBounds = {
    x: orb.x - orb.radius,
    y: orb.y - orb.radius,
    w: orb.radius * 2,
    h: orb.radius * 2
  };

  if (defender.invulnerable === 0 && overlap(orbBounds, defender)) {
    applyAttackHit(attacker, defender, attacker.heavyAttack, {
      damage: 18, baseForce: 5.8, stun: 22
    });
    attacker.heavyOrb = null;
  } else if (orb.distance >= orb.maxDistance ||
      orb.x < -orb.radius || orb.x > canvas.width + orb.radius) {
    attacker.heavyOrb = null;
  }
}

function loseStock(fighter, index) {
  fighter.stocks -= 1;
  updateHud();
  if (fighter.stocks <= 0) {
    matchWinner = fighters[1 - index].name;
    playing = false;
    document.getElementById("overlay-title").textContent = `${matchWinner} wins!`;
    document.getElementById("overlay-copy").textContent = "The arena belongs to the last fighter standing. Rematch?";
    startButton.textContent = "Rematch";
    resultScreen.classList.remove("hidden");
    return;
  }
  resetFighter(fighter, index);
  showAnnouncement(`${fighter.name} loses a stock!`, 75);
}

function update() {
  if (!playing) return;
  fighters.forEach(moveFighter);
  updateHeavyOrb(fighters[0], fighters[1]);
  updateHeavyOrb(fighters[1], fighters[0]);
  tryHit(fighters[0], fighters[1]);
  tryHit(fighters[1], fighters[0]);

  fighters.forEach((fighter, index) => {
    if (fighter.y > canvas.height + 70 || fighter.x < -90 || fighter.x > canvas.width + 90) {
      loseStock(fighter, index);
    }
  });
  previousKeys = new Set(keys);
  if (announcementTimer > 0) announcementTimer -= 1;
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#171b45");
  sky.addColorStop(1, "#34365e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(247, 230, 161, 0.9)";
  ctx.beginPath();
  ctx.arc(770, 96, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#555c89";
  for (let i = 0; i < 9; i += 1) {
    const x = i * 130 - 30;
    ctx.beginPath();
    ctx.moveTo(x - 70, floorY);
    ctx.lineTo(x + 40, 275 + (i % 3) * 35);
    ctx.lineTo(x + 150, floorY);
    ctx.fill();
  }
  ctx.fillStyle = "#181b39";
  for (let i = 0; i < 26; i += 1) {
    const x = i * 39 + 10;
    ctx.fillRect(x, 444 - (i % 4) * 9, 7, 44);
  }
}

function drawPlatforms() {
  for (const platform of platforms) {
    ctx.fillStyle = "#263451";
    ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    ctx.fillStyle = "#91a06b";
    ctx.fillRect(platform.x, platform.y - 4, platform.w, 6);
    ctx.fillStyle = "#77839c";
    ctx.fillRect(platform.x, platform.y + 6, platform.w, 4);
  }
}

function drawFighter(fighter) {
  if (fighter.invulnerable > 0 && Math.floor(fighter.invulnerable / 7) % 2 === 0) return;
  const centerX = fighter.x + fighter.w / 2;
  ctx.save();

  const slash = fighter.attack.timer >= 7 && fighter.attack.timer <= 14
    ? { state: fighter.attack, start: 7, end: 14, width: 49, curve: -24, glow: 12 }
    : null;
  if (slash && slash.state.timer <= slash.end) {
    const swingProgress = (slash.end - slash.state.timer) / (slash.end - slash.start);
    ctx.save();
    ctx.translate(centerX, fighter.y + 25);
    ctx.scale(fighter.facing, 1);
    ctx.rotate(-0.45 + swingProgress * 0.9);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(4, 17);
    ctx.quadraticCurveTo(slash.width * 0.45, slash.curve, slash.width, -10);
    ctx.strokeStyle = fighter.color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = slash.glow;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(4, 17);
    ctx.quadraticCurveTo(slash.width * 0.45, slash.curve, slash.width, -10);
    ctx.strokeStyle = "#fff4d0";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = fighter.color;
  ctx.fillRect(fighter.x + 5, fighter.y + 14, fighter.w - 10, 28);
  ctx.fillStyle = "#e8d2a2";
  ctx.beginPath();
  ctx.arc(centerX, fighter.y + 10, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fighter.name === "P1" ? "#713d58" : "#315c82";
  ctx.fillRect(fighter.x + 4, fighter.y + 27, fighter.w - 8, 15);
  ctx.fillStyle = "#fff";
  ctx.fillRect(centerX + fighter.facing * 4, fighter.y + 8, 4, 4);
  ctx.fillStyle = fighter.color;
  ctx.fillRect(fighter.x + 7, fighter.y + 40, 8, 8);
  ctx.fillRect(fighter.x + fighter.w - 15, fighter.y + 40, 8, 8);
  ctx.restore();
}

function drawHeavyOrb(fighter) {
  const orb = fighter.heavyOrb;
  if (!orb) return;

  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(orb.x - Math.sign(orb.vx) * 7, orb.y, orb.radius * 1.8, orb.radius * 0.65, 0, 0, Math.PI * 2);
  ctx.fillStyle = fighter.color;
  ctx.fill();
  ctx.globalAlpha = 1;

  const glow = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, orb.radius * 1.8);
  glow.addColorStop(0, "#ffffff");
  glow.addColorStop(0.5, "#ffffff");
  glow.addColorStop(0.78, fighter.color);
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius * 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAnnouncement() {
  if (announcementTimer <= 0) return;
  ctx.save();
  ctx.font = "bold 20px Georgia";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(8, 10, 27, 0.75)";
  ctx.fillRect(canvas.width / 2 - 150, 25, 300, 42);
  ctx.fillStyle = "#fff4a9";
  ctx.fillText(announcement, canvas.width / 2, 53);
  ctx.restore();
}

function draw() {
  drawBackground();
  drawPlatforms();
  fighters.forEach(drawFighter);
  fighters.forEach(drawHeavyOrb);
  drawAnnouncement();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

function resizeRain() {
  const scale = window.devicePixelRatio || 1;
  rainWidth = window.innerWidth;
  rainHeight = window.innerHeight;
  rainCanvas.width = Math.round(rainWidth * scale);
  rainCanvas.height = Math.round(rainHeight * scale);
  rainContext.setTransform(scale, 0, 0, scale, 0, 0);
  rainDrops = Array.from({ length: Math.round(rainWidth * 0.16) }, () => ({
    x: Math.random() * rainWidth,
    y: Math.random() * rainHeight,
    length: 10 + Math.random() * 22,
    speed: 320 + Math.random() * 420,
    opacity: 0.12 + Math.random() * 0.32,
    width: 0.5 + Math.random() * 0.8
  }));
}

let previousRainTime = 0;
function animateRain(time) {
  const delta = Math.min((time - previousRainTime) / 1000 || 0, 0.04);
  previousRainTime = time;
  rainContext.clearRect(0, 0, rainWidth, rainHeight);
  rainContext.lineCap = "round";

  for (const drop of rainDrops) {
    drop.y += drop.speed * delta;
    drop.x -= drop.speed * delta * 0.12;
    if (drop.y - drop.length > rainHeight || drop.x < -30) {
      drop.x = Math.random() * (rainWidth + 80);
      drop.y = -drop.length - Math.random() * rainHeight * 0.2;
    }

    rainContext.beginPath();
    rainContext.moveTo(drop.x, drop.y);
    rainContext.lineTo(drop.x - drop.length * 0.12, drop.y + drop.length);
    rainContext.strokeStyle = `rgba(183, 205, 239, ${drop.opacity})`;
    rainContext.lineWidth = drop.width;
    rainContext.stroke();
  }
  requestAnimationFrame(animateRain);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.code === "KeyR" && playing) startMatch();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("resize", resizeRain);
document.getElementById("battle-button").addEventListener("click", startMatch);
document.getElementById("rematch-button").addEventListener("click", startMatch);
document.getElementById("home-button").addEventListener("click", showHome);

resizeRain();
requestAnimationFrame(animateRain);
updateHud();
loop();
