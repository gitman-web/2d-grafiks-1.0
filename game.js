const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");

const keys = new Set();
const mouseButtons = new Set();
const lasers = [];
const monsters = [];
const player = {
  x: canvas.width / 2 - 20,
  y: canvas.height / 2 - 20,
  width: 40,
  height: 40,
  speed: 220,
  velocityX: 0,
  velocityY: 0,
  grounded: false,
  health: 5,
};
const slabY = canvas.height - 32;
const gravity = 1200;
const jumpSpeed = 420;
const webReelSpeed = 18;
const minimumWebLength = 80;
const laserSpeed = 900;
const laserCooldownDuration = 0.22;
let grapple = null;
let laserCooldown = 0;
let aimPoint = null;
let facing = { x: 1, y: 0 };
let score = 0;
let round = 0;
let monstersToSpawn = 0;
let spawnTimer = 0;
let roundBreak = null;
let damageCooldown = 0;
let gameOver = false;

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const code = event.code.toLowerCase();
  if (
    event.key.startsWith("Arrow") ||
    code === "space" ||
    ["w", "a", "s", "d", "q", "r"].includes(key)
  ) {
    event.preventDefault();
  }
  keys.add(key);
  keys.add(code);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
  keys.delete(event.code.toLowerCase());
  if (event.code === "Space") grapple = null;
});

function updateAimFromPointer(event) {
  const bounds = canvas.getBoundingClientRect();
  aimPoint = {
    x: ((event.clientX - bounds.left) / bounds.width) * canvas.width,
    y: ((event.clientY - bounds.top) / bounds.height) * canvas.height,
  };
}

canvas.addEventListener("pointermove", updateAimFromPointer);

canvas.addEventListener("pointerdown", (event) => {
  if ([0, 1, 2].includes(event.button)) {
    updateAimFromPointer(event);
    mouseButtons.add(event.button);
    event.preventDefault();
  }
});

window.addEventListener("pointerup", (event) => {
  mouseButtons.delete(event.button);
});

window.addEventListener("pointercancel", () => mouseButtons.clear());
window.addEventListener("blur", () => mouseButtons.clear());
canvas.addEventListener("contextmenu", (event) => event.preventDefault());

canvas.addEventListener("pointerleave", () => {
  aimPoint = null;
});

function isPressed(...names) {
  return names.some((name) => keys.has(name));
}

function getAimDirection() {
  const eyeX = player.x + player.width / 2;
  const eyeY = player.y + 17;
  let directionX = facing.x;
  let directionY = facing.y;
  let hasPointerAim = false;

  if (aimPoint) {
    const pointerX = aimPoint.x - eyeX;
    const pointerY = aimPoint.y - eyeY;
    if (Math.hypot(pointerX, pointerY) > 1) {
      directionX = pointerX;
      directionY = pointerY;
      hasPointerAim = true;
    }
  }
  if (!hasPointerAim) {
    let movementX = player.velocityX;
    const movementY = player.velocityY;
    if (!grapple) {
      if (isPressed("a", "arrowleft")) movementX -= player.speed;
      if (isPressed("d", "arrowright")) movementX += player.speed;
    }
    if (Math.hypot(movementX, movementY) > 40) {
      directionX = movementX;
      directionY = movementY;
    }
  }

  const length = Math.hypot(directionX, directionY) || 1;
  return { x: directionX / length, y: directionY / length };
}

function shootLaser() {
  const direction = getAimDirection();
  const eyeX = player.x + player.width / 2 + direction.x * 8;
  const eyeY = player.y + 17 + direction.y * 8;
  lasers.push({
    x: eyeX,
    y: eyeY,
    velocityX: direction.x * laserSpeed,
    velocityY: direction.y * laserSpeed,
    direction,
    life: 1.2,
  });
}

function laserHitsMonster(laser, monster) {
  const startX = laser.previousX;
  const startY = laser.previousY;
  const deltaX = laser.x - startX;
  const deltaY = laser.y - startY;
  let minimum = 0;
  let maximum = 1;
  const bounds = [
    [-deltaX, startX - monster.x],
    [deltaX, monster.x + monster.width - startX],
    [-deltaY, startY - monster.y],
    [deltaY, monster.y + monster.height - startY],
  ];

  for (const [direction, distance] of bounds) {
    if (direction === 0) {
      if (distance < 0) return false;
      continue;
    }
    const crossing = distance / direction;
    if (direction < 0) {
      minimum = Math.max(minimum, crossing);
    } else {
      maximum = Math.min(maximum, crossing);
    }
    if (minimum > maximum) return false;
  }
  return true;
}

