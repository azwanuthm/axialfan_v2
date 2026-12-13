// Web Worker OpenCascade WASM (Replicad) — Eksport Pepejal .STEP Multi-Body Sedia SWFS (v3.2)
// Naik taraf v3.2: Lengkungan B-Spline NURBS C2 tunggal + loft({ ruled: false }) (sifar jalur bersegi), benaman pangkal dinamik lancar & hab pembalut penuh
import opencascade from 'replicad-opencascadejs/src/replicad_single.js';
import opencascadeWasm from 'replicad-opencascadejs/src/replicad_single.wasm?url';
import {
  setOC,
  draw,
  Plane,
  makeCylinder,
  makeCompound,
  makeBSplineApproximation,
  makeLine,
  assembleWire,
  loft
} from 'replicad';
import {
  c4Surfaces,
  transformSectionPoint,
  getChord,
  getHubDepthMm,
  getRootEmbedMm,
  getStatorSection3D,
  lerp,
  clamp
} from './fanMath.js';

let ocLoaded = false;

async function initCAD() {
  if (ocLoaded) return;
  const OC = await opencascade({
    locateFile: () => opencascadeWasm
  });
  setOC(OC);
  ocLoaded = true;
}

function toArr3(pt) {
  if (Array.isArray(pt)) return [pt[0], pt[1], pt[2]];
  return [pt.x, pt.y, pt.z];
}

// Sandaran 2D selamat sekiranya OpenCascade gagal membina B-Spline pada geometri ekstrem
function drawSmoothCurveFallback(pen, pts, prevPt = null, nextPt = null) {
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = i === 0 ? (prevPt || pts[0]) : pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = i + 2 >= pts.length ? (nextPt || pts[pts.length - 1]) : pts[i + 2];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    pen.cubicBezierCurveTo(p2, c1, c2);
  }
}

// Bina dawai (Wire) aerofoil 3D tunggal: SATU lengkungan B-Spline C2 (TE bawah -> LE -> TE atas) + 1 garisan TE
function buildAirfoilWire3D(upper3D, lower3D) {
  const lowerRev = lower3D.slice().reverse(); // TE_bawah -> ... -> LE
  const combined = [...lowerRev, ...upper3D.slice(1)]; // ... -> TE_atas (tiada titik pendua pada LE)
  const pts3D = combined.map((q) => [q.x, q.y, q.z]);

  const foilEdge = makeBSplineApproximation(pts3D, {
    tolerance: 0.02,
    degMin: 3,
    degMax: 6
  });

  const pStart = toArr3(foilEdge.startPoint);
  const pEnd = toArr3(foilEdge.endPoint);
  const teEdge = makeLine(pEnd, pStart);
  return assembleWire([foilEdge, teEdge]);
}

function buildAirfoilSketchFallback(upper3D, lower3D, yPos) {
  const upper2D = upper3D.map((q) => [q.x, -q.z]);
  const lower2D = lower3D.slice().reverse().map((q) => [q.x, -q.z]);
  const lePrev = lower2D[lower2D.length - 2];
  const leNext = upper2D[1];

  const pen = draw(upper2D[0]);
  drawSmoothCurveFallback(pen, upper2D, lePrev, null);
  pen.lineTo(lower2D[0]);
  drawSmoothCurveFallback(pen, lower2D, null, leNext);
  const drawing = pen.close();

  const plane = new Plane([0, yPos, 0], [1, 0, 0], [0, 1, 0]);
  return drawing.sketchOnPlane(plane);
}

// Loft licin (ruled: false) menggunakan B-Spline tunggal dengan sandaran automatik
function loftAirfoilSections(sections) {
  try {
    const wires = sections.map(({ upper3D, lower3D }) => buildAirfoilWire3D(upper3D, lower3D));
    return loft(wires, { ruled: false });
  } catch {
    const sketches = sections.map(({ upper3D, lower3D, yPos }) =>
      buildAirfoilSketchFallback(upper3D, lower3D, yPos)
    );
    return sketches[0].loftWith(sketches.slice(1), { ruled: false });
  }
}

