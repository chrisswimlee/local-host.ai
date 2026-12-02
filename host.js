import * as THREE from "three";

const view = document.getElementById("view");
const bubble = document.getElementById("bubble");
const live = document.getElementById("live");
const playBtn = document.querySelector("[data-play]");
const flatPage = document.getElementById("content");

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch {
  document.documentElement.classList.remove("room-boot");
  throw new Error("webgl");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03120c);
scene.fog = new THREE.Fog(0x03120c, 16, 32);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
const FRAME_W = 5.35;
const FRAME_H = 3.15;
const FRAME_Z = -0.55;
const SILL = 0;
const wideCam = new THREE.Vector3(0, 1.74, 7.2);
const wideLook = new THREE.Vector3(0, 1.72, FRAME_Z);
const travelCam = wideCam;
const travelLook = wideLook;
const look = wideLook.clone();
const desiredCam = wideCam.clone();
const desiredLook = wideLook.clone();
camera.position.copy(wideCam);
camera.lookAt(wideLook);

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
view.appendChild(renderer.domElement);

const stands = {
  window: new THREE.Vector3(1.05, 0, 1.05),
  desk: new THREE.Vector3(1.15, 0, 1.15),
  stones: new THREE.Vector3(-0.2, 0, 1.2),
  stage: new THREE.Vector3(-1.15, 0, 1.05),
  door: new THREE.Vector3(0.35, 0, 0.95),
};

const placeViews = {
  window: { cam: wideCam, look: wideLook, face: 0 },
  desk: { cam: new THREE.Vector3(-0.45, 2.35, 7.0), look: new THREE.Vector3(0.1, 1.05, -0.3), face: 0 },
  stones: { cam: new THREE.Vector3(0, 2.62, 7.3), look: new THREE.Vector3(0, 0.95, -0.3), face: 0 },
  stage: { cam: new THREE.Vector3(0.45, 2.35, 7.0), look: new THREE.Vector3(-0.1, 1.05, -0.3), face: 0 },
  door: { cam: new THREE.Vector3(0, 2.28, 6.9), look: new THREE.Vector3(0, 1.05, -0.3), face: 0 },
};

const shots = [
  { id: "window", hold: 1.8, pictureHold: 4.4, jump: true, stand: stands.window, cam: wideCam, look: wideLook, announce: "It stays here. A line of software that stays on the computer.", face: 0 },
  { id: "desk", hold: 6.4, stand: stands.desk, cam: placeViews.desk.cam, look: placeViews.desk.look, line: "Nothing was sent.", demo: true, face: placeViews.desk.face },
  { id: "stones", hold: 4.6, stand: stands.stones, cam: placeViews.stones.cam, look: placeViews.stones.look, face: placeViews.stones.face },
  { id: "stage", hold: 4.8, stand: stands.stage, cam: placeViews.stage.cam, look: placeViews.stage.look, line: "Voice stays here.", face: placeViews.stage.face },
  { id: "door", hold: 4.0, stand: stands.door, cam: placeViews.door.cam, look: placeViews.door.look, line: "Memory stays here.", face: placeViews.door.face },
  { id: "window", hold: 1.6, stand: stands.window, cam: wideCam, look: wideLook, face: 0 },
];

const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const keys = new Set();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const head = new THREE.Vector3();

let mode = "wait";
let shotIndex = 0;
let activeChapter = "window";
let proved = false;
let quiet = false;
let phase = "move";
let holdUntil = 0;
let dwellUntil = 0;
let demoRan = false;
let goal = null;
let pendingPlace = null;
let focusedPlace = "window";
let walking = false;
let walkPhase = 0;
let started = false;
let userTookOver = false;
let blinkAt = 0;
let picture = reduce ? "mapped" : "ready";
let helloPhase = "in";
let opener = false;
const meetPoint = new THREE.Vector3(1.05, 0, 1.05);
const deck = 0.08;
const HOST_SCALE = 0.72;
const home = new THREE.Vector3(-1.22, deck, 0.98);
const enterFrom = new THREE.Vector3(-1.9, deck, 1.16);
for (const stand of Object.values(stands)) stand.y = deck;
meetPoint.y = deck;
let insideScreen = reduce;
let waveUp = false;
let waveAt = 0;
let leapT = 0;
const leapFrom = new THREE.Vector3();
const takeoff = new THREE.Vector3(0, 0, -0.15);

const redraws = [];

