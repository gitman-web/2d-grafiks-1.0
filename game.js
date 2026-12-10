const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");

const keys = new Set();
const player = {
  x: canvas.width / 2 - 20,
  y: canvas.height / 2 - 20,
  width: 40,
  height: 40,
  speed: 220,
};

window.addEventListener("keydown", (event) => {
  if (
    event.key.startsWith("Arrow") ||
    ["w", "a", "s", "d"].includes(event.key.toLowerCase())
  ) {
    event.preventDefault();
  }
  keys.add(event.key.toLowerCase());
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

function isPressed(...names) {
  return names.some((name) => keys.has(name));
}

function update(deltaTime) {
  let horizontal = 0;
  let vertical = 0;

  if (isPressed("a", "arrowleft")) horizontal -= 1;
  if (isPressed("d", "arrowright")) horizontal += 1;
  if (isPressed("w", "arrowup")) vertical -= 1;
  if (isPressed("s", "arrowdown")) vertical += 1;

  if (horizontal !== 0 && vertical !== 0) {
    horizontal *= Math.SQRT1_2;
    vertical *= Math.SQRT1_2;
  }

  player.x += horizontal * player.speed * deltaTime;
  player.y += vertical * player.speed * deltaTime;

  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
  player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));
}

function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);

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

  const eyeX = player.x + player.width / 2;
  const eyeY = player.y + 18;

  context.fillStyle = "#ffffff";
  context.beginPath();
  context.arc(eyeX, eyeY, 7, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#000000";
  context.beginPath();
  context.arc(eyeX, eyeY, 3.5, 0, Math.PI * 2);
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
