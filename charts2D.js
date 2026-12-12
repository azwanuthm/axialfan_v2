// Enjin Graf 2D Interaktif (HiDPI, Kursor Segerak, Kunci (A) Ungu Putus-Putus, Lengkung Delta & Pemetaan 4-Tab)
import { c4Surfaces, getChord, lerp } from './fanMath.js';

function prepCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(240, Math.round(rect.width || canvas.clientWidth || 300));
  const h = Math.max(140, Math.round(rect.height || canvas.clientHeight || 170));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

function drawGridAndAxes(ctx, pad, w, h, xLabel, yLabel, xMin, xMax, yMin, yMax) {
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.font = '10px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#64748b';

  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (ph * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    const val = yMax - ((yMax - yMin) * i) / 4;
    ctx.textAlign = 'right';
    ctx.fillText(Math.abs(val) >= 100 ? val.toFixed(0) : val.toFixed(1), pad.l - 5, y + 3);
  }

  for (let i = 0; i <= 4; i++) {
    const x = pad.l + (pw * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    const val = xMin + ((xMax - xMin) * i) / 4;
    ctx.textAlign = 'center';
    ctx.fillText(Math.abs(val) >= 10 ? val.toFixed(0) : val.toFixed(2), x, h - 6);
  }

  ctx.strokeStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, pad.t + ph);
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(xLabel, pad.l + pw, h - 18);
  ctx.textAlign = 'left';
  ctx.fillText(yLabel, pad.l + 4, pad.t - 6);

  return {
    pw,
    ph,
    toX: (v) => pad.l + ((v - xMin) / Math.max(1e-6, xMax - xMin)) * pw,
    toY: (v) => pad.t + ph - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * ph
  };
}

