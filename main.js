// Konduktor Utama — Studio CAD Kipas Paksi Industri HVAC (v3.1)
import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';

import { PRESETS, MATERIALS, CHALLENGES } from './presets.js';
import { solveFanSystem } from './aeroEngine.js';
import { createViewer } from './viewer3D.js';
import { rebuildScene3D, rebuildFlowOnly } from './rotorBuilder.js';
import { renderContextCharts } from './charts2D.js';
import { exportHTMLReport, exportSWFSText, exportPQCSV } from './reportExporter.js';

const $ = (id) => document.getElementById(id);
const viewer = createViewer($('canvasWrap'));

let activeTab = 'rotor';
let activeRightSubTab = 'charts';
let lockedA = null;
let currentRes = null;
let lastGeomSig = '';
let isSpinning = false;
let isSectionCut = false;
let isExportingStep = false;
let hoverNorm = null;

function readParams() {
  return {
    hubRadius: Number($('inpHubRadius').value),
    span: Number($('inpSpan').value),
    blades: Number($('inpBlades').value),
    rootChord: Number($('inpRootChord').value),
    taper: Number($('inpTaper').value),
    midBulge: Number($('inpMidBulge').value),
    spinnerRatio: Number($('inpSpinnerRatio').value),
    shaftBore: Number($('inpShaftBore').value),
    material: $('selMaterial').value,

    autoTwist: $('chkAutoTwist').checked,
    designRPM: Number($('inpDesignRPM').value),
    designVz: Number($('inpDesignVz').value),
    designAoA: Number($('inpDesignAoA').value),
    rootTwist: Number($('inpRootTwist').value),
    tipTwist: Number($('inpTipTwist').value),
    sweepMode: $('selSweepMode').value,
    sweep: Number($('inpSweep').value),
    axialLean: Number($('inpAxialLean').value),
    rootCamber: Number($('inpRootCamber').value),
    tipCamber: Number($('inpTipCamber').value),
    rootThick: Number($('inpRootThick').value),
    tipThick: Number($('inpTipThick').value),
    teMin: Number($('inpTEMin').value),
    tipTrim: $('chkTipTrim').checked,

    testRPM: Number($('inpTestRPM').value),
    kSys: Number($('inpKSys').value),
    sefPreset: $('selSefPreset').value,
    tipClearance: Number($('inpTipClearance').value),
    statorMode: $('selStatorMode').value,
    statorCount: Number($('inpStatorCount').value),
    statorChord: Number($('inpStatorChord').value),
    axialGap: Number($('inpAxialGap').value)
  };
}

function getGeometrySignature(p, opts) {
  return JSON.stringify([
    p.hubRadius, p.span, p.blades, p.rootChord, p.taper, p.midBulge, p.spinnerRatio, p.shaftBore, p.material,
    p.autoTwist, p.designRPM, p.designVz, p.designAoA, p.rootTwist, p.tipTwist,
    p.sweepMode, p.sweep, p.axialLean, p.rootCamber, p.tipCamber, p.rootThick, p.tipThick, p.teMin, p.tipTrim,
    p.tipClearance, p.statorMode, p.statorCount, p.statorChord, p.axialGap,
    opts.showHeatmap, opts.showRibs, opts.sectionCut
  ]);
}

