const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");

const keys = new Set();
const player = {
  x: canvas.width / 2 - 20,
  y: canvas.height / 2 - 20,
  width: 40,
  height: 40,
  speed: 220,
  velocityX: 0,
  velocityY: 0,
  grounded: false,
};
const slabY = canvas.height - 32;
const gravity = 1200;
const jumpSpeed = 420;
const webReelSpeed = 18;
const minimumWebLength = 80;
let grapple = null;

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const code = event.code.toLowerCase();
  if (
    event.key.startsWith("Arrow") ||
    code === "space" ||
    ["w", "a", "s", "d"].includes(key)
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

function isPressed(...names) {
  return names.some((name) => keys.has(name));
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
  let horizontal = 0;

  if (isPressed("a", "arrowleft")) horizontal -= 1;
  if (isPressed("d", "arrowright")) horizontal += 1;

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
    player.velocityX += horizontal * 750 * deltaTime;
    player.velocityX *= Math.max(0, 1 - 0.7 * deltaTime);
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
}

function drawBackground() {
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
    context.globalAlpha = i % 3 === 0 ? 0.9 : 0.55;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;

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

function draw() {
  drawBackground();

  context.fillStyle = "#e3a9d2";
  context.fillRect(0, slabY, canvas.width, 8);
  context.fillStyle = "#30243f";
  context.fillRect(0, slabY + 8, canvas.width, 24);
  context.fillStyle = "#ffd1e7";
  context.fillRect(0, slabY, canvas.width, 2);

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

  context.fillStyle = "#ffb0dd";
  context.fillRect(player.x + 11, player.y + 30, 5, 10);
  context.fillRect(player.x + 24, player.y + 30, 5, 10);

  const body = context.createLinearGradient(
    player.x,
    player.y,
    player.x + player.width,
    player.y + player.height,
  );
  body.addColorStop(0, "#f7b2ff");
  body.addColorStop(1, "#792be2");
  context.save();
  context.shadowColor = "#c46bff";
  context.shadowBlur = 14;
  context.fillStyle = body;
  context.beginPath();
  context.moveTo(player.x + player.width / 2, player.y + 2);
  context.lineTo(player.x + player.width - 2, player.y + 32);
  context.lineTo(player.x + 2, player.y + 32);
  context.closePath();
  context.fill();
  context.restore();

  context.fillStyle = "#fff2ff";
  context.beginPath();
  context.arc(player.x + 20, player.y + 17, 9, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#df8cff";
  context.beginPath();
  context.arc(player.x + 20, player.y + 17, 7, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#34165d";
  context.beginPath();
  context.arc(player.x + 20, player.y + 17, 3, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.arc(player.x + 17, player.y + 14, 1.5, 0, Math.PI * 2);
  context.fill();
}

let previousTime = 0;

function gameLoop(currentTime) {
  const deltaTime = Math.min((currentTime - previousTime) / 1000, 0.1);
  previousTime = currentTime;

  update(deltaTime);
  draw();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
