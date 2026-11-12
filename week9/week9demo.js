let video;
let handPose;
let hands = [];

let canvasW = 640;
let canvasH = 480;

// CAMERA RESOLUTION
let camW = 320;
let camH = 240;

// PIXEL SETTINGS
let scalar = 8;
let cols;
let rows;

// WAVE DATA
let offsets = [];

// HAND TRACKING
let pinch = false;
let pinchX = 0;
let pinchY = 0;
let fingerX = 0;
let fingerY = 0;
let handDetected = false;

// INTERACTION
let radius = 150;
let strength = 1.8;
let followSpeed = 0.3;
let returnSpeed = 0.08;

let showRadius = true;

// TRACE
let traces = [];
let traceDuration = 4400;
let lastPinch = false;
let traceId = 0;
let maxTracePoints = 120;

let smoothX = 0;
let smoothY = 0;
let smoothReady = false;

async function setup() {
  createCanvas(canvasW, canvasH);
  pixelDensity(1);
  frameRate(30);

  video = createCapture(VIDEO);
  video.size(camW, camH);
  video.hide();

  cols = floor(width / scalar);
  rows = floor(height / scalar);

  for (let y = 0; y < rows; y++) {
    offsets[y] = [];

    for (let x = 0; x < cols; x++) {
      offsets[y][x] = 0;
    }
  }

  handPose = await ml5.handPose({
    flipped: true
  });

  handPose.detectStart(video, gotHands);
}

function draw() {
  background(0);

  video.loadPixels();

  if (video.pixels.length === 0) return;

  detectPinch();

  noFill();
  stroke(255, 190);
  strokeWeight(1);

  for (let y = 0; y < rows; y++) {

    let py = y * scalar;

    beginShape();

    for (let x = 0; x < cols; x++) {

      let px = x * scalar;

      let sampleX = floor(
        (width - px - 1) * camW / width
      );

      let sampleY = floor(
        py * camH / height
      );

      sampleX = constrain(sampleX, 0, camW - 1);
      sampleY = constrain(sampleY, 0, camH - 1);

      let index =
        (sampleX + sampleY * camW) * 4;

      let r = video.pixels[index];
      let g = video.pixels[index + 1];
      let b = video.pixels[index + 2];

      let bright = (r + g + b) / 3;

      let waveHeight =
        (bright / 255) * 44 - 22;

      let target = 0;

      if (pinch) {

        let dx = px - pinchX;
        let dy = py + waveHeight - pinchY;

        let d = sqrt(dx * dx + dy * dy);

        if (d < radius) {

          let influence = 1 - d / radius;
          influence *= influence;

          target =
            (pinchY - (py + waveHeight))
            * influence * strength;
        }
      }

      // SMOOTH MOVEMENT
      offsets[y][x] +=
        (target - offsets[y][x]) *
        (pinch ? followSpeed : returnSpeed);

      let finalY =
        py + waveHeight + offsets[y][x];

      splineVertex(px, finalY);
    }

    endShape();
  }

  updateTraces();
  drawTraces();
  drawHandBall();
}

function updateTraces() {
  if (pinch) {

    if (!lastPinch) {
      traceId++;
      smoothX = pinchX;
      smoothY = pinchY;
      smoothReady = true;
    }

    if (!smoothReady) {
      smoothX = pinchX;
      smoothY = pinchY;
      smoothReady = true;
    }

    smoothX = lerp(smoothX, pinchX, 0.45);
    smoothY = lerp(smoothY, pinchY, 0.45);

    let last = traces[traces.length - 1];

    if (
      !last ||
      last.id !== traceId ||
      dist(last.x, last.y, smoothX, smoothY) > 5
    ) {
      traces.push({
        x: smoothX,
        y: smoothY,
        time: millis(),
        id: traceId
      });
    }

  } else {
    smoothReady = false;
  }

  lastPinch = pinch;

  let now = millis();

  while (
    traces.length > 0 &&
    now - traces[0].time > traceDuration
  ) {
    traces.shift();
  }

  while (traces.length > maxTracePoints) {
    traces.shift();
  }
}

function drawTraces() {
  let now = millis();

  noFill();
  strokeCap(ROUND);

  let weights = [14, 6, 1.5];
  let alphas = [18, 55, 220];

  for (let layer = 0; layer < 3; layer++) {

    strokeWeight(weights[layer]);

    for (let i = 1; i < traces.length; i++) {

      let a = traces[i - 1];
      let b = traces[i];

      if (a.id !== b.id) continue;

      let life = constrain(
        1 - (now - a.time) / traceDuration,
        0, 1
      );

      stroke(255, alphas[layer] * life);

      line(a.x, a.y, b.x, b.y);
    }
  }
}

function detectPinch() {
  pinch = false;
  handDetected = false;

  if (hands.length === 0) return;

  let hand = hands[0];

  let thumb = hand.keypoints[4];
  let index = hand.keypoints[8];

  fingerX = index.x * width / camW;
  fingerY = index.y * height / camH;

  let thumbX = thumb.x * width / camW;
  let thumbY = thumb.y * height / camH;

  handDetected = true;

  let dx = thumbX - fingerX;
  let dy = thumbY - fingerY;

  let distance = sqrt(dx * dx + dy * dy);

  if (distance < 25) {
    pinch = true;
    pinchX = fingerX;
    pinchY = fingerY;
  }
}


function drawHandBall() {
  if (!handDetected) return;

  noStroke();
  fill(255);

  if (pinch) {
    circle(fingerX, fingerY, 22);

    if (showRadius) {
      noFill();
      stroke(255, 90);
      strokeWeight(1);
      circle(fingerX, fingerY, radius * 2);
    }
  } else {
    circle(fingerX, fingerY, 10);
  }
}

function gotHands(results) {
  hands = results;
}

function keyPressed() {
  if (key === 'r' || key === 'R') {
    showRadius = !showRadius;
  }
}
