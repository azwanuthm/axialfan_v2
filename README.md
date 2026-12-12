# Studio CAD Kipas Paksi Industri HVAC (v3.0)

Makmal maya berasaskan klien (*client-side*) untuk reka bentuk aerodinamik, akustik, struktur, dan penjanaan fail CAD **Multi-Body `.STEP` / `.STL`** bagi kipas paksi industri HVAC (*Vane-Axial* & *Tube-Axial*).

## Ciri Utama v3.0
- **Enjin Fizik BEM 3D (9-Stesen) Berganding:** Lengkung P-Q penuh (sifar *double-hump*), penyelesaian titik operasi secara *bisection* (28 lelaran), kesan 3D *sweep*, sekatan kekisi *Weinig*, pemulihan pusaran **OGV (Outlet Guide Vanes)**, Hukum Afiniti (geometri bilah diasingkan daripada RPM ujian), metrik **SFP (MS 1525)**, akustik **RSI ($Z:S$ & Axial Gap)**, serta semakan tegasan emparan bahan rotor.
- **4 Pratetap Industri HVAC 50 Hz (IEC):** Vane-Axial AHU Ø500mm (4-kutub), Jet Fan Terowong Ø400mm (2-kutub), Ekzos Kilang Ø750mm (6-kutub), dan Kondenser Tekanan Tinggi Ø450mm (4-kutub).
- **Antaramuka *Bright Studio* 4-Tab:** Aliran kerja jurutera (`1. Rotor` → `2. Bilah` → `3. Operasi` → `4. Uji`), perbandingan **`Kunci (A)`** dengan lengkung delta, paparan layar lebar **`⤢ Besarkan`**, mod keratan (`Keratan`), peta warna *stall* 3D, animasi aliran pusaran, dan pratonton zon **MRF (Rotating Region)**.
- **Eksport `.STEP` Multi-Body Sedia SWFS:** Mengeksport 3 jasad berasingan (*Rotor + Selongsong/OGV + Silinder MRF*) dalam satu fail `.STEP` (unit mm) menggunakan `replicad` + `OpenCascade WASM`.
- **Laporan Perbandingan `.HTML` 1-Klik Luar Talian:** Berstruktur dua zon (Zon A teras perbandingan baris tetap + Zon B rujukan *self-study* & panduan SWFS boleh lipat), sedia dicetak ke PDF A4 tanpa sambungan internet.

## Pemasangan & Deploy (GitHub → Vercel → Google Sites)
```bash
npm install
npm run dev
npm run build
```
1. Muat naik keseluruhan folder projek ke repositori GitHub.
2. Import repositori tersebut di [Vercel](https://vercel.com) (Framework: **Vite**).
3. Fail `vercel.json` sudah disertakan pengepala `frame-ancestors *` supaya URL Vercel boleh disemat terus menggunakan **Embed URL** dalam Google Sites.