function startRound() {
  round += 1;
  monstersToSpawn = 4 + (round - 1) * 2;
  spawnTimer = 0.35;
  roundBreak = null;
}

function spawnMonster() {
  const spawnedThisRound = 4 + (round - 1) * 2 - monstersToSpawn;
  const fromLeft = spawnedThisRound % 2 === 0;
  const kind =
    round >= 3 && spawnedThisRound % 4 === 0
      ? "brute"
      : round >= 2 && spawnedThisRound % 3 === 0
        ? "runner"
        : "crawler";
  const monsterStats = {
    crawler: {
      width: 34,
      height: 32,
      speed: Math.min(52 + round * 9, 210),
      health: 1,
    },
    runner: {
      width: 28,
      height: 28,
      speed: Math.min(88 + round * 11, 265),
      health: 1,
    },
    brute: {
      width: 46,
      height: 42,
      speed: Math.min(38 + round * 6, 135),
      health: 2 + Math.floor((round - 3) / 5),
    },
  }[kind];
  monsters.push({
    x: fromLeft ? -monsterStats.width : canvas.width,
    y: slabY - monsterStats.height,
    ...monsterStats,
    maxHealth: monsterStats.health,
    kind,
  });
  monstersToSpawn -= 1;
}

function restartGame() {
  player.x = canvas.width / 2 - player.width / 2;
  player.y = slabY - player.height;
  player.velocityX = 0;
  player.velocityY = 0;
  player.grounded = true;
  player.health = 5;
  lasers.length = 0;
  monsters.length = 0;
  score = 0;
  round = 0;
  monstersToSpawn = 0;
  spawnTimer = 0;
  roundBreak = null;
  damageCooldown = 0;
  laserCooldown = 0;
  grapple = null;
  gameOver = false;
}

function getWebAnchor() {
  const playerCenterX = player.x + player.width / 2;
  const centerZoneStart = canvas.width / 3;
  const centerZoneEnd = (canvas.width * 2) / 3;

  if (playerCenterX >= centerZoneStart && playerCenterX <= centerZoneEnd) {
    return { x: canvas.width / 2, y: 0 };
  }

  return { x: playerCenterX < centerZoneStart ? 0 : canvas.width, y: 0 };
}

