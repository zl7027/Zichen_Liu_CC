
// stars
let stars = [];
let backgroundStars = [];
let selectedStars = [];

// completed loops
let loops = [];
let currentLayer = 0;
let totalLayers = 3;
let noteDuration = 450;

// colors for each layer
let layerColors = [
  [224, 190, 120],
  [175, 195, 155],
  [160, 180, 215]
];

let layerNames = [
  "melody",
  "rhythm",
  "harmony"
];

// notes for each instrument
let layerNotes = [
  ["C4", "D4", "E4", "G4", "A4", "C5", "D5", "E5"],
  ["C1", "G1", "C2", "G2"],
  ["C2", "E2", "G2", "A2", "C3", "E3", "G3"]
];

// instruments
let melodySynth;
let drumSynth;
let bassSynth;
let reverb;

// camera and hand tracking
let video;
let handPose;
let hands = [];

let cameraEnabled = false;
let handDetected = false;

let fingerX = 0;
let fingerY = 0;
let cursorU = 0.5;
let cursorV = 0.5;

// pinch
let isPinching = false;
let pinchRatio = 0;
let pinchClose = 0.3;
let pinchOpen = 0.7;

let starDetectionRadius = 48;
let targetStar = null;
let lastStar = null;
let isDrawing = false;

// wait for release after completing a loop
let waitForRelease = false;

// camera screen
let monitorWidth = 240;
let monitorPadding = 45;

// buttons
let clearButton;
let cameraButton;

let handConnections = [
  [0,1], [1,2], [2,3], [3,4],
  [0,5], [5,6], [6,7], [7,8],
  [5,9], [9,10], [10,11], [11,12],
  [9,13], [13,14], [14,15], [15,16],
  [13,17], [17,18], [18,19], [19,20],
  [0,17]
];


function preload() {
  handPose = ml5.handPose({
    maxHands: 1,
    flipped: false
  });
}


function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("monospace");

  // instrument 1: melody
  reverb = new Tone.Reverb({
    decay: 3,
    wet: 0.35
  }).toDestination();

  melodySynth = new Tone.PolySynth(Tone.Synth, {
    oscillator: {
      type: "sine"
    },
    envelope: {
      attack: 0.02,
      decay: 0.2,
      sustain: 0.3,
      release: 1.2
    }
  }).connect(reverb);

  melodySynth.volume.value = -10;

  // instrument 2: drum
  drumSynth = new Tone.MembraneSynth({
    pitchDecay: 0.05,
    octaves: 4,
    envelope: {
      attack: 0.001,
      decay: 0.25,
      sustain: 0,
      release: 0.1
    }
  }).toDestination();

  drumSynth.volume.value = -12;

  // instrument 3: bass
  bassSynth = new Tone.Synth({
    oscillator: {
      type: "triangle"
    },
    envelope: {
      attack: 0.03,
      decay: 0.2,
      sustain: 0.3,
      release: 0.4
    }
  }).toDestination();

  bassSynth.volume.value = -11;

  // background stars
  for (let i = 0; i < 150; i++) {
    backgroundStars.push({
      u: random(),
      v: random(),
      size: random(0.5, 2),
      phase: random(TWO_PI)
    });
  }

  createStars();

  clearButton = createButton("Clear");
  clearButton.mousePressed(clearSky);

  cameraButton = createButton("Enable Camera");
  cameraButton.mousePressed(startCamera);

  styleButton(clearButton);
  styleButton(cameraButton);

  positionButtons();
}


function draw() {
  background(18, 19, 21);

  drawBackgroundStars();

  updateHandTracking();

  // play all completed loops
  updateLoops();

  // draw completed constellations
  drawCompletedLoops();

  // draw current constellation
  drawConnections();
  drawActiveConnection();
  drawStars();

  // moving lights
  drawLoopLights();

  if (handDetected) {
    drawHandCursor();
  }

  drawTitle();
  drawHandMonitor();
}


// create stars for the current layer

