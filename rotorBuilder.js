// Pembina Geometri 3D Three.js (v3.2) — Benaman Pangkal Dinamik Sepadan .STEP, Resolusi Tinggi (32×48) & Normal Licin
import * as THREE from 'three';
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

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  group.clear();
}

function clampToTipRadius(q, rTip, enabled) {
  if (!enabled) return q;
  const radial = Math.hypot(q.x, q.y);
  if (radial > rTip) {
    const sc = rTip / radial;
    return { ...q, x: q.x * sc, y: q.y * sc };
  }
  return q;
}

function getAeroColor(s, stations) {
  if (!stations || stations.length === 0) return new THREE.Color(0x94a3b8);
  const idx = clamp(Math.round(clamp(s, 0, 1) * (stations.length - 1)), 0, stations.length - 1);
  const st = stations[idx];
  if (st.aoaDeg > st.aoaStall || st.aoaDeg < -2.0) return new THREE.Color(0xef4444);
  if (st.aoaDeg > st.aoaStall - 2.5 || st.aoaDeg < 0.5) return new THREE.Color(0xf59e0b);
  return new THREE.Color(0x10b981);
}

function buildBladeGeometry(p, stations, useHeatmap, embedRoot = true) {
  const nStations = 32;
  const count = 48;
  const n = count * 2;
  const rTip = p.hubRadius + p.span;
  const sStart = embedRoot ? -getRootEmbedMm(p) / Math.max(10, p.span) : 0;

  const positions = [];
  const colors = [];
  const indices = [];
  const firstRing = [];
  const lastRing = [];

  for (let j = 0; j < nStations; j++) {
    const s = lerp(sStart, 1.0, j / (nStations - 1));
    const sc = clamp(s, 0, 1);
    const thick = lerp(p.rootThick, p.tipThick, sc);
    const camber = lerp(p.rootCamber, p.tipCamber, sc);
    const chord = getChord(sc, p);
    const { upper, lower } = c4Surfaces(camber, thick, chord, p.teMin, count);
    const profile = [...upper.slice().reverse(), ...lower.slice(1)];
    const col = getAeroColor(sc, stations);

    for (const pt of profile) {
      const q = clampToTipRadius(transformSectionPoint(pt, s, p), rTip, p.tipTrim);
      positions.push(q.x, q.y, q.z);
      if (useHeatmap) colors.push(col.r, col.g, col.b);
      if (j === 0) firstRing.push(q);
      if (j === nStations - 1) lastRing.push(q);
    }
  }

  for (let j = 0; j < nStations - 1; j++) {
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      const a = j * n + i;
      const b = j * n + ni;
      const c = (j + 1) * n + ni;
      const d = (j + 1) * n + i;
      indices.push(a, b, d, b, c, d);
    }
  }

  // Penutup pangkal & hujung menggunakan puncak berasingan supaya normal permukaan bilah kekal licin
  const colR = getAeroColor(0, stations);
  const rc = transformSectionPoint({ x: 0.45, y: 0 }, sStart, p);
  const rootCenter = positions.length / 3;
  positions.push(rc.x, rc.y, rc.z);
  if (useHeatmap) colors.push(colR.r, colR.g, colR.b);

  const rootRingStart = positions.length / 3;
  for (const q of firstRing) {
    positions.push(q.x, q.y, q.z);
    if (useHeatmap) colors.push(colR.r, colR.g, colR.b);
  }
  for (let i = 0; i < n; i++) {
    const ni = (i + 1) % n;
    indices.push(rootCenter, rootRingStart + ni, rootRingStart + i);
  }

  const colT = getAeroColor(1, stations);
  const tc = clampToTipRadius(transformSectionPoint({ x: 0.45, y: 0 }, 1, p), rTip, p.tipTrim);
  const tipCenter = positions.length / 3;
  positions.push(tc.x, tc.y, tc.z);
  if (useHeatmap) colors.push(colT.r, colT.g, colT.b);

  const tipRingStart = positions.length / 3;
  for (const q of lastRing) {
    positions.push(q.x, q.y, q.z);
    if (useHeatmap) colors.push(colT.r, colT.g, colT.b);
  }
  for (let i = 0; i < n; i++) {
    const ni = (i + 1) % n;
    indices.push(tipCenter, tipRingStart + i, tipRingStart + ni);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (useHeatmap) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBladeRibs(p, clipPlanes) {
  const group = new THREE.Group();
  const rTip = p.hubRadius + p.span;
  const ribMat = new THREE.LineBasicMaterial({ color: 0x2563eb, clippingPlanes: clipPlanes });

  for (const s of [0.05, 0.5, 0.97]) {
    const thick = lerp(p.rootThick, p.tipThick, s);
    const camber = lerp(p.rootCamber, p.tipCamber, s);
    const chord = getChord(s, p);
    const { upper, lower } = c4Surfaces(camber, thick, chord, p.teMin, 32);
    const profile = [...upper.slice().reverse(), ...lower.slice(1)];
    const pts = profile.map((pt) => {
      const q = clampToTipRadius(transformSectionPoint(pt, s, p), rTip, p.tipTrim);
      return new THREE.Vector3(q.x, q.y, q.z);
    });
    pts.push(pts[0].clone());
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geo, ribMat));
  }
  return group;
}

