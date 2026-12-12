// Enjin Fizik Aero-Mekanikal Kipas Paksi Industri HVAC (v3.1)
// BEM 3D 9-Stesen + OGV + AMCA 201 System Effect Factor (SEF) + Hukum Afiniti + SFP + Akustik RSI + Struktur Emparan

import {
  clamp,
  lerp,
  gcd,
  enforceConstraints,
  getChord,
  getSweepData,
  getBladeTwistDeg,
  getHubDepthMm
} from './fanMath.js';
import { MATERIALS, SEF_PRESETS } from './presets.js';

export const CONSTANTS = {
  RHO_AIR: 1.184,   // kg/m^3 pada 25-30°C
  MU_AIR: 1.85e-5,  // Pa·s
  CP_AIR: 1007.0,   // J/(kg·K)
  C_SOUND: 343.0    // m/s
};

export function evaluateFanAtQ(Q, p, rpm) {
  const { RHO_AIR, MU_AIR } = CONSTANTS;
  const sef = SEF_PRESETS[p.sefPreset] || SEF_PRESETS.ideal;
  const rHub = p.hubRadius / 1000;
  const rTip = (p.hubRadius + p.span) / 1000;
  const spanM = rTip - rHub;
  const areaAnn = Math.PI * (rTip * rTip - rHub * rHub);
  const areaDuct = Math.PI * rTip * rTip;
  const Vz = areaAnn > 0 ? Q / areaAnn : 0;
  const Vout = areaDuct > 0 ? Q / areaDuct : 0;
  const omega = (2 * Math.PI * rpm) / 60;
  const uTip = omega * rTip;

  const nSt = 9;
  const dr = spanM / nSt;
  let tBlade = 0;
  let torqueBlade = 0;
  let stallWeightSum = 0;
  let swirlFluxSum = 0;
  let areaSum = 0;
  const stations = [];

  for (let i = 0; i < nSt; i++) {
    const s = (i + 0.5) / nSt;
    const rM = rHub + s * spanM;
    const rMm = rM * 1000;
    const U = omega * rM;

    const chordMm = getChord(s, p);
    const chordM = chordMm / 1000;
    const camberPct = lerp(p.rootCamber, p.tipCamber, s);
    const thickPct = lerp(p.rootThick, p.tipThick, s);
    const { lambdaRad, lambdaDeg } = getSweepData(s, p);
    const twistDeg = getBladeTwistDeg(s, p);

    const solidity = (p.blades * chordM) / (2 * Math.PI * rM);
    // 3D Sweep stall shift (diredam sedikit di pangkal s < 0.2 yang berhalaju rendah bagi s-curve)
    const rootSoft = s < 0.2 ? 0.45 : 1.0;
    const rawShift = lambdaDeg < 0 ? (lambdaDeg / 10.0) * rootSoft : lambdaDeg / 10.0;
    const stallShift = clamp(rawShift, -2.5, 3.0);
    // Gangguan herotan masuk AMCA 201 SEF boleh menurunkan margin stall
    const aoaStall = 11.5 + 0.22 * Math.min(10, camberPct) + stallShift - sef.stallPen;

    const etaCasc =
      solidity > 0.85
        ? 1 / (1 + 0.95 * Math.pow(solidity - 0.85, 1.55))
        : 1 / (1 + 0.16 * solidity);

    let aPrime = 0;
    let Um = U;
    let W = Math.hypot(Math.max(0.05, U), Math.max(0.05, Vz));
    let betaRad = Math.atan2(Math.max(0, Vz), Math.max(0.05, U));
    let betaDeg = (betaRad * 180) / Math.PI;
    let aoaDeg = twistDeg - betaDeg;
    let Re = 100000;
    let clEff = 0;
    let cdEff = 0.02;
    let stallFrac = 0;

    for (let it = 0; it < 3; it++) {
      Um = U * (1 - aPrime);
      W = Math.hypot(Math.max(0.05, Um), Math.max(0.05, Vz));
      betaRad = Math.atan2(Math.max(0, Vz), Math.max(0.05, Um));
      betaDeg = (betaRad * 180) / Math.PI;
      aoaDeg = twistDeg - betaDeg;

      Re = (RHO_AIR * W * chordM) / MU_AIR;
      const zeroLiftAoA = -0.95 * camberPct;
      const alphaEffRad = ((aoaDeg - zeroLiftAoA) * Math.PI) / 180;
      const clLinear = 2 * Math.PI * Math.sin(alphaEffRad);

      stallFrac = 0;
      let clRaw = clLinear;
      if (aoaDeg > aoaStall) {
        const over = aoaDeg - aoaStall;
        stallFrac = 1 - Math.exp(-over / 5.5);
        const clPost = 0.82 * Math.sin(2 * (clamp(aoaDeg, 0, 85) * Math.PI) / 180);
        clRaw = lerp(clLinear, clPost, stallFrac);
      } else if (aoaDeg < -10.0) {
        const over = -10.0 - aoaDeg;
        stallFrac = 1 - Math.exp(-over / 5.5);
        clRaw = lerp(clLinear, -0.75, stallFrac);
      }

      if (camberPct > 9.5) {
        clRaw *= Math.max(0.80, 1 - 0.028 * (camberPct - 9.5));
      }

      clEff = clamp(clRaw * Math.cos(lambdaRad) * etaCasc, -1.0, 1.50);

      const cd0 =
        0.011 +
        160 / Math.max(15000, Re) +
        0.00065 * thickPct +
        0.12 * (p.teMin / Math.max(5, chordMm)) +
        0.004 * Math.max(0, camberPct - 9.5);
      const cdInd = 0.014 * clEff * clEff;
      const cdBlock = 0.05 * Math.pow(Math.max(0, solidity - 0.85), 1.6);
      const cdCross = 0.002 * Math.pow(Math.max(0, Math.abs(lambdaDeg) - 28), 1.3);
      const cdStall =
        0.95 *
        Math.pow(stallFrac, 1.35) *
        Math.pow(Math.sin((clamp(Math.abs(aoaDeg), 0, 85) * Math.PI) / 180), 1.5);
      cdEff = clamp(cd0 + cdInd + cdBlock + cdCross + cdStall, 0.014, 1.50);

      if (Vz > 0.25 && U > 0.5) {
        const ct = clEff * Math.sin(betaRad) + cdEff * Math.cos(betaRad);
        const aNew = clamp((solidity * W * ct) / ((4 * Vz * U) / Math.max(0.5, W)), 0, 0.30);
        aPrime = 0.5 * aPrime + 0.5 * aNew;
      } else {
        aPrime = 0.08;
      }
    }

    const qDyn = 0.5 * RHO_AIR * W * W;
    const dL = qDyn * chordM * clEff * dr;
    const dD = qDyn * chordM * cdEff * dr;

    const dT = dL * Math.cos(betaRad) - dD * Math.sin(betaRad);
    const dFt = dL * Math.sin(betaRad) + dD * Math.cos(betaRad);

    tBlade += dT;
    torqueBlade += dFt * rM;
    stallWeightSum += stallFrac * (rM / rTip);

    const vTheta2Loc = 2 * aPrime * U;
    const dA = 2 * Math.PI * rM * dr;
    swirlFluxSum += 0.5 * RHO_AIR * vTheta2Loc * vTheta2Loc * dA;
    areaSum += dA;

    const betaInDeg = (Math.atan2(Math.max(0, Vz), Math.max(0.05, U)) * 180) / Math.PI;
    stations.push({
      s,
      rMm,
      U,
      Um,
      Vz,
      W,
      betaDeg: betaInDeg,
      betaMeanDeg: betaDeg,
      twistDeg,
      aoaDeg,
      aoaStall,
      stallFrac,
      chordMm,
      lamDeg: lambdaDeg,
      solidity,
      Re,
      cl: clEff,
      cd: cdEff,
      vTheta2: vTheta2Loc
    });
  }

  const relGap = p.tipClearance / Math.max(50, 2 * rTip * 1000);
  const tipEff = clamp(1 - 14.0 * relGap - (p.tipTrim ? 0 : 0.05), 0.70, 0.975);

  const spinnerLossCoeff = 0.09 * Math.exp(-2.0 * p.spinnerRatio);
  const dpInletLoss = spinnerLossCoeff * 0.5 * RHO_AIR * Vz * Vz;
  const dpAnnulusLoss = 0.05 * 0.5 * RHO_AIR * Vz * Vz;

  const qSwirl = swirlFluxSum / Math.max(1e-6, areaSum);
  const tBem = tBlade * p.blades * tipEff;
  const dpRotorS = (areaAnn > 0 ? tBem / areaAnn : 0) * 0.94 - dpAnnulusLoss;

  // Pemulihan pam emparan pada zon stall/shutoff (Gaussian sigma_G = 0.25 -> sifar double-hump)
  const phi = Vz / Math.max(0.5, uTip);
  const avgStall = stallWeightSum / nSt;
  const gaussLow = Math.exp(-Math.pow(phi / 0.25, 2));
  const rRatio = rHub / rTip;
  const midSol = stations[4].solidity;
  const stallGate = clamp(avgStall * 1.4, 0, 1);
  const psiCf = (0.75 + 0.55 * Math.min(1.3, midSol)) * (1 - 0.30 * rRatio * rRatio);
  const shutoffBoost = 0.44 * Math.exp(-Math.pow(phi / 0.12, 2));
  const dpCentrifugal = (psiCf * gaussLow * stallGate + shutoffBoost) * 0.5 * RHO_AIR * uTip * uTip;

  const torqueRotor = Math.max(0, torqueBlade * p.blades);
  const torqueSecondary = torqueRotor * (0.04 + 0.45 * (1 - tipEff));
  const etaCfDynamic = clamp(0.42 + 0.12 * Math.min(1.1, midSol), 0.42, 0.56);
  const pCfShaft =
    dpCentrifugal > 0.5
      ? (dpCentrifugal * Math.max(Q, 0.04 * areaAnn * Math.max(1, uTip * 0.12))) / etaCfDynamic
      : 0;
  const torqueCf = pCfShaft / Math.max(1, omega);
  const torqueWindage = 0.012 * RHO_AIR * omega * omega * Math.pow(rTip, 5) * 0.05;
  const torqueTotal = torqueRotor + torqueSecondary + torqueCf + torqueWindage;
  const pShaftW = torqueTotal * omega;

  const rMid = 0.5 * (rHub + rTip);
  const vTheta2Avg = Math.sqrt(Math.max(0, (2 * qSwirl) / RHO_AIR));
  let dpOgvRec = 0;
  let dpStatorLoss = 0;

  if (p.statorMode === 'ogv') {
    const stSol = (p.statorCount * (p.statorChord / 1000)) / (2 * Math.PI * rMid);
    const solEff = clamp(1 - 0.35 * Math.pow(stSol - 0.95, 2), 0.55, 1.0);
    const gapFactor = clamp(0.86 + 0.14 * Math.min(1, p.axialGap / Math.max(15, p.rootChord)), 0.84, 1.0);
    dpOgvRec = 0.80 * solEff * gapFactor * qSwirl;
    dpStatorLoss = 0.04 * stSol * 0.5 * RHO_AIR * (Vz * Vz + 0.30 * vTheta2Avg * vTheta2Avg);
  } else if (p.statorMode === 'struts') {
    const stSol = (p.statorCount * (p.statorChord / 1000)) / (2 * Math.PI * rMid);
    dpStatorLoss = 0.10 * stSol * 0.5 * RHO_AIR * (Vz * Vz + vTheta2Avg * vTheta2Avg) + 0.18 * qSwirl;
  } else {
    dpStatorLoss = 0.10 * qSwirl;
  }

  const leanRatio = Math.abs(p.axialLean) / Math.max(20, p.span);
  const dpLeanPen = 0.05 * Math.max(0, leanRatio - 0.15) * 0.5 * RHO_AIR * uTip * uTip;

  const dpDynamic = 0.5 * RHO_AIR * Vout * Vout;
  const dpTotal = dpRotorS + dpCentrifugal + dpOgvRec - dpInletLoss - dpStatorLoss - dpLeanPen;
  const dpStatic = dpTotal - dpDynamic;

  const etaS = clamp((Q * Math.max(0, dpStatic)) / Math.max(1e-3, pShaftW), 0, 0.90);
  const etaT = clamp((Q * Math.max(0, dpTotal)) / Math.max(1e-3, pShaftW), 0, 0.92);

  return {
    Q,
    Qcmh: Q * 3600,
    Qcfm: Q * 2118.88,
    Vz,
    Vout,
    phi,
    uTip,
    omega,
    areaAnn,
    areaDuct,
    dpStatic,
    dpTotal,
    dpDynamic,
    dpRotorS,
    dpCentrifugal,
    dpOgvRec,
    dpStatorLoss,
    dpInletLoss,
    dpLeanPen,
    vTheta2: vTheta2Avg,
    qSwirl,
    thrustN: Math.max(0, dpTotal * areaAnn),
    torqueNm: torqueTotal,
    pShaftW,
    etaS,
    etaT,
    avgStall,
    stations,
    tipEff
  };
}