function createStars() {
  stars = [];

  // no fourth layer
  if (currentLayer >= totalLayers) {
    return;
  }

  let attempts = 0;

  while (stars.length < 18 && attempts < 1500) {
    attempts++;

    let u = random(0.1, 0.9);
    let v = random(0.19, 0.78);

    let x = u * width;
    let y = v * height;

    // avoid camera screen
    if (insideMonitor(x, y, monitorPadding)) {
      continue;
    }

    // avoid stars from completed loops
    if (nearOldStar(x, y)) {
      continue;
    }

    let notes = layerNotes[currentLayer];

    stars.push({
      u: u,
      v: v,
      x: x,
      y: y,
      size: random(5, 10),
      rotation: random(-0.3, 0.3),
      shape: random(0.7, 1.2),
      phase: random(TWO_PI),
      note: notes[stars.length % notes.length],
      layer: currentLayer,
      selected: false
    });
  }
}


// avoid overlapping old stars

function nearOldStar(x, y) {
  for (let loop of loops) {
    for (let s of loop.stars) {
      if (dist(x, y, s.x, s.y) < 45) {
        return true;
      }
    }
  }

  return false;
}


// background stars

function drawBackgroundStars() {
  noStroke();

  for (let s of backgroundStars) {
    let x = s.u * width;
    let y = s.v * height;

    if (insideMonitor(x, y, 5)) {
      continue;
    }

    let brightness = 100 +
      sin(frameCount * 0.02 + s.phase) * 45;

    fill(210, 205, 190, brightness);
    circle(x, y, s.size);
  }
}


// draw one hand-drawn star

function drawOneStar(s, completed) {
  let c = layerColors[s.layer];

  let pulse =
    sin(frameCount * 0.03 + s.phase) * 0.8;

  push();

  translate(s.x, s.y);
  rotate(s.rotation);

  let r = s.size + pulse;

  noStroke();

  if (s.selected || completed) {
    fill(c[0], c[1], c[2]);
  } else {
    fill(c[0], c[1], c[2], 155);
  }

  beginShape();

  vertex(0, -r * 1.5);
  vertex(r * 0.22, -r * 0.25);

  vertex(r * s.shape, 0);
  vertex(r * 0.25, r * 0.2);

  vertex(0, r * 1.2);
  vertex(-r * 0.2, r * 0.25);

  vertex(-r, 0);
  vertex(-r * 0.25, -r * 0.2);

  endShape(CLOSE);

  pop();
}


// draw current stars

function drawStars() {
  for (let s of stars) {
    drawOneStar(s, false);

    let c = layerColors[s.layer];

    let hovered = targetStar === s;

    let mouseHovered =
      dist(mouseX, mouseY, s.x, s.y) < 20;

    // mark the starting star
    if (s === selectedStars[0]) {
      noFill();
      stroke(c[0], c[1], c[2]);
      strokeWeight(1);

      circle(s.x, s.y, 30);

      noStroke();
      fill(c[0], c[1], c[2]);

      textSize(10);
      textAlign(CENTER);

      text("start", s.x, s.y + 25);
    }

    if (hovered || mouseHovered) {
      noFill();
      stroke(c[0], c[1], c[2]);
      strokeWeight(1);

      circle(s.x, s.y, 36);

      noStroke();
      fill(c[0], c[1], c[2]);

      textSize(12);
      textAlign(CENTER);

      text(s.note, s.x, s.y - 25);
    }
  }
}


// rough hand-drawn line

function roughLine(x1, y1, x2, y2) {
  noFill();

  beginShape();

  for (let i = 0; i <= 10; i++) {
    let t = i / 10;

    let x = lerp(x1, x2, t);
    let y = lerp(y1, y2, t);

    let offset = sin(i * 2.5) * sin(t * PI);

    vertex(x, y + offset);
  }

  endShape();
}


// draw the current unfinished constellation

function drawConnections() {
  if (currentLayer >= totalLayers) {
    return;
  }

  let c = layerColors[currentLayer];

  stroke(c[0], c[1], c[2]);
  strokeWeight(1);

  for (let i = 0; i < selectedStars.length - 1; i++) {
    let a = selectedStars[i];
    let b = selectedStars[i + 1];

    roughLine(a.x, a.y, b.x, b.y);
  }
}


function drawActiveConnection() {
  if (!isDrawing || !lastStar) {
    return;
  }

  let c = layerColors[currentLayer];

  stroke(c[0], c[1], c[2]);
  strokeWeight(1.5);

  roughLine(
    lastStar.x,
    lastStar.y,
    fingerX,
    fingerY
  );

  noStroke();
  fill(c[0], c[1], c[2]);

  circle(fingerX, fingerY, 5);
}