function writeParamsToUI(v) {
  $('inpHubRadius').value = v.hubRadius;
  $('inpSpan').value = v.span;
  $('inpBlades').value = v.blades;
  $('inpRootChord').value = v.rootChord;
  $('inpTaper').value = v.taper;
  $('inpMidBulge').value = v.midBulge;
  $('inpSpinnerRatio').value = v.spinnerRatio;
  $('inpShaftBore').value = v.shaftBore;
  $('selMaterial').value = v.material;

  $('chkAutoTwist').checked = v.autoTwist;
  $('inpDesignRPM').value = v.designRPM;
  $('inpDesignVz').value = v.designVz;
  $('inpDesignAoA').value = v.designAoA;
  $('inpRootTwist').value = v.rootTwist;
  $('inpTipTwist').value = v.tipTwist;
  $('selSweepMode').value = v.sweepMode;
  $('inpSweep').value = v.sweep;
  $('inpAxialLean').value = v.axialLean;
  $('inpRootCamber').value = v.rootCamber;
  $('inpTipCamber').value = v.tipCamber;
  $('inpRootThick').value = v.rootThick;
  $('inpTipThick').value = v.tipThick;
  $('inpTEMin').value = v.teMin;
  $('chkTipTrim').checked = v.tipTrim;

  $('inpTestRPM').value = v.testRPM;
  $('inpKSys').value = v.kSys;
  $('selSefPreset').value = v.sefPreset || 'ideal';
  $('inpTipClearance').value = v.tipClearance;
  $('selStatorMode').value = v.statorMode;
  $('inpStatorCount').value = v.statorCount;
  $('inpStatorChord').value = v.statorChord;
  $('inpAxialGap').value = v.axialGap;
}

function syncLabels(res) {
  const p = res.params;
  $('valHubRadius').textContent = `${p.hubRadius} mm`;
  $('valSpan').textContent = `${p.span} mm`;
  $('valBlades').textContent = p.blades;
  $('valRootChord').textContent = `${p.rootChord} mm`;
  $('valTaper').textContent = `${p.taper.toFixed(2)}×`;
  $('valMidBulge').textContent = `${p.midBulge.toFixed(2)}×`;
  $('valSpinnerRatio').textContent = `${p.spinnerRatio.toFixed(1)}×`;
  $('valShaftBore').textContent = `${p.shaftBore} mm`;
  $('matNote').textContent = (MATERIALS[p.material] || MATERIALS.al6061).desc;

  $('valDesignRPM').textContent = `${p.designRPM}`;
  $('valDesignVz').textContent = `${p.designVz.toFixed(1)} m/s`;
  $('valDesignAoA').textContent = `${p.designAoA.toFixed(1)}°`;
  $('valRootTwist').textContent = `${p.rootTwist}°`;
  $('valTipTwist').textContent = `${p.tipTwist}°`;
  $('valSweep').textContent = `${p.sweep} mm`;
  $('valAxialLean').textContent = `${p.axialLean} mm`;
  $('valRootCamber').textContent = `${p.rootCamber.toFixed(1)}%`;
  $('valTipCamber').textContent = `${p.tipCamber.toFixed(1)}%`;
  $('valRootThick').textContent = `${p.rootThick.toFixed(1)}%`;
  $('valTipThick').textContent = `${p.tipThick.toFixed(1)}%`;
  $('valTEMin').textContent = `${p.teMin.toFixed(1)} mm`;

  // Lencana |Λ| maks terus di sebelah kawalan Sapuan
  const lamBadge = $('badgeSweepLam');
  lamBadge.textContent = `|Λ| maks ${res.maxLam.toFixed(1)}°`;
  lamBadge.className =
    res.maxLam > 28
      ? 'rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800'
      : 'rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-800';

  $('valTestRPM').textContent = `${p.testRPM}`;
  $('valKSys').textContent = `${p.kSys.toFixed(0)} Pa/(m³/s)²`;
  $('valTipClearance').textContent = `${p.tipClearance.toFixed(1)} mm`;
  $('valStatorCount').textContent = p.statorCount;
  $('valStatorChord').textContent = `${p.statorChord} mm`;
  $('valAxialGap').textContent = `${p.axialGap} mm`;

  // Bacaan AMCA 201 SEF
  $('badgeSefVal').textContent = res.sef.cSef > 0 ? `+${res.sef.dpSefPa.toFixed(0)} Pa` : 'Ideal';
  $('sefReadout').textContent =
    res.sef.cSef > 0
      ? `Lengkung ${res.sef.curve} (C=${res.sef.cSef.toFixed(2)}) • ΔK=+${res.sef.dKSef.toFixed(1)} • K_eff=${res.sef.kSysEff.toFixed(0)} • L100%=${res.sef.l100M.toFixed(2)} m`
      : `${res.sef.desc} (L100% = ${res.sef.l100M.toFixed(2)} m)`;

  $('boxDesignTwist').classList.toggle('hidden', !p.autoTwist);
  $('boxManualTwist').classList.toggle('hidden', p.autoTwist);
  $('wrapStatorDetail').classList.toggle('hidden', p.statorMode === 'none');
}

