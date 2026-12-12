// Enjin Paparan 3D Three.js — Tema Bright Studio (#F8FAFC) dengan Mod Keratan (Clipping)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export function createViewer(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf8fafc);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 5000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  // Pencahayaan Studio Cerah 3-Titik
  scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.25));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
  keyLight.position.set(360, 520, 480);
  keyLight.castShadow = true;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.85);
  fillLight.position.set(-400, -180, 260);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 1.0);
  rimLight.position.set(-220, 320, -450);
  scene.add(rimLight);

  // Grid Perspektif Halus di lantai (-Y)
  const grid = new THREE.GridHelper(1400, 35, 0xcbd5e1, 0xe2e8f0);
  grid.position.y = -320;
  scene.add(grid);

  // Satah Keratan (Clipping Plane) pada X = 0 untuk memeriksa kelegaan hujung, bore & OGV
  const sectionPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);

  // Kumpulan 3D Terurus
  const rotorGroup = new THREE.Group();
  const singleBladeGroup = new THREE.Group();
  const ductGroup = new THREE.Group();
  const mrfGroup = new THREE.Group();
  const flowGroup = new THREE.Group();
  const axisGroup = new THREE.Group();

  scene.add(rotorGroup, ductGroup, mrfGroup, flowGroup, axisGroup);

  function setCameraView(view, rTipMm = 250) {
    const dist = Math.max(320, rTipMm * 3.15);
    controls.target.set(0, 0, -20);
    if (view === 'front') camera.position.set(0, 0, dist);
    else if (view === 'back') camera.position.set(0, 0, -dist);
    else if (view === 'side') camera.position.set(dist, 0, -20);
    else if (view === 'top') camera.position.set(0, dist, -19.9);
    else camera.position.set(dist * 0.68, dist * 0.42, dist * 0.78);
    controls.update();
  }

  function updateGridY(rTipMm) {
    grid.position.y = -Math.max(220, rTipMm * 1.28);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  });

  return {
    scene,
    camera,
    renderer,
    controls,
    sectionPlane,
    rotorGroup,
    singleBladeGroup,
    ductGroup,
    mrfGroup,
    flowGroup,
    axisGroup,
    setCameraView,
    updateGridY
  };
}