function buildStatorVaneGeometry(p, zCenter) {
  const nStations = 14;
  const count = 28;
  const n = count * 2;
  const positions = [];
  const indices = [];
  const rInner = p.hubRadius * 0.85;
  const rOuter = p.hubRadius + p.span + p.tipClearance + 2.5;

  for (let j = 0; j < nStations; j++) {
    const s = j / (nStations - 1);
    const sec = getStatorSection3D(s, p, zCenter, count, rInner, rOuter);
    const profile = [...sec.upper.slice().reverse(), ...sec.lower.slice(1)];
    for (const q of profile) positions.push(q.x, q.y, q.z);
  }

  for (let j = 0; j < nStations - 1; j++) {
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      const a = j * n + i;
      const b = j * n + ni;
      const c = (j + 1) * n + ni;
      const d = (j + 1) * n + i;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function rebuildFlowOnly(res, viewer, showFlow) {
  disposeGroup(viewer.flowGroup);
  viewer.flowGroup.visible = showFlow;
  if (!showFlow) return;

  const p = res.params;
  const hubDepth = getHubDepthMm(p);
  const statorZCenter = -hubDepth / 2 - p.axialGap - p.statorChord * 0.5;
  const rMid = p.hubRadius + p.span * 0.58;
  const zIn = hubDepth / 2 + p.hubRadius * p.spinnerRatio + 90;
  const zRotor = 0;
  const zStator = p.statorMode === 'none' ? -hubDepth / 2 - 70 : statorZCenter;
  const zOut = zStator - (p.statorMode === 'none' ? 110 : p.statorChord + 95);

  const swirlStrength = clamp(res.op.vTheta2 / Math.max(2, res.op.Vz), 0.1, 0.85);
  const nLines = 6;

  for (let k = 0; k < nLines; k++) {
    const baseAngle = (2 * Math.PI * k) / nLines;
    const pts = [];
    const segs = 28;
    let theta = baseAngle;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = lerp(zIn, zOut, t);
      if (z < zRotor) {
        const dz = (zIn - zOut) / segs;
        let localSwirl = swirlStrength;
        if (p.statorMode === 'ogv' && z < zStator + p.statorChord * 0.3) {
          const recT = clamp((zStator + p.statorChord * 0.3 - z) / Math.max(15, p.statorChord), 0, 1);
          localSwirl = swirlStrength * (1 - 0.85 * recT);
        }
        theta += (localSwirl * dz) / Math.max(40, rMid);
      }
      pts.push(new THREE.Vector3(Math.cos(theta) * rMid, Math.sin(theta) * rMid, z));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 30, Math.max(1.4, rMid * 0.009), 6, false);
    const lineCol = res.sef.cSef >= 1.1 ? 0xf97316 : (p.statorMode === 'ogv' ? 0x0ea5e9 : 0xf59e0b);
    const tubeMat = new THREE.MeshBasicMaterial({ color: lineCol, transparent: true, opacity: 0.72 });
    viewer.flowGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    const endPt = pts[pts.length - 1];
    const prevPt = pts[pts.length - 2];
    const dir = new THREE.Vector3().subVectors(endPt, prevPt).normalize();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(4.5, rMid * 0.03), Math.max(12, rMid * 0.08), 10),
      new THREE.MeshBasicMaterial({ color: lineCol })
    );
    cone.position.copy(endPt);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    viewer.flowGroup.add(cone);
  }
}

