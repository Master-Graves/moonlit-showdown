const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("start-screen");
const startButton = document.getElementById("start-button");
const keys = new Set();

const floorY = 488;
const jumpSpeed = 16.5;
const maxJumpHoldFrames = 18;
const jumpHoldAcceleration = 0.201;
const platforms = [
  { x: 0, y: floorY, w: 960, h: 52 },
  { x: 125, y: 365, w: 225, h: 18 },
  { x: 610, y: 365, w: 225, h: 18 },
  { x: 370, y: 280, w: 220, h: 18 }
];

const fighters = [
  {
    name: "P1", x: 250, y: 410, w: 34, h: 48, color: "#e99b5b",
    facing: 1, left: "KeyA", right: "KeyD", jump: "KeyW", attackKey: "KeyF",
    damage: 0, stocks: 3, vx: 0, vy: 0, grounded: false, stun: 0, invulnerable: 0,
    jumpHoldFrames: 0, attack: { timer: 0, cooldown: 0, hit: new Set() }
  },
  {
    name: "P2", x: 676, y: 410, w: 34, h: 48, color: "#61c5d5",
    facing: -1, left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", attackKey: "Enter",
    damage: 0, stocks: 3, vx: 0, vy: 0, grounded: false, stun: 0, invulnerable: 0,
    jumpHoldFrames: 0, attack: { timer: 0, cooldown: 0, hit: new Set() }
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

function resetFighter(fighter, index) {
  fighter.x = index === 0 ? 250 : 676;
  fighter.y = 410;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.jumpHoldFrames = 0;
  fighter.damage = 0;
  fighter.stun = 0;
  fighter.invulnerable = 100;
  fighter.attack.timer = 0;
  fighter.attack.cooldown = 0;
  fighter.attack.hit.clear();
}

function startMatch() {
  fighters.forEach(resetFighter);
  fighters.forEach((fighter) => fighter.stocks = 3);
  matchWinner = "";
  previousKeys.clear();
  updateHud();
  showAnnouncement("FIGHT!", 75);
  playing = true;
  overlay.classList.add("hidden");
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

  if (fighter.stun === 0) {
    if (keys.has(fighter.left)) {
      fighter.vx -= fighter.grounded ? 0.72 : 0.42;
      fighter.facing = -1;
    }
    if (keys.has(fighter.right)) {
      fighter.vx += fighter.grounded ? 0.72 : 0.42;
      fighter.facing = 1;
    }
    if (keys.has(fighter.jump) && !previousKeys.has(fighter.jump) && fighter.grounded) {
      fighter.vy = -jumpSpeed;
      fighter.jumpHoldFrames = 0;
      fighter.grounded = false;
    }
    if (keys.has(fighter.attackKey) && !previousKeys.has(fighter.attackKey) &&
        fighter.attack.cooldown === 0) {
      fighter.attack.timer = 18;
      fighter.attack.cooldown = 38;
      fighter.attack.hit.clear();
    }
  }

  fighter.vx *= fighter.grounded ? 0.78 : 0.97;
  fighter.vx = Math.max(-7, Math.min(7, fighter.vx));
  fighter.vy = Math.min(fighter.vy + 0.55, 13);
  if (fighter.vy < 0 && keys.has(fighter.jump) && fighter.jumpHoldFrames < maxJumpHoldFrames) {
    fighter.vy -= jumpHoldAcceleration;
    fighter.jumpHoldFrames += 1;
  }

  const oldBottom = fighter.y + fighter.h;
  fighter.x += fighter.vx;
  fighter.y += fighter.vy;
  fighter.grounded = false;
  for (const platform of platforms) {
    if (overlap(fighter, platform) && fighter.vy >= 0 && oldBottom <= platform.y + 8) {
      fighter.y = platform.y - fighter.h;
      fighter.vy = 0;
      fighter.grounded = true;
    }
  }

  fighter.x = Math.max(-70, Math.min(canvas.width - fighter.w + 70, fighter.x));
}

function tryHit(attacker, defender) {
  if (attacker.attack.timer < 7 || attacker.attack.timer > 14 ||
      attacker.attack.hit.has(defender) || defender.invulnerable > 0) return;

  const hitbox = {
    x: attacker.facing > 0 ? attacker.x + attacker.w : attacker.x - 52,
    y: attacker.y + 9,
    w: 52,
    h: 30
  };
  if (!overlap(hitbox, defender)) return;

  attacker.attack.hit.add(defender);
  const direction = defender.x + defender.w / 2 >= attacker.x + attacker.w / 2 ? 1 : -1;
  defender.damage += 9;
  const force = 4.3 + defender.damage * 0.105;
  defender.vx = direction * force;
  defender.vy = -Math.min(11, 4.5 + defender.damage * 0.035);
  defender.stun = 15;
  defender.grounded = false;
  showAnnouncement(`${attacker.name} lands a hit!`, 36);
  updateHud();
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
    overlay.classList.remove("hidden");
    return;
  }
  resetFighter(fighter, index);
  showAnnouncement(`${fighter.name} loses a stock!`, 75);
}

function update() {
  if (!playing) return;
  fighters.forEach(moveFighter);
  resolveFighterContact();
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

function resolveFighterContact() {
  const [first, second] = fighters;
  if (!overlap(first, second)) return;
  const firstCenter = first.x + first.w / 2;
  const secondCenter = second.x + second.w / 2;
  const midpoint = (firstCenter + secondCenter) / 2;
  first.x = midpoint - first.w;
  second.x = midpoint;
  first.facing = 1;
  second.facing = -1;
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

  if (fighter.attack.timer >= 7 && fighter.attack.timer <= 14) {
    ctx.fillStyle = fighter.color;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(centerX + fighter.facing * 38, fighter.y + 25, 30, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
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
  drawAnnouncement();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Enter"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.code === "KeyR") startMatch();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
startButton.addEventListener("click", startMatch);

updateHud();
loop();