function buildBladeSolid(p, embedRoot = false) {
  const rTip = p.hubRadius + p.span;
  const sStart = embedRoot ? -getRootEmbedMm(p) / Math.max(10, p.span) : 0;

  let sEnd = 1;
  if (p.tipTrim) {
    const cTip = getChord(1, p);
    const halfC = Math.min(rTip * 0.88, cTip * 0.62 + Math.abs(p.sweep) * 0.15);
    const sagitta = rTip - Math.sqrt(Math.max(4, rTip * rTip - halfC * halfC));
    const extFrac = Math.max(0.06, (sagitta + 6.0) / Math.max(20, p.span));
    sEnd = 1 + Math.min(0.45, extFrac);
  }

  // 12 stesen monotonik lancar dari dalam hab (s < 0) hingga melepasi hujung bilah (s > 1) — tiada pendua s=0!
  const nStations = 12;
  const sections = [];

  for (let j = 0; j < nStations; j++) {
    const s = lerp(sStart, sEnd, j / (nStations - 1));
    const sc = clamp(s, 0, 1);
    const thick = lerp(p.rootThick, p.tipThick, sc);
    const camber = lerp(p.rootCamber, p.tipCamber, sc);
    const chord = getChord(sc, p);
    const { upper, lower } = c4Surfaces(camber, thick, chord, p.teMin, 22);

    const upper3D = upper.map((pt) => transformSectionPoint(pt, s, p));
    const lower3D = lower.map((pt) => transformSectionPoint(pt, s, p));
    const yPos = p.hubRadius + s * p.span;

    sections.push({ upper3D, lower3D, yPos });
  }

  let blade = loftAirfoilSections(sections);

  if (p.tipTrim) {
    const maxChord = Math.max(getChord(0.5, p), getChord(1, p));
    const trimDepth = Math.max(520, (maxChord + Math.abs(p.axialLean)) * 4.5);
    const trimCyl = makeCylinder(rTip, trimDepth, [0, 0, -trimDepth / 2], [0, 0, 1]);
    blade = blade.intersect(trimCyl);
  }
  return blade;
}

function buildEllipsoidSpinner(radius, length, zBase) {
  const k = 0.55228;
  const profile = draw([0, 0])
    .lineTo([radius, 0])
    .cubicBezierCurveTo([0, length], [radius, length * k], [radius * k, length])
    .close();
  return profile.sketchOnPlane('XZ').revolve([0, 0, 1]).translate([0, 0, zBase]);
}

function buildRotorSolid(p) {
  const hubDepth = getHubDepthMm(p);

  self.postMessage({ type: 'progress', message: 'Membina bilah C4 (B-Spline NURBS C2 & Benaman Dinamik)...' });
  const masterBlade = buildBladeSolid(p, true);

  self.postMessage({ type: 'progress', message: 'Membina hab rotor & spinner...' });
  let rotor = makeCylinder(p.hubRadius, hubDepth, [0, 0, -hubDepth / 2], [0, 0, 1]);

  if (p.spinnerRatio > 0.05) {
    const spinner = buildEllipsoidSpinner(p.hubRadius, p.hubRadius * p.spinnerRatio, hubDepth / 2);
    rotor = rotor.fuse(spinner);
  }

  for (let i = 0; i < p.blades; i++) {
    self.postMessage({ type: 'progress', message: `Mencantum bilah ${i + 1} / ${p.blades}...` });
    const rotated = masterBlade.clone().rotate((360 * i) / p.blades, [0, 0, 0], [0, 0, 1]);
    rotor = rotor.fuse(rotated);
  }

  if (p.shaftBore > 0 && p.shaftBore < p.hubRadius * 1.5) {
    self.postMessage({ type: 'progress', message: 'Menebuk lubang aci (Shaft Bore)...' });
    const boreDepth = hubDepth * 0.85;
    const bore = makeCylinder(p.shaftBore / 2, boreDepth + 6, [0, 0, -hubDepth / 2 - 6], [0, 0, 1]);
    rotor = rotor.cut(bore);
  }
  return rotor;
}

function buildStatorVaneSolid(p, zCenter, wallThick) {
  const rInner = p.hubRadius * 0.85;
  const rOuter = p.hubRadius + p.span + p.tipClearance + wallThick * 0.55;
  const stations = [0, 0.25, 0.5, 0.75, 1];
  const sections = [];

  for (const s of stations) {
    const yPos = lerp(rInner, rOuter, s);
    const sec = getStatorSection3D(s, p, zCenter, 18, rInner, rOuter);
    sections.push({ upper3D: sec.upper, lower3D: sec.lower, yPos });
  }
  return loftAirfoilSections(sections);
}

