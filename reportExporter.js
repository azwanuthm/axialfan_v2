// Modul Eksport Laporan Perbandingan .HTML Luar Talian (Dua Zon), Nota SWFS (.TXT) & Data P-Q (.CSV) — v3.2.1
import { CONSTANTS, solveFanSystem } from './aeroEngine.js';

function fmtSign(v, dec = 1) {
  return `${v >= 0 ? '+' : ''}${v.toFixed(dec)}`;
}

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Skematik Keratan Paksi 2D (560x250) dengan zon tajuk & nota kaki terasing sepenuhnya daripada dinding duct
function buildSchematicSVG(res) {
  const p = res.params;
  const rHub = p.hubRadius;
  const rTip = res.rTipMm;
  const rDuct = rTip + p.tipClearance;
  const sc = 74 / Math.max(120, rDuct);

  const yMid = 128;
  const xRotor = 250;
  const hubW = Math.max(24, Math.min(54, res.hubDepthMm * sc * 0.85));
  const gapW = Math.max(12, Math.min(44, p.axialGap * sc * 0.85));
  const stW = Math.max(18, Math.min(40, p.statorChord * sc * 0.85));
  const xStator = xRotor + hubW / 2 + gapW + stW / 2;

  const hHub = rHub * sc;
  const hTip = rTip * sc;
  const hDuct = rDuct * sc + 5;
  const spinRx = p.spinnerRatio > 0.05 ? Math.min(34, hHub * p.spinnerRatio) : 0;

  const xMrfLeft = xRotor - hubW / 2 - spinRx - 10;
  const xMrfRight = xRotor + hubW / 2 + gapW * 0.48;
  const xDuctLeft = Math.max(140, Math.min(165, xMrfLeft - 14));
  const xDuctRight = Math.max(465, xStator + stW / 2 + 45);

  const statorBlock =
    p.statorMode === 'none'
      ? `<text x="${xRotor + hubW / 2 + 24}" y="${yMid + 4}" font-size="10.5" fill="#64748b" font-weight="600">Mod Tube-Axial (Tiada Stator)</text>`
      : `
        <rect x="${(xStator - stW / 2).toFixed(1)}" y="${(yMid - hDuct + 2).toFixed(1)}" width="${stW.toFixed(1)}" height="${(hDuct - hHub - 2).toFixed(1)}" fill="${p.statorMode === 'ogv' ? '#2563eb' : '#64748b'}" opacity="0.78" rx="2"/>
        <rect x="${(xStator - stW / 2).toFixed(1)}" y="${(yMid + hHub).toFixed(1)}" width="${stW.toFixed(1)}" height="${(hDuct - hHub - 2).toFixed(1)}" fill="${p.statorMode === 'ogv' ? '#2563eb' : '#64748b'}" opacity="0.78" rx="2"/>
        <rect x="${(xStator - stW / 2 - 4).toFixed(1)}" y="${(yMid - hHub).toFixed(1)}" width="${(stW + 8).toFixed(1)}" height="${(hHub * 2).toFixed(1)}" fill="#334155" rx="3"/>
        <text x="${xStator.toFixed(1)}" y="${yMid + 4}" text-anchor="middle" font-size="10" fill="#fff" font-weight="700">${p.statorMode === 'ogv' ? 'OGV' : 'Topang'}</text>
      `;

  return `<svg viewBox="0 0 560 256" style="width:100%;height:auto;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;display:block;">
    <!-- Tajuk Atas (Zon Bebas di atas dinding duct) -->
    <text x="280" y="20" text-anchor="middle" font-size="10.5" fill="#0f172a" font-weight="700">Ø Rotor ${res.diamMm.toFixed(0)} mm  |  Tip Gap ${p.tipClearance.toFixed(1)} mm  |  Axial Gap ${p.axialGap} mm  |  ${p.blades} Bilah</text>

    <!-- Garis Paksi-Z -->
    <line x1="20" y1="${yMid}" x2="540" y2="${yMid}" stroke="#94a3b8" stroke-dasharray="5,4"/>

    <!-- Dinding Duct Atas & Bawah -->
    <rect x="${xDuctLeft.toFixed(1)}" y="${(yMid - hDuct - 7).toFixed(1)}" width="${(xDuctRight - xDuctLeft).toFixed(1)}" height="7" fill="#475569" rx="1"/>
    <rect x="${xDuctLeft.toFixed(1)}" y="${(yMid + hDuct).toFixed(1)}" width="${(xDuctRight - xDuctLeft).toFixed(1)}" height="7" fill="#475569" rx="1"/>

    <!-- Zon MRF (Jasad 3) -->
    <rect x="${xMrfLeft.toFixed(1)}" y="${(yMid - hTip - 3).toFixed(1)}" width="${(xMrfRight - xMrfLeft).toFixed(1)}" height="${((hTip + 3) * 2).toFixed(1)}" fill="#06b6d4" fill-opacity="0.14" stroke="#0891b2" stroke-width="1.2" stroke-dasharray="4,3"/>

    <!-- Bilah Rotor, Hab & Spinner -->
    <rect x="${(xRotor - hubW * 0.36).toFixed(1)}" y="${(yMid - hTip).toFixed(1)}" width="${(hubW * 0.72).toFixed(1)}" height="${(hTip - hHub).toFixed(1)}" fill="#0f172a" rx="2"/>
    <rect x="${(xRotor - hubW * 0.36).toFixed(1)}" y="${(yMid + hHub).toFixed(1)}" width="${(hubW * 0.72).toFixed(1)}" height="${(hTip - hHub).toFixed(1)}" fill="#0f172a" rx="2"/>
    <rect x="${(xRotor - hubW / 2).toFixed(1)}" y="${(yMid - hHub).toFixed(1)}" width="${hubW.toFixed(1)}" height="${(hHub * 2).toFixed(1)}" fill="#1e293b" rx="3"/>
    ${spinRx > 0 ? `<ellipse cx="${(xRotor - hubW / 2).toFixed(1)}" cy="${yMid}" rx="${spinRx.toFixed(1)}" ry="${hHub.toFixed(1)}" fill="#334155"/>` : ''}

    ${statorBlock}

    <!-- Anak Panah Aliran Masuk (Kiri Lapang, tidak pernah menyentuh kotak MRF) -->
    <text x="20" y="${yMid - 42}" font-size="10" fill="#1d4ed8" font-weight="700">Aliran Masuk</text>
    <text x="20" y="${yMid - 29}" font-size="9.5" fill="#1d4ed8" font-weight="600">(+Z → -Z)</text>
    <line x1="22" y1="${yMid - 15}" x2="96" y2="${yMid - 15}" stroke="#2563eb" stroke-width="2.5"/>
    <polygon points="104,${yMid - 15} 94,${yMid - 20} 94,${yMid - 10}" fill="#2563eb"/>

    <!-- Nota Kaki Bawah (Zon Bebas di bawah dinding duct) -->
    <text x="280" y="242" text-anchor="middle" font-size="9.5" fill="#0891b2" font-weight="700">Garis putus-putus sian = Jasad 3: Zon MRF (SWFS)  |  Pemasangan SEF: ${res.sef.short}</text>
  </svg>`;
}