export function rebuildScene3D(res, viewer, opts) {
  const p = res.params;
  const rTip = p.hubRadius + p.span;
  const hubDepth = getHubDepthMm(p);
  const clipPlanes = opts.sectionCut ? [viewer.sectionPlane] : [];

  disposeGroup(viewer.rotorGroup);
  disposeGroup(viewer.singleBladeGroup);
  disposeGroup(viewer.ductGroup);
  disposeGroup(viewer.mrfGroup);
  disposeGroup(viewer.axisGroup);

  viewer.updateGridY(rTip);

  const matColorMap = {
    al6061: 0xcbd5e1,
    al_adc12: 0x94a3b8,
    pa66gf30: 0x334155,
    sla_resin: 0x60a5fa
  };
  const bladeMat = new THREE.MeshStandardMaterial({
    color: opts.showHeatmap ? 0xffffff : (matColorMap[p.material] || 0xcbd5e1),
    vertexColors: opts.showHeatmap,
    roughness: p.material === 'pa66gf30' ? 0.58 : 0.36,
    metalness: p.material.startsWith('al') ? 0.32 : 0.06,
    side: THREE.DoubleSide,
    clippingPlanes: clipPlanes
  });

  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.25,
    side: THREE.DoubleSide,
    clippingPlanes: clipPlanes
  });

  // 1. ROTOR (pangkal bilah kini tertanam kukuh ke dalam hab, sepadan dengan .STEP)
  const bladeGeo = buildBladeGeometry(p, res.op.stations, opts.showHeatmap, true);
  viewer.singleBladeGroup.add(new THREE.Mesh(buildBladeGeometry(p, res.op.stations, false, false), bladeMat.clone()));

  for (let i = 0; i < p.blades; i++) {
    const wrap = new THREE.Group();
    const mesh = new THREE.Mesh(bladeGeo, bladeMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wrap.add(mesh);
    if (opts.showRibs) wrap.add(buildBladeRibs(p, clipPlanes));
    wrap.rotation.z = (2 * Math.PI * i) / p.blades;
    viewer.rotorGroup.add(wrap);
  }

  const hubMesh = new THREE.Mesh(new THREE.CylinderGeometry(p.hubRadius, p.hubRadius, hubDepth, 64), hubMat);
  hubMesh.rotation.x = Math.PI / 2;
  hubMesh.castShadow = true;
  viewer.rotorGroup.add(hubMesh);

  if (p.shaftBore > 0) {
    const boreRing = new THREE.Mesh(
      new THREE.CylinderGeometry(p.shaftBore / 2, p.shaftBore / 2, hubDepth + 1.5, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, clippingPlanes: clipPlanes })
    );
    boreRing.rotation.x = Math.PI / 2;
    viewer.rotorGroup.add(boreRing);
  }

  if (p.spinnerRatio > 0.05) {
    const spinGeo = new THREE.SphereGeometry(p.hubRadius, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
    spinGeo.scale(1, p.spinnerRatio, 1);
    const spinMesh = new THREE.Mesh(spinGeo, hubMat);
    spinMesh.rotation.x = Math.PI / 2;
    spinMesh.position.z = hubDepth / 2;
    spinMesh.castShadow = true;
    viewer.rotorGroup.add(spinMesh);
  }

  // 2. SELONGSONG (DUCT) + OGV / TOPANG
  const rInner = rTip + p.tipClearance;
  const wallThick = Math.max(5, Math.round(rInner * 0.032));
  const rOuter = rInner + wallThick;
  const flangeR = rOuter + Math.max(18, wallThick * 3.5);
  const flangeT = Math.max(6, wallThick);

  const zFront = hubDepth / 2 + p.hubRadius * p.spinnerRatio + 30;
  const statorZCenter = -hubDepth / 2 - p.axialGap - p.statorChord * 0.5;
  const zBack = p.statorMode === 'none' ? -hubDepth / 2 - 45 : statorZCenter - p.statorChord * 0.5 - 35;

  const ductMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    transparent: !opts.sectionCut,
    opacity: opts.sectionCut ? 0.92 : 0.22,
    roughness: 0.35,
    metalness: 0.2,
    side: THREE.DoubleSide,
    clippingPlanes: clipPlanes
  });

  const lathePts = [
    new THREE.Vector2(rInner, zBack),
    new THREE.Vector2(flangeR, zBack),
    new THREE.Vector2(flangeR, zBack + flangeT),
    new THREE.Vector2(rOuter, zBack + flangeT),
    new THREE.Vector2(rOuter, zFront - flangeT),
    new THREE.Vector2(flangeR, zFront - flangeT),
    new THREE.Vector2(flangeR, zFront),
    new THREE.Vector2(rInner, zFront),
    new THREE.Vector2(rInner, zBack)
  ];
  const ductGeo = new THREE.LatheGeometry(lathePts, 64);
  ductGeo.rotateX(Math.PI / 2);
  viewer.ductGroup.add(new THREE.Mesh(ductGeo, ductMat));

  if (p.statorMode !== 'none') {
    const podLen = p.statorChord + 22;
    const statorMat = new THREE.MeshStandardMaterial({
      color: p.statorMode === 'ogv' ? 0x2563eb : 0x475569,
      roughness: 0.42,
      metalness: 0.22,
      side: THREE.DoubleSide,
      clippingPlanes: clipPlanes
    });

    const podMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(p.hubRadius * 0.96, p.hubRadius * 0.96, podLen, 48),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3, clippingPlanes: clipPlanes })
    );
    podMesh.rotation.x = Math.PI / 2;
    podMesh.position.z = statorZCenter;
    viewer.ductGroup.add(podMesh);

    const vaneGeo = buildStatorVaneGeometry(p, statorZCenter);
    for (let i = 0; i < p.statorCount; i++) {
      const vaneMesh = new THREE.Mesh(vaneGeo, statorMat);
      vaneMesh.rotation.z = (2 * Math.PI * i) / p.statorCount;
      viewer.ductGroup.add(vaneMesh);
    }
  }
  viewer.ductGroup.visible = opts.showDuct;

  // 3. ZON MRF (SWFS Rotating Region)
  const rMRF = rTip + p.tipClearance * 0.5;
  const zTop = hubDepth / 2 + p.hubRadius * p.spinnerRatio + 10;
  const zBot = -hubDepth / 2 - Math.max(8, p.axialGap * 0.48);
  const mrfLen = zTop - zBot;
  const mrfMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rMRF, rMRF, mrfLen, 48),
    new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      clippingPlanes: clipPlanes
    })
  );
  mrfMesh.rotation.x = Math.PI / 2;
  mrfMesh.position.z = 0.5 * (zTop + zBot);
  viewer.mrfGroup.add(mrfMesh);

  const mrfWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.CylinderGeometry(rMRF, rMRF, mrfLen, 24)),
    new THREE.LineBasicMaterial({ color: 0x0891b2, transparent: true, opacity: 0.65 })
  );
  mrfWire.rotation.x = Math.PI / 2;
  mrfWire.position.z = 0.5 * (zTop + zBot);
  viewer.mrfGroup.add(mrfWire);
  viewer.mrfGroup.visible = opts.showMRF;

  // 4. ALIRAN UDARA
  rebuildFlowOnly(res, viewer, opts.showFlow);

  // 5. ANAK PANAH ARAH ALIRAN & PUTARAN CCW
  const arrowLen = Math.max(70, rTip * 0.45);
  viewer.axisGroup.add(
    new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0, zFront + arrowLen + 15),
      arrowLen,
      0x2563eb,
      arrowLen * 0.25,
      arrowLen * 0.14
    )
  );
  const arcR = p.hubRadius + p.span * 0.35;
  const arcZ = zFront + 12;
  const arcPts = [];
  for (let i = 0; i <= 20; i++) {
    const a = lerp(Math.PI * 0.15, Math.PI * 0.72, i / 20);
    arcPts.push(new THREE.Vector3(Math.cos(a) * arcR, Math.sin(a) * arcR, arcZ));
  }
  viewer.axisGroup.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arcPts),
      new THREE.LineBasicMaterial({ color: 0xf97316 })
    )
  );
  const tipPt = arcPts[arcPts.length - 1];
  const tang = new THREE.Vector3(-Math.sin(Math.PI * 0.72), Math.cos(Math.PI * 0.72), 0).normalize();
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(5, rTip * 0.03), Math.max(14, rTip * 0.08), 10),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  cone.position.copy(tipPt);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tang);
  viewer.axisGroup.add(cone);
}
