// Enjin Graf 2D Interaktif (v3.2.1): Kunci saiz bekas, reset keadaan ctx, Segi Tiga Halaju & Profil C4 bersih, Paksi-Y Kanan kW & SEF
import { c4Surfaces, getChord, lerp } from './fanMath.js';

function prepCanvas(canvas) {
  const parent = canvas.parentElement;
  const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(220, Math.round(rect.width || 320));
  const h = Math.max(120, Math.round(rect.height || 160));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // Tetapkan semula semua keadaan lukisan supaya tiada kebocoran antara Tab 1/2/3/4
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  return { ctx, w, h };
}

function drawGridAndAxes(ctx, pad, w, h, xLabel, yLabel, xMin, xMax, yMin, yMax, rightAxis = null) {
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.font = '9px Inter, system-ui, sans-serif';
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

    if (rightAxis) {
      const rVal = rightAxis.max - ((rightAxis.max - rightAxis.min) * i) / 4;
      ctx.save();
      ctx.fillStyle = rightAxis.color || '#ea580c';
      ctx.textAlign = 'left';
      ctx.fillText(rVal.toFixed(rVal >= 10 ? 0 : 2), pad.l + pw + 4, y + 3);
      ctx.restore();
    }
  }

  for (let i = 0; i <= 4; i++) {
    const x = pad.l + (pw * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    const val = xMin + ((xMax - xMin) * i) / 4;
    ctx.textAlign = 'center';
    ctx.fillText(Math.abs(val) >= 10 ? val.toFixed(0) : val.toFixed(2), x, pad.t + ph + 11);
  }

  ctx.strokeStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, pad.t + ph);
  ctx.lineTo(pad.l + pw, pad.t + ph);
  if (rightAxis) {
    ctx.moveTo(pad.l + pw, pad.t);
    ctx.lineTo(pad.l + pw, pad.t + ph);
  }
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 9px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(xLabel, pad.l + pw / 2, h - 3);
  ctx.textAlign = 'left';
  ctx.fillText(yLabel, pad.l + 4, pad.t - 6);

  return {
    pw,
    ph,
    toX: (v) => pad.l + ((v - xMin) / Math.max(1e-6, xMax - xMin)) * pw,
    toY: (v) => pad.t + ph - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * ph,
    toYR: rightAxis
      ? (v) => pad.t + ph - ((v - rightAxis.min) / Math.max(1e-6, rightAxis.max - rightAxis.min)) * ph
      : null
  };
}

