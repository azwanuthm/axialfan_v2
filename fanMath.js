// Modul Geometri & Kinematik Teras (Single Source of Truth untuk Three.js, BEM & OpenCascade .STEP)

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

// Kuatkuasakan had geometri fizikal supaya model CAD tidak pernah rosak atau bertindih
export function enforceConstraints(raw) {
  const p = { ...raw };
  p.hubRadius = clamp(Number(p.hubRadius) || 105, 45, 220);
  p.span = clamp(Number(p.span) || 145, 65, 320);
  p.blades = Math.round(clamp(Number(p.blades) || 7, 3, 15));
  p.rootChord = clamp(Number(p.rootChord) || 68, 24, 150);
  p.taper = clamp(Number(p.taper) || 1.15, 0.55, 1.85);
  p.midBulge = clamp(Number(p.midBulge) || 0, -0.20, 0.55);
  p.sweep = clamp(Number(p.sweep) || 0, -65, 85);
  p.sweepMode = ['s-curve', 'c-curve', 'straight'].includes(p.sweepMode) ? p.sweepMode : 's-curve';
  p.axialLean = clamp(Number(p.axialLean) || 0, -35, 35);

  p.rootCamber = clamp(Number(p.rootCamber) || 8, 1, 14);
  p.tipCamber = clamp(Number(p.tipCamber) || 4.5, 0.5, 12);
  p.rootThick = clamp(Number(p.rootThick) || 12, 5, 20);
  p.tipThick = clamp(Number(p.tipThick) || 6, 3, 12);
  p.teMin = clamp(Number(p.teMin) || 1.5, 0.5, 4.0);

  p.spinnerRatio = clamp(Number(p.spinnerRatio) || 1.0, 0, 1.8);
  const maxBore = Math.max(10, Math.floor(p.hubRadius * 1.1));
  p.shaftBore = clamp(Number(p.shaftBore) || 28, 0, maxBore);
  p.tipTrim = Boolean(p.tipTrim);
  p.tipClearance = clamp(Number(p.tipClearance) || 2.0, 0.8, 12.0);

  p.autoTwist = Boolean(p.autoTwist);
  p.designRPM = clamp(Number(p.designRPM) || 1450, 400, 3600);
  p.designVz = clamp(Number(p.designVz) || 11.0, 2.0, 32.0);
  p.designAoA = clamp(Number(p.designAoA) || 4.5, 1.0, 10.0);
  p.rootTwist = clamp(Number(p.rootTwist) || 45, 12, 72);
  p.tipTwist = clamp(Number(p.tipTwist) || 20, 8, 55);

  p.testRPM = clamp(Number(p.testRPM) || 1450, 300, 3600);
  p.kSys = clamp(Number(p.kSys) || 80, 2.0, 600.0);

  p.statorMode = ['none', 'struts', 'ogv'].includes(p.statorMode) ? p.statorMode : 'ogv';
  p.statorCount = Math.round(clamp(Number(p.statorCount) || 9, 3, 15));
  p.statorChord = clamp(Number(p.statorChord) || 65, 20, 130);
  p.axialGap = clamp(Number(p.axialGap) || 45, 12, 140);
  p.material = ['al6061', 'al_adc12', 'pa66gf30', 'sla_resin'].includes(p.material) ? p.material : 'al6061';

  return p;
}

export function getChord(s, p) {
  const sc = clamp(s, 0, 1);
  const taperFactor = 1 + (p.taper - 1) * Math.pow(sc, 1.35);
  const bulgeFactor = (p.midBulge || 0) * Math.sin(Math.PI * sc);
  return Math.max(12, p.rootChord * (taperFactor + bulgeFactor));
}

// Offset sapuan (mm) & sudut sapuan 3D tempatan Lambda (rad)
// Tanda negatif pada offset X bermakna Forward Sweep (mengikut arah putaran CCW dari hadapan +Z)
export function getSweepData(s, p) {
  const sc = clamp(s, 0, 1);
  const span = Math.max(10, p.span);
  const sw = p.sweep;
  let offset = 0;
  let dsOffset = 0;

  if (p.sweepMode === 'c-curve') {
    offset = -sw * Math.pow(sc, 1.55);
    dsOffset = -sw * 1.55 * Math.pow(Math.max(1e-4, sc), 0.55);
  } else if (p.sweepMode === 's-curve') {
    offset = -sw * (2 * Math.pow(sc, 3) - sc);
    dsOffset = -sw * (6 * sc * sc - 1);
  }

  const dDr = -dsOffset / span;
  const lambdaRad = Math.atan(dDr);
  return { offset, lambdaRad, lambdaDeg: (lambdaRad * 180) / Math.PI };
}

// Geometri sudut bilah (Twist) — DIASINGKAN daripada testRPM supaya Hukum Afiniti sah!
export function getBladeTwistDeg(s, p) {
  const sc = clamp(s, 0, 1);
  if (!p.autoTwist) {
    return lerp(p.rootTwist, p.tipTwist, sc);
  }
  const rM = (p.hubRadius + sc * p.span) / 1000;
  const omegaDes = (2 * Math.PI * p.designRPM) / 60;
  const uDes = omegaDes * rM;
  const betaDes = (Math.atan2(p.designVz, Math.max(0.1, uDes)) * 180) / Math.PI;
  return clamp(betaDes + p.designAoA, 8, 72);
}