function drawPolyline(ctx, pts, toX, toY, color, width = 2.2, dash = []) {
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    const x = toX(pt.x);
    const y = toY(pt.y);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawHoverLine(ctx, hoverNorm, pad, pw, ph) {
  if (hoverNorm === null || hoverNorm < 0 || hoverNorm > 1) return null;
  const hx = pad.l + hoverNorm * pw;
  ctx.save();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(hx, pad.t);
  ctx.lineTo(hx, pad.t + ph);
  ctx.stroke();
  ctx.restore();
  return hx;
}

export function renderContextCharts({
  tab,
  res,
  lockedA,
  canvasTop,
  canvasBot,
  titleTopEl,
  titleBotEl,
  readoutEl,
  stationIdx,
  sensitivityVar,
  hoverNorm
}) {
  const pad = { l: 44, r: 16, t: 22, b: 28 };

  // TAB 1 (Rotor) & TAB 3 (Operasi & Duct): Lengkung P-Q & Kecekapan/Kuasa
  if (tab === 'rotor' || tab === 'ops') {
    titleTopEl.textContent = 'Lengkung Prestasi P-Q & Rintangan Sistem (K_sys)';
    titleBotEl.textContent = 'Kecekapan Statik (ηs), Jumlah (ηt) & Kuasa Aci';

    const maxQ = Math.max(res.qFree, lockedA ? lockedA.qFree : 0) * 1.05;
    const maxP = Math.max(
      res.shutoffPa,
      res.op.dpTotal * 1.25,
      lockedA ? lockedA.shutoffPa : 0
    ) * 1.12;

    // --- GRAF ATAS: P-Q ---
    const top = prepCanvas(canvasTop);
    const ax1 = drawGridAndAxes(top.ctx, pad, top.w, top.h, 'Aliran Q (m³/s)', 'Tekanan (Pa)', 0, maxQ, 0, maxP);

    // Rintangan sistem K_sys * Q^2
    const sysPts = res.curvePQ
      .map((c) => ({ x: c.Q, y: Math.min(maxP, c.dpSys) }))
      .filter((pt) => pt.y <= maxP);
    drawPolyline(top.ctx, sysPts, ax1.toX, ax1.toY, '#f59e0b', 1.8, [5, 4]);

    // Kunci (A) Rujukan Ungu Putus-Putus
    if (lockedA) {
      drawPolyline(
        top.ctx,
        lockedA.curvePQ.map((c) => ({ x: c.Q, y: Math.max(0, c.dpStatic) })),
        ax1.toX,
        ax1.toY,
        '#9333ea',
        1.8,
        [5, 4]
      );
      top.ctx.fillStyle = '#9333ea';
      top.ctx.beginPath();
      top.ctx.arc(ax1.toX(lockedA.op.Q), ax1.toY(Math.max(0, lockedA.op.dpStatic)), 4, 0, Math.PI * 2);
      top.ctx.fill();
    }

    // Lengkung Semasa: dpTotal (kelabu-biru lembut) & dpStatic (biru utama)
    drawPolyline(
      top.ctx,
      res.curvePQ.map((c) => ({ x: c.Q, y: Math.max(0, c.dpTotal) })),
      ax1.toX,
      ax1.toY,
      '#38bdf8',
      1.6,
      [3, 3]
    );
    drawPolyline(
      top.ctx,
      res.curvePQ.map((c) => ({ x: c.Q, y: Math.max(0, c.dpStatic) })),
      ax1.toX,
      ax1.toY,
      '#2563eb',
      2.5
    );

    // Titik Operasi Semasa
    const opX = ax1.toX(res.op.Q);
    const opY = ax1.toY(Math.max(0, res.op.dpStatic));
    top.ctx.fillStyle = '#0f172a';
    top.ctx.beginPath();
    top.ctx.arc(opX, opY, 5.2, 0, Math.PI * 2);
    top.ctx.fill();
    top.ctx.strokeStyle = '#ffffff';
    top.ctx.lineWidth = 1.8;
    top.ctx.stroke();

    // Legenda ringkas
    top.ctx.font = 'bold 9.5px Inter, sans-serif';
    top.ctx.textAlign = 'right';
    top.ctx.fillStyle = '#2563eb';
    top.ctx.fillText('— ΔPs', top.w - 14, 14);
    top.ctx.fillStyle = '#0284c7';
    top.ctx.fillText('·· ΔPt', top.w - 58, 14);
    top.ctx.fillStyle = '#d97706';
    top.ctx.fillText('-- K_sys', top.w - 100, 14);
    if (lockedA) {
      top.ctx.fillStyle = '#9333ea';
      top.ctx.fillText('-- Kunci(A)', top.w - 150, 14);
    }

    drawHoverLine(top.ctx, hoverNorm, pad, ax1.pw, ax1.ph);

    // --- GRAF BAWAH: Kecekapan & Kuasa ---
    const bot = prepCanvas(canvasBot);
    const ax2 = drawGridAndAxes(bot.ctx, pad, bot.w, bot.h, 'Aliran Q (m³/s)', 'Kecekapan (%)', 0, maxQ, 0, 100);

    if (lockedA) {
      drawPolyline(
        bot.ctx,
        lockedA.curvePQ.map((c) => ({ x: c.Q, y: c.etaS * 100 })),
        ax2.toX,
        ax2.toY,
        '#9333ea',
        1.7,
        [5, 4]
      );
    }
    drawPolyline(
      bot.ctx,
      res.curvePQ.map((c) => ({ x: c.Q, y: c.etaT * 100 })),
      ax2.toX,
      ax2.toY,
      '#0ea5e9',
      1.8,
      [4, 3]
    );
    drawPolyline(
      bot.ctx,
      res.curvePQ.map((c) => ({ x: c.Q, y: c.etaS * 100 })),
      ax2.toX,
      ax2.toY,
      '#10b981',
      2.4
    );

    // Garis tegak titik operasi
    bot.ctx.save();
    bot.ctx.strokeStyle = '#0f172a';
    bot.ctx.setLineDash([2, 2]);
    bot.ctx.beginPath();
    bot.ctx.moveTo(ax2.toX(res.op.Q), pad.t);
    bot.ctx.lineTo(ax2.toX(res.op.Q), pad.t + ax2.ph);
    bot.ctx.stroke();
    bot.ctx.restore();

    bot.ctx.font = 'bold 9.5px Inter, sans-serif';
    bot.ctx.textAlign = 'right';
    bot.ctx.fillStyle = '#059669';
    bot.ctx.fillText('— ηs (%)', bot.w - 14, 14);
    bot.ctx.fillStyle = '#0284c7';
    bot.ctx.fillText('-- ηt (%)', bot.w - 66, 14);

    drawHoverLine(bot.ctx, hoverNorm, pad, ax2.pw, ax2.ph);

    // Kursor bacaan segerak
    if (hoverNorm !== null) {
      const qHover = hoverNorm * maxQ;
      const nearest = res.curvePQ.reduce((best, c) => (Math.abs(c.Q - qHover) < Math.abs(best.Q - qHover) ? c : best), res.curvePQ[0]);
      readoutEl.textContent = `Kursor: Q=${nearest.Q.toFixed(2)} m³/s (${nearest.Qcmh.toFixed(0)} CMH) | ΔPs=${nearest.dpStatic.toFixed(0)} Pa | ηs=${(nearest.etaS * 100).toFixed(1)}% | P_aci=${(nearest.pShaftW / 1000).toFixed(2)} kW`;
    } else {
      readoutEl.textContent = `Titik Operasi: Q=${res.op.Q.toFixed(2)} m³/s @ ${res.op.dpStatic.toFixed(0)} Pa | Shutoff=${res.shutoffPa.toFixed(0)} Pa (Hump +${res.humpPct.toFixed(1)}%)`;
    }
    return;
  }

  // TAB 2 (Bilah & Profil): Keratan C4 + Segi Tiga Halaju & Taburan Jejari AoA/Twist
  if (tab === 'blade') {
    const st = res.op.stations[stationIdx] || res.op.stations[4];
    titleTopEl.textContent = `Keratan C4 & Segi Tiga Halaju (Stesen s=${(st.s * 100).toFixed(0)}%, r=${st.rMm.toFixed(0)}mm)`;
    titleBotEl.textContent = 'Taburan Jejari Sudut Serangan α(r) & Had Stall';

    // --- GRAF ATAS: Split Kiri (Profil C4) & Kanan (Segi Tiga Halaju) ---
    const top = prepCanvas(canvasTop);
    const ctx = top.ctx;
    const midX = top.w * 0.48;

    // Kiri: Profil C4
    const p = res.params;
    const thick = lerp(p.rootThick, p.tipThick, st.s);
    const camber = lerp(p.rootCamber, p.tipCamber, st.s);
    const chord = getChord(st.s, p);
    const { upper, lower } = c4Surfaces(camber, thick, chord, p.teMin, 28);
    const pts = [...upper.slice().reverse(), ...lower.slice(1)];
    const aw = midX - 24;
    const ay0 = top.h * 0.56;
    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(12, ay0);
    ctx.lineTo(12 + aw, ay0);
    ctx.stroke();
    ctx.strokeStyle = '#2563eb';
    ctx.fillStyle = 'rgba(37,99,235,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const x = 12 + pt.x * aw;
      const y = ay0 - pt.y * aw;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(`c=${chord.toFixed(0)}mm | f=${camber.toFixed(1)}% | t=${thick.toFixed(1)}%`, 10, 14);
    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px Inter, sans-serif';
    ctx.fillText(`Re=${Math.round(st.Re / 1000)}k | σ=${(st.solidity * 100).toFixed(0)}% | Λ=${st.lamDeg.toFixed(0)}°`, 10, top.h - 8);

    // Pemisah tengah
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(midX + 4, 8);
    ctx.lineTo(midX + 4, top.h - 8);
    ctx.stroke();

    // Kanan: Segi Tiga Halaju (U, Vz, W, Twist)
    const ox = midX + 20;
    const oy = top.h - 24;
    const maxV = Math.max(st.U, st.Vz, 8);
    const sc = Math.min((top.w - ox - 28) / maxV, (oy - 26) / maxV);
    const ux = ox + st.U * sc;
    const vy = oy - st.Vz * sc;

    const arrow = (x1, y1, x2, y2, col) => {
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 6 * Math.cos(ang - 0.4), y2 - 6 * Math.sin(ang - 0.4));
      ctx.lineTo(x2 - 6 * Math.cos(ang + 0.4), y2 - 6 * Math.sin(ang + 0.4));
      ctx.closePath();
      ctx.fill();
    };
    arrow(ox, oy, ux, oy, '#2563eb');
    arrow(ux, oy, ux, vy, '#10b981');
    arrow(ox, oy, ux, vy, '#6366f1');

    const twRad = (st.twistDeg * Math.PI) / 180;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + 68 * Math.cos(twRad), oy - 68 * Math.sin(twRad));
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(`β=${st.betaDeg.toFixed(1)}° | Twist=${st.twistDeg.toFixed(1)}° | α=${st.aoaDeg.toFixed(1)}°`, midX + 12, 14);
    ctx.fillStyle = '#2563eb';
    ctx.fillText(`U=${st.U.toFixed(1)}`, ox + 6, oy + 13);
    ctx.fillStyle = '#059669';
    ctx.fillText(`Vz=${st.Vz.toFixed(1)}`, ux - 22, (oy + vy) / 2);

    // --- GRAF BAWAH: Taburan Jejari AoA(s) vs Had Stall ---
    const bot = prepCanvas(canvasBot);
    const ax2 = drawGridAndAxes(bot.ctx, pad, bot.w, bot.h, 'Span Jejari (Root 0 → Tip 1)', 'Sudut (°)', 0, 1, -5, 22);

    // Zon had stall
    drawPolyline(
      bot.ctx,
      res.op.stations.map((s) => ({ x: s.s, y: s.aoaStall })),
      ax2.toX,
      ax2.toY,
      '#ef4444',
      1.6,
      [4, 3]
    );
    if (lockedA) {
      drawPolyline(
        bot.ctx,
        lockedA.op.stations.map((s) => ({ x: s.s, y: s.aoaDeg })),
        ax2.toX,
        ax2.toY,
        '#9333ea',
        1.7,
        [5, 4]
      );
    }
    drawPolyline(
      bot.ctx,
      res.op.stations.map((s) => ({ x: s.s, y: s.aoaDeg })),
      ax2.toX,
      ax2.toY,
      '#2563eb',
      2.4
    );

    // Titik stesen dipilih
    bot.ctx.fillStyle = '#0f172a';
    bot.ctx.beginPath();
    bot.ctx.arc(ax2.toX(st.s), ax2.toY(st.aoaDeg), 4.5, 0, Math.PI * 2);
    bot.ctx.fill();

    bot.ctx.font = 'bold 9.5px Inter, sans-serif';
    bot.ctx.textAlign = 'right';
    bot.ctx.fillStyle = '#2563eb';
    bot.ctx.fillText('— α Sebenar', bot.w - 14, 14);
    bot.ctx.fillStyle = '#ef4444';
    bot.ctx.fillText('-- Had Stall', bot.w - 86, 14);

    drawHoverLine(bot.ctx, hoverNorm, pad, ax2.pw, ax2.ph);
    readoutEl.textContent = `Stesen s=${(st.s * 100).toFixed(0)}%: α=${st.aoaDeg.toFixed(1)}° (Stall ${st.aoaStall.toFixed(1)}°) | CL=${st.cl.toFixed(2)} | CD=${st.cd.toFixed(3)} | Vθ₂=${st.vTheta2.toFixed(1)} m/s`;
    return;
  }

  // TAB 4 (Uji & Bedah): Lengkung Sensitiviti Trade-Off + Pecahan Kerugian & Akustik
  const sens = res.sensitivity;
  const top = prepCanvas(canvasTop);

  if (sensitivityVar === 'stator' && sens) {
    titleTopEl.textContent = 'Perbandingan Mod Stator (ηs % & ΔPs Pa)';
    const bars = sens.statorCompare;
    const maxEta = 90;
    const bw = (top.w - pad.l - pad.r) / 3;
    const ph = top.h - pad.t - pad.b;
    bars.forEach((b, i) => {
      const x = pad.l + i * bw + 12;
      const barW = Math.max(24, bw - 24);
      const bh = (b.etaS / maxEta) * ph;
      const y = pad.t + ph - bh;
      top.ctx.fillStyle = b.mode === res.params.statorMode ? '#2563eb' : '#94a3b8';
      top.ctx.fillRect(x, y, barW, bh);
      top.ctx.fillStyle = '#0f172a';
      top.ctx.font = 'bold 10px Inter, sans-serif';
      top.ctx.textAlign = 'center';
      top.ctx.fillText(`${b.etaS.toFixed(1)}%`, x + barW / 2, y - 5);
      top.ctx.fillStyle = '#475569';
      top.ctx.font = '9.5px Inter, sans-serif';
      top.ctx.fillText(b.label, x + barW / 2, top.h - 10);
      top.ctx.fillText(`${b.dpStatic.toFixed(0)}Pa`, x + barW / 2, top.h - 22);
    });
  } else if (sens) {
    const map = {
      sweep: { data: sens.sweepCurve, xLbl: 'Sweep (mm)', yLbl: 'Bunyi (dBA)', yKey: 'splDba', title: 'Trade-Off Sapuan Bilah vs Hingar (dBA) & Aliran' },
      rpm: { data: sens.rpmCurve, xLbl: 'RPM Ujian', yLbl: 'Kuasa Aci (kW)', yKey: 'pShaftKw', title: 'Hukum Afiniti: RPM Ujian vs Kuasa Aci (P ∝ N³)' },
      axialGap: { data: sens.gapCurve, xLbl: 'Jarak Paksi (mm)', yLbl: 'Bunyi RSI (dBA)', yKey: 'splDba', title: 'Kesan Jarak Paksi Rotor–Stator vs Hingar RSI' },
      blades: { data: sens.bladesCurve, xLbl: 'Bilangan Bilah (Z)', yLbl: 'Kecekapan ηs (%)', yKey: 'etaS', title: 'Pengoptimuman Bilangan Bilah vs Kecekapan ηs' }
    };
    const cfg = map[sensitivityVar] || map.sweep;
    titleTopEl.textContent = cfg.title;
    const xs = cfg.data.map((d) => d.x);
    const ys = cfg.data.map((d) => d[cfg.yKey]);
    const yMin = Math.min(...ys) * 0.92;
    const yMax = Math.max(...ys) * 1.06 + 0.5;
    const ax1 = drawGridAndAxes(top.ctx, pad, top.w, top.h, cfg.xLbl, cfg.yLbl, Math.min(...xs), Math.max(...xs), yMin, yMax);
    drawPolyline(top.ctx, cfg.data.map((d) => ({ x: d.x, y: d[cfg.yKey] })), ax1.toX, ax1.toY, '#2563eb', 2.4);

    // Tanda nilai semasa
    const curX = sensitivityVar === 'rpm' ? res.params.testRPM : sensitivityVar === 'axialGap' ? res.params.axialGap : sensitivityVar === 'blades' ? res.params.blades : res.params.sweep;
    const curY = sensitivityVar === 'rpm' ? res.op.pShaftW / 1000 : sensitivityVar === 'blades' ? res.op.etaS * 100 : res.acoustics.splDba;
    top.ctx.fillStyle = '#ef4444';
    top.ctx.beginPath();
    top.ctx.arc(ax1.toX(curX), ax1.toY(curY), 4.8, 0, Math.PI * 2);
    top.ctx.fill();
  }

  // --- GRAF BAWAH TAB 4: Pecahan Sumber Hingar & Pemulihan Tekanan ---
  titleBotEl.textContent = 'Pecahan Sumbangan Akustik (dBA) & Tekanan (Pa)';
  const bot = prepCanvas(canvasBot);
  const ac = res.acoustics;
  const items = [
    { lbl: 'Asas U_tip⁵', val: ac.lpBase, col: '#334155', unit: 'dBA' },
    { lbl: 'Sweep Fasa', val: ac.dLSweep, col: ac.dLSweep <= 0 ? '#10b981' : '#f59e0b', unit: 'dBA' },
    { lbl: 'Tip & Gap', val: ac.dLTip, col: '#f59e0b', unit: 'dBA' },
    { lbl: 'RSI Stator', val: ac.dLRsi, col: ac.gcdZS > 1 ? '#ef4444' : '#0ea5e9', unit: 'dBA' },
    { lbl: 'Stall/Sol', val: ac.dLStall + ac.dLSol, col: '#ef4444', unit: 'dBA' }
  ];

  const rowH = (bot.h - 24) / items.length;
  items.forEach((it, idx) => {
    const y = 14 + idx * rowH;
    bot.ctx.fillStyle = '#334155';
    bot.ctx.font = 'bold 10px Inter, sans-serif';
    bot.ctx.textAlign = 'left';
    bot.ctx.fillText(it.lbl, 10, y + 11);

    const barMaxW = bot.w - 145;
    const frac = idx === 0 ? Math.min(1, it.val / 95) : Math.min(1, Math.abs(it.val) / 10);
    bot.ctx.fillStyle = '#f1f5f9';
    bot.ctx.fillRect(86, y + 2, barMaxW, 12);
    bot.ctx.fillStyle = it.col;
    bot.ctx.fillRect(86, y + 2, Math.max(3, frac * barMaxW), 12);

    bot.ctx.fillStyle = '#0f172a';
    bot.ctx.textAlign = 'right';
    const sign = idx === 0 ? '' : (it.val >= 0 ? '+' : '');
    bot.ctx.fillText(`${sign}${it.val.toFixed(1)} ${it.unit}`, bot.w - 8, y + 11);
  });

  readoutEl.textContent = `Jumlah Akustik: ${ac.splDba.toFixed(1)} dBA @ 1m | BPF=${ac.bpfHz.toFixed(0)} Hz | GCD(Z,S)=${ac.gcdZS} | OGV Pulih: +${res.op.dpOgvRec.toFixed(1)} Pa`;
}
