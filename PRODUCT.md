# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Next.js 15 (App Router, React 19, TypeScript Strict Mode), Tailwind CSS v4, Hono (`hono/vercel`) RPC API, Drizzle ORM + PostgreSQL (Neon/Supabase), Better Auth, dan TanStack Query v5.

## Users

Mahasiswa tingkat akhir di perguruan tinggi Indonesia yang sedang menyusun skripsi atau tugas akhir: mulai dari validasi topik, sintesis literatur, penulisan naskah bab per bab, pencatatan bimbingan, penyelesaian tiket revisi dosen, hingga menjaga ritme dan anggaran operasional skripsi.

## Product Purpose

SKRIPSI.OS menyatukan seluruh siklus kerja skripsi dalam satu ruang kerja relasional yang cepat: perencanaan riset (`/riset`), pustaka dan penulisan naskah (`/pustaka`, `/naskah`), manajemen bimbingan dan antrean tugas jeda tunggu (`/bimbingan`), serta ritme menulis dan pelacakan biaya (`/ritme`).

## Positioning

Bukan sekadar editor teks atau manajer tugas generik: setiap masukan dosen pembimbing dapat diubah langsung menjadi tiket revisi yang tertaut ke bab dan snapshot versi tertentu, dan status bab `Menunggu Koreksi Dosen` secara otomatis memunculkan antrean tugas paralel agar progres mahasiswa tidak terhenti.

## Operating Context

- Seluruh label antarmuka, navigasi, kondisi kosong, dan istilah akademik menggunakan Bahasa Indonesia yang lugas dan natural.
- Mendukung pintasan papan ketik `Cmd/Ctrl+K` untuk bilah perintah global dan `Cmd/Ctrl+S` untuk snapshot versi instan.
- Dijalankan untuk target performa sub-100ms dengan autosave ter-debounce (`800ms`) dan cadangan lokal IndexedDB (`idb-keyval`).

## Capabilities and Constraints

- Bahasa kode, tipe, komentar, dan skema basis data: TypeScript ketat (`strict: true`).
- Tanpa perpustakaan animasi berat (`framer-motion` / `gsap` dilarang), tanpa gradien dekoratif, tanpa `backdrop-blur`, dan tanpa konten dummy/AI slop.
- Empat modul utama saling terhubung secara relasional di PostgreSQL melalui Drizzle ORM.

## Brand Commitments

- Nama produk: **SKRIPSI.OS**
- Estetika terkunci: **Editorial Neo-Brutalism** dengan palet **Ivory Burgundy** (distribusi disiplin 60 / 30 / 10).

## Product Principles

1. Keterhubungan relasional lebih utama daripada halaman statis yang terpisah.
2. Kecepatan respons `0ms` melalui pembaruan optimistik dan bundle klien yang ramping.
3. Momentum tanpa jeda: waktu tunggu koreksi dosen langsung dialihkan ke pekerjaan paralel.
4. Kejujuran desain: kontras tinggi, hierarki tipografi akademik yang tegas, dan nol hiasan kosong.
