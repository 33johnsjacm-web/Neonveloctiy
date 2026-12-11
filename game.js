const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const arena = document.getElementById("arena");
const overlay = document.getElementById("overlay");
const title = document.getElementById("title");
const subtitle = document.getElementById("subtitle");
const startButton = document.getElementById("start");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const speedEl = document.getElementById("speed");
const boostEl = document.getElementById("boost");
const statusEl = document.getElementById("status");

let width = 0;
let height = 0;
let running = false;
let lastTime = 0;
let score = 0;
let speed = 260;
let boost = 100;
let spawnTimer = 0;
let time = 0;
let best = Number(localStorage.getItem("neonvelocity-best") || 0);

const keys = new Set();
const player = { x: 0, y: 0, radius: 10, trail: [] };
let obstacles = [];
let particles = [];

bestEl.textContent = formatScore(best);

function resize() {
  const rect = arena.getBoundingCanvasRect?.() || arena.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!player.x) {
    player.x = width * 0.5;
    player.y = height * 0.72;
  }
  player.x = Math.min(Math.max(player.radius, player.x), width - player.radius);
  player.y = Math.min(Math.max(player.radius, player.y), height - player.radius);
}

function formatScore(value) {
  return Math.floor(value).toString().padStart(6, "0");
}

function reset() {
  score = 0;
  speed = 260;
  boost = 100;
  spawnTimer = 0;
  obstacles = [];
  particles = [];
  player.trail = [];
  player.x = width * 0.5;
  player.y = height * 0.72;
  lastTime = performance.now();
}

function start() {
  reset();
  running = true;
  overlay.classList.remove("visible");
  statusEl.textContent = "SYSTEM LIVE";
  requestAnimationFrame(loop);
}

function end() {
  running = false;
  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem("neonvelocity-best", best);
  }
  bestEl.textContent = formatScore(best);
  title.innerHTML = "RUN<br>OVER";
  subtitle.textContent = `Score ${formatScore(score)} · Highest ${formatScore(best)}`;
  startButton.textContent = "RUN AGAIN";
  overlay.classList.add("visible");
  statusEl.textContent = "SIGNAL LOST";
}

function spawnObstacle() {
  const lane = Math.random();
  let obstacle;
  if (lane < 0.22) {
    obstacle = { x: width * 0.5, y: -40, w: width * 0.18, h: 22, type: "bar" };
  } else if (lane < 0.58) {
    const r = 16 + Math.random() * 16;
    obstacle = { x: r + Math.random() * (width - r * 2), y: -r, r, type: "orb" };
  } else {
    obstacle = { x: Math.random() * (width - 54), y: -30, w: 54, h: 54, type: "block" };
  }
  obstacles.push(obstacle);
}

function update(dt) {
  time += dt;
  const boosting = keys.has("Shift") && boost > 1;
  const multiplier = boosting ? 1.75 : 1;
  if (boosting) boost = Math.max(0, boost - 32 * dt);
  else boost = Math.min(100, boost + 14 * dt);

  let dx = 0;
  let dy = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) dx--;
  if (keys.has("ArrowRight") || keys.has("KeyD")) dx++;
  if (keys.has("ArrowUp") || keys.has("KeyW")) dy--;
  if (keys.has("ArrowDown") || keys.has("KeyS")) dy++;
  if (dx && dy) { dx *= 0.707; dy *= 0.707; }

  const moveSpeed = (boosting ? 330 : 250) * dt;
  player.x = Math.min(Math.max(player.radius, player.x + dx * moveSpeed), width - player.radius);
  player.y = Math.min(Math.max(player.radius, player.y + dy * moveSpeed), height - player.radius);

  player.trail.unshift({ x: player.x, y: player.y });
  if (player.trail.length > 18) player.trail.pop();

  speed = Math.min(620, 260 + score * 0.018);
  score += dt * (42 * multiplier);
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnObstacle();
    spawnTimer = Math.max(0.22, 0.78 - score / 5000) * (0.75 + Math.random() * 0.5);
  }

  obstacles.forEach(o => o.y += speed * dt * (1 + (o.type === "bar" ? 0.08 : 0)));
  obstacles = obstacles.filter(o => o.y < height + 80);

  for (const o of obstacles) {
    if (collides(player, o)) {
      burst(player.x, player.y);
      end();
      break;
    }
  }

  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });
  particles = particles.filter(p => p.life > 0);

  scoreEl.textContent = formatScore(score);
  speedEl.textContent = `SPEED ${(speed / 260).toFixed(1)}x`;
  boostEl.style.width = `${boost}%`;
}