export function getSfpClass(sfpW) {
  if (sfpW <= 500) return { label: 'SFP 1 (Sangat Jimat)', level: 'ok' };
  if (sfpW <= 750) return { label: 'SFP 2 (Cekap MS 1525)', level: 'ok' };
  if (sfpW <= 1250) return { label: 'SFP 3 (Sederhana)', level: 'warn' };
  return { label: 'SFP 4+ (Boros Tenaga)', level: 'error' };
}

export function solveFanSystem(rawParams, includeSensitivity = false) {
  const p = enforceConstraints(rawParams);
  const { RHO_AIR, C_SOUND } = CONSTANTS;
  const sef = SEF_PRESETS[p.sefPreset] || SEF_PRESETS.ideal;

  const rHub = p.hubRadius / 1000;
  const rTip = (p.hubRadius + p.span) / 1000;
  const diamMm = (p.hubRadius + p.span) * 2;
  const diamM = diamMm / 1000;
  const areaAnn = Math.PI * (rTip * rTip - rHub * rHub);
  const areaDuct = Math.PI * rTip * rTip;
  const omega = (2 * Math.PI * p.testRPM) / 60;
  const uTip = omega * rTip;

  // AMCA 201 System Effect Factor (SEF):
  // dP_SEF = C_SEF * (0.5 * rho * (Q / A_duct)^2) = dK_SEF * Q^2
  const dKSef = (sef.cSef * RHO_AIR) / (2 * areaDuct * areaDuct);
  const kSysEff = p.kSys + dKSef;

  // 1. Cari aliran bebas Q_free (dpStatic = 0) melalui bisection 28 lelaran
  let qHi = areaAnn * Math.max(1.5, uTip * 0.95);
  for (let i = 0; i < 10; i++) {
    if (evaluateFanAtQ(qHi, p, p.testRPM).dpStatic <= 0) break;
    qHi *= 1.35;
  }
  let lo = 0;
  let hi = qHi;
  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (lo + hi);
    if (evaluateFanAtQ(mid, p, p.testRPM).dpStatic > 0) lo = mid;
    else hi = mid;
  }
  const qFree = lo;

  // 2. Jana lengkung P-Q (33 titik)
  const curvePQ = [];
  const nPts = 32;
  for (let i = 0; i <= nPts; i++) {
    const q = (qFree * i) / nPts;
    const ev = evaluateFanAtQ(q, p, p.testRPM);
    curvePQ.push({
      Q: ev.Q,
      Qcmh: ev.Qcmh,
      dpStatic: ev.dpStatic,
      dpTotal: ev.dpTotal,
      dpSysIdeal: p.kSys * ev.Q * ev.Q,
      dpSysEff: kSysEff * ev.Q * ev.Q,
      etaS: ev.etaS,
      etaT: ev.etaT,
      pShaftW: ev.pShaftW,
      avgStall: ev.avgStall
    });
  }

  const shutoffPa = curvePQ[0].dpStatic;
  const maxCurvePa = Math.max(...curvePQ.map((c) => c.dpStatic));
  const humpPct = Math.max(0, ((maxCurvePa - shutoffPa) / Math.max(1, shutoffPa)) * 100);

  // 3. Cari Titik Operasi Sebenar: dpStatic(Q) = kSysEff * Q^2 (bisection 28 lelaran)
  lo = 0;
  hi = qFree;
  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (lo + hi);
    const ev = evaluateFanAtQ(mid, p, p.testRPM);
    if (ev.dpStatic > kSysEff * mid * mid) lo = mid;
    else hi = mid;
  }
  const op = evaluateFanAtQ(0.5 * (lo + hi), p, p.testRPM);

  // Pengiraan terperinci AMCA 201 SEF pada titik operasi
  const dpSefPa = dKSef * op.Q * op.Q;
  const dpSysDuctPa = p.kSys * op.Q * op.Q;
  const l100M = op.Vout <= 12.5 ? 2.5 * diamM : (2.5 + (op.Vout - 12.5) / 5.0) * diamM;

  // 4. Motor 3-Fasa IE3 + VFD & Specific Fan Power (SFP)
  const pKwShaft = op.pShaftW / 1000;
  const etaMotor = clamp(0.77 + 0.11 * (1 - Math.exp(-pKwShaft / 0.8)), 0.77, 0.89);
  const pElecW = op.pShaftW / etaMotor + 15.0;
  const pElecKw = pElecW / 1000;
  const sfpW = pElecW / Math.max(1e-4, op.Q);
  const sfpClass = getSfpClass(sfpW);
  const current3PhA = pElecW / (Math.sqrt(3) * 415 * 0.85);

  // 5. Model Aeroakustik HVAC Industri (dBA @ 1m, BPF, RSI & SEF)
  const lpBase =
    67.5 +
    50 * Math.log10(Math.max(2.0, uTip) / 38.0) +
    10 * Math.log10(Math.max(1e-3, areaAnn) / 0.16);
  const midSt = op.stations[4];
  const sweepRatio = p.sweepMode === 'straight' ? 0 : Math.abs(p.sweep) / Math.max(10, p.span);
  let dLSweep = 0;
  if (p.sweepMode !== 'straight' && Math.abs(p.sweep) > 0) {
    const maxRed = p.sweep > 0 ? -3.8 : -1.8;
    dLSweep = maxRed * Math.min(1, sweepRatio / 0.25);
    if (sweepRatio > 0.32) {
      dLSweep += Math.min(2.8, 7.0 * (sweepRatio - 0.32));
    }
  }

  const relGap = p.tipClearance / Math.max(50, diamMm);
  const dLTip = Math.max(0, (relGap - 0.004) * 380) + (p.tipTrim ? 0 : 1.5);

  let dLRsi = 0;
  let gcdZS = 1;
  const axialGapRatio = p.axialGap / Math.max(15, p.rootChord);
  if (p.statorMode !== 'none') {
    gcdZS = gcd(p.blades, p.statorCount);
    const gapAmp = clamp(1 / Math.pow(Math.max(0.25, axialGapRatio), 0.55), 0.5, 2.4);
    dLRsi = (p.statorMode === 'ogv' ? 1.2 : 1.8) * gapAmp;
    if (gcdZS > 1) {
      dLRsi += 4.2 * Math.min(1.5, gapAmp);
    }
  }

  const dLSefNoise = sef.noisePen;
  const dLStall = 5.5 * Math.pow(op.avgStall, 1.1);
  const dLSol = 1.8 * Math.max(0, midSt.solidity - 1.1);
  const splDba = clamp(lpBase + dLSweep + dLTip + dLRsi + dLSefNoise + dLStall + dLSol, 35, 115);
  const bpfHz = (p.blades * p.testRPM) / 60;

  // 6. Semakan Struktur Emparan, Lenturan & Jisim Padu (Selaras 100% dengan .STEP OpenCascade!)
  const mat = MATERIALS[p.material] || MATERIALS.al6061;
  const bladeAreaM2 = (s) => {
    const c = getChord(s, p) / 1000;
    const t = (lerp(p.rootThick, p.tipThick, s) / 100) * c;
    return Math.max(1e-6, 0.68 * c * t);
  };

  const aRoot = bladeAreaM2(0);
  let fCf = 0;
  const nS = 12;
  const drS = (rTip - rHub) / nS;
  for (let i = 0; i < nS; i++) {
    const s = (i + 0.5) / nS;
    const rM = rHub + s * (rTip - rHub);
    fCf += mat.rho * bladeAreaM2(s) * omega * omega * rM * drS;
  }
  const sigmaCfMPa = fCf / aRoot / 1e6;
  const cRoot = getChord(0, p) / 1000;
  const tRoot = (p.rootThick / 100) * cRoot;
  const eccM = Math.hypot(0.45 * Math.abs(p.sweep), 0.45 * Math.abs(p.axialLean)) / 1000;
  const zSec = Math.max(1e-9, (cRoot * tRoot * tRoot) / 6);
  const mAero = (op.thrustN / p.blades) * 0.55 * (rTip - rHub);
  const mCfEcc = fCf * eccM * 0.25;
  const sigmaBendMPa = (mAero + mCfEcc) / zSec / 1e6;
  const sigmaTotMPa = sigmaCfMPa + sigmaBendMPa;
  const safetyFactor = mat.yieldMPa / Math.max(0.05, sigmaTotMPa);
  const machTip = uTip / C_SOUND;

  // Jisim hab padu penuh (faktor 1.0 - bore 85% + spinner separuh elipsoid) sepadan pepejal .STEP
  const hubDepthMm = getHubDepthMm(p);
  const hubDepthM = hubDepthMm / 1000;
  const boreR = p.shaftBore / 2000;
  const hubSolidVol = Math.PI * rHub * rHub * hubDepthM - Math.PI * boreR * boreR * (hubDepthM * 0.85);
  const spinnerVol = p.spinnerRatio > 0.05 ? (2 / 3) * Math.PI * rHub * rHub * (rHub * p.spinnerRatio) : 0;
  let bladesVolM3 = 0;
  for (let i = 0; i < nS; i++) bladesVolM3 += bladeAreaM2((i + 0.5) / nS) * drS;
  const rotorMassKg = mat.rho * (Math.max(0, hubSolidVol) + spinnerVol + bladesVolM3 * p.blades);

  // 7. Enjin Diagnostik & Status Global Tunggal
  const diagnostics = [];
  const minAoA = Math.min(...op.stations.map((st) => st.aoaDeg));
  const maxAoA = Math.max(...op.stations.map((st) => st.aoaDeg));
  const maxLam = Math.max(...op.stations.map((st) => Math.abs(st.lamDeg)));

  if (safetyFactor < 2.0) {
    diagnostics.push({
      level: 'error',
      text: `Faktor keselamatan struktur rendah (SF = ${safetyFactor.toFixed(1)} < 2.0) bagi ${mat.short}: Turunkan RPM, tebalkan pangkal bilah, kurangkan sweep atau tukar kepada Al-6061.`
    });
  } else if (safetyFactor < 3.5) {
    diagnostics.push({
      level: 'warn',
      text: `Margin struktur sederhana (SF = ${safetyFactor.toFixed(1)}): Semak tegasan emparan pangkal bilah (${sigmaTotMPa.toFixed(1)} MPa).`
    });
  }

  if (op.avgStall > 0.22) {
    diagnostics.push({
      level: 'error',
      text: `Operasi dalam zon STALL (α maks ${maxAoA.toFixed(1)}°): Rintangan efektif K_eff (${kSysEff.toFixed(0)}) terlalu berat; tingkatkan solidity, aktifkan OGV atau baiki pemasangan saluran.`
    });
  } else if (maxAoA > 10.5) {
    diagnostics.push({
      level: 'warn',
      text: `Hampir ambang stall (α = ${maxAoA.toFixed(1)}°): Margin tekanan statik sempit jika penapis saluran menjadi kotor.`
    });
  } else if (minAoA < -2.0) {
    diagnostics.push({
      level: 'warn',
      text: `Sudut serangan negatif di sebahagian bilah (α min ${minAoA.toFixed(1)}°): Rintangan sistem terlalu rendah berbanding sudut pilinan reka bentuk.`
    });
  }

  if (p.statorMode !== 'none' && gcdZS > 1) {
    diagnostics.push({
      level: 'error',
      text: `Resonans Akustik RSI (GCD(Z=${p.blades}, S=${p.statorCount}) = ${gcdZS}): Bilah & stator melintas serentak (+${(4.2 * Math.min(1.5, clamp(1 / Math.pow(Math.max(0.25, axialGapRatio), 0.55), 0.5, 2.4))).toFixed(1)} dBA tonal). Gunakan pasangan coprime.`
    });
  }

  if (p.statorMode !== 'none' && axialGapRatio < 0.35) {
    diagnostics.push({
      level: 'warn',
      text: `Jarak paksi rotor-stator terlalu rapat (${p.axialGap} mm = ${(axialGapRatio * 100).toFixed(0)}% kord): Meningkatkan hentaman olakan & bunyi tonal.`
    });
  }

  // Ambang diselaraskan tepat pada > 28° (sepadan formula crossflow drag)
  if (maxLam > 28.0) {
    diagnostics.push({
      level: 'warn',
      text: `Sudut sapuan 3D melampau (|Λ| maks = ${maxLam.toFixed(1)}° > 28°): Mencetuskan seretan crossflow dan mengurangkan faedah akustik.`
    });
  }

  if (sef.cSef >= 1.1) {
    diagnostics.push({
      level: 'warn',
      text: `Penalti AMCA 201 SEF tinggi (${sef.short}, ΔP_SEF = +${dpSefPa.toFixed(0)} Pa, +${sef.noisePen.toFixed(1)} dBA): Sediakan jarak lurus L100% ≥ ${l100M.toFixed(2)} m atau turning vanes.`
    });
  }

  if (midSt.solidity > 1.15) {
    diagnostics.push({
      level: 'warn',
      text: `Solidity tinggi (${(midSt.solidity * 100).toFixed(0)}%): Sekatan kekisi Weinig merendahkan angkatan per bilah dan menaikkan kuasa aci.`
    });
  }

  if (splDba > 80) {
    diagnostics.push({
      level: 'warn',
      text: `Tahap hingar tinggi (${splDba.toFixed(1)} dBA @ 1m): Memerlukan peredam bunyi (silencer) dalam saluran HVAC.`
    });
  }

  if (machTip > 0.25) {
    diagnostics.push({
      level: 'warn',
      text: `Nombor Mach hujung tinggi (M_tip = ${machTip.toFixed(2)}): Laju hujung ${uTip.toFixed(0)} m/s menghampiri had kebolehmampatan.`
    });
  }

  if (sfpW > 1250) {
    diagnostics.push({
      level: 'warn',
      text: `SFP melebihi 1.25 kW/(m³/s) (${sfpW.toFixed(0)} W/(m³/s)): Boros tenaga mengikut garis panduan MS 1525.`
    });
  }

  const hasError = diagnostics.some((d) => d.level === 'error');
  const hasWarn = diagnostics.some((d) => d.level === 'warn');
  const status = hasError
    ? { level: 'error', label: `Kritikal • ${op.dpStatic.toFixed(0)} Pa` }
    : hasWarn
    ? { level: 'warn', label: `Amaran • ηs ${(op.etaS * 100).toFixed(0)}%` }
    : { level: 'ok', label: `Seimbang • ηs ${(op.etaS * 100).toFixed(0)}%` };

  const ogvNote =
    p.statorMode === 'ogv'
      ? `${p.statorCount} bilah OGV memulihkan +${op.dpOgvRec.toFixed(1)} Pa daripada pusaran keluar (Vθ₂=${op.vTheta2.toFixed(1)} m/s)`
      : p.statorMode === 'struts'
      ? `${p.statorCount} topang lurus menyokong motor tanpa memulihkan pusaran keluar (rugi ${op.dpStatorLoss.toFixed(1)} Pa)`
      : `mod Tube-Axial tanpa stator membiarkan tenaga pusaran keluar (${op.qSwirl.toFixed(1)} Pa) terbuang`;

  const sefNote =
    sef.cSef > 0
      ? ` Kesan pemasangan AMCA 201 (${sef.short}) menambah rintangan ΔP_SEF = ${dpSefPa.toFixed(0)} Pa (ΔK = +${dKSef.toFixed(1)}).`
      : '';

  const offDesignRatio = p.testRPM / p.designRPM;
  const affinityNote =
    Math.abs(offDesignRatio - 1) > 0.04
      ? ` Rotor sedang diuji pada ${(offDesignRatio * 100).toFixed(0)}% RPM reka bentuk (Hukum Afiniti).`
      : '';

  const narrative = `Pada titik operasi ${op.Q.toFixed(2)} m³/s (${op.Qcmh.toFixed(0)} CMH) @ ${op.dpStatic.toFixed(0)} Pa, ${ogvNote}—menghasilkan ηs ${(op.etaS * 100).toFixed(1)}% (ηt ${(op.etaT * 100).toFixed(1)}%), SFP ${sfpW.toFixed(0)} W/(m³/s), dan bunyi ~${splDba.toFixed(1)} dBA.${sefNote}${affinityNote}`;

  const stTag = p.statorMode === 'ogv' ? `OGV${p.statorCount}` : p.statorMode === 'struts' ? `ST${p.statorCount}` : 'NOSTAT';
  const sefTag = sef.cSef > 0 ? `-SEF` : '';
  const configCode = `HVAC-D${Math.round(diamMm)}-Z${p.blades}-${stTag}-${p.testRPM}RPM${sefTag}-${mat.short.replace(/\s+/g, '')}`;

  const sensitivity = includeSensitivity ? computeSensitivity(p) : null;

  return {
    params: p,
    configCode,
    diamMm,
    rHubMm: p.hubRadius,
    rTipMm: p.hubRadius + p.span,
    hubDepthMm,
    areaAnn,
    areaDuct,
    omega,
    uTip,
    machTip,
    qFree,
    shutoffPa,
    humpPct,
    curvePQ,
    op,
    sef: {
      ...sef,
      dKSef,
      kSysEff,
      dpSefPa,
      dpSysDuctPa,
      l100M
    },
    etaMotor,
    pElecW,
    pElecKw,
    current3PhA,
    sfpW,
    sfpClass,
    acoustics: {
      splDba,
      bpfHz,
      gcdZS,
      axialGapRatio,
      lpBase,
      dLSweep,
      dLTip,
      dLRsi,
      dLSefNoise,
      dLStall,
      dLSol
    },
    structure: {
      material: mat,
      sigmaCfMPa,
      sigmaBendMPa,
      sigmaTotMPa,
      safetyFactor,
      rotorMassKg
    },
    aoaRange: { min: minAoA, max: maxAoA },
    maxLam,
    midSolidity: midSt.solidity,
    midRe: midSt.Re,
    rootTwist: getBladeTwistDeg(0, p),
    tipTwist: getBladeTwistDeg(1, p),
    diagnostics,
    status,
    narrative,
    sensitivity
  };
}

