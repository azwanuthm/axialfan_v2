// Pratetap Industri HVAC (50 Hz IEC Malaysia), Bahan Rotor & Senario Cabaran Mini

export const MATERIALS = {
  al6061: {
    id: 'al6061',
    name: 'Aluminium 6061-T6',
    short: 'Al-6061',
    rho: 2700,
    yieldMPa: 240,
    desc: 'Piawai bilah tuang/CNC HVAC; kukuh, tahan kakisan & ringan.'
  },
  al_adc12: {
    id: 'al_adc12',
    name: 'Aluminium Tuang ADC12',
    short: 'Al-ADC12',
    rho: 2740,
    yieldMPa: 150,
    desc: 'Aloi die-cast kos efektif untuk pengeluaran besar-besaran.'
  },
  pa66gf30: {
    id: 'pa66gf30',
    name: 'Poliamida PA66-GF30',
    short: 'PA66-GF30',
    rho: 1360,
    yieldMPa: 110,
    desc: 'Komposit gentian kaca 30%; jisim rendah & redaman getaran baik.'
  },
  sla_resin: {
    id: 'sla_resin',
    name: 'Resin Kejuruteraan SLA',
    short: 'SLA Resin',
    rho: 1180,
    yieldMPa: 55,
    desc: 'Untuk prototaip makmal cetakan 3D (had kelajuan rendah).'
  }
};

export const PRESETS = {
  ahu500: {
    id: 'ahu500',
    code: 'VA-500',
    title: 'Vane-Axial AHU 500mm',
    subtitle: 'Ø500mm • 1450 RPM (4-Kutub) • OGV 9',
    category: 'Saluran Utama AHU',
    note: 'Penanda aras saluran HVAC komersial (motor 4-kutub 50 Hz). Dilengkapi 9 bilah OGV melengkung untuk memulihkan tekanan pusaran keluar dan mencapai kecekapan statik tinggi.',
    values: {
      hubRadius: 105, span: 145, blades: 7, rootChord: 68, taper: 1.15, midBulge: 0.12,
      sweep: 26, sweepMode: 's-curve', axialLean: 6,
      rootCamber: 8.0, tipCamber: 4.5, rootThick: 12.0, tipThick: 6.0, teMin: 1.5,
      spinnerRatio: 1.1, shaftBore: 28, tipTrim: true, tipClearance: 2.0,
      autoTwist: true, designRPM: 1450, designVz: 11.5, designAoA: 4.5, rootTwist: 44, tipTwist: 20,
      testRPM: 1450, kSys: 85, statorMode: 'ogv', statorCount: 9, statorChord: 65, axialGap: 45,
      material: 'al6061'
    }
  },
  jet400: {
    id: 'jet400',
    code: 'JF-400',
    title: 'Jet Fan Terowong 400mm',
    subtitle: 'Ø400mm • 2900 RPM (2-Kutub) • OGV 11',
    category: 'Tujahan & Halaju Tinggi',
    note: 'Kipas pemacu parkir/terowong 2-kutub (2900 RPM). Menunjukkan trade-off nyata antara tujahan halaju keluar tinggi dengan kenaikan kuasa (SFP) serta tahap hingar dBA.',
    values: {
      hubRadius: 85, span: 115, blades: 9, rootChord: 56, taper: 1.10, midBulge: 0.10,
      sweep: 20, sweepMode: 'c-curve', axialLean: 4,
      rootCamber: 7.5, tipCamber: 4.0, rootThick: 12.0, tipThick: 6.0, teMin: 1.4,
      spinnerRatio: 1.2, shaftBore: 24, tipTrim: true, tipClearance: 1.8,
      autoTwist: true, designRPM: 2900, designVz: 20.0, designAoA: 4.5, rootTwist: 45, tipTwist: 21,
      testRPM: 2900, kSys: 155, statorMode: 'ogv', statorCount: 11, statorChord: 58, axialGap: 42,
      material: 'al6061'
    }
  },
  exhaust750: {
    id: 'exhaust750',
    code: 'EX-750',
    title: 'Ekzos Kilang 750mm',
    subtitle: 'Ø750mm • 960 RPM (6-Kutub) • Topang 4',
    category: 'Isipadu Besar / Tekanan Rendah',
    note: 'Kipas ekzos kilang & menara penyejuk 6-kutub (960 RPM) berbilah komposit PA66-GF30. Menggerakkan >11,000 CMH pada SFP yang amat jimat tanpa memerlukan OGV.',
    values: {
      hubRadius: 110, span: 265, blades: 5, rootChord: 88, taper: 0.95, midBulge: 0.08,
      sweep: 35, sweepMode: 's-curve', axialLean: 5,
      rootCamber: 7.0, tipCamber: 3.5, rootThick: 13.0, tipThick: 6.5, teMin: 2.0,
      spinnerRatio: 1.0, shaftBore: 32, tipTrim: true, tipClearance: 3.0,
      autoTwist: true, designRPM: 960, designVz: 9.5, designAoA: 4.5, rootTwist: 43, tipTwist: 18,
      testRPM: 960, kSys: 8.5, statorMode: 'struts', statorCount: 4, statorChord: 32, axialGap: 65,
      material: 'pa66gf30'
    }
  },
  condenser450: {
    id: 'condenser450',
    code: 'CD-450',
    title: 'Kondenser Tekanan Tinggi',
    subtitle: 'Ø450mm • 1450 RPM (4-Kutub) • OGV 11',
    category: 'Gegelung / Penapis Padat',
    note: 'Solidity tinggi (9 bilah lebar + 11 OGV) untuk melawan rintangan sistem berat seperti gegelung kondenser atau penapis HEPA tanpa mengalami stall.',
    values: {
      hubRadius: 110, span: 115, blades: 9, rootChord: 72, taper: 1.20, midBulge: 0.15,
      sweep: 24, sweepMode: 'c-curve', axialLean: 6,
      rootCamber: 8.5, tipCamber: 5.0, rootThick: 12.0, tipThick: 6.5, teMin: 1.5,
      spinnerRatio: 1.0, shaftBore: 28, tipTrim: true, tipClearance: 1.8,
      autoTwist: true, designRPM: 1450, designVz: 9.5, designAoA: 5.0, rootTwist: 46, tipTwist: 22,
      testRPM: 1450, kSys: 250, statorMode: 'ogv', statorCount: 11, statorChord: 68, axialGap: 48,
      material: 'al6061'
    }
  }
};