function collides(p, o) {
  if (o.type === "orb") {
    return Math.hypot(p.x - o.x, p.y - o.y) < p.radius + o.r;
  }
  const left = o.x;
  const right = o.x + o.w;
  const top = o.y;
  const bottom = o.y + o.h;
  const closestX = Math.max(left, Math.min(p.x, right));
  const closestY = Math.max(top, Math.min(p.y, bottom));
  return Math.hypot(p.x - closestX, p.y - closestY) < p.radius;
}

function burst(x, y) {
  for (let i = 0; i < 30; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = 60 + Math.random() * 220;
    particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life: 0.4 + Math.random() * 0.5 });
  }
}

function draw() {
  ctx.fillStyle = "#050713";
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = "rgba(40, 115, 180, .18)";
  ctx.lineWidth = 1;
  const horizon = height * 0.18;
  const offset = (time * speed * 0.45) % 70;
  for (let y = horizon + offset; y < height; y += 70) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let x = width / 2 - 420; x < width / 2 + 420; x += 84) {
    ctx.beginPath();
    ctx.moveTo(width / 2 + (x - width / 2) * 0.18, horizon);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  ctx.restore();

  for (let i = player.trail.length - 1; i >= 0; i--) {
    const point = player.trail[i];
    const alpha = (1 - i / player.trail.length) * 0.45;
    ctx.beginPath();
    ctx.fillStyle = `rgba(25, 230, 255, ${alpha})`;
    ctx.arc(point.x, point.y + i * 1.2, Math.max(1, 7 - i * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.shadowBlur = 20;
  ctx.shadowColor = "#19e6ff";
  ctx.fillStyle = "#eaffff";
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - 13);
  ctx.lineTo(player.x - 10, player.y + 9);
  ctx.lineTo(player.x, player.y + 5);
  ctx.lineTo(player.x + 10, player.y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  for (const o of obstacles) {
    ctx.save();
    ctx.shadowBlur = 16;
    ctx.shadowColor = "#ff2bb3";
    ctx.strokeStyle = "#ff62c8";
    ctx.fillStyle = "rgba(255, 43, 179, .12)";
    ctx.lineWidth = 2;
    if (o.type === "orb") {
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(o.x - o.r * 0.5, o.y);
      ctx.lineTo(o.x + o.r * 0.5, o.y);
      ctx.moveTo(o.x, o.y - o.r * 0.5);
      ctx.lineTo(o.x, o.y + o.r * 0.5);
      ctx.stroke();
    } else {
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeRect(o.x, o.y, o.w, o.h);
    }
    ctx.restore();
  }

  for (const p of particles) {
    ctx.fillStyle = `rgba(25, 230, 255, ${Math.max(0, p.life * 1.5)})`;
    ctx.fillRect(p.x, p.y, 3, 3);
  }
}

function loop(now) {
  if (!running) {
    draw();
    return;
  }
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;
  update(dt);
  draw();
  if (running) requestAnimationFrame(loop);
}

window.addEventListener("keydown", event => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Shift"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  const startKey = event.code === "Enter"
    || event.code === "Digit1"
    || event.code === "Numpad1"
    || event.key === "Enter"
    || event.key === "1";
  if (startKey && !running) start();
});
window.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resize);

canvas.addEventListener("pointermove", event => {
  if (!running) return;
  const rect = canvas.getBoundingClientRect();
  player.x = event.clientX - rect.left;
  player.y = event.clientY - rect.top;
});

startButton.addEventListener("click", start);
resize();
draw();