function textTexture(paint, w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    paint(canvas.getContext("2d"), w, h);
    tex.needsUpdate = true;
  };
  draw();
  redraws.push(draw);
  return { tex, draw };
}

const serif = "Instrument Serif, Times New Roman, serif";
const mono = "IBM Plex Mono, ui-monospace, monospace";
let beat = reduce ? "caption" : "line";

function fitText(ctx, text, x, y, maxWidth, style, size, family) {
  let px = size;
  ctx.font = `${style} ${px}px ${family}`;
  while (px > 12 && ctx.measureText(text).width > maxWidth) {
    px -= 2;
    ctx.font = `${style} ${px}px ${family}`;
  }
  ctx.fillText(text, x, y);
}

function drawScreenHeader(ctx, w, h, rightStatus) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#061911");
  grad.addColorStop(0.55, "#082016");
  grad.addColorStop(1, "#04110b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle screen glass frame
  ctx.strokeStyle = "rgba(94, 217, 160, 0.32)";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Ambient starlight inside the laptop wallpaper
  for (let i = 0; i < 65; i += 1) {
    const x = 40 + ((i * 151 + 31) % (w - 80));
    const y = 72 + ((i * 89) % Math.floor(h * 0.44));
    ctx.fillStyle = i % 3 ? "rgba(94,217,160,0.38)" : "rgba(232,195,106,0.52)";
    const sz = i % 5 === 0 ? 3 : 2;
    ctx.fillRect(x, y, sz, sz);
  }

  // macOS-style top status bar on display
  ctx.fillStyle = "rgba(3, 12, 9, 0.86)";
  ctx.fillRect(8, 8, w - 16, 50);
  ctx.strokeStyle = "rgba(232, 195, 106, 0.24)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8, 58);
  ctx.lineTo(w - 8, 58);
  ctx.stroke();

  ctx.fillStyle = "#5ed9a0";
  ctx.beginPath();
  ctx.arc(42, 33, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(244, 240, 220, 0.92)";
  ctx.font = `500 20px ${mono}`;
  ctx.fillText("127.0.0.1 · local-host", 62, 40);

  ctx.textAlign = "right";
  ctx.fillStyle = "#e8c36a";
  ctx.font = `400 19px ${mono}`;
  ctx.fillText(rightStatus, w - 40, 40);
}

const { tex: windowTex, draw: drawWindow } = textTexture((ctx, w, h) => {
  if (beat === "caption") {
    drawScreenHeader(ctx, w, h, "I'll caption this.");
    ctx.textAlign = "center";
    ctx.fillStyle = "#5ed9a0";
    ctx.font = `500 22px ${mono}`;
    ctx.fillText("CONNECTING CAPTIONS", w / 2, 168);

    ctx.fillStyle = "#5ed9a0";
    fitText(ctx, "오늘 회의는 세 시에 끝납니다.", w / 2, 400, w - 240, "400", 80, serif);

    ctx.fillStyle = "#e8c36a";
    fitText(ctx, "Today’s meeting ends at three.", w / 2, 500, w - 240, "italic 400", 52, serif);

    ctx.textAlign = "right";
    ctx.fillStyle = "#e8c36a";
    ctx.font = `italic 400 28px ${serif}`;
    ctx.fillText("Next. Memory stays here.", w - 64, h - 56);
    return;
  }

  drawScreenHeader(ctx, w, h, "Connecting Captions");
  ctx.textAlign = "center";
  ctx.fillStyle = "#5ed9a0";
  ctx.font = `500 22px ${mono}`;
  ctx.fillText("THE AIR GAP", w / 2, 210);

  ctx.fillStyle = "#f4f0dc";
  ctx.font = `400 108px ${serif}`;
  ctx.fillText("It stays here.", w / 2, 320);

  const rules = ["On your machine.", "Nothing leaves.", "Not priced per request."];
  ctx.fillStyle = "#e8c36a";
  ctx.font = `italic 400 42px ${serif}`;
  rules.forEach((rule, i) => ctx.fillText(rule, w / 2, 440 + i * 68));
}, 1536, 864);

function finishScreen(ctx, w, h) {
  if (picture !== "mapped") return;
  const cx = activeChapter === "desk" ? w * 0.84 : w * 0.5;
  paintHostOnScreen(ctx, cx, h - 48, waveUp, 0.36);
}

function paintHostOnScreen(ctx, cx, base, up, scale = 1) {
  ctx.save();
  ctx.translate(cx, base);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 118, 64, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e0be6c";
  ctx.beginPath();
  ctx.ellipse(-26, 104, 16, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(26, 104, 16, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f6f1e2";
  ctx.beginPath();
  ctx.ellipse(0, 28, 72, 88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e8c36a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, -68, 16, Math.PI * 0.15, Math.PI * 0.85, true);
  ctx.stroke();
  ctx.strokeStyle = "#f6f1e2";
  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-62, 18);
  ctx.lineTo(up ? -78 : -112, up ? -86 : 8);
  ctx.moveTo(64, 22);
  ctx.lineTo(96, 68);
  ctx.stroke();
  ctx.fillStyle = "#071910";
  ctx.beginPath();
  ctx.roundRect(-52, -8, 104, 78, 10);
  ctx.fill();
  ctx.fillStyle = "#7df0b8";
  ctx.fillRect(-36, 8, 26, 20);
  ctx.fillRect(10, 8, 26, 20);
  ctx.fillStyle = "#f0c56a";
  ctx.fillRect(-36, 8, 8, 8);
  ctx.fillRect(10, 8, 8, 8);
  ctx.fillRect(-48, 36, 12, 8);
  ctx.fillRect(36, 36, 12, 8);
  ctx.strokeStyle = "#7df0b8";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 40, 16, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle = "#e8c36a";
  ctx.beginPath();
  ctx.arc(-14, 92, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5ed9a0";
  ctx.beginPath();
  ctx.arc(14, 92, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function standard(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.12, ...extra });
}

const studioMat = standard(0x03110b, { roughness: 0.9, metalness: 0.04 });
const shellMat = standard(0x233d31, { roughness: 0.34, metalness: 0.45 });
const trimMat = standard(0xe0be6c, {
  roughness: 0.28,
  metalness: 0.42,
  emissive: new THREE.Color(0xe8c36a),
  emissiveIntensity: 0.2,
});

// The laptop is the line. The screen shows the job. The host sits on the deck.
const studioFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), studioMat);
studioFloor.rotation.x = -Math.PI / 2;
studioFloor.position.y = 0;
studioFloor.receiveShadow = true;
scene.add(studioFloor);

const deckMat = standard(0x10261c, { roughness: 0.55, metalness: 0.22 });
const deckBody = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.16, 3.15), shellMat);
deckBody.position.set(0, 0.1, 0.35);
deckBody.castShadow = true;
deckBody.receiveShadow = true;
scene.add(deckBody);
const deckLip = new THREE.Mesh(new THREE.BoxGeometry(5.86, 0.05, 3.28), trimMat);
deckLip.position.set(0, 0.175, 0.35);
scene.add(deckLip);
const palm = new THREE.Mesh(new THREE.BoxGeometry(5.15, 0.02, 1.35), deckMat);
palm.position.set(0, 0.2, 0.95);
palm.receiveShadow = true;
scene.add(palm);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(5.1, 1.3),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0.22, 0.95);
floor.userData.place = "window";
scene.add(floor);