function update(deltaTime) {
  if (gameOver) {
    if (isPressed("r", "keyr")) restartGame();
    return;
  }

  let horizontal = 0;

  if (isPressed("a", "arrowleft")) horizontal -= 1;
  if (isPressed("d", "arrowright")) horizontal += 1;
  if (horizontal !== 0) {
    facing = { x: horizontal, y: 0 };
  }

  if (isPressed("w", "keyw", "arrowup") && player.grounded) {
    player.velocityY = -jumpSpeed;
    player.grounded = false;
  }

  if (isPressed(" ", "space") && !player.grounded && !grapple) {
    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;
    const anchor = getWebAnchor();
    const length = Math.hypot(anchor.x - centerX, anchor.y - centerY);
    if (length > 30) {
      grapple = { ...anchor, length: length + 65 };
    }
  }

  if (grapple) {
    grapple.length = Math.max(
      minimumWebLength,
      grapple.length - webReelSpeed * deltaTime,
    );
    player.velocityX += horizontal * 850 * deltaTime;
    player.velocityX *= Math.max(0, 1 - 0.3 * deltaTime);
    player.velocityY += gravity * deltaTime;
    player.x += player.velocityX * deltaTime;
    player.y += player.velocityY * deltaTime;

    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;
    const offsetX = centerX - grapple.x;
    const offsetY = centerY - grapple.y;
    const distance = Math.hypot(offsetX, offsetY);

    if (distance > grapple.length) {
      const directionX = offsetX / distance;
      const directionY = offsetY / distance;
      player.x = grapple.x + directionX * grapple.length - player.width / 2;
      player.y = grapple.y + directionY * grapple.length - player.height / 2;

      const outwardSpeed =
        player.velocityX * directionX + player.velocityY * directionY;
      if (outwardSpeed > 0) {
        player.velocityX -= outwardSpeed * directionX;
        player.velocityY -= outwardSpeed * directionY;
      }
    }
  } else {
    player.x += horizontal * player.speed * deltaTime;
    if (player.grounded) {
      player.velocityX = 0;
    } else {
      player.x += player.velocityX * deltaTime;
      player.velocityX *= Math.max(0, 1 - 1.5 * deltaTime);
    }
    player.velocityY += gravity * deltaTime;
    player.y += player.velocityY * deltaTime;
  }

  if (player.velocityY >= 0 && player.y + player.height >= slabY) {
    player.y = slabY - player.height;
    player.velocityY = 0;
    player.velocityX = 0;
    player.grounded = true;
    grapple = null;
  } else {
    player.grounded = false;
  }

  if (player.x < 0 || player.x > canvas.width - player.width) {
    player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
    player.velocityX = 0;
  }
  if (player.y < 0) {
    player.y = 0;
    player.velocityY = Math.max(0, player.velocityY);
  }

  laserCooldown = Math.max(0, laserCooldown - deltaTime);
  if ((isPressed("q", "keyq") || mouseButtons.size > 0) && laserCooldown === 0) {
    shootLaser();
    laserCooldown = laserCooldownDuration;
  }

  for (let i = lasers.length - 1; i >= 0; i -= 1) {
    const laser = lasers[i];
    laser.previousX = laser.x;
    laser.previousY = laser.y;
    laser.x += laser.velocityX * deltaTime;
    laser.y += laser.velocityY * deltaTime;
    laser.life -= deltaTime;
    if (
      laser.life <= 0 ||
      laser.x < -40 ||
      laser.x > canvas.width + 40 ||
      laser.y < -40 ||
      laser.y > canvas.height + 40
    ) {
      lasers.splice(i, 1);
    }
  }

  if (round === 0) startRound();
  if (monstersToSpawn > 0) {
    spawnTimer -= deltaTime;
    if (spawnTimer <= 0) {
      spawnMonster();
      spawnTimer = 0.85;
    }
  }

  damageCooldown = Math.max(0, damageCooldown - deltaTime);
  for (let i = monsters.length - 1; i >= 0; i -= 1) {
    const monster = monsters[i];
    const playerCenter = player.x + player.width / 2;
    monster.x += Math.sign(playerCenter - (monster.x + monster.width / 2)) *
      monster.speed * deltaTime;

    let hit = false;
    for (let laserIndex = lasers.length - 1; laserIndex >= 0; laserIndex -= 1) {
      const laser = lasers[laserIndex];
      if (laserHitsMonster(laser, monster)) {
        lasers.splice(laserIndex, 1);
        hit = true;
        break;
      }
    }
    if (hit) {
      monster.health -= 1;
      if (monster.health <= 0) {
        monsters.splice(i, 1);
        score += 100 * round * (monster.kind === "brute" ? 2 : 1);
        continue;
      }
    }

    const overlapsPlayer =
      player.x < monster.x + monster.width &&
      player.x + player.width > monster.x &&
      player.y < monster.y + monster.height &&
      player.y + player.height > monster.y;
    if (overlapsPlayer && damageCooldown === 0) {
      player.health -= 1;
      damageCooldown = 1;
      player.velocityX = playerCenter < monster.x ? -240 : 240;
      player.velocityY = -180;
      player.grounded = false;
      grapple = null;
      if (player.health <= 0) gameOver = true;
    }
  }

  if (monstersToSpawn === 0 && monsters.length === 0 && !gameOver) {
    if (roundBreak === null) {
      roundBreak = 2;
    } else {
      roundBreak -= deltaTime;
      if (roundBreak <= 0) startRound();
    }
  } else {
    roundBreak = null;
  }
}