function renderDeltaBanner(res) {
  const el = $('deltaBanner');
  if (!lockedA) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');
  const dQ = res.op.Q - lockedA.op.Q;
  const dP = res.op.dpStatic - lockedA.op.dpStatic;
  const dEta = (res.op.etaS - lockedA.op.etaS) * 100;
  const dNoise = res.acoustics.splDba - lockedA.acoustics.splDba;
  const fmt = (v, u, inv = false) => {
    const col = Math.abs(v) < 0.05 ? 'text-slate-600' : (inv ? v < 0 : v > 0) ? 'text-emerald-700' : 'text-rose-700';
    return `<span class="${col}">${v >= 0 ? '+' : ''}${v.toFixed(1)}${u}</span>`;
  };
  el.innerHTML = `vs (A): Q ${fmt(dQ, ' m³/s')} • ΔPs ${fmt(dP, ' Pa')} • ηs ${fmt(dEta, '%')} • ${fmt(dNoise, ' dBA', true)}`;
}

function redrawChartsOnly() {
  if (!currentRes || activeRightSubTab !== 'charts') return;
  renderContextCharts({
    tab: activeTab,
    res: currentRes,
    lockedA,
    canvasTop: $('canvasChartTop'),
    canvasBot: $('canvasChartBot'),
    titleTopEl: $('chartTitleTop'),
    titleBotEl: $('chartTitleBot'),
    readoutEl: $('chartReadout'),
    stationIdx: Number($('selStationIdx').value),
    sensitivityVar: $('selSensVar').value,
    hoverNorm
  });
}

