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
const gravity = 1000;
const jumpSpeed = 480;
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
      grapple = { ...anchor, length };
    }
  }

  if (grapple) {
    player.velocityX += horizontal * 1000 * deltaTime;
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

function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#a79eaf";
  context.fillRect(0, slabY, canvas.width, 8);
  context.fillStyle = "#62566b";
  context.fillRect(0, slabY + 8, canvas.width, 24);
  context.fillStyle = "#d7ccdd";
  context.fillRect(0, slabY, canvas.width, 2);

  if (grapple) {
    context.strokeStyle = "#f3e8ff";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(player.x + player.width / 2, player.y + 2);
    context.lineTo(grapple.x, grapple.y);
    context.stroke();
  }

  context.fillStyle = "#a855f7";
  context.fillRect(player.x + 11, player.y + 30, 5, 10);
  context.fillRect(player.x + 24, player.y + 30, 5, 10);

  context.fillStyle = "#000000";
  context.beginPath();
  context.moveTo(player.x + player.width / 2, player.y + 2);
  context.lineTo(player.x + player.width - 2, player.y + 32);
  context.lineTo(player.x + 2, player.y + 32);
  context.closePath();
  context.fill();

  context.fillStyle = "#f3e8ff";
  context.beginPath();
  context.arc(player.x + 20, player.y + 17, 9, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#a855f7";
  context.beginPath();
  context.arc(player.x + 20, player.y + 17, 7, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#2e1065";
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
