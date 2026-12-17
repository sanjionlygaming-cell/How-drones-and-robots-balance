// Reading progress bar
window.addEventListener('scroll', () => {
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const scrolled = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
  document.getElementById('progressBar').style.width = `${scrolled}%`;
});

// ==========================================
// 1. PID Stick / Cart-Pole Balance Simulator
// ==========================================
const balanceCanvas = document.getElementById('balanceCanvas');
const bCtx = balanceCanvas.getContext('2d');

const pSlider = document.getElementById('pSlider');
const iSlider = document.getElementById('iSlider');
const dSlider = document.getElementById('dSlider');
const pVal = document.getElementById('pVal');
const iVal = document.getElementById('iVal');
const dVal = document.getElementById('dVal');
const stickStatus = document.getElementById('stickStatus');

let angle = 0.02; // radians, 0 is upright
let angularVel = 0;
let integral = 0;
let cartX = balanceCanvas.width / 2;
let cartVel = 0;
let fallen = false;

const stickLength = 150;
const gravity = 0.0032;

function resetStick() {
  angle = 0.02;
  angularVel = 0;
  integral = 0;
  cartX = balanceCanvas.width / 2;
  cartVel = 0;
  fallen = false;
  stickStatus.textContent = 'Status: Chilling upright.';
}

document.getElementById('shoveLeftBtn').addEventListener('click', () => {
  if (fallen) resetStick();
  angularVel -= 0.045;
});

document.getElementById('shoveRightBtn').addEventListener('click', () => {
  if (fallen) resetStick();
  angularVel += 0.045;
});

document.getElementById('resetStickBtn').addEventListener('click', () => {
  pSlider.value = 1.8;
  iSlider.value = 0.05;
  dSlider.value = 0.9;
  pVal.textContent = '1.8';
  iVal.textContent = '0.05';
  dVal.textContent = '0.9';
  resetStick();
});

document.getElementById('presetDrunkBtn').addEventListener('click', () => {
  if (fallen) resetStick();
  pSlider.value = 3.2;
  iSlider.value = 0.0;
  dSlider.value = 0.0;
  pVal.textContent = '3.2';
  iVal.textContent = '0';
  dVal.textContent = '0';
  angularVel += 0.03;
});

[pSlider, iSlider, dSlider].forEach((slider) => {
  slider.addEventListener('input', () => {
    pVal.textContent = pSlider.value;
    iVal.textContent = iSlider.value;
    dVal.textContent = dSlider.value;
  });
});

function updateBalance() {
  try {
  if (!Number.isFinite(angle) || !Number.isFinite(angularVel) || !Number.isFinite(cartX) || !Number.isFinite(cartVel)) {
    resetStick();
  }

  const kp = parseFloat(pSlider.value);
  const ki = parseFloat(iSlider.value);
  const kd = parseFloat(dSlider.value);

  if (!fallen) {
    // PID output tries to push the cart under the falling stick
    integral += angle;
    integral = Math.max(-15, Math.min(15, integral));

    const control = kp * angle + ki * integral + kd * angularVel * 14;
    const cartAcc = control * 1.6;
    cartVel += cartAcc;
    cartVel *= 0.86; // friction
    cartX += cartVel;

    // Keep cart inside canvas bounds
    if (cartX < 70) {
      cartX = 70;
      cartVel = 0;
    } else if (cartX > balanceCanvas.width - 70) {
      cartX = balanceCanvas.width - 70;
      cartVel = 0;
    }

    // Physics of the stick: cart acceleration pushes the base, creating opposite torque
    const angularAcc = gravity * Math.sin(angle) - (cartAcc * 0.022) * Math.cos(angle);
    angularVel += angularAcc;
    angularVel *= 0.994;
    angle += angularVel;

    if (Math.abs(angle) > Math.PI / 2.2) {
      fallen = true;
      stickStatus.textContent = 'Status: Faceplanted! Hit Reset or tweak the sliders.';
    } else if (Math.abs(angle) < 0.04 && Math.abs(angularVel) < 0.008) {
      stickStatus.textContent = 'Status: Nailed it. Perfectly balanced.';
    } else {
      stickStatus.textContent = 'Status: Panicking and correcting...';
    }
  }

  // Draw
  bCtx.clearRect(0, 0, balanceCanvas.width, balanceCanvas.height);

  // Ground line
  const groundY = balanceCanvas.height - 45;
  bCtx.strokeStyle = '#e6e1d8';
  bCtx.lineWidth = 2;
  bCtx.beginPath();
  bCtx.moveTo(30, groundY + 18);
  bCtx.lineTo(balanceCanvas.width - 30, groundY + 18);
  bCtx.stroke();

  // Cart
  bCtx.fillStyle = '#1c1b19';
  bCtx.fillRect(cartX - 36, groundY - 10, 72, 24);

  // Wheels
  bCtx.fillStyle = '#e85d04';
  bCtx.beginPath();
  bCtx.arc(cartX - 20, groundY + 14, 7, 0, Math.PI * 2);
  bCtx.arc(cartX + 20, groundY + 14, 7, 0, Math.PI * 2);
  bCtx.fill();

  // Stick
  const tipX = cartX + Math.sin(angle) * stickLength;
  const tipY = groundY - 10 - Math.cos(angle) * stickLength;

  bCtx.strokeStyle = fallen ? '#dc2626' : '#e85d04';
  bCtx.lineWidth = 8;
  bCtx.lineCap = 'round';
  bCtx.beginPath();
  bCtx.moveTo(cartX, groundY - 10);
  bCtx.lineTo(tipX, tipY);
  bCtx.stroke();

  // Top weight
  bCtx.fillStyle = '#1c1b19';
  bCtx.beginPath();
  bCtx.arc(tipX, tipY, 10, 0, Math.PI * 2);
  bCtx.fill();
  } catch (err) {
    stickStatus.textContent = 'Error: ' + err.message;
  }

  requestAnimationFrame(updateBalance);
}

