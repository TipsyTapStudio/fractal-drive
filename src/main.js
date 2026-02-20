import { BeatClock } from './bpm.js';
import { FractalRenderer } from './renderer.js';

// ─── Init ────────────────────────────────────────────────────
const clock = new BeatClock(128);
const renderer = new FractalRenderer();
const bpmDisplay = document.getElementById('bpm-value');

// ─── Steer state (PRD B-3: 慣性付き蛇行) ───────────────────
let steer = 0;           // current steer value (-1 to 1)
const steerAccel = 3.0;  // acceleration per second while key held
const steerFriction = 4.0; // return-to-center rate
const steerKeys = { left: false, right: false };

// ─── Keyboard ────────────────────────────────────────────────
window.addEventListener('keydown', (e) => {
  switch (e.code) {
    // BPM adjust
    case 'ArrowUp':
      clock.nudgeBPM(1);
      updateHUD();
      break;
    case 'ArrowDown':
      clock.nudgeBPM(-1);
      updateHUD();
      break;

    // Tap tempo
    case 'Space':
      e.preventDefault();
      clock.tap();
      updateHUD();
      break;

    // Steer
    case 'ArrowLeft':
    case 'KeyA':
      steerKeys.left = true;
      break;
    case 'ArrowRight':
    case 'KeyD':
      steerKeys.right = true;
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      steerKeys.left = false;
      break;
    case 'ArrowRight':
    case 'KeyD':
      steerKeys.right = false;
      break;
  }
});

function updateHUD() {
  bpmDisplay.textContent = clock.bpm;
}

// ─── Animation loop ─────────────────────────────────────────
let prevTime = performance.now() / 1000;

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now() / 1000;
  const dt = Math.min(now - prevTime, 0.1); // cap delta to avoid jumps
  prevTime = now;

  // Update steer with inertia (PRD B-3)
  const steerInput = (steerKeys.right ? 1 : 0) - (steerKeys.left ? 1 : 0);
  if (steerInput !== 0) {
    steer += steerInput * steerAccel * dt;
  } else {
    // Friction: ease back to center
    steer *= Math.exp(-steerFriction * dt);
  }
  steer = Math.max(-1, Math.min(1, steer));

  // Get BPM envelope
  const envelope = clock.getEnvelope(now);

  // Render
  renderer.update(now, envelope, steer);
}

animate();