const lidPivot = new THREE.Vector3(0, 0.2, -1.05);
const lidRot = -0.34;
const lid = new THREE.Group();
lid.position.copy(lidPivot);
lid.rotation.x = lidRot;
scene.add(lid);

const bezelTrim = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W + 0.16, FRAME_H + 0.16, 0.07), trimMat);
bezelTrim.position.set(0, FRAME_H / 2, 0);
lid.add(bezelTrim);

const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W, FRAME_H, 0.05), shellMat);
windowFrame.position.set(0, FRAME_H / 2, 0.04);
windowFrame.userData.place = "window";
lid.add(windowFrame);

const windowPane = new THREE.Mesh(
  new THREE.PlaneGeometry(FRAME_W - 0.22, FRAME_H - 0.22),
  new THREE.MeshBasicMaterial({ map: windowTex })
);
windowPane.position.set(0, FRAME_H / 2, 0.075);
windowPane.userData.place = "window";
lid.add(windowPane);

const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, FRAME_W + 0.2, 16), trimMat);
hinge.rotation.z = Math.PI / 2;
hinge.position.copy(lidPivot);
scene.add(hinge);

function onLid(x, y, z) {
  const c = Math.cos(lidRot);
  const s = Math.sin(lidRot);
  const y2 = y * c - z * s;
  const z2 = y * s + z * c;
  return new THREE.Vector3(lidPivot.x + x, lidPivot.y + y2, lidPivot.z + z2);
}
const glass = onLid(0, FRAME_H / 2, 0.1);