function updateAll(markCustom = false, force3D = false) {
  if (markCustom) $('badgeCustom').classList.remove('hidden');
  const p = readParams();
  // Hanya jalankan 34 lelaran sensitiviti apabila berada di Tab 4 (prestasi seretan gelangsar 10x lebih pantas!)
  const needSens = activeTab === 'test';
  const res = solveFanSystem(p, needSens);
  currentRes = res;
  syncLabels(res);

  // 6 Kad KPI Gelap (3x2)
  $('kpiFlow').textContent = `${res.op.Q.toFixed(2)} m³/s`;
  $('kpiFlowSub').textContent = `${res.op.Qcmh.toFixed(0)} CMH`;
  $('kpiPressure').textContent = `${res.op.dpStatic.toFixed(0)} Pa`;
  $('kpiPressureSub').textContent = res.sef.cSef > 0 ? `SEF +${res.sef.dpSefPa.toFixed(0)} Pa` : `OGV +${res.op.dpOgvRec.toFixed(0)} Pa`;
  $('kpiEff').textContent = `${(res.op.etaS * 100).toFixed(1)}%`;
  $('kpiEffSub').textContent = `ηt ${(res.op.etaT * 100).toFixed(1)}%`;
  $('kpiPower').textContent = `${res.pElecKw.toFixed(2)} kW`;
  $('kpiPowerSub').textContent = `SFP ${res.sfpW.toFixed(0)}`;
  $('kpiNoise').textContent = `${res.acoustics.splDba.toFixed(1)} dBA`;
  $('kpiNoiseSub').textContent = `BPF ${res.acoustics.bpfHz.toFixed(0)} Hz`;
  $('kpiSfp').textContent = `${res.structure.safetyFactor.toFixed(1)}×`;
  $('kpiSfpSub').textContent = `${res.structure.rotorMassKg.toFixed(1)} kg • ${res.structure.material.short}`;

  // Lencana Status Tunggal
  const pill = $('statusPill');
  pill.textContent = `● ${res.status.label}`;
  pill.className =
    res.status.level === 'error'
      ? 'rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700'
      : res.status.level === 'warn'
      ? 'rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800'
      : 'rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700';

  $('narrativeBox').textContent = res.narrative;
  $('footerConfigCode').textContent = res.configCode;
  renderDeltaBanner(res);

  // Kemas kini Jalur Ringkas & Tab Diagnostik
  const nDiag = res.diagnostics.length;
  const badge = $('diagCountBadge');
  badge.textContent = nDiag;
  const isErr = res.diagnostics.some((d) => d.level === 'error');
  badge.className =
    nDiag === 0
      ? 'ml-0.5 rounded-full bg-emerald-100 px-1.5 text-[9px] text-emerald-700'
      : isErr
      ? 'ml-0.5 rounded-full bg-rose-100 px-1.5 text-[9px] text-rose-700'
      : 'ml-0.5 rounded-full bg-amber-100 px-1.5 text-[9px] text-amber-800';

  const strip = $('diagQuickStrip');
  const diag = $('diagBox');
  if (nDiag === 0) {
    strip.className = 'w-full text-left rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9.5px] font-bold text-emerald-800 truncate';
    strip.textContent = '✓ Reka Bentuk Seimbang — Klik untuk lihat naratif penuh';
    diag.innerHTML = '<div class="rounded-lg border border-emerald-200 bg-emerald-50 p-2 font-bold text-emerald-800">✓ Tiada isu stall, resonans RSI, had sweep (>28°), atau struktur.</div>';
  } else {
    const first = res.diagnostics[0];
    strip.className = isErr
      ? 'w-full text-left rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[9.5px] font-bold text-rose-800 truncate'
      : 'w-full text-left rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[9.5px] font-bold text-amber-800 truncate';
    strip.textContent = `${first.level === 'error' ? '⛔' : '⚠'} ${first.text}`;
    diag.innerHTML = res.diagnostics
      .map(
        (d) =>
          `<div class="rounded-lg border p-2 font-semibold ${
            d.level === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }">${d.level === 'error' ? '⛔' : '⚠'} ${d.text}</div>`
      )
      .join('');
  }

  // Laluan Pintar 3D: Bina semula mesh 3D HANYA jika geometri berubah (atau Peta Stall aktif)
  const opts = {
    showHeatmap: $('togHeatmap').checked,
    showRibs: $('togRibs').checked,
    showFlow: $('togFlow').checked,
    showMRF: $('togMRF').checked,
    showDuct: $('togDuct').checked,
    sectionCut: isSectionCut
  };
  const sig = getGeometrySignature(res.params, opts);
  if (force3D || sig !== lastGeomSig || opts.showHeatmap) {
    rebuildScene3D(res, viewer, opts);
    lastGeomSig = sig;
  } else {
    viewer.ductGroup.visible = opts.showDuct;
    viewer.mrfGroup.visible = opts.showMRF;
    rebuildFlowOnly(res, viewer, opts.showFlow);
  }

  redrawChartsOnly();
}

function applyPreset(key, overrides = null) {
  const pr = PRESETS[key];
  if (!pr) return;
  $('presetTitle').textContent = pr.title;
  $('presetCat').textContent = pr.category;
  $('presetNote').textContent = pr.note;
  $('badgeCustom').classList.toggle('hidden', !overrides);

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    const on = btn.dataset.preset === key;
    btn.className = on
      ? 'preset-btn rounded-lg border border-blue-500 bg-blue-600 px-2 py-1 text-left text-[10px] font-bold text-white shadow-sm'
      : 'preset-btn rounded-lg border border-slate-200 bg-white px-2 py-1 text-left text-[10px] font-bold text-slate-700 hover:border-blue-400';
  });

  const merged = overrides ? { ...pr.values, ...overrides } : { ...pr.values };
  writeParamsToUI(merged);
  updateAll(Boolean(overrides), true);
  viewer.setCameraView('iso', merged.hubRadius + merged.span);
}