updateBalance();

// ==========================================
// 2. Drone Tilt Simulator
// ==========================================
const droneCanvas = document.getElementById('droneCanvas');
const dCtx = droneCanvas.getContext('2d');
const droneCaption = document.getElementById('droneCaption');
const modeButtons = document.querySelectorAll('.drone-mode-btn');

let droneMode = 'hover';
let droneAngle = 0;
let targetAngle = 0;
let leftThrust = 0.5;
let rightThrust = 0.5;
let propPhase = 0;
let windOffset = 0;

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    modeButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    droneMode = btn.dataset.mode;

    if (droneMode === 'hover') {
      targetAngle = 0;
      droneCaption.textContent = 'Hovering: Left and right motors are working equally hard.';
    } else if (droneMode === 'forward') {
      targetAngle = 0.28;
      droneCaption.textContent = 'Flying Right: Left motor spins faster to tilt the drone right.';
    } else if (droneMode === 'wind') {
      targetAngle = -0.22;
      droneCaption.textContent = 'Wind Gust! Right motor ramps up to push back against the wind.';
    }
  });
});

function drawDrone() {
  dCtx.clearRect(0, 0, droneCanvas.width, droneCanvas.height);

  // Smoothly interpolate angle
  droneAngle += (targetAngle - droneAngle) * 0.08;
  propPhase += 0.35;

  if (droneMode === 'hover') {
    leftThrust += (0.55 - leftThrust) * 0.1;
    rightThrust += (0.55 - rightThrust) * 0.1;
  } else if (droneMode === 'forward') {
    leftThrust += (0.85 - leftThrust) * 0.1;
    rightThrust += (0.35 - rightThrust) * 0.1;
  } else if (droneMode === 'wind') {
    leftThrust += (0.35 - leftThrust) * 0.1;
    rightThrust += (0.9 - rightThrust) * 0.1;
  }

  const centerX = droneCanvas.width / 2;
  const centerY = droneCanvas.height / 2 + Math.sin(propPhase * 0.15) * 4;

  // Draw wind lines if wind mode
  if (droneMode === 'wind') {
    windOffset = (windOffset + 6) % 120;
    dCtx.strokeStyle = '#93c5fd';
    dCtx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const y = 50 + i * 45;
      const x = 60 + ((windOffset + i * 35) % 180);
      dCtx.beginPath();
      dCtx.moveTo(x, y);
      dCtx.lineTo(x + 45, y);
      dCtx.stroke();
    }
  }

  dCtx.save();
  dCtx.translate(centerX, centerY);
  dCtx.rotate(droneAngle);

  // Drone arms
  dCtx.strokeStyle = '#1c1b19';
  dCtx.lineWidth = 8;
  dCtx.lineCap = 'round';
  dCtx.beginPath();
  dCtx.moveTo(-110, 0);
  dCtx.lineTo(110, 0);
  dCtx.stroke();

  // Center body
  dCtx.fillStyle = '#e85d04';
  dCtx.fillRect(-28, -14, 56, 28);

  // Left & Right Motors
  [-110, 110].forEach((mx, idx) => {
    const thrust = idx === 0 ? leftThrust : rightThrust;

    // Motor housing
    dCtx.fillStyle = '#1c1b19';
    dCtx.fillRect(mx - 8, -18, 16, 18);

    // Spinning propeller
    const propWidth = 42 + Math.sin(propPhase * (1 + thrust)) * 12;
    dCtx.strokeStyle = '#5c5852';
    dCtx.lineWidth = 4;
    dCtx.beginPath();
    dCtx.moveTo(mx - propWidth, -20);
    dCtx.lineTo(mx + propWidth, -20);
    dCtx.stroke();

    // Thrust arrow pointing down (air pushed down)
    const arrowLen = thrust * 55;
    dCtx.strokeStyle = '#2563eb';
    dCtx.lineWidth = 3;
    dCtx.beginPath();
    dCtx.moveTo(mx, 12);
    dCtx.lineTo(mx, 12 + arrowLen);
    dCtx.stroke();
  });

  dCtx.restore();

  // Labels for motor power
  dCtx.fillStyle = '#5c5852';
  dCtx.font = '13px "JetBrains Mono", monospace';
  dCtx.fillText(`Left Motor: ${Math.round(leftThrust * 100)}%`, 24, droneCanvas.height - 18);
  dCtx.fillText(`Right Motor: ${Math.round(rightThrust * 100)}%`, droneCanvas.width - 175, droneCanvas.height - 18);

  requestAnimationFrame(drawDrone);
}

drawDrone();
