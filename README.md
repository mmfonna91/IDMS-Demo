# IDMS web (tampilan)

Tampilan IDMS untuk MiCE sebagai konsultan, dengan client sebagai pemeriksa dokumen. Dibuat dalam Next.js, React, dan TypeScript, dengan data contoh. Belum ada server: tidak ada login, penyimpanan, atau pengiriman yang sebenarnya, dan isi file tidak diunggah. Unduh Excel berfungsi penuh. Data kembali ke awal saat halaman dimuat ulang.

## Menjalankan
Perlu Node.js 22.18 atau lebih baru.

    npm install
    npm run dev        # http://localhost:3000
    npm test           # aturan status, tenggat, nama file, pengiriman
    npm run build
    npm run preview    # preview/dist, versi tanpa server

## Susunan
- `screens/`: satu file per layar.
- `components/`: menu, tabel, dialog, editor pesan.
- `lib/model.ts`: tipe data dan aturan.
- `lib/gepp.ts`: daftar deliverable asli proyek 2625 (GEPP Minahasa 150 MW), 2.206 judul. Nomor dokumen, tanggal rencana, dan penanggung jawabnya contoh yang dibuat otomatis di `lib/sample.ts`, karena tidak ada di file sumber. Dokumen yang dibuat pihak lain tidak diberi tanggal dan penanggung jawab.
- `lib/sample.ts`: dokumen contoh fiktif, terpisah untuk setiap proyek di `PROJECTS` (`lib/model.ts`). Bagian ini yang diganti dengan panggilan API.
- `app/`: alamat halaman Next.js. Warna tema ada di awal `app/globals.css`.
- `public/`: logo. Tulisan MiCE berasal dari Company Profile 2026; tulisan Enjinering disusun sendiri. Ganti dengan file logo resmi jika ada.

## Yang harus dipastikan sebelum menjadi sistem nyata
- Kode review, lama review client, jarak target resubmit dari tanggal terima terakhir, dan jarak reminder diatur per proyek di layar Project settings. Angka awalnya contoh.
- Hanya Document Control yang melihat transmittal dan Project settings, termasuk kode review. Demo punya dua login (`USERS` dan `LOGINS` di `lib/model.ts`): Document Control dan Engineer. Pemeriksaannya berjalan di browser dan kata sandinya bisa dibaca siapa pun di kode halaman, jadi ini bukan pengamanan. Login sebenarnya harus diperiksa server, yang juga menentukan hak akses dan menolak permintaan dari pengguna lain. Jangan pakai kata sandi demo di sistem nyata.
- Setiap dokumen punya penanggung jawab, yang hanya bisa diubah Document Control (di detail dokumen atau lewat impor document list). Reminder hanya menampilkan dokumen milik pengguna yang login, kecuali Document Control yang melihat semuanya. Halaman Reminders berisi semua proyek sekaligus, dengan jarak hari sesuai pengaturan tiap proyek. Server harus mengirim hanya dokumen milik pengguna itu.
- Nama proyek contoh mengikuti company profile MiCE. Client hanya disebut jenisnya, dan semua dokumen, nomor, tanggal, serta status dibuat-buat.
- Reminder hanya tampil di dalam aplikasi. Reminder lewat email perlu server.
- Impor document list (`lib/import.ts`) membaca .xlsx dan .csv di browser. Hasilnya belum disimpan.
- Arti dan akibat tiap kode contoh belum dikonfirmasi.
- Tenggat review awal 14 hari dan pola nomor transmittal (termasuk kode CST-CLT) adalah asumsi.
- Isi pesan disimpan sebagai HTML. Server harus membersihkannya sebelum disimpan atau ditampilkan ke pengguna lain.
- Aturan di `lib/model.ts` juga harus diperiksa di server.
- Change password belum dirancang.

## Website demo
- `development`: tempat semua perubahan. Setiap push menjalankan pemeriksaan tipe, test, dan `npm run preview`, tetapi tidak menerbitkan website.
- `production`: isi website demo. Setiap push menjalankan pemeriksaan yang sama, lalu menerbitkannya ke GitHub Pages. Isi branch ini hanya lewat penggabungan dari `development`.

Alurnya ada di `.github/workflows/pages.yml`. Di Settings > Pages, Source harus "GitHub Actions", dan di Settings > Environments > github-pages, branch `production` harus diizinkan.

Repositori dan websitenya publik. Jangan masukkan dokumen, nama, atau email asli.
