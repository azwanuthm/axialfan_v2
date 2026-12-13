// Modul Geometri & Kinematik Teras (Single Source of Truth untuk Three.js, BEM & OpenCascade .STEP — v3.2)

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
  p.sefPreset = ['ideal', 'elbow_50', 'elbow_25', 'elbow_0', 'inlet_plenum', 'inlet_elbow'].includes(p.sefPreset)
    ? p.sefPreset
    : 'ideal';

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

// Transformasi 3D dengan ekstrapolasi C1 lancar apabila s < 0 (dalam hab) dan s > 1 (sambungan tip trim)
export function transformSectionPoint(pt, s, p) {
  let chord;
  let twistDeg;
  let sweepOffset;
  let leanOffset;

  if (s < 0) {
    const ds = 0.05;
    const c0 = getChord(0, p);
    const c1 = getChord(ds, p);
    chord = clamp(c0 + s * ((c1 - c0) / ds), c0 * 0.78, c0 * 1.25);

    const t0 = getBladeTwistDeg(0, p);
    const t1 = getBladeTwistDeg(ds, p);
    twistDeg = clamp(t0 + s * ((t1 - t0) / ds), 8, 74);

    const sw0 = getSweepData(0, p).offset;
    const sw1 = getSweepData(ds, p).offset;
    sweepOffset = sw0 + s * ((sw1 - sw0) / ds);

    leanOffset = 0;
  } else if (s > 1) {
    const ds = 0.05;
    const c1 = getChord(1, p);
    const c0 = getChord(1 - ds, p);
    chord = clamp(c1 + (s - 1) * ((c1 - c0) / ds), c1 * 0.75, c1 * 1.35);

    const t1 = getBladeTwistDeg(1, p);
    const t0 = getBladeTwistDeg(1 - ds, p);
    twistDeg = clamp(t1 + (s - 1) * ((t1 - t0) / ds), 6, 74);

    const sw1 = getSweepData(1, p).offset;
    const sw0 = getSweepData(1 - ds, p).offset;
    sweepOffset = sw1 + (s - 1) * ((sw1 - sw0) / ds);

    leanOffset = p.axialLean * (1 + 1.5 * (s - 1));
  } else {
    chord = getChord(s, p);
    twistDeg = getBladeTwistDeg(s, p);
    sweepOffset = getSweepData(s, p).offset;
    leanOffset = p.axialLean * Math.pow(s, 1.5);
  }

  const pitchAxis = 0.45;
  const x = (pt.x - pitchAxis) * chord;
  const z = pt.y * chord;
  const a = -(twistDeg * Math.PI) / 180;

  const xr = x * Math.cos(a) - z * Math.sin(a) + sweepOffset;
  const zr = x * Math.sin(a) + z * Math.cos(a) + leanOffset;
  const y = p.hubRadius + s * p.span;

  return { x: xr, y, z: zr, chord };
}

// Kira kedalaman benaman pangkal dinamik (mm) supaya hujung LE & TE sentiasa tertanam penuh ke dalam silinder hab
export function getRootEmbedMm(p) {
  const chord = getChord(0, p);
  const { upper, lower } = c4Surfaces(p.rootCamber, p.rootThick, chord, p.teMin, 16);
  let maxAbsX = 0;

  for (const pt of upper) {
    const q = transformSectionPoint(pt, 0, p);
    if (Math.abs(q.x) > maxAbsX) maxAbsX = Math.abs(q.x);
  }
  for (const pt of lower) {
    const q = transformSectionPoint(pt, 0, p);
    if (Math.abs(q.x) > maxAbsX) maxAbsX = Math.abs(q.x);
  }

  const rHub = p.hubRadius;
  const safeX = Math.min(rHub * 0.92, maxAbsX);
  const sagitta = rHub - Math.sqrt(Math.max(1, rHub * rHub - safeX * safeX));
  // Elakkan pangkal bilah menembusi dinding lubang aci (shaft bore)
  const maxSafeEmbed = Math.max(10, rHub - (p.shaftBore * 0.5 + 4.5));
  return clamp(sagitta + 10, 12, Math.min(rHub * 0.52, maxSafeEmbed));
}

// Imbas julat paksi [zMin, zMax] sebenar pangkal bilah supaya hab sentiasa membalut keseluruhan pangkal
export function getHubEnvelope(p) {
  const embed = getRootEmbedMm(p);
  const sEmbed = -embed / Math.max(10, p.span);
  let zMin = Infinity;
  let zMax = -Infinity;

  for (const sVal of [sEmbed, 0]) {
    const chord = getChord(0, p);
    const { upper, lower } = c4Surfaces(p.rootCamber, p.rootThick, chord, p.teMin, 16);
    for (const pt of upper) {
      const q = transformSectionPoint(pt, sVal, p);
      if (q.z < zMin) zMin = q.z;
      if (q.z > zMax) zMax = q.z;
    }
    for (const pt of lower) {
      const q = transformSectionPoint(pt, sVal, p);
      if (q.z < zMin) zMin = q.z;
      if (q.z > zMax) zMax = q.z;
    }
  }

  const margin = Math.max(8, p.rootChord * 0.14);
  const halfDepth = Math.max(
    20,
    Math.abs(zMin) + margin,
    Math.abs(zMax) + margin,
    p.rootChord * 0.52
  );
  return { hubDepth: halfDepth * 2, zMin, zMax, embed };
}

export function getHubDepthMm(p) {
  return getHubEnvelope(p).hubDepth;
}

export function getStatorSection3D(s, p, zCenter, nPts = 16, rStartOverride = null, rEndOverride = null) {
  const sc = clamp(s, 0, 1);
  const rInner = rStartOverride !== null ? rStartOverride : p.hubRadius;
  const rOuter = rEndOverride !== null ? rEndOverride : p.hubRadius + p.span + p.tipClearance;
  const y = lerp(rInner, rOuter, sc);
  const chord = p.statorChord;
  const isOGV = p.statorMode === 'ogv';
  const camberPct = isOGV ? lerp(11.0, 6.5, sc) : 0.0;
  const thickPct = isOGV ? 9.5 : 18.0;
  const teMin = Math.max(1.5, p.teMin);
  const { upper, lower } = c4Surfaces(camberPct, thickPct, chord, teMin, nPts);

  const staggerDeg = isOGV ? lerp(18, 9, sc) : 0;
  const ang = (staggerDeg * Math.PI) / 180;

  const mapPt = (pt) => {
    const axial = (0.5 - pt.x) * chord;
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