export const CHALLENGES = [
  {
    id: 'ogv_vs_struts',
    title: '1. Kesan OGV vs Topang Lurus',
    badge: 'Pemulihan Pusaran',
    desc: 'Kunci (A) pada Vane-Axial AHU 500mm, kemudian tukar Mod Stator kepada "Topang Lurus". Perhatikan kejatuhan ΔPs dan kecekapan statik ηs apabila tenaga pusaran keluar dibazirkan.',
    sweepVar: 'stator',
    apply: () => ({ preset: 'ahu500', overrides: { statorMode: 'struts' } })
  },
  {
    id: 'affinity_offdesign',
    title: '2. Hukum Afiniti (VFD +25% RPM)',
    badge: 'Q ∝ N • P ∝ N³',
    desc: 'Geometri bilah kekal dikunci pada 1450 RPM, tetapi kelajuan ujian VFD dinaikkan ke 1810 RPM (+25%). Semak bagaimana kuasa aci melonjak hampir 2 kali ganda (+95%) dan dBA naik ketara.',
    sweepVar: 'rpm',
    apply: () => ({ preset: 'ahu500', overrides: { testRPM: 1810 } })
  },
  {
    id: 'rsi_resonance',
    title: '3. Resonans Akustik RSI (Z = S = 7)',
    badge: 'Non-Coprime + Gap Rapat',
    desc: 'Menyamakan bilangan bilah rotor (Z=7) dengan bilah stator (S=7) serta merapatkan jarak paksi (18 mm) mencetuskan hentaman olakan serentak (+6 hingga +8 dBA tonal!).',
    sweepVar: 'axialGap',
    apply: () => ({ preset: 'ahu500', overrides: { statorMode: 'ogv', statorCount: 7, axialGap: 18 } })
  },
  {
    id: 'sweep_paradox',
    title: '4. Paradoks Sapuan Melampau',
    badge: 'Akustik vs Struktur',
    desc: 'Sapuan ke hadapan (+26 mm) menurunkan bunyi, tetapi menolak sapuan ke +75 mm mencetuskan seretan aliran silang (crossflow > 28°) dan merosotkan faktor keselamatan struktur (SF).',
    sweepVar: 'sweep',
    apply: () => ({ preset: 'ahu500', overrides: { sweepMode: 'c-curve', sweep: 75 } })
  }
];