// The local agent: a pocket device with a pet on the screen.
const cream = standard(0xf6f1e2, { roughness: 0.38, metalness: 0.05 });
const shellRim = standard(0xe4dcc4, { roughness: 0.46, metalness: 0.08 });
const host = new THREE.Group();
host.userData.isHost = true;
const torso = new THREE.Group();
host.add(torso);

const egg = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 18), cream);
egg.scale.set(1, 1.22, 0.78);
egg.position.set(0, 0.4, 0);
egg.castShadow = true;
const eggBack = new THREE.Mesh(new THREE.SphereGeometry(0.162, 20, 14), shellRim);
eggBack.scale.set(1, 1.2, 0.72);
eggBack.position.set(0, 0.4, -0.02);

const bezel = new THREE.Mesh(
  new THREE.BoxGeometry(0.2, 0.168, 0.028),
  new THREE.MeshBasicMaterial({ color: 0x07140f })
);
bezel.position.set(0, 0.43, 0.108);

const faceCanvas = document.createElement("canvas");
faceCanvas.width = 160;
faceCanvas.height = 128;
const faceCtx = faceCanvas.getContext("2d");
const faceTex = new THREE.CanvasTexture(faceCanvas);
faceTex.colorSpace = THREE.SRGBColorSpace;
faceTex.magFilter = THREE.NearestFilter;
faceTex.minFilter = THREE.NearestFilter;
const face = new THREE.Mesh(
  new THREE.PlaneGeometry(0.186, 0.15),
  new THREE.MeshBasicMaterial({ map: faceTex })
);
face.position.set(0, 0.43, 0.124);

const mint = "#7df0b8";
const goldPx = "#f0c56a";
const ink = "#071910";
function petPixel(x, y, color, n = 1, m = 1) {
  faceCtx.fillStyle = color;
  faceCtx.fillRect(x * 10, y * 8, 10 * n, 8 * m);
}
function paintPet(kind) {
  faceCtx.fillStyle = ink;
  faceCtx.fillRect(0, 0, 160, 128);
  const blink = kind === "blink";
  const happy = kind === "happy";
  if (blink) {
    petPixel(3, 6, mint, 3);
    petPixel(10, 6, mint, 3);
  } else if (happy) {
    petPixel(3, 6, mint, 3);
    petPixel(4, 5, mint, 2);
    petPixel(10, 6, mint, 3);
    petPixel(10, 5, mint, 2);
  } else {
    petPixel(3, 4, mint, 3, 3);
    petPixel(10, 4, mint, 3, 3);
    petPixel(3, 4, goldPx);
    petPixel(10, 4, goldPx);
  }
  petPixel(1, 8, goldPx, 2);
  petPixel(13, 8, goldPx, 2);
  if (happy) {
    petPixel(4, 9, mint);
    petPixel(5, 10, mint, 6);
    petPixel(11, 9, mint);
  } else if (!blink) {
    petPixel(5, 10, mint);
    petPixel(6, 11, mint, 4);
    petPixel(10, 10, mint);
  }
  faceTex.needsUpdate = true;
}
let petKind = "";
function setPet(kind) {
  if (kind === petKind) return;
  petKind = kind;
  paintPet(kind);
}
setPet("idle");

function deviceButton(x, color) {
  const button = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 12, 8),
    standard(color, { roughness: 0.35, metalness: 0.2, emissive: new THREE.Color(color), emissiveIntensity: 0.18 })
  );
  button.scale.set(1, 0.72, 0.7);
  button.position.set(x, 0.27, 0.1);
  return button;
}
const buttonA = deviceButton(-0.045, 0xe8c36a);
const buttonB = deviceButton(0.045, 0x5ed9a0);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.038, 0.01, 8, 18),
  trimMat
);
ring.position.set(0, 0.575, 0);

const legGeo = new THREE.CapsuleGeometry(0.03, 0.055, 4, 8);
const footGeo = new THREE.SphereGeometry(0.038, 10, 8);
const legs = [-0.07, 0.07].map((x) => {
  const pivot = new THREE.Group();
  pivot.position.set(x, 0.24, 0);
  const leg = new THREE.Mesh(legGeo, cream);
  leg.position.y = -0.055;
  leg.castShadow = true;
  const foot = new THREE.Mesh(footGeo, trimMat);
  foot.scale.set(1.15, 0.7, 1.25);
  foot.position.set(0, -0.1, 0.015);
  foot.castShadow = true;
  pivot.add(leg, foot);
  torso.add(pivot);
  return pivot;
});
const armGeo = new THREE.CapsuleGeometry(0.022, 0.04, 3, 6);
const arms = [-0.145, 0.145].map((x) => {
  const pivot = new THREE.Group();
  pivot.position.set(x, 0.36, 0.02);
  const arm = new THREE.Mesh(armGeo, cream);
  arm.position.y = -0.04;
  arm.castShadow = true;
  pivot.add(arm);
  torso.add(pivot);
  return pivot;
});