// Graf SVG Vektor Lengkung P-Q Penuh (780x252) dengan jarak paksi selesa & anotasi titik operasi
function buildPQSvg(res, lockedA) {
  const W = 780;
  const H = 252;
  const pad = { l: 56, r: 26, t: 26, b: 44 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const maxQ = Math.max(res.qFree, lockedA ? lockedA.qFree : 0) * 1.06;
  const maxP = Math.max(res.shutoffPa, res.op.dpTotal * 1.2, lockedA ? lockedA.shutoffPa : 0) * 1.12;
  const toX = (q) => pad.l + (q / Math.max(1e-4, maxQ)) * pw;
  const toY = (dp) => pad.t + ph - (Math.max(0, dp) / Math.max(1, maxP)) * ph;

  const poly = (pts) => pts.map((pt) => `${toX(pt.x).toFixed(1)},${toY(pt.y).toFixed(1)}`).join(' ');
  const ptsPs = poly(res.curvePQ.map((c) => ({ x: c.Q, y: c.dpStatic })));
  const ptsPt = poly(res.curvePQ.map((c) => ({ x: c.Q, y: c.dpTotal })));
  const ptsSysIdeal = poly(res.curvePQ.filter((c) => c.dpSysIdeal <= maxP).map((c) => ({ x: c.Q, y: c.dpSysIdeal })));
  const ptsSysEff = poly(res.curvePQ.filter((c) => c.dpSysEff <= maxP).map((c) => ({ x: c.Q, y: c.dpSysEff })));
  const ptsA = lockedA ? poly(lockedA.curvePQ.map((c) => ({ x: c.Q, y: c.dpStatic }))) : '';
  const hasSEF = res.sef.cSef > 0;

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (ph * i) / 4;
    const pVal = maxP - (maxP * i) / 4;
    grid += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${pad.l + pw}" y2="${y.toFixed(1)}" stroke="#e2e8f0"/>`;
    grid += `<text x="${pad.l - 7}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="10" fill="#64748b">${pVal.toFixed(0)}</text>`;
    const x = pad.l + (pw * i) / 4;
    const qVal = (maxQ * i) / 4;
    grid += `<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${pad.t + ph}" stroke="#e2e8f0"/>`;
    grid += `<text x="${x.toFixed(1)}" y="${pad.t + ph + 16}" text-anchor="middle" font-size="10" fill="#64748b">${qVal.toFixed(2)}</text>`;
  }

  const opX = toX(res.op.Q);
  const opY = toY(res.op.dpStatic);
  const lblAnchor = opX > pad.l + pw * 0.72 ? 'end' : 'start';
  const lblDx = lblAnchor === 'end' ? -10 : 10;
  const lblY = Math.max(pad.t + 16, opY - 12);

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:#fff;border:1px solid #cbd5e1;border-radius:8px;display:block;">
    ${grid}
    <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ph}" stroke="#64748b"/>
    <line x1="${pad.l}" y1="${pad.t + ph}" x2="${pad.l + pw}" y2="${pad.t + ph}" stroke="#64748b"/>
    <polyline fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="6,4" points="${ptsSysIdeal}"/>
    ${hasSEF ? `<polyline fill="none" stroke="#ef4444" stroke-width="2.2" stroke-dasharray="4,2" points="${ptsSysEff}"/>` : ''}
    ${lockedA ? `<polyline fill="none" stroke="#9333ea" stroke-width="2" stroke-dasharray="5,4" points="${ptsA}"/>` : ''}
    <polyline fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="3,3" points="${ptsPt}"/>
    <polyline fill="none" stroke="#2563eb" stroke-width="2.8" points="${ptsPs}"/>
    <circle cx="${opX.toFixed(1)}" cy="${opY.toFixed(1)}" r="5.5" fill="#0f172a" stroke="#fff" stroke-width="2"/>
    <text x="${(opX + lblDx).toFixed(1)}" y="${lblY.toFixed(1)}" text-anchor="${lblAnchor}" font-size="10" font-weight="700" fill="#0f172a">Operasi: ${res.op.Q.toFixed(2)} m³/s, ${res.op.dpStatic.toFixed(0)} Pa</text>
    <text x="${(pad.l + pw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334155">Kadar Aliran Q (m³/s)</text>
    <text x="${pad.l + 6}" y="16" font-size="10.5" font-weight="700" fill="#334155">Tekanan Kipas (Pa) — Biru: ΔPs  |  Sian: ΔPt  |  Oren: K_sys ${hasSEF ? '|  Merah: K_sys + SEF' : ''} ${lockedA ? '|  Ungu: Kunci (A)' : ''}</text>
  </svg>`;
}

export function buildHTMLReport(rawRes, lockedA = null) {
  const res = rawRes.sensitivity ? rawRes : solveFanSystem(rawRes.params, true);
  const p = res.params;
  const op = res.op;
  const ac = res.acoustics;
  const st = res.structure;
  const ts = new Date().toLocaleString('ms-MY');

  const deltaStr = (cur, ref, unit = '', invertGood = false) => {
    if (!lockedA || ref === undefined) return '';
    const d = cur - ref;
    if (Math.abs(d) < 1e-4) return '<div class="delta">Δ 0</div>';
    const good = invertGood ? d < 0 : d > 0;
    return `<div class="delta ${good ? 'good' : 'bad'}">vs A: ${d > 0 ? '+' : ''}${d.toFixed(Math.abs(d) >= 10 ? 1 : 2)} ${unit}</div>`;
  };

  const diagRows =
    res.diagnostics.length === 0
      ? '<div class="box-ok">✓ Semua kriteria aerodinamik, AMCA 201 SEF, akustik, SFP &amp; struktur berada dalam julat sihat (Seimbang).</div>'
      : res.diagnostics
          .map((d) => `<div class="${d.level === 'error' ? 'box-err' : 'box-warn'}">${d.level === 'error' ? '⛔' : '⚠'} ${d.text}</div>`)
          .join('');

  const stationRows = op.stations
    .map((s, idx) => {
      const barW = Math.min(100, Math.max(4, (Math.max(0, s.aoaDeg) / 16) * 100));
      const barCol = s.aoaDeg > s.aoaStall ? '#ef4444' : s.aoaDeg > s.aoaStall - 2.5 ? '#f59e0b' : '#10b981';
      return `<tr>
        <td class="nw">${idx + 1} (${(s.s * 100).toFixed(0)}%)</td>
        <td class="nw">${s.rMm.toFixed(1)}</td>
        <td class="nw">${s.chordMm.toFixed(1)}</td>
        <td class="nw">${s.twistDeg.toFixed(1)}°</td>
        <td class="nw">${s.betaDeg.toFixed(1)}°</td>
        <td><strong>${s.aoaDeg.toFixed(1)}°</strong> <div class="mbar"><span style="width:${barW.toFixed(1)}%;background:${barCol}"></span></div></td>
        <td class="nw">${s.lamDeg.toFixed(1)}°</td>
        <td class="nw">${(s.solidity * 100).toFixed(0)}%</td>
        <td class="nw">${Math.round(s.Re).toLocaleString()}</td>
        <td class="nw">${s.cl.toFixed(2)} / ${s.cd.toFixed(3)}</td>
      </tr>`;
    })
    .join('');

  const statorRows = (res.sensitivity?.statorCompare || [])
    .map(
      (c) => `<tr>
      <td><strong>${c.fullLabel}</strong></td>
      <td class="nw">${c.Q.toFixed(2)} m³/s</td>
      <td class="nw">${c.dpStatic.toFixed(1)} Pa</td>
      <td class="nw">+${c.dpOgvRec.toFixed(1)} Pa</td>
      <td class="nw">${c.etaS.toFixed(1)}%</td>
      <td class="nw">${c.splDba.toFixed(1)} dBA</td>
    </tr>`
    )
    .join('');

  const sefRows = (res.sensitivity?.sefCompare || [])
    .map(
      (c) => `<tr>
      <td><strong>${c.label}</strong></td>
      <td class="nw">${c.Q.toFixed(2)} m³/s</td>
      <td class="nw">${c.dpStatic.toFixed(1)} Pa</td>
      <td class="nw">+${c.dpSefPa.toFixed(1)} Pa</td>
      <td class="nw">${c.etaS.toFixed(1)}%</td>
      <td class="nw">${c.splDba.toFixed(1)} dBA</td>
    </tr>`
    )
    .join('');

  const minCellMm = (p.tipClearance / 3).toFixed(2);
  const statorLabel = p.statorMode === 'ogv' ? `OGV Melengkung (${p.statorCount} bilah)` : p.statorMode === 'struts' ? `Topang Lurus (${p.statorCount} batang)` : 'Tiada Stator (Tube-Axial)';

  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Studio CAD Kipas HVAC v3.2.1 — ${res.configCode}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0f172a; max-width: 960px; margin: 20px auto; padding: 0 20px 40px; line-height: 1.48; background: #fff; font-size: 12px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #2563eb; padding-bottom: 10px; gap: 12px; flex-wrap: wrap; }
    .hdr h1 { margin: 0; font-size: 19px; color: #0f172a; }
    .meta { font-size: 11px; color: #475569; margin-top: 4px; }
    .code-pill { display: inline-block; background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; font-family: Consolas, monospace; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 10.5px; }
    .actions { display: flex; gap: 8px; }
    .btn { background: #2563eb; color: #fff; border: none; padding: 7px 12px; border-radius: 7px; font-weight: 700; cursor: pointer; font-size: 11px; }
    .btn-sec { background: #f1f5f9; color: #1e293b; border: 1px solid #cbd5e1; }
    h2 { font-size: 13.5px; color: #1d4ed8; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; margin: 20px 0 10px; text-transform: uppercase; letter-spacing: 0.4px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 12px; }
    .kpi { background: #0f172a; color: #f8fafc; border-radius: 10px; padding: 10px 11px 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 4px; }
    .kpi .lbl { font-size: 9.2px; color: #94a3b8; font-weight: 700; line-height: 1.25; letter-spacing: 0.2px; }
    .kpi .val { font-size: 16px; font-weight: 800; color: #38bdf8; font-family: Consolas, monospace; line-height: 1.2; white-space: nowrap; }
    .kpi .unit { font-size: 10.5px; font-weight: 700; color: #7dd3fc; }
    .kpi .sub { font-size: 9.5px; color: #cbd5e1; line-height: 1.3; }
    .delta { font-size: 9.5px; font-weight: 700; margin-top: 2px; }
    .delta.good { color: #34d399; }
    .delta.bad { color: #fb7185; }
    .narr { background: #f0f9ff; border-left: 4px solid #0284c7; padding: 9px 13px; border-radius: 0 8px 8px 0; margin: 12px 0; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11.2px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .nw { white-space: nowrap; }
    .box-ok { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 8px 12px; border-radius: 7px; font-weight: 600; margin-top: 6px; }
    .box-warn { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 8px 12px; border-radius: 7px; font-weight: 600; margin-top: 6px; }
    .box-err { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 7px; font-weight: 600; margin-top: 6px; }
    .mbar { height: 5px; background: #e2e8f0; border-radius: 4px; margin-top: 2px; overflow: hidden; }
    .mbar span { display: block; height: 100%; }
    details { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 12px; margin-top: 10px; background: #f8fafc; }
    summary { cursor: pointer; font-weight: 700; color: #0f172a; font-size: 12px; }
    .mono { font-family: Consolas, monospace; font-size: 10.8px; background: #f1f5f9; padding: 9px 11px; border-radius: 6px; white-space: pre-wrap; word-break: break-word; line-height: 1.45; }
    @media print { .actions { display: none; } body { margin: 0; padding: 0; } details, .kpi { break-inside: avoid; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1>Laporan Kejuruteraan Kipas Paksi Industri HVAC (v3.2.1)</h1>
      <div class="meta">
        <span class="code-pill">${res.configCode}</span> &nbsp;|&nbsp;
        Dijana: ${ts} &nbsp;|&nbsp; Penyelesai: BEM 3D 9-Stesen + OGV + AMCA 201 SEF
      </div>
    </div>
    <div class="actions">
      <button class="btn btn-sec" onclick="document.querySelectorAll('details').forEach(d=>d.open=!d.open)">Buka / Tutup Semua Rujukan</button>
      <button class="btn" onclick="window.print()">Cetak / Simpan PDF (A4)</button>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="lbl">Aliran Operasi (Q)</div>
      <div class="val">${op.Q.toFixed(2)} <span class="unit">m³/s</span></div>
      <div class="sub">${op.Qcmh.toFixed(0)} CMH • ${op.Qcfm.toFixed(0)} CFM</div>
      ${deltaStr(op.Q, lockedA?.op?.Q, 'm³/s')}
    </div>
    <div class="kpi">
      <div class="lbl">Tekanan Statik (ΔP<sub>s</sub>)</div>
      <div class="val">${op.dpStatic.toFixed(0)} <span class="unit">Pa</span></div>
      <div class="sub">ΔP<sub>t</sub> ${op.dpTotal.toFixed(0)} Pa • OGV +${op.dpOgvRec.toFixed(0)} Pa</div>
      ${deltaStr(op.dpStatic, lockedA?.op?.dpStatic, 'Pa')}
    </div>
    <div class="kpi">
      <div class="lbl">Kecekapan η<sub>s</sub> / η<sub>t</sub></div>
      <div class="val">${(op.etaS * 100).toFixed(1)}<span class="unit">%</span></div>
      <div class="sub">η<sub>t</sub> ${(op.etaT * 100).toFixed(1)}% • Motor ${(res.etaMotor * 100).toFixed(0)}%</div>
      ${deltaStr(op.etaS * 100, lockedA ? lockedA.op.etaS * 100 : undefined, '%')}
    </div>
    <div class="kpi">
      <div class="lbl">Kuasa Elektrik &amp; Aci</div>
      <div class="val">${res.pElecKw.toFixed(2)} <span class="unit">kW</span></div>
      <div class="sub">P<sub>aci</sub> ${(op.pShaftW / 1000).toFixed(2)} kW • ${res.current3PhA.toFixed(1)} A (415V)</div>
      ${deltaStr(res.pElecKw, lockedA?.pElecKw, 'kW', true)}
    </div>
    <div class="kpi">
      <div class="lbl">Specific Fan Power (SFP)</div>
      <div class="val">${res.sfpW.toFixed(0)} <span class="unit">W/(m³/s)</span></div>
      <div class="sub">${res.sfpClass.label}</div>
      ${deltaStr(res.sfpW, lockedA?.sfpW, 'W', true)}
    </div>
    <div class="kpi">
      <div class="lbl">Akustik (dBA @ 1m)</div>
      <div class="val">${ac.splDba.toFixed(1)} <span class="unit">dBA</span></div>
      <div class="sub">BPF ${ac.bpfHz.toFixed(0)} Hz • GCD(Z,S) = ${ac.gcdZS}</div>
      ${deltaStr(ac.splDba, lockedA?.acoustics?.splDba, 'dBA', true)}
    </div>
    <div class="kpi">
      <div class="lbl">AMCA 201 SEF &amp; L<sub>100%</sub></div>
      <div class="val">+${res.sef.dpSefPa.toFixed(0)} <span class="unit">Pa</span></div>
      <div class="sub">C<sub>SEF</sub> ${res.sef.cSef.toFixed(2)} • L<sub>100%</sub> ${res.sef.l100M.toFixed(2)} m</div>
      ${deltaStr(res.sef.dpSefPa, lockedA?.sef?.dpSefPa, 'Pa', true)}
    </div>
    <div class="kpi">
      <div class="lbl">Keselamatan Struktur</div>
      <div class="val">${st.safetyFactor.toFixed(1)}<span class="unit">× SF</span></div>
      <div class="sub">${st.sigmaTotMPa.toFixed(1)} MPa • ${st.material.short} • ${st.rotorMassKg.toFixed(1)} kg</div>
      ${deltaStr(st.safetyFactor, lockedA?.structure?.safetyFactor, '×')}
    </div>
  </div>

  <div class="narr"><strong>Naratif Sebab-Akibat:</strong> ${res.narrative}</div>

  <h2>1. Lembaran Penuh Parameter Input (Baris Tetap Perbandingan)</h2>
  <table>
    <tr><th>Parameter Rotor &amp; Bahan</th><th>Nilai</th><th>Parameter Profil, Operasi &amp; Pemasangan</th><th>Nilai</th></tr>
    <tr><td>Diameter Luar Rotor (2·r<sub>tip</sub>)</td><td>${res.diamMm.toFixed(1)} mm (r<sub>hub</sub> ${p.hubRadius} / span ${p.span})</td><td>Mod Pilinan (Twist)</td><td>${p.autoTwist ? `Free Vortex (${p.designRPM} RPM, V<sub>z</sub> ${p.designVz} m/s, α ${p.designAoA}°)` : `Manual (${p.rootTwist}° → ${p.tipTwist}°)`}</td></tr>
    <tr><td>Bilangan Bilah (Z) &amp; Solidity</td><td>${p.blades} bilah (σ<sub>mid</sub> = ${(res.midSolidity * 100).toFixed(0)}%)</td><td>Sudut Pilinan Root → Tip</td><td>${res.rootTwist.toFixed(1)}° → ${res.tipTwist.toFixed(1)}°</td></tr>
    <tr><td>Kord Pangkal / Taper / Mid-Bulge</td><td>${p.rootChord} mm / ${p.taper.toFixed(2)}× / ${p.midBulge.toFixed(2)}×</td><td>RPM Ujian (VFD) &amp; Halaju Sudut ω</td><td>${p.testRPM} RPM (ω = ${res.omega.toFixed(2)} rad/s, U<sub>tip</sub> = ${res.uTip.toFixed(1)} m/s)</td></tr>
    <tr><td>Sapuan (Sweep) &amp; |Λ| Maks</td><td>${p.sweepMode} (${p.sweep} mm, |Λ|<sub>maks</sub> = ${res.maxLam.toFixed(1)}°) / Lean ${p.axialLean} mm</td><td>Rintangan Saluran &amp; Efektif</td><td>K<sub>sys</sub> = ${p.kSys.toFixed(1)} | K<sub>eff</sub> = ${res.sef.kSysEff.toFixed(1)} Pa/(m³/s)²</td></tr>
    <tr><td>Camber &amp; Tebal C4 (Root → Tip)</td><td>f: ${p.rootCamber}% → ${p.tipCamber}% | t: ${p.rootThick}% → ${p.tipThick}%</td><td>Pemasangan AMCA 201 (SEF)</td><td>${res.sef.label} (ΔK = +${res.sef.dKSef.toFixed(1)}, ΔP<sub>SEF</sub> = +${res.sef.dpSefPa.toFixed(0)} Pa)</td></tr>
    <tr><td>Tebal Min. TE / Bore / Spinner</td><td>TE ${p.teMin} mm / Bore ${p.shaftBore} mm / Spin ${p.spinnerRatio}×</td><td>Mod Stator / OGV &amp; Jarak</td><td>${statorLabel}, Kord ${p.statorChord} mm, Axial Gap ${p.axialGap} mm</td></tr>
    <tr><td>Bahan Rotor &amp; Jisim Padu (.STEP)</td><td>${st.material.name} (${st.rotorMassKg.toFixed(2)} kg, σ<sub>y</sub>=${st.material.yieldMPa} MPa)</td><td>Tip Clearance, Re<sub>mid</sub> &amp; Mach</td><td>${p.tipClearance} mm (${p.tipTrim ? 'Trim' : 'No Trim'}) | Re ${Math.round(res.midRe).toLocaleString()} | M<sub>tip</sub> ${res.machTip.toFixed(3)}</td></tr>
  </table>

  <h2>2. Skematik Keratan Paksi 2D &amp; Diagnostik Automatik</h2>
  ${buildSchematicSVG(res)}
  ${diagRows}

  <h2>3. Lengkung Prestasi P-Q &amp; Petikan Keadaan Penyelesai</h2>
  ${buildPQSvg(res, lockedA)}
  <div class="mono" style="margin-top:8px;">INTERNAL_SOLVER_STATE: Q_op=${op.Q.toFixed(4)} m³/s | Q_free=${res.qFree.toFixed(4)} m³/s | dPs=${op.dpStatic.toFixed(2)} Pa | dPt=${op.dpTotal.toFixed(2)} Pa | dP_ogv=+${op.dpOgvRec.toFixed(2)} Pa | dP_SEF=+${res.sef.dpSefPa.toFixed(2)} Pa (C_SEF=${res.sef.cSef}, L100=${res.sef.l100M.toFixed(2)}m) | V_theta2=${op.vTheta2.toFixed(2)} m/s | Tork=${op.torqueNm.toFixed(3)} N·m | P_shaft=${op.pShaftW.toFixed(1)} W | AoA=[${res.aoaRange.min.toFixed(1)}°, ${res.aoaRange.max.toFixed(1)}°] | SPL=${ac.splDba.toFixed(2)} dBA (Base ${ac.lpBase.toFixed(1)}, Sweep ${fmtSign(ac.dLSweep)}, Tip ${fmtSign(ac.dLTip)}, RSI ${fmtSign(ac.dLRsi)}, SEF ${fmtSign(ac.dLSefNoise)}, Stall ${fmtSign(ac.dLStall)})</div>

  <h2>4. Lampiran Rujukan Kendiri &amp; Panduan SWFS (Klik untuk Buka)</h2>

  <details>
    <summary>4.1 Jadual Penuh 9-Stesen BEM (Taburan Jejari α, Λ, Solidity, Re, C<sub>L</sub> &amp; C<sub>D</sub>)</summary>
    <table>
      <tr><th class="nw">Stesen</th><th class="nw">r (mm)</th><th class="nw">Kord (mm)</th><th class="nw">Twist</th><th class="nw">β</th><th>α Sebenar</th><th class="nw">Λ Sweep</th><th class="nw">Solidity</th><th class="nw">Re</th><th class="nw">C<sub>L</sub> / C<sub>D</sub></th></tr>
      ${stationRows}
    </table>
  </details>

  <details>
    <summary>4.2 Analisis Kepekaan What-If: Mod Stator (OGV) &amp; Pemasangan AMCA 201 (SEF)</summary>
    <table>
      <tr><th>Konfigurasi Stator</th><th class="nw">Aliran Q</th><th class="nw">ΔP<sub>s</sub></th><th class="nw">Pemulihan OGV</th><th class="nw">η<sub>s</sub></th><th class="nw">Bunyi (1m)</th></tr>
      ${statorRows}
    </table>
    <table style="margin-top:10px;">
      <tr><th>Konfigurasi Pemasangan AMCA 201</th><th class="nw">Aliran Q</th><th class="nw">ΔP<sub>s</sub></th><th class="nw">Penalti ΔP<sub>SEF</sub></th><th class="nw">η<sub>s</sub></th><th class="nw">Bunyi (1m)</th></tr>
      ${sefRows}
    </table>
  </details>

  <details>
    <summary>4.3 Spesifikasi Persamaan Matematik, Pemalar &amp; AMCA 201 (Self-Study)</summary>
    <ul>
      <li><strong>Pemalar Udara (25–30°C):</strong> ρ = ${CONSTANTS.RHO_AIR} kg/m³, μ = 1.85×10<sup>-5</sup> Pa·s, c<sub>p</sub> = ${CONSTANTS.CP_AIR} J/(kg·K), halaju bunyi c = ${CONSTANTS.C_SOUND} m/s.</li>
      <li><strong>AMCA 201 System Effect Factor (SEF):</strong> ΔP<sub>SEF</sub> = C<sub>SEF</sub> · (½ ρ V<sub>out</sub>²) = ΔK<sub>SEF</sub> · Q² di mana ΔK<sub>SEF</sub> = C<sub>SEF</sub> · ρ / (2 A<sub>duct</sub>²). Panjang saluran lurus berkesan: L<sub>100%</sub> = 2.5 D<sub>e</sub> bagi V<sub>out</sub> ≤ 12.5 m/s, atau [2.5 + (V<sub>out</sub> − 12.5)/5] D<sub>e</sub> jika V<sub>out</sub> &gt; 12.5 m/s.</li>
      <li><strong>Pengasingan Geometri vs RPM Ujian:</strong> Sudut bilah θ(r) dijana daripada <em>designRPM</em> &amp; <em>designVz</em>, manakala titik operasi diselesaikan pada <em>testRPM</em>—mematuhi Hukum Afiniti (Q ∝ N, ΔP ∝ N², P ∝ N³).</li>
      <li><strong>BEM 3D + Weinig + Sweep:</strong> C<sub>L,eff</sub> = C<sub>L,raw</sub> · cos(Λ) · η<sub>cascade</sub>(σ). Apabila σ &gt; 0.85, η<sub>cascade</sub> = 1 / [1 + 0.95(σ − 0.85)<sup>1.55</sup>]. Seretan crossflow dan amaran diagnostik aktif apabila |Λ| &gt; 28°.</li>
      <li><strong>Pemulihan Pusaran OGV &amp; AMCA 210 / MS 1525:</strong> ΔP<sub>rec,OGV</sub> = η<sub>OGV</sub> · (½ ρ V<sub>θ2</sub>²); ΔP<sub>s</sub> = ΔP<sub>t</sub> − ½ ρ V<sub>out</sub>²; SFP = P<sub>elec</sub> / Q dalam W/(m³/s).</li>
      <li><strong>Jisim Padu &amp; Struktur:</strong> Jisim rotor dikira daripada isipadu pepejal penuh hab (1.0 − bore 85%) + spinner separuh elipsoid + Z bilah supaya selaras dengan Mass Properties fail .STEP dalam SolidWorks.</li>
    </ul>
  </details>

  <details>
    <summary>4.4 Had Kejujuran Model &amp; Jangkaan Sisihan Berbanding Simulasi SWFS 3D (±5% hingga ±15%)</summary>
    <table>
      <tr><th>Aspek Fizikal</th><th>Andaian Enjin Analitikal v3.2.1</th><th>Fenomena Sebenar dalam SWFS 3D</th><th>Sisihan Jangkaan</th></tr>
      <tr><td>Sifat Bendalir</td><td>Ketumpatan ρ malar (1.184 kg/m³)</td><td>Kebolehmampatan kecil apabila M<sub>tip</sub> &gt; 0.25</td><td>~1–3% pada kelajuan 2-kutub</td></tr>
      <tr><td>Aliran 3D &amp; Bucu</td><td>BEM kuasi-3D 9-stesen + korelasi OGV</td><td>Pusaran hujung &amp; interaksi olakan rotor-stator 3D penuh</td><td>±5–12% pada ΔP<sub>s</sub> &amp; Q<sub>op</sub></td></tr>
      <tr><td>System Effect (SEF)</td><td>Korelasi dinamik AMCA 201 (ΔK<sub>SEF</sub>)</td><td>Aliran sekunder 3D sebenar jika selekoh dimodelkan dalam CAD</td><td>±8–15% bergantung nisbah R/D</td></tr>
      <tr><td>Zon Stall Mendalam</td><td>Pemulihan pam emparan Gaussian (σ<sub>G</sub>=0.25)</td><td>Aliran berputar tidak mantap (rotating stall)</td><td>±10–15% berhampiran shutoff</td></tr>
    </table>
  </details>

  <details open>
    <summary>4.5 Panduan Langkah demi Langkah SolidWorks Flow Simulation (SWFS) &amp; Jadual Validasi</summary>
    <ol>
      <li><strong>Import Multi-Body .STEP:</strong> Muat turun <em>STEP: Himpunan CFD (Multi-Body)</em> dalam unit <strong>Milimeter (mm)</strong>. Ia mengandungi 3 jasad siap cantum: <em>Jasad 1 (Rotor B-Spline C2)</em>, <em>Jasad 2 (Duct + OGV tertanam kukuh)</em>, dan <em>Jasad 3 (Silinder MRF)</em>.</li>
      <li><strong>Component Control:</strong> Dalam SWFS Wizard (Internal Flow, Local Region Averaging), buka <em>Component Control</em> dan <strong>Disable Solid</strong> pada Jasad 3 (Silinder MRF).</li>
      <li><strong>Rotating Region (MRF):</strong> Tetapkan Jasad 3 sebagai Local Rotating Region pada halaju sudut tepat <strong>ω = ${res.omega.toFixed(2)} rad/s</strong> (${p.testRPM} RPM, paksi-Z).</li>
      <li><strong>Local Mesh Refinement:</strong> Kelegaan hujung = <strong>${p.tipClearance.toFixed(1)} mm</strong>. Letakkan <em>Local Mesh</em> ≤ <strong>${minCellMm} mm</strong> pada celah hujung dan permukaan bilah.</li>
      <li><strong>Boundary Conditions &amp; Goals:</strong> Tetapkan <em>Inlet Volume Flow = ${op.Q.toFixed(3)} m³/s</em> dan <em>Outlet Environment Pressure = 101,325 Pa</em>. Rekod Static/Total Pressure (Inlet &amp; Outlet) dan Torque (Z-axis).</li>
    </ol>
    <table>
      <tr><th>Parameter Validasi Silang</th><th>Ramalan Studio CAD v3.2.1</th><th>Keputusan SWFS 3D</th><th>Sisihan (%) &amp; Catatan</th></tr>
      <tr><td>Tekanan Statik ΔP<sub>s</sub> (Pa) pada Q = ${op.Q.toFixed(2)} m³/s</td><td>${op.dpStatic.toFixed(1)} Pa</td><td></td><td></td></tr>
      <tr><td>Tekanan Jumlah ΔP<sub>t</sub> (Pa)</td><td>${op.dpTotal.toFixed(1)} Pa</td><td></td><td></td></tr>
      <tr><td>Tork Aci Rotor (N·m) / Kuasa Aci (W)</td><td>${op.torqueNm.toFixed(2)} N·m / ${op.pShaftW.toFixed(0)} W</td><td></td><td></td></tr>
      <tr><td>Jisim Rotor (SolidWorks Mass Properties)</td><td>${st.rotorMassKg.toFixed(2)} kg (${st.material.short})</td><td></td><td></td></tr>
    </table>
  </details>
</body>
</html>`;
}