function drawBackground(time) {
  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#11152f");
  sky.addColorStop(0.65, "#34204f");
  sky.addColorStop(1, "#754267");
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const glow = context.createRadialGradient(
    canvas.width * 0.72,
    canvas.height * 0.45,
    10,
    canvas.width * 0.72,
    canvas.height * 0.45,
    canvas.width * 0.65,
  );
  glow.addColorStop(0, "rgba(255, 143, 166, 0.2)");
  glow.addColorStop(1, "rgba(255, 143, 166, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const moonX = canvas.width * 0.78;
  const moonY = canvas.height * 0.19;
  const moonGlow = context.createRadialGradient(
    moonX,
    moonY,
    8,
    moonX,
    moonY,
    75,
  );
  moonGlow.addColorStop(0, "rgba(255, 231, 210, 0.22)");
  moonGlow.addColorStop(1, "rgba(255, 231, 210, 0)");
  context.fillStyle = moonGlow;
  context.fillRect(moonX - 75, moonY - 75, 150, 150);

  const moon = context.createRadialGradient(
    moonX - 10,
    moonY - 12,
    3,
    moonX,
    moonY,
    30,
  );
  moon.addColorStop(0, "#fff8e6");
  moon.addColorStop(1, "#e7b9d1");
  context.fillStyle = moon;
  context.beginPath();
  context.arc(moonX, moonY, 26, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(182, 135, 174, 0.22)";
  context.beginPath();
  context.arc(moonX - 8, moonY + 5, 5, 0, Math.PI * 2);
  context.arc(moonX + 9, moonY - 7, 3, 0, Math.PI * 2);
  context.fill();

  for (let i = 0; i < 48; i += 1) {
    const x = (i * 167 + 41) % canvas.width;
    const y = (i * 83 + 19) % (slabY - 30);
    const radius = i % 7 === 0 ? 1.8 : 1;
    context.fillStyle = i % 4 === 0 ? "#f8d9ff" : "#b9c9ff";
    context.globalAlpha =
      0.45 + (Math.sin(time * 0.001 + i * 1.7) + 1) * 0.2;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    if (i % 12 === 0) {
      context.strokeStyle = "#f8d9ff";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x - 3, y);
      context.lineTo(x + 3, y);
      context.moveTo(x, y - 3);
      context.lineTo(x, y + 3);
      context.stroke();
    }
  }
  context.globalAlpha = 1;

  context.fillStyle = "rgba(33, 31, 65, 0.58)";
  for (let i = 0; i < 20; i += 1) {
    const width = 46 + (i % 4) * 12;
    const height = 72 + ((i * 31) % 115);
    const x = i * 43 - 8;
    context.fillRect(x, slabY - height, width, height);
  }

  context.fillStyle = "rgba(17, 18, 43, 0.36)";
  for (let i = 0; i < 13; i += 1) {
    const width = 34 + (i % 3) * 13;
    const height = 38 + ((i * 47) % 92);
    const x = i * 67 - 10;
    const y = slabY - height;
    context.fillRect(x, y, width, height);
    context.fillStyle = "rgba(255, 193, 205, 0.18)";
    for (let windowY = y + 11; windowY < slabY - 8; windowY += 17) {
      context.fillRect(x + 8, windowY, 3, 5);
      context.fillRect(x + 20, windowY, 3, 5);
    }
    context.fillStyle = "rgba(17, 18, 43, 0.36)";
  }
}

function drawLasers() {
  for (const laser of lasers) {
    const tailX = laser.x - laser.direction.x * 38;
    const tailY = laser.y - laser.direction.y * 38;

    context.save();
    context.lineCap = "round";
    context.shadowColor = "#ff45df";
    context.shadowBlur = 20;
    context.strokeStyle = "rgba(255, 66, 225, 0.55)";
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(tailX, tailY);
    context.lineTo(laser.x, laser.y);
    context.stroke();
    context.strokeStyle = "#ff75ed";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(tailX, tailY);
    context.lineTo(laser.x, laser.y);
    context.stroke();
    context.strokeStyle = "#fff8ff";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(tailX, tailY);
    context.lineTo(laser.x, laser.y);
    context.stroke();
    context.restore();

    const core = context.createRadialGradient(
      laser.x,
      laser.y,
      1,
      laser.x,
      laser.y,
      10,
    );
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.35, "#ffb5f5");
    core.addColorStop(1, "rgba(255, 69, 223, 0)");
    context.fillStyle = core;
    context.beginPath();
    context.arc(laser.x, laser.y, 10, 0, Math.PI * 2);
    context.fill();
  }
}