function buildDuctAndStatorSolid(p) {
  const hubDepth = getHubDepthMm(p);
  const rInner = p.hubRadius + p.span + p.tipClearance;
  const wallThick = Math.max(5, Math.round(rInner * 0.032));
  const rOuter = rInner + wallThick;
  const flangeR = rOuter + Math.max(18, wallThick * 3.5);
  const flangeT = Math.max(6, wallThick);

  const zFront = hubDepth / 2 + p.hubRadius * p.spinnerRatio + 30;
  const statorZCenter = -hubDepth / 2 - p.axialGap - p.statorChord * 0.5;
  const zBack =
    p.statorMode === 'none'
      ? -hubDepth / 2 - 45
      : statorZCenter - p.statorChord * 0.5 - 35;
  const ductLen = zFront - zBack;

  self.postMessage({ type: 'progress', message: 'Membina selongsong (duct) & bebibir...' });
  const outerCyl = makeCylinder(rOuter, ductLen, [0, 0, zBack], [0, 0, 1]);
  const fFront = makeCylinder(flangeR, flangeT, [0, 0, zFront - flangeT], [0, 0, 1]);
  const fBack = makeCylinder(flangeR, flangeT, [0, 0, zBack], [0, 0, 1]);
  const innerCut = makeCylinder(rInner, ductLen + 10, [0, 0, zBack - 5], [0, 0, 1]);
  let casing = outerCyl.fuse(fFront).fuse(fBack).cut(innerCut);

  if (p.statorMode !== 'none') {
    self.postMessage({ type: 'progress', message: `Membina ${p.statorCount} bilah ${p.statorMode.toUpperCase()} B-Spline & pod motor...` });
    const podLen = p.statorChord + 20;
    const podZStart = statorZCenter - podLen / 2;
    let statorHub = makeCylinder(p.hubRadius * 0.96, podLen, [0, 0, podZStart], [0, 0, 1]);
    const masterVane = buildStatorVaneSolid(p, statorZCenter, wallThick);

    const trimCyl = makeCylinder(rInner + wallThick * 0.65, ductLen, [0, 0, zBack], [0, 0, 1]);
    const trimmedVane = masterVane.intersect(trimCyl);

    for (let i = 0; i < p.statorCount; i++) {
      const rotVane = trimmedVane.clone().rotate((360 * i) / p.statorCount, [0, 0, 0], [0, 0, 1]);
      statorHub = statorHub.fuse(rotVane);
    }
    casing = casing.fuse(statorHub);
  }

  return { casing, hubDepth, statorZCenter };
}

function buildMRFZone(p, hubDepth) {
  const rMRF = p.hubRadius + p.span + p.tipClearance * 0.5;
  const zTop = hubDepth / 2 + p.hubRadius * p.spinnerRatio + 10;
  const zBot = -hubDepth / 2 - Math.max(8, p.axialGap * 0.48);
  return makeCylinder(rMRF, zTop - zBot, [0, 0, zBot], [0, 0, 1]);
}

self.onmessage = async (e) => {
  const { mode, params } = e.data;
  try {
    self.postMessage({ type: 'progress', message: 'Memuatkan OpenCascade WASM...' });
    await initCAD();

    let shape;
    if (mode === 'blade') {
      self.postMessage({ type: 'progress', message: 'Membina pepejal satu bilah C4 (B-Spline)...' });
      shape = buildBladeSolid(params, false);
    } else if (mode === 'rotor') {
      shape = buildRotorSolid(params);
    } else if (mode === 'stator_duct') {
      const { casing } = buildDuctAndStatorSolid(params);
      shape = casing;
    } else {
      const rotor = buildRotorSolid(params);
      const { casing, hubDepth } = buildDuctAndStatorSolid(params);
      self.postMessage({ type: 'progress', message: 'Membina Jasad 3: Silinder Rotating Region (MRF)...' });
      const mrf = buildMRFZone(params, hubDepth);
      self.postMessage({ type: 'progress', message: 'Menggabungkan 3 jasad Multi-Body (.STEP)...' });
      shape = makeCompound([rotor, casing, mrf]);
    }

    self.postMessage({ type: 'progress', message: 'Mengeksport fail .STEP (unit mm)...' });
    const blob = shape.blobSTEP();
    const buffer = await blob.arrayBuffer();
    self.postMessage({ type: 'done', buffer }, [buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', message: err?.message || String(err) });
  }
};