// --- Penukar 4-Tab Kiri & Sub-Tab Kanan ---
function switchTab(tab) {
  activeTab = tab;
  const map = { rotor: ['tabRotor', 'paneRotor'], blade: ['tabBlade', 'paneBlade'], ops: ['tabOps', 'paneOps'], test: ['tabTest', 'paneTest'] };
  Object.entries(map).forEach(([k, [btnId, paneId]]) => {
    const on = k === tab;
    $(paneId).classList.toggle('hidden', !on);
    $(btnId).className = on
      ? 'rounded-lg bg-white py-1 font-extrabold text-blue-700 shadow-sm'
      : 'rounded-lg py-1 font-bold text-slate-600 hover:text-slate-900';
  });
  hoverNorm = null;
  if (tab === 'test' && currentRes && !currentRes.sensitivity) {
    currentRes = solveFanSystem(currentRes.params, true);
  }
  switchRightSubTab('charts');
}

function switchRightSubTab(sub) {
  activeRightSubTab = sub;
  const isCharts = sub === 'charts';
  $('rightPaneCharts').classList.toggle('hidden', !isCharts);
  $('rightPaneDiag').classList.toggle('hidden', isCharts);
  $('subTabCharts').className = isCharts
    ? 'rounded-md bg-white px-2 py-0.5 font-extrabold text-blue-700 shadow-sm'
    : 'rounded-md px-2 py-0.5 font-bold text-slate-600 hover:text-slate-900';
  $('subTabDiag').className = !isCharts
    ? 'rounded-md bg-white px-2 py-0.5 font-extrabold text-blue-700 shadow-sm'
    : 'rounded-md px-2 py-0.5 font-bold text-slate-600 hover:text-slate-900';
  if (isCharts) setTimeout(redrawChartsOnly, 20);
}

$('tabRotor').addEventListener('click', () => switchTab('rotor'));
$('tabBlade').addEventListener('click', () => switchTab('blade'));
$('tabOps').addEventListener('click', () => switchTab('ops'));
$('tabTest').addEventListener('click', () => switchTab('test'));
$('subTabCharts').addEventListener('click', () => switchRightSubTab('charts'));
$('subTabDiag').addEventListener('click', () => switchRightSubTab('diag'));
$('diagQuickStrip').addEventListener('click', () => switchRightSubTab(activeRightSubTab === 'charts' ? 'diag' : 'charts'));

// --- 5 Cabaran Mini (Tab 4) ---
$('challengeList').innerHTML = CHALLENGES.map(
  (c) => `<div class="rounded-xl border border-slate-200 bg-white p-2 space-y-1">
    <div class="flex items-center justify-between gap-1">
      <span class="text-[10.5px] font-extrabold text-slate-900">${c.title}</span>
      <span class="rounded bg-blue-50 px-1.5 py-0.5 text-[8.5px] font-bold text-blue-700">${c.badge}</span>
    </div>
    <p class="text-[9.5px] text-slate-600 leading-snug">${c.desc}</p>
    <button data-ch="${c.id}" class="ch-btn rounded-md bg-slate-900 px-2 py-0.5 text-[9.5px] font-bold text-white hover:bg-blue-600">Jalankan Eksperimen</button>
  </div>`
).join('');