// draw all saved constellations

function drawCompletedLoops() {
  for (let loop of loops) {
    let c = layerColors[loop.layer];

    stroke(c[0], c[1], c[2]);
    strokeWeight(1);

    // draw the closed shape
    for (let i = 0; i < loop.stars.length; i++) {
      let a = loop.stars[i];

      let next = (i + 1) % loop.stars.length;
      let b = loop.stars[next];

      roughLine(a.x, a.y, b.x, b.y);
    }

    // keep connected stars visible
    for (let s of loop.stars) {
      drawOneStar(s, true);
    }
  }
}


// camera

function startCamera() {
  if (cameraEnabled || video) {
    return;
  }

  Tone.start();

  cameraButton.html("Starting...");

  video = createCapture({
    video: {
      width: 640,
      height: 480,
      facingMode: "user"
    },
    audio: false
  }, function() {
    cameraEnabled = true;

    handPose.detectStart(video, gotHands);

    cameraButton.html("Camera ON");
  });

  video.size(640, 480);
  video.hide();
}


function gotHands(results) {
  hands = results;
}


// hand tracking

function updateHandTracking() {
  if (!cameraEnabled || hands.length === 0) {
    handDetected = false;
    targetStar = null;
    isPinching = false;
    isDrawing = false;
    lastStar = null;
    return;
  }

  let points = hands[0].keypoints;

  if (!points || points.length < 21) {
    handDetected = false;
    targetStar = null;
    isPinching = false;
    isDrawing = false;
    lastStar = null;
    return;
  }

  let firstDetection = !handDetected;

  handDetected = true;

  let thumb = points[4];
  let index = points[8];

  let videoW = video.elt.videoWidth || 640;
  let videoH = video.elt.videoHeight || 480;

  let u = constrain(1 - index.x / videoW, 0, 1);
  let v = constrain(index.y / videoH, 0, 1);

  if (firstDetection) {
    cursorU = u;
    cursorV = v;
  }

  cursorU = lerp(cursorU, u, 0.55);
  cursorV = lerp(cursorV, v, 0.55);

  fingerX = cursorU * width;
  fingerY = cursorV * height;

  targetStar = findClosestStar(
    fingerX,
    fingerY,
    starDetectionRadius
  );

  let fingerDistance = dist(
    thumb.x,
    thumb.y,
    index.x,
    index.y
  );

  let palmWidth = dist(
    points[5].x,
    points[5].y,
    points[17].x,
    points[17].y
  );

  pinchRatio = fingerDistance / max(palmWidth, 1);

  if (!isPinching && pinchRatio < pinchClose) {
    isPinching = true;
  }

  if (isPinching && pinchRatio > pinchOpen) {
    isPinching = false;
  }

  // all three layers are complete
  if (currentLayer >= totalLayers) {
    return;
  }

  // release fingers before starting the next layer
  if (waitForRelease) {
    if (pinchRatio > pinchOpen) {
      waitForRelease = false;
    }

    return;
  }

  if (isPinching) {
    if (!isDrawing) {
      startDrawing();
    } else {
      continueDrawing();
    }
  } else {
    isDrawing = false;
    lastStar = null;
  }
}


// pinch and drag

function startDrawing() {
  if (!targetStar) {
    return;
  }

  if (selectedStars.length > 0) {
    let endStar =
      selectedStars[selectedStars.length - 1];

    if (targetStar !== endStar) {
      return;
    }
  }

  isDrawing = true;
  lastStar = targetStar;

  if (!targetStar.selected) {
    selectStar(targetStar);
  }
}


function continueDrawing() {
  if (!targetStar || !lastStar) {
    return;
  }

  if (targetStar === lastStar) {
    return;
  }

  // return to the first star
  if (
    selectedStars.length >= 3 &&
    targetStar === selectedStars[0]
  ) {
    closeLoop();
    return;
  }

  if (targetStar.selected) {
    return;
  }

  selectStar(targetStar);
  lastStar = targetStar;
}


function findClosestStar(x, y, radius) {
  let closest = null;
  let minDistance = radius;

  // only search stars from the current layer
  for (let s of stars) {
    let d = dist(x, y, s.x, s.y);

    if (d < minDistance) {
      closest = s;
      minDistance = d;
    }
  }

  return closest;
}