function withClip(ctx, pad, pw, ph, fn) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.l, pad.t, pw, ph);
  ctx.clip();
  fn();
  ctx.restore();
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
  const pad = { l: 42, r: 14, t: 20, b: 30 };
  const padDual = { l: 42, r: 36, t: 20, b: 30 };

  // TAB 1 (Rotor) & TAB 3 (Operasi & SEF): Lengkung P-Q + Kecekapan & Kuasa Aci
  if (tab === 'rotor' || tab === 'ops') {
    const hasSEF = res.sef.cSef > 0;
    titleTopEl.textContent = hasSEF
      ? `Lengkung P-Q & Anjakan AMCA 201 SEF (${res.sef.short})`
      : 'Lengkung Prestasi P-Q & Rintangan Sistem (K_sys)';
    titleBotEl.textContent = 'Kecekapan Statik (ηs), Jumlah (ηt) & Kuasa Aci (kW)';

    const maxQ = Math.max(res.qFree, lockedA ? lockedA.qFree : 0) * 1.05;
    const maxP = Math.max(res.shutoffPa, res.op.dpTotal * 1.25, lockedA ? lockedA.shutoffPa : 0) * 1.12;

    const top = prepCanvas(canvasTop);
    const ax1 = drawGridAndAxes(top.ctx, pad, top.w, top.h, 'Aliran Q (m³/s)', 'Tekanan (Pa)', 0, maxQ, 0, maxP);

    withClip(top.ctx, pad, ax1.pw, ax1.ph, () => {
      drawPolyline(
        top.ctx,
        res.curvePQ.map((c) => ({ x: c.Q, y: c.dpSysIdeal })),
        ax1.toX,
        ax1.toY,
        '#f59e0b',
        hasSEF ? 1.5 : 1.9,
        [5, 4]
      );
      if (hasSEF) {
        drawPolyline(
          top.ctx,
          res.curvePQ.map((c) => ({ x: c.Q, y: c.dpSysEff })),
          ax1.toX,
          ax1.toY,
          '#ef4444',
          2.0,
          [4, 2]
        );
      }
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
      drawPolyline(
        top.ctx,
        res.curvePQ.map((c) => ({ x: c.Q, y: Math.max(0, c.dpTotal) })),
        ax1.toX,
        ax1.toY,
        '#38bdf8',
        1.5,
        [3, 3]
      );
      drawPolyline(
        top.ctx,
        res.curvePQ.map((c) => ({ x: c.Q, y: Math.max(0, c.dpStatic) })),
        ax1.toX,
        ax1.toY,
        '#2563eb',
        2.4
      );
      top.ctx.fillStyle = '#0f172a';
      top.ctx.beginPath();
      top.ctx.arc(ax1.toX(res.op.Q), ax1.toY(Math.max(0, res.op.dpStatic)), 4.8, 0, Math.PI * 2);
      top.ctx.fill();
      top.ctx.strokeStyle = '#fff';
      top.ctx.lineWidth = 1.6;
      top.ctx.stroke();
    });

    top.ctx.font = 'bold 8.5px Inter, sans-serif';
    top.ctx.textAlign = 'right';
    top.ctx.fillStyle = '#2563eb';
    top.ctx.fillText('— ΔPs', top.w - 12, 13);
    top.ctx.fillStyle = '#0284c7';
    top.ctx.fillText('·· ΔPt', top.w - 50, 13);
    top.ctx.fillStyle = hasSEF ? '#ef4444' : '#d97706';
    top.ctx.fillText(hasSEF ? '-- K+SEF' : '-- K_sys', top.w - 88, 13);
    if (lockedA) {
      top.ctx.fillStyle = '#9333ea';
      top.ctx.fillText('-- (A)', top.w - 138, 13);
    }
    drawHoverLine(top.ctx, hoverNorm, pad, ax1.pw, ax1.ph);

    // Graf Bawah: Kecekapan & Kuasa Aci
    const bot = prepCanvas(canvasBot);
    const maxKw = Math.max(
      0.5,
      ...res.curvePQ.map((c) => c.pShaftW / 1000),
      ...(lockedA ? lockedA.curvePQ.map((c) => c.pShaftW / 1000) : [0])
    ) * 1.15;

    const ax2 = drawGridAndAxes(
      bot.ctx,
      padDual,
      bot.w,
      bot.h,
      'Aliran Q (m³/s)',
      'Kecekapan (%)',
      0,
      maxQ,
      0,
      100,
      { min: 0, max: maxKw, color: '#ea580c' }
    );

    withClip(bot.ctx, padDual, ax2.pw, ax2.ph, () => {
      if (lockedA) {
        drawPolyline(
          bot.ctx,
          lockedA.curvePQ.map((c) => ({ x: c.Q, y: c.etaS * 100 })),
          ax2.toX,
          ax2.toY,
          '#9333ea',
          1.6,
          [5, 4]
        );
      }
      drawPolyline(bot.ctx, res.curvePQ.map((c) => ({ x: c.Q, y: c.pShaftW / 1000 })), ax2.toX, ax2.toYR, '#ea580c', 2.0);
      drawPolyline(bot.ctx, res.curvePQ.map((c) => ({ x: c.Q, y: c.etaT * 100 })), ax2.toX, ax2.toY, '#0ea5e9', 1.6, [4, 3]);
      drawPolyline(bot.ctx, res.curvePQ.map((c) => ({ x: c.Q, y: c.etaS * 100 })), ax2.toX, ax2.toY, '#10b981', 2.3);

      bot.ctx.save();
      bot.ctx.strokeStyle = '#0f172a';
      bot.ctx.setLineDash([2, 2]);
      bot.ctx.beginPath();
      bot.ctx.moveTo(ax2.toX(res.op.Q), padDual.t);
      bot.ctx.lineTo(ax2.toX(res.op.Q), padDual.t + ax2.ph);
      bot.ctx.stroke();
      bot.ctx.restore();
    });

    bot.ctx.font = 'bold 8.5px Inter, sans-serif';
    bot.ctx.textAlign = 'right';
    bot.ctx.fillStyle = '#ea580c';
    bot.ctx.fillText('— kW', bot.w - 38, 13);
    bot.ctx.fillStyle = '#059669';
    bot.ctx.fillText('— ηs%', bot.w - 76, 13);
    bot.ctx.fillStyle = '#0284c7';
    bot.ctx.fillText('-- ηt%', bot.w - 114, 13);
    drawHoverLine(bot.ctx, hoverNorm, padDual, ax2.pw, ax2.ph);

    if (hoverNorm !== null) {
      const qHover = hoverNorm * maxQ;
      const nearest = res.curvePQ.reduce((best, c) => (Math.abs(c.Q - qHover) < Math.abs(best.Q - qHover) ? c : best), res.curvePQ[0]);
      readoutEl.textContent = `Kursor: Q=${nearest.Q.toFixed(2)} m³/s | ΔPs=${nearest.dpStatic.toFixed(0)} Pa | ηs=${(nearest.etaS * 100).toFixed(1)}% | P_aci=${(nearest.pShaftW / 1000).toFixed(2)} kW`;
    } else {
      readoutEl.textContent = `Operasi: Q=${res.op.Q.toFixed(2)} m³/s @ ${res.op.dpStatic.toFixed(0)} Pa | P_aci=${(res.op.pShaftW / 1000).toFixed(2)} kW | Shutoff=${res.shutoffPa.toFixed(0)} Pa`;
    }
    return;
  }

  // TAB 2 (Bilah & Profil): Keratan C4 (Kiri) + Segi Tiga Halaju Penuh (Kanan) & Taburan AoA (Bawah)
  if (tab === 'blade') {
    const activeIdx =
      hoverNorm !== null
        ? Math.min(res.op.stations.length - 1, Math.max(0, Math.round(hoverNorm * (res.op.stations.length - 1))))
        : stationIdx;
    const st = res.op.stations[activeIdx] || res.op.stations[4];

    titleTopEl.textContent = `Profil C4 & Segi Tiga Halaju (s=${(st.s * 100).toFixed(0)}%, r=${st.rMm.toFixed(0)}mm)`;
    titleBotEl.textContent = 'Taburan Jejari Sudut Serangan α(r) vs Had Stall';

    const top = prepCanvas(canvasTop);
    const ctx = top.ctx;
    const midX = Math.round(top.w * 0.46);
    const p = res.params;

    // --- KIRI: Profil Aerofoil C4 (terklip kemas dalam separuh kiri) ---
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, midX - 2, top.h);
    ctx.clip();

    const thick = lerp(p.rootThick, p.tipThick, st.s);
    const camber = lerp(p.rootCamber, p.tipCamber, st.s);
    const chord = getChord(st.s, p);
    const { upper, lower } = c4Surfaces(camber, thick, chord, p.teMin, 28);
    const pts = [...upper.slice().reverse(), ...lower.slice(1)];
    const aw = Math.max(60, midX - 20);
    const ay0 = Math.round(top.h * 0.57);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, ay0);
    ctx.lineTo(8 + aw, ay0);
    ctx.stroke();

    ctx.strokeStyle = '#2563eb';
    ctx.fillStyle = 'rgba(37,99,235,0.16)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const x = 8 + pt.x * aw;
      const y = ay0 - pt.y * aw * 1.15;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText(`c=${chord.toFixed(0)}mm | f=${camber.toFixed(1)}% | t=${thick.toFixed(1)}%`, 6, 13);
    ctx.fillStyle = '#475569';
    ctx.font = '8.5px Inter, sans-serif';
    ctx.fillText(`Re=${Math.round(st.Re / 1000)}k | σ=${(st.solidity * 100).toFixed(0)}% | Λ=${st.lamDeg.toFixed(1)}°`, 6, top.h - 6);
    ctx.restore();

    // Garis pemisah menegak tengah
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midX, 6);
    ctx.lineTo(midX, top.h - 6);
    ctx.stroke();

    // --- KANAN: Segi Tiga Halaju (U, Vz, W & Garis Twist berskala penuh dalam bekas kanan) ---
    ctx.save();
    ctx.beginPath();
    ctx.rect(midX + 1, 0, top.w - midX - 1, top.h);
    ctx.clip();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText(`β=${st.betaDeg.toFixed(1)}° | Twist=${st.twistDeg.toFixed(1)}°`, midX + 8, 13);
    ctx.fillStyle = st.aoaDeg > st.aoaStall ? '#dc2626' : '#059669';
    ctx.fillText(`α=${st.aoaDeg.toFixed(1)}° (Stall ${st.aoaStall.toFixed(1)}°)`, midX + 8, 25);

    const padL = midX + 14;
    const padR = 40;
    const padT = 36;
    const padB = 22;
    const availW = Math.max(55, top.w - padL - padR);
    const availH = Math.max(45, top.h - padT - padB);

    const twRad = (st.twistDeg * Math.PI) / 180;
    const maxVHoriz = Math.max(st.U, 5);
    const maxVVert = Math.max(st.Vz, st.U * Math.tan(Math.min(1.25, twRad)) * 0.72, 5);
    const sc = Math.min(availW / maxVHoriz, availH / maxVVert);

    const ox = padL;
    const oy = top.h - padB;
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
      ctx.lineTo(x2 - 6 * Math.cos(ang - 0.42), y2 - 6 * Math.sin(ang - 0.42));
      ctx.lineTo(x2 - 6 * Math.cos(ang + 0.42), y2 - 6 * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();
    };

    // Garis merah putus-putus arah Kord/Twist (panjang berskala tepat dengan W)
    const wLen = Math.hypot(ux - ox, oy - vy);
    const twistLen = Math.min(wLen * 1.05, availW * 1.05);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + twistLen * Math.cos(twRad), oy - twistLen * Math.sin(twRad));
    ctx.stroke();
    ctx.restore();

    // Vektor U (biru), Vz (hijau), W (indigo)
    arrow(ox, oy, ux, oy, '#2563eb');
    arrow(ux, oy, ux, vy, '#10b981');
    arrow(ox, oy, ux, vy, '#6366f1');

    // Label U, Vz, W di luar sisi segitiga supaya tidak bertindih
    ctx.font = 'bold 8.5px Inter, sans-serif';
    ctx.fillStyle = '#2563eb';
    ctx.textAlign = 'center';
    ctx.fillText(`U=${st.U.toFixed(1)}`, (ox + ux) / 2, oy + 12);

    ctx.fillStyle = '#059669';
    ctx.textAlign = 'left';
    ctx.fillText(`Vz=${st.Vz.toFixed(1)}`, ux + 4, (oy + vy) / 2 + 3);

    ctx.fillStyle = '#4f46e5';
    ctx.textAlign = 'right';
    ctx.fillText(`W=${st.W.toFixed(1)}`, Math.max(ox + 34, (ox + ux) / 2 - 4), (oy + vy) / 2 - 5);
    ctx.restore();

    // --- BAWAH: Taburan Jejari AoA(r) vs Had Stall ---
    const bot = prepCanvas(canvasBot);
    const ax2 = drawGridAndAxes(bot.ctx, pad, bot.w, bot.h, 'Span Jejari (Root 0 → Tip 1)', 'Sudut (°)', 0, 1, -5, 22);

    withClip(bot.ctx, pad, ax2.pw, ax2.ph, () => {
      drawPolyline(bot.ctx, res.op.stations.map((s) => ({ x: s.s, y: s.aoaStall })), ax2.toX, ax2.toY, '#ef4444', 1.6, [4, 3]);
      if (lockedA) {
        drawPolyline(bot.ctx, lockedA.op.stations.map((s) => ({ x: s.s, y: s.aoaDeg })), ax2.toX, ax2.toY, '#9333ea', 1.7, [5, 4]);
      }
      drawPolyline(bot.ctx, res.op.stations.map((s) => ({ x: s.s, y: s.aoaDeg })), ax2.toX, ax2.toY, '#2563eb', 2.4);
      bot.ctx.fillStyle = '#0f172a';
      bot.ctx.beginPath();
      bot.ctx.arc(ax2.toX(st.s), ax2.toY(st.aoaDeg), 4.5, 0, Math.PI * 2);
      bot.ctx.fill();
    });

    bot.ctx.font = 'bold 8.5px Inter, sans-serif';
    bot.ctx.textAlign = 'right';
    bot.ctx.fillStyle = '#2563eb';
    bot.ctx.fillText('— α Sebenar', bot.w - 12, 13);
    bot.ctx.fillStyle = '#ef4444';
    bot.ctx.fillText('-- Had Stall', bot.w - 78, 13);

    drawHoverLine(bot.ctx, hoverNorm, pad, ax2.pw, ax2.ph);
    readoutEl.textContent = `${hoverNorm !== null ? 'Kursor ' : ''}s=${(st.s * 100).toFixed(0)}%: α=${st.aoaDeg.toFixed(1)}° (Stall ${st.aoaStall.toFixed(1)}°) | CL=${st.cl.toFixed(2)} | CD=${st.cd.toFixed(3)} | Λ=${st.lamDeg.toFixed(1)}°`;
    return;
  }

  // TAB 4 (Uji & Bedah): Lengkung Sensitiviti + Pecahan Akustik
  const sens = res.sensitivity;
  const top = prepCanvas(canvasTop);

  if ((sensitivityVar === 'stator' || sensitivityVar === 'sef') && sens) {
    const isSef = sensitivityVar === 'sef';
    titleTopEl.textContent = isSef ? 'Kesan AMCA 201 SEF terhadap Aliran Q (m³/s)' : 'Perbandingan Mod Stator (ηs % & ΔPs Pa)';
    const bars = isSef ? sens.sefCompare : sens.statorCompare;
    const maxVal = isSef ? Math.max(...bars.map((b) => b.Q)) * 1.18 : 90;
    const bw = (top.w - pad.l - pad.r) / bars.length;
    const ph = top.h - pad.t - pad.b;

    bars.forEach((b, i) => {
      const val = isSef ? b.Q : b.etaS;
      const x = pad.l + i * bw + 5;
      const barW = Math.max(16, bw - 10);
      const bh = (val / Math.max(0.1, maxVal)) * ph;
      const y = pad.t + ph - bh;
      const active = isSef ? b.id === res.params.sefPreset : b.mode === res.params.statorMode;
      top.ctx.fillStyle = active ? '#2563eb' : '#94a3b8';
      top.ctx.fillRect(x, y, barW, bh);
      top.ctx.fillStyle = '#0f172a';
      top.ctx.font = 'bold 9px Inter, sans-serif';
      top.ctx.textAlign = 'center';
      top.ctx.fillText(isSef ? `${val.toFixed(2)}` : `${val.toFixed(0)}%`, x + barW / 2, y - 4);
      top.ctx.fillStyle = '#475569';
      top.ctx.font = '8.5px Inter, sans-serif';
      top.ctx.fillText(b.label.slice(0, isSef ? 8 : 10), x + barW / 2, top.h - 10);
    });
  } else if (sens) {
    const map = {
      sweep: { data: sens.sweepCurve, xLbl: 'Sweep (mm)', yLbl: 'Bunyi (dBA)', yKey: 'splDba', title: 'Trade-Off Sapuan Bilah vs Hingar (dBA)' },
      rpm: { data: sens.rpmCurve, xLbl: 'RPM Ujian', yLbl: 'Kuasa Aci (kW)', yKey: 'pShaftKw', title: 'Hukum Afiniti: RPM Ujian vs Kuasa Aci (P ∝ N³)' },
      axialGap: {
        data: sens.gapCurve,
        xLbl: 'Jarak Paksi (mm)',
        yLbl: 'Bunyi RSI (dBA)',
        yKey: 'splDba',
        title: `Jarak Paksi vs Hingar RSI (${sens.gapSimMode.toUpperCase()})`
      },
      blades: { data: sens.bladesCurve, xLbl: 'Bilangan Bilah (Z)', yLbl: 'Kecekapan ηs (%)', yKey: 'etaS', title: 'Pengoptimuman Bilangan Bilah vs Kecekapan ηs' }
    };
    const cfg = map[sensitivityVar] || map.sweep;
    titleTopEl.textContent = cfg.title;
    const xs = cfg.data.map((d) => d.x);
    const ys = cfg.data.map((d) => d[cfg.yKey]);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const yMin = Math.min(...ys) * 0.92;
    const yMax = Math.max(...ys) * 1.06 + 0.5;
    const ax1 = drawGridAndAxes(top.ctx, pad, top.w, top.h, cfg.xLbl, cfg.yLbl, xMin, xMax, yMin, yMax);

    const curX =
      sensitivityVar === 'rpm'
        ? res.params.testRPM
        : sensitivityVar === 'axialGap'
        ? res.params.axialGap
        : sensitivityVar === 'blades'
        ? res.params.blades
        : res.params.sweep;
    const curY =
      sensitivityVar === 'rpm'
        ? res.op.pShaftW / 1000
        : sensitivityVar === 'blades'
        ? res.op.etaS * 100
        : sensitivityVar === 'axialGap'
        ? sens.gapCurRef
        : res.acoustics.splDba;

    withClip(top.ctx, pad, ax1.pw, ax1.ph, () => {
      drawPolyline(top.ctx, cfg.data.map((d) => ({ x: d.x, y: d[cfg.yKey] })), ax1.toX, ax1.toY, '#2563eb', 2.4);
      top.ctx.fillStyle = '#ef4444';
      top.ctx.beginPath();
      top.ctx.arc(ax1.toX(curX), ax1.toY(curY), 4.8, 0, Math.PI * 2);
      top.ctx.fill();
    });

    if (hoverNorm !== null) {
      drawHoverLine(top.ctx, hoverNorm, pad, ax1.pw, ax1.ph);
      const xHover = xMin + hoverNorm * (xMax - xMin);
      const near = cfg.data.reduce((b, d) => (Math.abs(d.x - xHover) < Math.abs(b.x - xHover) ? d : b), cfg.data[0]);
      readoutEl.textContent = `Kursor ${cfg.xLbl}: ${near.x} → ${cfg.yLbl}: ${near[cfg.yKey].toFixed(2)}`;
    }
  }

  titleBotEl.textContent = 'Pecahan Sumbangan Akustik (dBA @ 1m)';
  const bot = prepCanvas(canvasBot);
  const ac = res.acoustics;
  const items = [
    { lbl: 'Asas U_tip⁵', val: ac.lpBase, col: '#334155' },
    { lbl: 'Sweep Fasa', val: ac.dLSweep, col: ac.dLSweep <= 0 ? '#10b981' : '#f59e0b' },
    { lbl: 'Tip & Gap', val: ac.dLTip, col: '#f59e0b' },
    { lbl: 'RSI Stator', val: ac.dLRsi, col: ac.gcdZS > 1 ? '#ef4444' : '#0ea5e9' },
    { lbl: 'AMCA SEF', val: ac.dLSefNoise, col: ac.dLSefNoise > 0 ? '#f97316' : '#94a3b8' },
    { lbl: 'Stall/Sol', val: ac.dLStall + ac.dLSol, col: '#ef4444' }
  ];

  const rowH = (bot.h - 14) / items.length;
  items.forEach((it, idx) => {
    const y = 8 + idx * rowH;
    bot.ctx.fillStyle = '#334155';
    bot.ctx.font = 'bold 9px Inter, sans-serif';
    bot.ctx.textAlign = 'left';
    bot.ctx.fillText(it.lbl, 8, y + 10);

    const barMaxW = Math.max(40, bot.w - 134);
    const frac = idx === 0 ? Math.min(1, it.val / 95) : Math.min(1, Math.abs(it.val) / 10);
    bot.ctx.fillStyle = '#f1f5f9';
    bot.ctx.fillRect(76, y + 2, barMaxW, 10);
    bot.ctx.fillStyle = it.col;
    bot.ctx.fillRect(76, y + 2, Math.max(3, frac * barMaxW), 10);

    bot.ctx.fillStyle = '#0f172a';
    bot.ctx.textAlign = 'right';
    const sign = idx === 0 ? '' : (it.val >= 0 ? '+' : '');
    bot.ctx.fillText(`${sign}${it.val.toFixed(1)} dBA`, bot.w - 6, y + 10);
  });

  if (hoverNorm === null || sensitivityVar === 'stator' || sensitivityVar === 'sef') {
    readoutEl.textContent = `Akustik: ${ac.splDba.toFixed(1)} dBA @ 1m | BPF=${ac.bpfHz.toFixed(0)} Hz | GCD(Z,S)=${ac.gcdZS} | SEF +${res.sef.dpSefPa.toFixed(0)} Pa`;
  }
}