document.querySelectorAll('.ch-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const ch = CHALLENGES.find((c) => c.id === btn.dataset.ch);
    if (!ch) return;
    const spec = ch.apply();
    lockedA = solveFanSystem(PRESETS[spec.preset].values, false);
    $('btnLockA').className = 'rounded-md border border-purple-600 bg-purple-600 px-2 py-0.5 text-[10.5px] font-bold text-white';
    $('btnLockA').textContent = 'Kunci (A) ✓';
    $('selSensVar').value = ch.sweepVar;
    applyPreset(spec.preset, spec.overrides);
  });
});

// --- Kunci (A), Keratan, Putar, Layar Lebar & Kursor Segerak ---
$('btnLockA').addEventListener('click', () => {
  if (lockedA) {
    lockedA = null;
    $('btnLockA').className = 'rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10.5px] font-bold text-purple-700 hover:bg-purple-100';
    $('btnLockA').textContent = 'Kunci (A)';
  } else if (currentRes) {
    lockedA = currentRes;
    $('btnLockA').className = 'rounded-md border border-purple-600 bg-purple-600 px-2 py-0.5 text-[10.5px] font-bold text-white';
    $('btnLockA').textContent = 'Kunci (A) ✓';
  }
  renderDeltaBanner(currentRes);
  redrawChartsOnly();
});

$('btnSpin').addEventListener('click', () => {
  isSpinning = !isSpinning;
  $('btnSpin').className = isSpinning
    ? 'rounded-md bg-blue-600 px-2 py-0.5 text-[10.5px] font-bold text-white'
    : 'rounded-md px-2 py-0.5 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100';
});

$('btnSection').addEventListener('click', () => {
  isSectionCut = !isSectionCut;
  $('btnSection').className = isSectionCut
    ? 'rounded-md bg-blue-600 px-2 py-0.5 text-[10.5px] font-bold text-white'
    : 'rounded-md px-2 py-0.5 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100';
  updateAll(false, true);
});

function toggleExpand(forceClose = false) {
  const rp = $('rightPanel');
  const next = forceClose ? false : !rp.classList.contains('expanded');
  rp.classList.toggle('expanded', next);
  $('btnExpandCharts').textContent = next ? '✕ Tutup Lebar' : '⤢ Besarkan';
  if (next) switchRightSubTab('charts');
  setTimeout(redrawChartsOnly, 60);
}
$('btnExpandCharts').addEventListener('click', () => toggleExpand(false));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') toggleExpand(true);
});

['canvasChartTop', 'canvasChartBot'].forEach((id) => {
  const cv = $(id);
  cv.addEventListener('mousemove', (e) => {
    const r = cv.getBoundingClientRect();
    const rightPad = id === 'canvasChartBot' && (activeTab === 'rotor' || activeTab === 'ops') ? 38 : 16;
    hoverNorm = Math.max(0, Math.min(1, (e.clientX - r.left - 42) / Math.max(10, r.width - 42 - rightPad)));
    redrawChartsOnly();
  });
  cv.addEventListener('mouseleave', () => {
    hoverNorm = null;
    redrawChartsOnly();
  });
});

// --- Kamera & Menu Eksport ---
document.querySelectorAll('.view-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.view-btn').forEach((b) => {
      b.className = b === btn
        ? 'view-btn rounded-md bg-blue-600 px-2 py-0.5 text-[10.5px] font-bold text-white'
        : 'view-btn rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-100';
    });
    const rTip = currentRes ? currentRes.rTipMm : 250;
    viewer.setCameraView(btn.dataset.view, rTip);
  });
});

$('btnExportMenu').addEventListener('click', (e) => {
  e.stopPropagation();
  $('exportMenu').classList.toggle('hidden');
});
window.addEventListener('click', () => $('exportMenu').classList.add('hidden'));