function drawMonsters(time) {
  for (const monster of monsters) {
    const bob = Math.sin(time * 0.008 + monster.x * 0.04) * 2;
    const palette = {
      crawler: ["#ff806f", "#9d315d", "#ffd6a0"],
      runner: ["#92ffe0", "#188b9a", "#f7ffcf"],
      brute: ["#e2a0ff", "#693a9c", "#fff0b0"],
    }[monster.kind];
    const monsterBody = context.createLinearGradient(
      monster.x,
      monster.y,
      monster.x + monster.width,
      monster.y + monster.height,
    );
    monsterBody.addColorStop(0, palette[0]);
    monsterBody.addColorStop(1, palette[1]);

    context.save();
    context.shadowColor = palette[0];
    context.shadowBlur = monster.kind === "brute" ? 18 : 12;
    context.fillStyle = monsterBody;
    context.beginPath();
    context.ellipse(
      monster.x + monster.width / 2,
      monster.y + monster.height / 2 + bob,
      monster.width / 2,
      monster.height / 2,
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
    context.restore();

    if (monster.kind !== "runner") {
      context.fillStyle = palette[0];
      context.beginPath();
      context.moveTo(monster.x + monster.width * 0.25, monster.y + 10 + bob);
      context.lineTo(monster.x + monster.width * 0.32, monster.y - 2 + bob);
      context.lineTo(monster.x + monster.width * 0.43, monster.y + 8 + bob);
      context.moveTo(monster.x + monster.width * 0.57, monster.y + 8 + bob);
      context.lineTo(monster.x + monster.width * 0.68, monster.y - 2 + bob);
      context.lineTo(monster.x + monster.width * 0.75, monster.y + 10 + bob);
      context.fill();
    }

    const eyeY = monster.y + monster.height * 0.4 + bob;
    const eyeOffset = monster.width * 0.18;
    context.fillStyle = palette[2];
    context.beginPath();
    context.arc(monster.x + monster.width / 2 - eyeOffset, eyeY, 4, 0, Math.PI * 2);
    context.arc(monster.x + monster.width / 2 + eyeOffset, eyeY, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#3b173c";
    context.beginPath();
    context.arc(monster.x + monster.width / 2 - eyeOffset, eyeY + 1, 1.8, 0, Math.PI * 2);
    context.arc(monster.x + monster.width / 2 + eyeOffset, eyeY + 1, 1.8, 0, Math.PI * 2);
    context.fill();

    if (monster.health > 1) {
      const barWidth = monster.width * 0.8;
      const barX = monster.x + (monster.width - barWidth) / 2;
      const barY = monster.y - 7 + bob;
      context.fillStyle = "rgba(23, 16, 40, 0.8)";
      context.fillRect(barX, barY, barWidth, 3);
      context.fillStyle = "#fff0b0";
      context.fillRect(
        barX,
        barY,
        barWidth * (monster.health / monster.maxHealth),
        3,
      );
    }
  }
}

function drawHud() {
  context.save();
  context.fillStyle = "rgba(16, 13, 35, 0.76)";
  context.beginPath();
  context.roundRect(16, 16, 230, 82, 12);
  context.fill();
  context.font = "bold 18px system-ui, sans-serif";
  context.textBaseline = "top";
  context.fillStyle = "#fff2ff";
  context.fillText(`ROUND ${round}`, 30, 27);
  context.fillStyle = "#ffd1f4";
  context.fillText(`SCORE  ${score}`, 30, 54);
  context.fillStyle = "#ff718f";
  context.fillText(`HEALTH  ${"♥".repeat(player.health)}${"♡".repeat(5 - player.health)}`, 30, 78);

  if (roundBreak !== null && roundBreak > 0 && !gameOver) {
    context.textAlign = "center";
    context.font = "bold 28px system-ui, sans-serif";
    context.fillStyle = "#fff2ff";
    context.fillText(`ROUND ${round} CLEAR`, canvas.width / 2, canvas.height / 2 - 32);
    context.font = "16px system-ui, sans-serif";
    context.fillText("Next round incoming...", canvas.width / 2, canvas.height / 2 + 5);
  }

  if (gameOver) {
    context.fillStyle = "rgba(12, 9, 25, 0.78)";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#fff2ff";
    context.font = "bold 42px system-ui, sans-serif";
    context.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 35);
    context.font = "20px system-ui, sans-serif";
    context.fillText(`Final score: ${score}`, canvas.width / 2, canvas.height / 2 + 8);
    context.fillText("Press R to play again", canvas.width / 2, canvas.height / 2 + 42);
  }
  context.restore();
}

function drawAimReticle(time) {
  if (!aimPoint) return;

  const radius = 9 + (Math.sin(time * 0.008) + 1) * 1.5;
  context.save();
  context.strokeStyle = "#ffd1f4";
  context.lineWidth = 1.5;
  context.shadowColor = "#ff45df";
  context.shadowBlur = 10;
  context.beginPath();
  context.arc(aimPoint.x, aimPoint.y, radius, 0, Math.PI * 2);
  context.moveTo(aimPoint.x - 15, aimPoint.y);
  context.lineTo(aimPoint.x - 5, aimPoint.y);
  context.moveTo(aimPoint.x + 5, aimPoint.y);
  context.lineTo(aimPoint.x + 15, aimPoint.y);
  context.moveTo(aimPoint.x, aimPoint.y - 15);
  context.lineTo(aimPoint.x, aimPoint.y - 5);
  context.moveTo(aimPoint.x, aimPoint.y + 5);
  context.lineTo(aimPoint.x, aimPoint.y + 15);
  context.stroke();
  context.restore();
}

function draw(time) {
  drawBackground(time);

  context.fillStyle = "#e3a9d2";
  context.fillRect(0, slabY, canvas.width, 8);
  context.fillStyle = "#30243f";
  context.fillRect(0, slabY + 8, canvas.width, 24);
  context.fillStyle = "#ffd1e7";
  context.fillRect(0, slabY, canvas.width, 2);
  context.fillStyle = "#523952";
  for (let x = 20; x < canvas.width; x += 64) {
    context.fillRect(x, slabY + 14, 36, 2);
  }

  if (grapple) {
    context.save();
    context.shadowColor = "#e6b7ff";
    context.shadowBlur = 12;
    context.strokeStyle = "#f8eaff";
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(player.x + player.width / 2, player.y + 2);
    context.lineTo(grapple.x, grapple.y);
    context.stroke();
    context.restore();

    context.fillStyle = "#fff3c4";
    context.beginPath();
    context.arc(grapple.x, grapple.y, 4, 0, Math.PI * 2);
    context.fill();
  }

  const step = player.grounded && Math.abs(player.velocityX) > 20
    ? Math.sin(time * 0.018) * 2
    : 0;
  context.save();
  context.shadowColor = "#c46bff";
  context.shadowBlur = 14;
  context.fillStyle = "#f4a8f4";
  context.beginPath();
  context.roundRect(player.x + 8, player.y + 31 + step, 10, 8, 4);
  context.roundRect(player.x + 22, player.y + 31 - step, 10, 8, 4);
  context.fill();

  const coat = context.createLinearGradient(
    player.x,
    player.y + 18,
    player.x + player.width,
    player.y + player.height,
  );
  coat.addColorStop(0, "#ffb9f4");
  coat.addColorStop(0.52, "#b45bfa");
  coat.addColorStop(1, "#632cb7");
  context.fillStyle = coat;
  context.beginPath();
  context.roundRect(player.x + 6, player.y + 19, 28, 17, 8);
  context.fill();

  context.fillStyle = "#ffb9f4";
  context.beginPath();
  context.ellipse(player.x + 20, player.y + 16, 15, 15, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#f8dcff";
  context.beginPath();
  context.moveTo(player.x + 8, player.y + 9);
  context.lineTo(player.x + 5, player.y + 1);
  context.lineTo(player.x + 14, player.y + 6);
  context.moveTo(player.x + 32, player.y + 9);
  context.lineTo(player.x + 35, player.y + 1);
  context.lineTo(player.x + 26, player.y + 6);
  context.fill();

  context.fillStyle = "#5b287e";
  context.beginPath();
  context.roundRect(player.x + 8, player.y + 11, 24, 11, 5);
  context.fill();
  const aim = getAimDirection();
  const eyeCenterX = player.x + 20 + aim.x * 2;
  const eyeCenterY = player.y + 16 + aim.y * 1.5;
  context.fillStyle = "#a8fbff";
  context.beginPath();
  context.ellipse(player.x + 20, player.y + 16, 5, 5, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#34165d";
  context.beginPath();
  context.arc(
    eyeCenterX + aim.x * 2.5,
    eyeCenterY + aim.y * 2.5,
    3.5,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.arc(
    eyeCenterX + aim.x * 2.5 - 1.2,
    eyeCenterY + aim.y * 2.5 - 1.2,
    1.5,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.fillStyle = "#fff2ff";
  context.beginPath();
  context.arc(player.x + 20, player.y + 29, 1.5, 0, Math.PI * 2);
  context.fill();
  context.restore();

  drawLasers();
  drawMonsters(time);
  drawAimReticle(time);
  drawHud();
}

let previousTime = 0;

function gameLoop(currentTime) {
  const deltaTime = Math.min((currentTime - previousTime) / 1000, 0.1);
  previousTime = currentTime;

  update(deltaTime);
  draw(currentTime);
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