torso.add(eggBack, egg, bezel, face, buttonA, buttonB, ring);
scene.add(host);
host.position.copy(reduce ? home : enterFrom);
host.rotation.y = 0;
host.scale.setScalar(HOST_SCALE);

const hemi = new THREE.HemisphereLight(0xe0f0e6, 0x091812, 1.45);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xf4f0dc, 1.25);
keyLight.position.set(-2.5, 6.5, 5.5);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x5ed9a0, 0.65);
rimLight.position.set(3.5, 4.5, -4.5);
scene.add(rimLight);
const spot = new THREE.SpotLight(0xe8c36a, 8, 16, 0.55, 0.65, 1);
spot.position.set(glass.x - 0.4, glass.y + 1.4, glass.z + 2.8);
spot.target.position.set(glass.x, glass.y, glass.z);
spot.castShadow = true;
spot.shadow.mapSize.set(1024, 1024);
scene.add(spot, spot.target);

const clickables = [floor, windowPane, windowFrame, host];

function layoutCameras() {
  const aspect = Math.max(camera.aspect || 1, 0.55);
  const fov = THREE.MathUtils.degToRad(camera.fov || 40);
  const halfH = 2.65;
  const halfW = 3.5;
  const dist = Math.max(halfH / Math.tan(fov / 2), halfW / (Math.tan(fov / 2) * aspect));
  wideCam.set(glass.x, glass.y + 0.15, glass.z + dist);
  wideLook.set(glass.x, glass.y - 0.95, glass.z);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / Math.max(h, 1);
  camera.fov = h < 760 || w < 720 ? 50 : 40;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
  layoutCameras();
  if (mode === "wait") {
    camera.position.copy(wideCam);
    look.copy(wideLook);
    desiredCam.copy(wideCam);
    desiredLook.copy(wideLook);
  }
  renderer.setSize(w, h);
}
window.addEventListener("resize", resize);
resize();

function turnTo(angle, dt) {
  let delta = angle - host.rotation.y;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  host.rotation.y += delta * (reduce ? 1 : 1 - Math.exp(-8 * dt));
}

function faceToward(x, z, dt) {
  const dx = x - host.position.x;
  const dz = z - host.position.z;
  if (dx * dx + dz * dz < 1e-6) return;
  turnTo(Math.atan2(dx, dz), dt);
}

function moveToward(dt, target) {
  const dx = target.x - host.position.x;
  const dz = target.z - host.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.04) {
    host.position.x = target.x;
    host.position.z = target.z;
    walking = false;
    return true;
  }
  walking = true;
  const step = Math.min(1.35 * dt, dist);
  host.position.x += (dx / dist) * step;
  host.position.z += (dz / dist) * step;
  faceToward(target.x, target.z, dt);
  return false;
}

function approach(current, target, dt, speed) {
  if (reduce) {
    current.copy(target);
    return;
  }
  current.lerp(target, 1 - Math.exp(-speed * dt));
}

function hideBubble() {
  if (!bubble) return;
  bubble.hidden = true;
}

function showBubble(text) {
  if (!bubble) return;
  bubble.hidden = false;
  bubble.textContent = text;
  if (live) live.textContent = text;
}

function sayLine() {
  beat = "line";
  drawWindow();
  if (live) {
    live.textContent = "It stays here. On your machine. Nothing leaves. Not priced per request.";
  }
}

function sayCaption() {
  beat = "caption";
  drawWindow();
  if (live) live.textContent = "Voice stays here. Next. Memory stays here.";
}

function poseHome() {
  host.visible = true;
  host.scale.setScalar(HOST_SCALE);
  host.position.copy(home);
  host.position.y = deck;
  host.rotation.y = 0;
}

function playFilm() {
  if (reduce) {
    poseHome();
    sayCaption();
    hideBubble();
    mode = "still";
    playBtn?.setAttribute("aria-pressed", "false");
    return;
  }
  mode = "enter";
  host.visible = true;
  host.scale.setScalar(HOST_SCALE);
  host.position.copy(enterFrom);
  host.position.y = deck;
  sayLine();
  hideBubble();
  playBtn?.setAttribute("aria-pressed", "true");
}