// --- Enjin CAD Worker (.STEP) dengan Busy-Lock ---
let cadWorker = null;
function showToast(msg) {
  const t = $('cadToast');
  t.textContent = msg;
  t.classList.toggle('hidden', !msg);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function requestSTEP(mode, suffix) {
  if (!currentRes) return;
  if (isExportingStep) {
    showToast('Sila tunggu binaan .STEP sedang berjalan...');
    return;
  }
  isExportingStep = true;
  if (!cadWorker) {
    cadWorker = new Worker(new URL('./cad.worker.js', import.meta.url), { type: 'module' });
  }
  showToast('Memulakan enjin OpenCascade...');
  cadWorker.onmessage = (e) => {
    const { type, message, buffer } = e.data;
    if (type === 'progress') showToast(message);
    else if (type === 'done') {
      downloadBlob(new Blob([buffer], { type: 'application/step' }), `${currentRes.configCode}_${suffix}.step`);
      isExportingStep = false;
      showToast('');
    } else if (type === 'error') {
      alert('Ralat menjana STEP: ' + message);
      isExportingStep = false;
      showToast('');
    }
  };
  cadWorker.postMessage({ mode, params: currentRes.params });
}

$('expStepCFD').addEventListener('click', () => requestSTEP('cfd_assembly', 'CFD_MultiBody'));
$('expStepRotor').addEventListener('click', () => requestSTEP('rotor', 'Rotor'));
$('expStepBlade').addEventListener('click', () => requestSTEP('blade', 'BilahC4'));
$('expStepDuct').addEventListener('click', () => requestSTEP('stator_duct', 'Duct_OGV'));

$('expStlRotor').addEventListener('click', () => {
  viewer.rotorGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.rotorGroup, { binary: true });
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${currentRes.configCode}_Rotor.stl`);
});
$('expStlDuct').addEventListener('click', () => {
  // Sentiasa sah walaupun togDuct tidak ditanda kerana ductGroup kekal dibina!
  const prevVis = viewer.ductGroup.visible;
  viewer.ductGroup.visible = true;
  viewer.ductGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.ductGroup, { binary: true });
  viewer.ductGroup.visible = prevVis;
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${currentRes.configCode}_Duct_OGV.stl`);
});

$('expCsvPQ').addEventListener('click', () => currentRes && exportPQCSV(currentRes));
$('expTxtSWFS').addEventListener('click', () => currentRes && exportSWFSText(currentRes));
$('btnReportHTML').addEventListener('click', () => currentRes && exportHTMLReport(currentRes, lockedA));

$('btnGuide').addEventListener('click', () => {
  $('guideModal').classList.remove('hidden');
  $('guideModal').classList.add('flex');
});
$('btnCloseGuide').addEventListener('click', () => {
  $('guideModal').classList.add('hidden');
  $('guideModal').classList.remove('flex');
});

// Input & Preset Listeners
let debTimer;
function schedule(markCustom = true) {
  clearTimeout(debTimer);
  debTimer = setTimeout(() => updateAll(markCustom, false), 20);
}

document.querySelectorAll('#paneRotor input, #paneRotor select, #paneBlade input, #paneBlade select, #paneOps input, #paneOps select').forEach((el) => {
  const isViewOnly = el.id === 'selStationIdx';
  el.addEventListener('input', () => (isViewOnly ? redrawChartsOnly() : schedule(true)));
  el.addEventListener('change', () => (isViewOnly ? redrawChartsOnly() : schedule(true)));
});
$('selSensVar').addEventListener('change', redrawChartsOnly);
['togHeatmap', 'togRibs', 'togFlow', 'togMRF', 'togDuct'].forEach((id) => {
  $(id).addEventListener('change', () => updateAll(false, false));
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
});
document.querySelectorAll('.rpm-quick-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    $('inpTestRPM').value = btn.dataset.rpm;
    updateAll(true, false);
  });
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (isSpinning && currentRes) {
    viewer.rotorGroup.rotation.z += currentRes.omega * dt * 0.035;
  }
  viewer.controls.update();
  viewer.renderer.render(viewer.scene, viewer.camera);
}

applyPreset('ahu500');
animate();
