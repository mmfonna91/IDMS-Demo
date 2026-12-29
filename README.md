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
- `lib/sample.ts`: data contoh fiktif, terpisah untuk setiap proyek di `PROJECTS` (`lib/model.ts`). Bagian ini yang diganti dengan panggilan API.
- `app/`: alamat halaman Next.js. Warna tema ada di awal `app/globals.css`.
- `public/`: logo. Tulisan MiCE berasal dari Company Profile 2026; tulisan Enjinering disusun sendiri. Ganti dengan file logo resmi jika ada.

## Yang harus dipastikan sebelum menjadi sistem nyata
- Kode review, lama review client, jarak target resubmit dari tanggal terima terakhir, dan jarak reminder diatur per proyek di layar Project settings. Angka awalnya contoh.
- Reminder hanya tampil di dalam aplikasi. Reminder lewat email perlu server.
- Impor document list (`lib/import.ts`) membaca .xlsx dan .csv di browser. Hasilnya belum disimpan.
- Arti dan akibat tiap kode contoh belum dikonfirmasi.
- Tenggat review awal 14 hari dan pola nomor transmittal (termasuk kode CST-CLT) adalah asumsi.
- Isi pesan disimpan sebagai HTML. Server harus membersihkannya sebelum disimpan atau ditampilkan ke pengguna lain.
- Aturan di `lib/model.ts` juga harus diperiksa di server.
- Change password belum dirancang.

## Website demo
Setiap push ke branch utama menjalankan `.github/workflows/pages.yml`: pemeriksaan tipe, test, lalu `npm run preview`, dan hasilnya diterbitkan ke GitHub Pages. Di Settings > Pages, Source harus "GitHub Actions".

Repositori dan websitenya publik. Jangan masukkan dokumen, nama, atau email asli.
