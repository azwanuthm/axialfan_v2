# Studio CAD Kipas Paksi Industri HVAC (v3.2)

Makmal maya berasaskan klien (*client-side*) untuk reka bentuk aerodinamik, akustik, struktur, **AMCA 201 System Effect Factor (SEF)**, dan penjanaan fail CAD **Multi-Body `.STEP` / `.STL`** bagi kipas paksi industri HVAC (*Vane-Axial* & *Tube-Axial*).

## Naik Taraf Utama v3.2
- **Integrasi AMCA 201 System Effect Factor (SEF) di Tab 3:** Simulasikan kesan pemasangan tapak (selekoh 90° outlet pada 0%/25%/50% $L_{100\%}$, plenum tanpa bellmouth, selekoh rapat inlet) dengan pengiraan automatik $\Delta P_{\text{SEF}}$, $\Delta K_{\text{SEF}}$, dan panjang berkesan $L_{100\%}$, serta perbandingan visual lengkung $K_{\text{sys}}$ ideal vs $K_{\text{sys,eff}}$ pada graf P-Q.
- **Pembaikan Kritikal CAD `.STEP` (`cad.worker.js`):**
  - Benaman pangkal stator/OGV (`0.85 × hubRadius`) dan dinding luar berkadar `wallThick * 0.5` — menghapuskan jurang terapung antara OGV dan pod motor.
  - Sambungan *Concentric Tip Trim* dinamik mengikut sagitta kelengkungan kord hujung.
  - Kesinambungan tangen $C^1$ pada *leading edge* aerofoil C4 menggunakan jiran permukaan sebenar.
  - Kunci sibuk (*busy-lock*) eksport `.STEP` dan eksport `.STL` selongsong yang sah walaupun paparan selongsong disembunyikan.
- **Susun Atur Padat *Single-Viewport* & Prestasi Tinggi:**
  - Panel kanan `360 px` dengan grid KPI `3×2`, sub-tab `[Graf | Diagnostik]`, susunan 2-lajur pada Tab 1 & 3, dan bar atas responsif tanpa pertindihan pada skrin 1366×768.
  - Pengasingan laluan kemas kini operasi (`testRPM`, `kSys`, `sefPreset`) daripada pembinaan semula jaringan 3D, serta penilaian sensitiviti atas permintaan (Tab 4 & laporan).
  - Lengkung **Kuasa Aci (kW)** pada paksi-Y kanan graf kecekapan, klip kanvas `ctx.clip()`, lencana `|Λ| maks` pada gelangsar sapuan, serta kursor segerak pada Tab 1, 2, 3 & 4.

## Pemasangan & Deploy (GitHub → Vercel → Google Sites)
```bash
npm install
npm run dev
npm run build
```
1. Muat naik isi folder projek ke repositori GitHub.
2. Import di [Vercel](https://vercel.com) (Framework: **Vite**).
3. Fail `vercel.json` membenarkan sematan **Embed URL** dalam Google Sites.