function selectStar(s) {
  if (s.selected) {
    return;
  }

  s.selected = true;
  selectedStars.push(s);

  playNote(s.note, s.layer);
}


// complete a loop and create the next layer

function closeLoop() {
  if (selectedStars.length < 3) {
    return;
  }

  if (currentLayer >= totalLayers) {
    return;
  }

  // save the completed constellation
  loops.push({
    stars: selectedStars.slice(),
    layer: currentLayer,
    currentNote: 0,
    lastNoteTime: millis()
  });

  // play its first note
  playNote(
    selectedStars[0].note,
    currentLayer
  );

  // remove unconnected stars
  stars = [];

  // reset drawing
  selectedStars = [];
  targetStar = null;
  lastStar = null;
  isDrawing = false;

  waitForRelease = true;

  // move to the next instrument
  currentLayer++;

  // only generate three layers
  if (currentLayer < totalLayers) {
    createStars();
  }
}


// play different instruments

function playNote(note, layer) {
  if (Tone.context.state !== "running") {
    return;
  }

  if (layer === 0) {
    melodySynth.triggerAttackRelease(
      note,
      "8n",
      Tone.now()
    );
  }

  if (layer === 1) {
    drumSynth.triggerAttackRelease(
      note,
      "16n",
      Tone.now()
    );
  }

  if (layer === 2) {
    bassSynth.triggerAttackRelease(
      note,
      "8n",
      Tone.now()
    );
  }
}


// play all completed loops at the same time

function updateLoops() {
  for (let loop of loops) {
    let elapsed = millis() - loop.lastNoteTime;

    if (elapsed >= noteDuration) {
      let steps = floor(elapsed / noteDuration);

      loop.lastNoteTime += steps * noteDuration;

      loop.currentNote =
        (loop.currentNote + steps) % loop.stars.length;

      let s = loop.stars[loop.currentNote];

      playNote(s.note, loop.layer);
    }
  }
}


// moving lights for each loop

function drawLoopLights() {
  for (let loop of loops) {
    let a = loop.stars[loop.currentNote];

    let next =
      (loop.currentNote + 1) % loop.stars.length;

    let b = loop.stars[next];

    let t = constrain(
      (millis() - loop.lastNoteTime) / noteDuration,
      0,
      1
    );

    let x = lerp(a.x, b.x, t);
    let y = lerp(a.y, b.y, t);

    let c = layerColors[loop.layer];

    noStroke();

    fill(c[0], c[1], c[2], 35);
    circle(x, y, 18);

    fill(c[0], c[1], c[2], 100);
    circle(x, y, 10);

    fill(255, 245, 215);
    circle(x, y, 5);
  }
}


// hand cursor

function drawHandCursor() {
  noFill();
  strokeWeight(1);

  if (isPinching && currentLayer < totalLayers) {
    let c = layerColors[currentLayer];

    stroke(c[0], c[1], c[2]);
    circle(fingerX, fingerY, 18);
  } else {
    stroke(220, 220, 210);
    circle(fingerX, fingerY, 28);
  }

  line(
    fingerX - 4, fingerY,
    fingerX + 4, fingerY
  );

  line(
    fingerX, fingerY - 4,
    fingerX, fingerY + 4
  );
}


// camera screen position

function getMonitorBounds() {
  let w = min(monitorWidth, width * 0.28);

  let previewW = w - 20;
  let previewH = previewW * 0.75;

  let h = previewH + 125;

  let x = max(12, width - w - 20);
  let y = max(135, height - h - 85);

  return {
    x: x,
    y: y,
    w: w,
    h: h,
    px: x + 10,
    py: y + 32,
    pw: previewW,
    ph: previewH
  };
}


function insideMonitor(x, y, padding) {
  let m = getMonitorBounds();

  return (
    x > m.x - padding &&
    x < m.x + m.w + padding &&
    y > m.y - padding &&
    y < m.y + m.h + padding
  );
}


// small camera screen