export function computeSensitivity(p) {
  const sweepCurve = [];
  const swMin = Math.min(-30, Math.floor(p.sweep / 10) * 10);
  const swMax = Math.max(70, Math.ceil(p.sweep / 10) * 10);
  for (let sw = swMin; sw <= swMax; sw += 10) {
    const mod = { ...p, sweep: sw, sweepMode: sw === 0 ? 'straight' : (p.sweepMode === 'straight' ? 'c-curve' : p.sweepMode) };
    const r = solveFanSystem(mod, false);
    sweepCurve.push({ x: sw, Q: r.op.Q, dpStatic: r.op.dpStatic, splDba: r.acoustics.splDba, etaS: r.op.etaS * 100, sf: r.structure.safetyFactor });
  }

  const rpmCurve = [];
  const rpmLo = Math.max(400, Math.min(Math.round(p.designRPM * 0.6), p.testRPM - 100));
  const rpmHi = Math.min(3500, Math.max(Math.round(p.designRPM * 1.35), p.testRPM + 100));
  const rpmSteps = 7;
  for (let i = 0; i <= rpmSteps; i++) {
    const testRPM = Math.round(lerp(rpmLo, rpmHi, i / rpmSteps));
    const r = solveFanSystem({ ...p, testRPM }, false);
    rpmCurve.push({ x: testRPM, Q: r.op.Q, dpStatic: r.op.dpStatic, pShaftKw: r.op.pShaftW / 1000, splDba: r.acoustics.splDba, etaS: r.op.etaS * 100 });
  }

  // Untuk gapCurve, kekalkan statorMode jika bukan 'none', atau simulasikan OGV
  const gapSimMode = p.statorMode === 'none' ? 'ogv' : p.statorMode;
  const gapCurve = [];
  for (let g = 15; g <= 120; g += 15) {
    const r = solveFanSystem({ ...p, statorMode: gapSimMode, axialGap: g }, false);
    gapCurve.push({ x: g, splDba: r.acoustics.splDba, dpOgvRec: r.op.dpOgvRec, etaS: r.op.etaS * 100 });
  }
  const gapCurRef = solveFanSystem({ ...p, statorMode: gapSimMode }, false).acoustics.splDba;

  const statorCompare = ['none', 'struts', 'ogv'].map((mode) => {
    const r = solveFanSystem({ ...p, statorMode: mode }, false);
    return {
      mode,
      label: mode === 'ogv' ? 'OGV' : mode === 'struts' ? 'Topang' : 'Tiada',
      fullLabel: mode === 'ogv' ? 'OGV Melengkung' : mode === 'struts' ? 'Topang Lurus' : 'Tiada Stator',
      Q: r.op.Q,
      dpStatic: r.op.dpStatic,
      dpOgvRec: r.op.dpOgvRec,
      etaS: r.op.etaS * 100,
      splDba: r.acoustics.splDba
    };
  });

  const sefCompare = ['ideal', 'elbow_50', 'elbow_25', 'elbow_0', 'inlet_plenum', 'inlet_elbow'].map((id) => {
    const r = solveFanSystem({ ...p, sefPreset: id }, false);
    return {
      id,
      label: SEF_PRESETS[id].short,
      Q: r.op.Q,
      dpStatic: r.op.dpStatic,
      dpSefPa: r.sef.dpSefPa,
      etaS: r.op.etaS * 100,
      splDba: r.acoustics.splDba
    };
  });

  const bladesCurve = [];
  for (let z = 3; z <= 15; z += 2) {
    const r = solveFanSystem({ ...p, blades: z }, false);
    bladesCurve.push({ x: z, Q: r.op.Q, dpStatic: r.op.dpStatic, etaS: r.op.etaS * 100, splDba: r.acoustics.splDba });
  }

  return { sweepCurve, rpmCurve, gapCurve, gapSimMode, gapCurRef, statorCompare, sefCompare, bladesCurve };
}