function placeBubble() {
  if (!bubble || bubble.hidden) return;
  head.set(host.position.x, 0.95, host.position.z);
  head.project(camera);
  if (head.z > 1) {
    bubble.style.opacity = "0";
    return;
  }
  const rawX = (head.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-head.y * 0.5 + 0.5) * window.innerHeight;
  const x = Math.min(window.innerWidth - 180, Math.max(180, rawX));
  bubble.style.opacity = "1";
  bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -140%)`;
}

function poseBody(now) {
  if (walking && !reduce) {
    walkPhase += 0.14;
    const step = Math.sin(walkPhase);
    const hop = Math.abs(step);
    legs[0].rotation.x = step * 0.9;
    legs[1].rotation.x = -step * 0.9;
    arms[0].rotation.z = 0;
    arms[0].rotation.x = -step * 0.55;
    arms[1].rotation.z = 0;
    arms[1].rotation.x = step * 0.55;
    host.position.y = deck + hop * 0.07;
    torso.rotation.x = 0.16;
    torso.rotation.z = Math.sin(walkPhase * 0.5) * 0.1;
    setPet("happy");
    return;
  }
  walking = false;
  walkPhase = 0;
  if (mode === "speak" && !reduce) {
    const flap = Math.sin(now * 0.01);
    arms[0].rotation.z = 0.2;
    arms[0].rotation.x = 0.1;
    arms[1].rotation.z = -1.35;
    arms[1].rotation.x = flap * 0.35;
    host.position.y = deck + Math.sin(now * 0.004) * 0.012;
    torso.rotation.x = 0.04;
    torso.rotation.z = flap * 0.04;
    setPet("happy");
    return;
  }
  const blink = now > blinkAt && now - blinkAt < 140;
  legs[0].rotation.x = Math.sin(now * 0.0015) * 0.05;
  legs[1].rotation.x = -Math.sin(now * 0.0015) * 0.05;
  arms[0].rotation.z = 0;
  arms[0].rotation.x = Math.sin(now * 0.0014) * 0.08;
  arms[1].rotation.z = 0;
  arms[1].rotation.x = -Math.sin(now * 0.0014) * 0.08;
  host.position.y = deck + (reduce ? 0 : Math.sin(now * 0.0022) * 0.012);
  torso.rotation.x = Math.sin(now * 0.0018) * 0.03;
  torso.rotation.z = Math.sin(now * 0.0013) * 0.05;
  setPet(blink ? "blink" : "idle");
  if (now - blinkAt > 160) blinkAt = now + 2400 + Math.random() * 2200;
}

function frame(now) {
  const dt = Math.min(0.2, clock.getDelta());
  desiredCam.copy(wideCam);
  desiredLook.copy(wideLook);

  if (mode === "enter") {
    if (moveToward(dt, home)) {
      turnTo(0, dt);
      mode = "speak";
      holdUntil = now + 2400;
      showBubble("I'll caption this.");
    }
  } else if (mode === "speak") {
    turnTo(0, dt);
    if (now >= holdUntil) {
      hideBubble();
      sayLine();
      mode = "hold";
      holdUntil = now + 1400;
    }
  } else if (mode === "hold") {
    turnTo(0, dt);
    if (now >= holdUntil) {
      sayCaption();
      mode = "still";
      playBtn?.setAttribute("aria-pressed", "false");
    }
  } else {
    turnTo(0, dt);
  }

  approach(camera.position, desiredCam, dt, 2.4);
  approach(look, desiredLook, dt, 2.4);
  camera.lookAt(look);
  poseBody(now);
  placeBubble();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function onPointer(event) {
  const target = event.target;
  if (target instanceof Element && target.closest("a, button, .ad-top, .room-deck")) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(host, true);
  if (!hits.length) return;
  playFilm();
}

view.tabIndex = -1;
renderer.domElement.addEventListener("pointerdown", onPointer);
playBtn?.addEventListener("click", () => playFilm());
if (flatPage) flatPage.inert = true;

document.fonts.ready.then(() => {
  redraws.forEach((draw) => draw());
  if (reduce) {
    poseHome();
    sayCaption();
    mode = "still";
  } else {
    playFilm();
  }
});

document.body.classList.add("is-3d");
requestAnimationFrame(frame);