function drawHandMonitor() {
  let m = getMonitorBounds();

  fill(18, 19, 21);
  stroke(120, 118, 110);
  strokeWeight(1);

  rect(m.x, m.y, m.w, m.h);

  noStroke();
  fill(200, 198, 185);

  textAlign(LEFT);
  textSize(11);

  text(
    "viewfinder / 01",
    m.x + 10,
    m.y + 20
  );

  fill(35, 36, 38);
  rect(m.px, m.py, m.pw, m.ph);

  if (
    cameraEnabled &&
    video &&
    video.elt.readyState >= 2
  ) {
    push();

    translate(m.px + m.pw, m.py);
    scale(-1, 1);

    image(video, 0, 0, m.pw, m.ph);

    pop();
  } else {
    fill(180);
    textAlign(CENTER);

    text(
      "camera off",
      m.px + m.pw / 2,
      m.py + m.ph / 2
    );
  }

  noStroke();
  fill(0, 70);
  rect(m.px, m.py, m.pw, m.ph);

  drawMonitorStars(m);

  if (handDetected) {
    drawHandSkeleton(m);
  }

  noFill();
  stroke(120);
  rect(m.px, m.py, m.pw, m.ph);

  let status = "camera off";

  if (cameraEnabled) {
    status = "show your hand";
  }

  if (handDetected) {
    status = "hand detected";
  }

  if (isPinching) {
    status = "pinching";
  }

  if (isDrawing) {
    status = "drawing";
  }

  if (waitForRelease && currentLayer < totalLayers) {
    status = "release fingers";
  }

  if (currentLayer >= totalLayers) {
    status = "all loops playing";
  }

  noStroke();
  textAlign(LEFT);
  textSize(10);

  fill(224, 190, 120);

  text(
    "status: " + status,
    m.x + 10,
    m.py + m.ph + 19
  );

  fill(180, 178, 165);

  text(
    "pinch: " +
    (handDetected ? pinchRatio.toFixed(2) : "--"),
    m.x + 10,
    m.py + m.ph + 39
  );

  text(
    "connected: " + selectedStars.length,
    m.x + 10,
    m.py + m.ph + 59
  );

  text(
    "loops: " + loops.length + " / 3",
    m.x + 10,
    m.py + m.ph + 79
  );
}


// draw a small star inside the camera screen

function drawSmallStar(s, m) {
  let c = layerColors[s.layer];

  let x = m.px + s.u * m.pw;
  let y = m.py + s.v * m.ph;

  stroke(c[0], c[1], c[2]);
  strokeWeight(1);

  line(x - 3, y, x + 3, y);
  line(x, y - 4, x, y + 4);

  if (
    s === targetStar ||
    s === selectedStars[0]
  ) {
    noFill();
    circle(x, y, 14);
  }
}


// all constellations inside camera screen

function drawMonitorStars(m) {
  // completed loops
  for (let loop of loops) {
    let c = layerColors[loop.layer];

    stroke(c[0], c[1], c[2]);
    strokeWeight(1);

    for (let i = 0; i < loop.stars.length; i++) {
      let a = loop.stars[i];

      let next = (i + 1) % loop.stars.length;
      let b = loop.stars[next];

      line(
        m.px + a.u * m.pw,
        m.py + a.v * m.ph,
        m.px + b.u * m.pw,
        m.py + b.v * m.ph
      );
    }

    for (let s of loop.stars) {
      drawSmallStar(s, m);
    }
  }

  // current unfinished constellation
  if (currentLayer < totalLayers) {
    let c = layerColors[currentLayer];

    stroke(c[0], c[1], c[2]);
    strokeWeight(1);

    for (let i = 0; i < selectedStars.length - 1; i++) {
      let a = selectedStars[i];
      let b = selectedStars[i + 1];

      line(
        m.px + a.u * m.pw,
        m.py + a.v * m.ph,
        m.px + b.u * m.pw,
        m.py + b.v * m.ph
      );
    }

    // active line
    if (isDrawing && lastStar) {
      stroke(c[0], c[1], c[2]);
      strokeWeight(1.5);

      line(
        m.px + lastStar.u * m.pw,
        m.py + lastStar.v * m.ph,
        m.px + cursorU * m.pw,
        m.py + cursorV * m.ph
      );
    }

    for (let s of stars) {
      drawSmallStar(s, m);
    }
  }

  // finger position
  if (handDetected) {
    noFill();

    if (isPinching) {
      stroke(224, 190, 120);
    } else {
      stroke(230);
    }

    circle(
      m.px + cursorU * m.pw,
      m.py + cursorV * m.ph,
      12
    );
  }
}


// hand skeleton

