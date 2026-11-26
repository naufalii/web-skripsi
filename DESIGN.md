# Design System — SKRIPSI.OS (Editorial Neo-Brutalism)

## Visual World & Color Distribution (60 / 30 / 10)

Palet **Ivory Burgundy** diterapkan secara ketat:

- **60% Canvas (`--bg-canvas`: `#F8F5F0`)**: Latar utama viewport, kartu editorial, dan kanvas penyuntingan naskah.
- **30% Surface (`--bg-surface`: `#EDE6DD`)**: Bilah sisi, kepala tabel, dan strip blok sekunder.
- **Ink (`--ink-primary`: `#1B1416`)**: Teks utama, ikon, seluruh garis arsitektural `2px`–`2.5px`, dan bayangan keras.
- **10% Accent (`--accent-burgundy`: `#6E1F2F`)**: Hanya untuk tombol aksi utama, navigasi aktif, dan sorotan kritis.
- **Muted (`--text-muted`: `#9A8F89`)**: Metadata sekunder, stempel waktu, dan tingkat menengah peta konsistensi.
- **Status Dots (`--status-ok`: `#2D5A3D`, `--status-warn`: `#9A5B13`)**: Kotak indikator tajam `6px x 6px` di dalam lencana outline editorial.

## Neo-Brutalist Structural & Shadow Hierarchy

- **Shadow Discipline**: Hanya kartu level-atas utama & modal (`5px 5px 0px #1B1416`) serta tombol CTA primer (`3px 3px 0px #1B1416`) yang memiliki offset shadow. Tab, badge, input, dan tombol aksi sekunder datar tanpa bayangan.
- **Zero Nested Boxes**: Daftar item di dalam kartu dipisahkan dengan garis horizontal arsitektural (`divide-y-2` / `border-b-2 #1B1416`) di atas permukaan `#F8F5F0`.
- **Flush Tabs**: Tab menempel langsung pada garis bawah `border-b-2 #1B1416` tanpa bayangan melayang.
- **Corner Radius**: Tajam `0px`.

## Typography Pairing

- **Display / Editorial Headings**: `Fraunces`
- **UI / Body**: `Plus Jakarta Sans`
- **Data / Versi / Sitasi / Metrik**: `JetBrains Mono` dengan `font-variant-numeric: tabular-nums`