// Kedalaman hab rotor (mm) mengikut unjuran paksi bilah pangkal
export function getHubDepthMm(p) {
  const rootTwist = getBladeTwistDeg(0, p);
  const axialProj = p.rootChord * Math.sin((rootTwist * Math.PI) / 180);
  return Math.max(36, axialProj * 1.28 + 10, p.rootChord * 0.95);
}

// Koordinat 2D profil aerofoil C4 (Circular-Arc Camber + NACA Thickness + DFM TE Min)
export function c4Surfaces(camberPct, thicknessPct, chordMm, teMinMm, count = 24) {
  const h = camberPct / 100;
  const t = thicknessPct / 100;
  const teHalfNorm = chordMm > 0 ? teMinMm / (2 * chordMm) : 0;
  const upper = [];
  const lower = [];

  for (let i = 0; i <= count; i++) {
    const beta = (i * Math.PI) / count;
    const x = (1 - Math.cos(beta)) / 2;
    let yc = 0;
    let slope = 0;

    if (h > 0.0005) {
      const R = 1 / (8 * h) + h / 2;
      const yCenter = h - R;
      const underSqrt = Math.max(0, R * R - Math.pow(x - 0.5, 2));
      yc = Math.sqrt(underSqrt) + yCenter;
      slope = -(x - 0.5) / Math.sqrt(Math.max(1e-5, underSqrt));
    }

    const ytBase =
      5 *
      t *
      (0.2969 * Math.sqrt(x) -
        0.126 * x -
        0.3516 * x * x +
        0.2843 * x * x * x -
        0.1015 * x * x * x * x);

    const yt = ytBase + x * teHalfNorm;
    const th = Math.atan(slope);

    upper.push({ x: x - yt * Math.sin(th), y: yc + yt * Math.cos(th) });
    lower.push({ x: x + yt * Math.sin(th), y: yc - yt * Math.cos(th) });
  }
  return { upper, lower };
}

// Transformasi titik profil 2D -> 3D (xr, yPos, zr)
export function transformSectionPoint(pt, s, p) {
  const sc = clamp(s, 0, 1);
  const chord = getChord(sc, p);
  const twistDeg = getBladeTwistDeg(sc, p);
  const { offset: sweepOffset } = getSweepData(sc, p);
  const leanOffset = p.axialLean * Math.pow(sc, 1.5);

  const pitchAxis = 0.45;
  const x = (pt.x - pitchAxis) * chord;
  const z = pt.y * chord;
  const a = -(twistDeg * Math.PI) / 180;

  const xr = x * Math.cos(a) - z * Math.sin(a) + sweepOffset;
  const zr = x * Math.sin(a) + z * Math.cos(a) + leanOffset;
  const y = p.hubRadius + s * p.span;

  return { x: xr, y, z: zr, chord };
}

// Transformasi profil OGV / Topang Stator (di belakang rotor pada paksi -Z)
// Aliran masuk dari +Z -> -Z. Rotor berputar CCW (+Z memandang ke -Z), menghasilkan pusaran ke arah tangen +CCW.
// Bilah OGV menerima sudut masuk pusaran di pinggir hadapan (+z) dan meluruskan aliran keluar sejajar -Z.
export function getStatorSection3D(s, p, zCenter, nPts = 16) {
  const sc = clamp(s, 0, 1);
  const rInner = p.hubRadius;
  const rOuter = p.hubRadius + p.span + p.tipClearance;
  const y = lerp(rInner, rOuter, sc);
  const chord = p.statorChord;
  const isOGV = p.statorMode === 'ogv';
  const camberPct = isOGV ? lerp(11.0, 6.5, sc) : 0.0;
  const thickPct = isOGV ? 9.5 : 18.0;
  const teMin = Math.max(1.5, p.teMin);
  const { upper, lower } = c4Surfaces(camberPct, thickPct, chord, teMin, nPts);

  // OGV diletakkan pada paksi aliran (-Z): leading edge di +z, trailing edge di -z.
  // Camber melengkung menentang pusaran rotor untuk meluruskan aliran.
  const staggerDeg = isOGV ? lerp(18, 9, sc) : 0;
  const ang = (staggerDeg * Math.PI) / 180;

  const mapPt = (pt) => {
    const axial = (0.5 - pt.x) * chord; // +chord/2 di depan (LE), -chord/2 di belakang (TE)
    const tang = pt.y * chord;
    const x = tang * Math.cos(ang) - axial * Math.sin(ang);
    const z = axial * Math.cos(ang) + tang * Math.sin(ang) + zCenter;
    return { x, y, z };
  };

  return {
    upper: upper.map(mapPt),
    lower: lower.map(mapPt)
  };
}