function drawHandSkeleton(m) {
  let points = hands[0].keypoints;

  let videoW = video.elt.videoWidth || 640;
  let videoH = video.elt.videoHeight || 480;

  stroke(175, 195, 165, 210);
  strokeWeight(1);

  for (let connection of handConnections) {
    let a = points[connection[0]];
    let b = points[connection[1]];

    let ax = m.px + (1 - a.x / videoW) * m.pw;
    let ay = m.py + a.y / videoH * m.ph;

    let bx = m.px + (1 - b.x / videoW) * m.pw;
    let by = m.py + b.y / videoH * m.ph;

    line(ax, ay, bx, by);
  }

  noStroke();
  fill(200, 215, 190);

  for (let p of points) {
    let x = m.px + (1 - p.x / videoW) * m.pw;
    let y = m.py + p.y / videoH * m.ph;

    circle(x, y, 3);
  }

  if (isPinching) {
    let thumb = points[4];
    let index = points[8];

    stroke(224, 190, 120);
    strokeWeight(2);

    line(
      m.px + (1 - thumb.x / videoW) * m.pw,
      m.py + thumb.y / videoH * m.ph,
      m.px + (1 - index.x / videoW) * m.pw,
      m.py + index.y / videoH * m.ph
    );
  }
}


// mouse interaction

async function mousePressed(event) {
  if (currentLayer >= totalLayers) {
    return;
  }

  if (event && event.target.tagName === "BUTTON") {
    return;
  }

  if (insideMonitor(mouseX, mouseY, 0)) {
    return;
  }

  let s = findClosestStar(mouseX, mouseY, 25);

  if (!s) {
    return;
  }

  await Tone.start();

  if (!stars.includes(s)) {
    return;
  }

  if (
    selectedStars.length >= 3 &&
    s === selectedStars[0]
  ) {
    closeLoop();
  } else if (!s.selected) {
    selectStar(s);
  }
}


// title and instructions

function drawTitle() {
  noStroke();
  textAlign(LEFT);

  fill(225, 222, 208);
  textSize(25);

  text("celestial symphony", 25, 40);

  fill(155, 153, 145);
  textSize(12);

  text(
    "Pinch and drag to connect stars. Return to the first star to close the loop.",
    26, 63
  );

  text(
    "Complete three constellations to create your own symphony.",
    26, 82
  );

  if (currentLayer < totalLayers) {
    let c = layerColors[currentLayer];

    fill(c[0], c[1], c[2]);

    text(
      "layer 0" + (currentLayer + 1) +
      " / " + layerNames[currentLayer],
      26, 105
    );

    if (waitForRelease) {
      text(
        "release your fingers to begin the next layer",
        26, 124
      );
    } else if (selectedStars.length >= 3) {
      text(
        "return to the first star to close the loop",
        26, 124
      );
    }
  } else {
    fill(225, 222, 208);

    text(
      "composition complete / all three loops playing",
      26, 105
    );

    text(
      "click Clear to create another symphony",
      26, 124
    );
  }

  // layer progress
  let x = 26;
  let y = height - 90;

  for (let i = 0; i < totalLayers; i++) {
    let c = layerColors[i];

    noFill();
    stroke(c[0], c[1], c[2]);

    if (i < loops.length) {
      fill(c[0], c[1], c[2]);
    }

    rect(x, y - 8, 8, 8);

    noStroke();
    fill(c[0], c[1], c[2]);

    textSize(11);
    text(layerNames[i], x + 15, y);

    x += 110;
  }
}


// buttons

function styleButton(button) {
  button.style("background", "#121315");
  button.style("color", "#e1ded0");
  button.style("border", "1px solid #77776e");
  button.style("border-radius", "0px");
  button.style("font-family", "monospace");
  button.style("font-size", "12px");
  button.style("padding", "10px 15px");
  button.style("cursor", "pointer");
}


function positionButtons() {
  clearButton.position(25, height - 55);
  cameraButton.position(115, height - 55);
}


// clear everything

function clearSky() {
  melodySynth.releaseAll();
  drumSynth.triggerRelease();
  bassSynth.triggerRelease();

  loops = [];
  stars = [];
  selectedStars = [];

  currentLayer = 0;

  targetStar = null;
  lastStar = null;

  isDrawing = false;
  waitForRelease = isPinching;

  createStars();
}


function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  clearSky();
  positionButtons();
}