export function exportHTMLReport(res, lockedA = null) {
  const html = buildHTMLReport(res, lockedA);
  downloadFile(html, `Laporan_${res.configCode}.html`, 'text/html;charset=utf-8');
}

export function exportSWFSText(res) {
  const p = res.params;
  const op = res.op;
  const txt = `=== RINGKASAN PARAMETER & PANDUAN SWFS (STUDIO CAD KIPAS HVAC v3.2.1) ===
Kod Konfigurasi : ${res.configCode}
Tarikh          : ${new Date().toLocaleString('ms-MY')}

1. GEOMETRI UTAMA (UNIT: MILIMETER)
   - Diameter Luar Rotor : ${res.diamMm.toFixed(1)} mm (r_hub = ${p.hubRadius} mm, span = ${p.span} mm)
   - Bilangan Bilah (Z)  : ${p.blades} | Solidity Mid = ${(res.midSolidity * 100).toFixed(0)}%
   - Kord / Taper / Bulge: ${p.rootChord} mm / ${p.taper}x / ${p.midBulge}x
   - Sweep / |Λ| Maks    : ${p.sweepMode} (${p.sweep} mm, ${res.maxLam.toFixed(1)}°) / Lean ${p.axialLean} mm
   - Profil C4           : Camber ${p.rootCamber}%->${p.tipCamber}%, Tebal ${p.rootThick}%->${p.tipThick}%, TE ${p.teMin} mm
   - Mod Stator / OGV    : ${p.statorMode.toUpperCase()} (${p.statorCount} bilah, kord ${p.statorChord} mm, Axial Gap ${p.axialGap} mm)
   - Pemasangan AMCA 201 : ${res.sef.label} (ΔP_SEF = +${res.sef.dpSefPa.toFixed(1)} Pa, L100% = ${res.sef.l100M.toFixed(2)} m)

2. TETAPAN SOLIDWORKS FLOW SIMULATION (SWFS)
   - Fail Multi-Body STEP: Jasad 1=Rotor, Jasad 2=Duct+Stator, Jasad 3=Zon MRF (Disable Solid)
   - Rotating Region     : ω = ${res.omega.toFixed(2)} rad/s (${p.testRPM} RPM, paksi-Z)
   - Local Mesh Tip Gap  : <= ${(p.tipClearance / 3).toFixed(2)} mm
   - Titik Operasi Ujian : Q = ${op.Q.toFixed(3)} m³/s (${op.Qcmh.toFixed(0)} CMH) @ ΔPs = ${op.dpStatic.toFixed(1)} Pa

3. RAMALAN PENANDA ARAS (BEM 3D + OGV + AMCA 201 SEF)
   - ΔPs / ΔPt / OGV Rec : ${op.dpStatic.toFixed(1)} Pa / ${op.dpTotal.toFixed(1)} Pa / +${op.dpOgvRec.toFixed(1)} Pa
   - Kecekapan ηs / ηt   : ${(op.etaS * 100).toFixed(1)}% / ${(op.etaT * 100).toFixed(1)}%
   - Kuasa Aci / Elektrik: ${(op.pShaftW / 1000).toFixed(2)} kW / ${res.pElecKw.toFixed(2)} kW | SFP = ${res.sfpW.toFixed(0)} W/(m³/s)
   - Akustik / Struktur  : ${res.acoustics.splDba.toFixed(1)} dBA @ 1m (BPF ${res.acoustics.bpfHz.toFixed(0)} Hz) | SF = ${res.structure.safetyFactor.toFixed(1)}x (${res.structure.rotorMassKg.toFixed(2)} kg)`;
  downloadFile(txt, `SWFS_${res.configCode}.txt`, 'text/plain;charset=utf-8');
}

export function exportPQCSV(res) {
  const header = 'Q_m3s,Q_CMH,dP_Static_Pa,dP_Total_Pa,dP_SysIdeal_Pa,dP_SysEff_SEF_Pa,Eta_Static_pct,Eta_Total_pct,P_Shaft_W\n';
  const rows = res.curvePQ
    .map((c) => `${c.Q.toFixed(4)},${c.Qcmh.toFixed(1)},${c.dpStatic.toFixed(2)},${c.dpTotal.toFixed(2)},${c.dpSysIdeal.toFixed(2)},${c.dpSysEff.toFixed(2)},${(c.etaS * 100).toFixed(2)},${(c.etaT * 100).toFixed(2)},${c.pShaftW.toFixed(1)}`)
    .join('\n');
  downloadFile(header + rows, `Lengkung_PQ_${res.configCode}.csv`, 'text/csv;charset=utf-8');
}
