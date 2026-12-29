# Panduan Mizan

## A. Jadikan APK untuk dicoba di HP

### Cara 1: lewat GitHub (tanpa install apa-apa)
1. Extract zip ini. Buat repository baru di github.com (boleh Private).
2. Upload **semua isi** folder `dompetku-app` ke repository itu, termasuk folder `.github` (folder ini kadang tersembunyi: di Mac tekan `Cmd + Shift + .`). Paling gampang pakai GitHub Desktop.
3. Buka tab **Actions** > **Build APK**. Kalau belum jalan sendiri, klik **Run workflow**. Tunggu sampai centang hijau.
4. Buka hasil run itu, di bagian **Artifacts** download **Mizan-APK**. Di dalamnya ada `app-debug.apk`.
5. Kirim APK ke HP Android, buka, izinkan "Install dari sumber ini".

Catatan: mulai versi 1.1, APK debug memakai kunci tetap (`android/app/debug.keystore`), jadi update bisa langsung ditimpa. Khusus pindah dari versi 1.0 ke 1.1, **backup data dulu**, uninstall, install 1.1, lalu Pulihkan backup.

### Cara 2: lewat Android Studio
1. Install Node.js 22 dan Android Studio versi terbaru.
2. Di folder project: `npm install`, lalu `npx cap sync android`, lalu `npx cap open android`.
3. Colok HP (USB debugging aktif), klik tombol Run.

## B. Upload ke Play Store
1. **Ganti App ID dulu.** Sekarang `com.dompetku.app`. ID ini permanen setelah terbit dan harus unik. Ganti jadi misalnya `com.namakamu.dompetku` di `capacitor.config.json` dan `android/app/build.gradle` (`applicationId`).
2. Di Android Studio: **Build > Generate Signed App Bundle / APK > Android App Bundle**, buat keystore baru. **Simpan file keystore dan password-nya baik-baik**, dipakai untuk update. Hasilnya file `.aab`.
3. Daftar di https://play.google.com/console (biaya satu kali USD 25, perlu verifikasi identitas).
4. Akun **personal** baru wajib closed testing dulu: minimal 12 tester selama 14 hari berturut-turut, baru bisa ajukan rilis publik.
5. Siapkan:
   - Ikon 512x512: sudah ada di `play-store/icon-512.png`
   - Feature graphic 1024x500 dan minimal 2 screenshot HP
   - URL privacy policy: `play-store/privacy-policy.html` (isinya dari `www/privasi.js`, buat ulang dengan `npm run privasi`), online-kan (GitHub Pages atau Netlify)
   - Isi form Data safety, content rating, dan deklarasi fitur finansial di Play Console sesuai kondisi aplikasi
6. Setiap kirim update, naikkan `versionCode` di `android/app/build.gradle`.

## C. Cara kerja scan
- OCR jalan di HP, gratis, tanpa internet, gambar tidak dikirim ke mana pun.
- Paling bagus untuk screenshot (QRIS, e-wallet, m-banking) dan struk cetak yang difoto terang dan lurus. Tulisan tangan atau struk pudar kemungkinan harus diisi manual.
- Nota panjang: penuhi layar kamera dengan nota dari ujung ke ujung. Bayangan tangan atau HP diratakan otomatis sebelum dibaca. Kalau ada beberapa angka total, pilihannya muncul di atas form untuk diketuk.
- Kategori ditebak dari kata kunci. Tambah kata kunci sendiri di menu **Kategori > Kata kunci**.

## D. Fitur baru v1.2 (cara pakai singkat)
- **Tombol logo di tengah**: Foto struk (kamera), Scan dari galeri, Catat manual, Transaksi berulang.
- **Transaksi berulang**: Setelan > Transaksi berulang > Tambah. Sesudah itu cukup tekan Catat (di Dashboard bagian "Belum dicatat", atau lewat tombol tengah). Ubah nominal di sini kalau harga berganti; catatan lama tidak ikut berubah.
- **Target tabungan**: tab Tabungan > Atur target. Berlaku mulai bulan yang sedang dibuka dan seterusnya.
- **Kata kunci kategori**: Setelan > Kategori > Ubah.
- **Notifikasi**: Setelan > Isi dan suara notifikasi. Setelah update ke 1.2, kalau tes kamera/notifikasi gagal di HP, cek izin Kamera dan Notifikasi di Pengaturan HP > Aplikasi > Mizan.
- Versi 1.2 memakai kunci debug yang sama, jadi APK bisa langsung menimpa 1.1 tanpa uninstall. Backup dulu tetap disarankan.

## E. Input suara (v1.3)
- **Tahan** tombol logo di tengah, bicara ("beli kopi lima belas ribu"), **lepas**. Geser ke atas sebelum melepas untuk membatalkan. **Ketuk sebentar** tetap membuka menu.
- Alternatif tanpa menahan: menu tengah > Catat dengan suara > bicara > Selesai.
- Hasil selalu muncul di form untuk dicek. Transaksi baru tersimpan setelah kamu menekan Simpan.
- Pertama kali, Android meminta izin mikrofon; setelah setuju, tahan tombol sekali lagi.
- Kalau muncul "butuh internet": paket bahasa Indonesia offline belum terpasang. Unduh di Pengaturan HP > Google > Layanan Ucapan / Bahasa.

## F. Anggaran, kunci PIN, backup otomatis (v1.4)
- **Anggaran**: Setelan > Anggaran per kategori > Atur. Berlaku dari bulan yang dibuka ke depan. Kamu diberi tahu saat pengeluaran mencapai 80% dan 100%.
- **Kunci PIN**: Setelan > Keamanan > Aktifkan kunci PIN (4 atau 6 digit). Sidik jari bisa diaktifkan setelahnya, PIN tetap jadi cadangan. Lupa PIN tidak bisa dipulihkan: satu-satunya jalan adalah menghapus data lalu memulihkan dari backup.
- **Backup otomatis**: Setelan > Backup otomatis > Pilih folder backup (pilih folder yang bisa kamu akses dari komputer / Google Drive). Cek sesekali bahwa file `mizan-auto-...json` benar-benar muncul di sana.
- Pengaturan kunci dan backup tidak ikut file backup; setelah memulihkan di HP baru, atur ulang PIN.

## G. Periode, grafik, dompet, notifikasi (v1.5)
- **Periode**: ketuk tanggal di atas Dashboard (Bulan ini, 3 bulan, Tahun ini, rentang bebas). Grafik, ringkasan, dan daftar transaksi ikut. “Bandingkan” menampilkan ▲▼ terhadap periode sebelumnya.
- **Grafik**: di Statistik pilih Minggu, Bulan, 3 Bulan, atau Tahun, lalu geser dengan panah. Ketuk batang untuk melihat nominalnya. Kategori bisa dilihat sebagai Bar, Donut, atau Treemap; ketuk kategori untuk menyorot, ketuk lagi untuk melihat transaksinya.
- **Kategori dan anggaran**: ketuk Atur di bagian Anggaran pada Beranda. Ketuk satu kategori untuk mengubah batas, warna, nama, dan kata kuncinya.
- **Dompet**: Setelan > Dompet & saldo. Isi “Saldo sekarang” dan Mizan menghitung sisanya. Pindah uang antar dompet pakai “Pindahkan saldo” (bukan transaksi biasa, jadi tidak mengubah pemasukan/pengeluaran).
- **Usulan dari notifikasi**: Setelan > Catat otomatis dari notifikasi > Aktifkan, lalu aktifkan akses notifikasi untuk Mizan di layar Android yang terbuka dan centang aplikasi bank/e-wallet. Kalau notifikasi sebuah aplikasi tidak muncul, tambahkan nama paketnya manual. Beberapa merek HP mematikan layanan latar belakang: kecualikan Mizan dari penghemat baterai.

## H. Widget "Catat suara" (v1.5.1)
- Tekan lama layar utama HP > Widget > Mizan > "Catat suara", lalu tempelkan. Atau tekan lama ikon Mizan dan pilih "Catat suara".
- Satu ketukan membuka Mizan dan langsung mendengarkan. Kalau kunci PIN/sidik jari aktif, masukkan dulu, setelah itu mic otomatis menyala. Android tidak mengizinkan widget merekam sendiri, jadi aplikasinya tetap terbuka sebentar untuk kamu cek dan simpan hasilnya.
- Saldo dompet vs cash flow: mengisi saldo dompet = saldo awal (tidak dihitung pemasukan). Pilih "Catat pemasukan" kalau uang itu memang penghasilan bulan ini.

## I. Tagihan, berulang otomatis, tag, peringatan pengeluaran
- **Tagihan & cicilan**: Setelan > Tagihan & cicilan > Tambah. Tekan Bayar untuk mencatat pengeluarannya; nominal boleh diubah saat membayar. Kalau pembayarannya sudah tercatat (misal dari usulan notifikasi), pilih "Sudah tercatat, tandai lunas saja" supaya tidak dobel. Menghapus transaksi pembayaran membuat tagihannya kembali belum dibayar.
- **Berulang otomatis**: Setelan > Transaksi berulang > ✎ > Catat otomatis sesuai jadwal (harian, mingguan, bulanan). Dicatat saat Mizan dibuka; jadwal yang terlewat ikut masuk dengan tanggal aslinya. Transaksi berulang lama tetap manual sampai kamu menyalakannya.
- **Tag**: isi di form catat, pisahkan dengan koma. Ketuk tag di tab Transaksi untuk menyaring, atau cari `#kantor`. Saat tersaring, ketuk **Ubah tag** untuk mengganti nama, menggabungkan, atau menghapus tag di semua catatan.
- **Peringatan pengeluaran**: muncul di Dashboard, pengaturannya di Setelan > Peringatan pengeluaran. Kenaikan membandingkan tanggal yang sama di bulan lalu, dengan jumlah hari yang sama. Dihitung di HP, tanpa internet.

## J. Widget baru dan pengingat otomatis
- **11 widget**: Total saldo, Anggaran, Arus kas, Target tabungan, Tagihan, Scan struk, Catat cepat, Catat suara, Hari gajian, Batas harian, dan Saran catatan. Tempelkan lewat Setelan > Widget layar utama, atau tekan lama layar utama HP > Widget > Mizan. Tekan lama widget lalu tarik tepinya untuk mengubah ukuran; isinya menyesuaikan.
- **Terang/gelap** mengikuti Setelan > Tampilan di Mizan. Pilih "Ikut HP" kalau mau mengikuti HP.
- **Ikon mata** di widget Total saldo menyembunyikan atau menampilkan nominal di semua widget.
- **Hari gajian** diatur di Setelan > Hari gajian (tanggal 1 sampai 31; bulan yang lebih pendek memakai hari terakhirnya). Laporan tetap per bulan kalender.
- **Batas harian** diatur di halaman Anggaran.
- **Scan struk** membuka pilihan kamera atau galeri di Mizan. Hasil scan dan suara selalu kamu cek dulu sebelum disimpan.
- **Nominal di widget** terlihat tanpa PIN Mizan. Matikan di Setelan > Widget layar utama kalau tidak mau. Kalau kunci PIN aktif, nominal otomatis tersembunyi sampai kamu menyalakannya.
- **Pengingat otomatis**: jam 21.00 (bisa diubah), hanya kalau seharian belum mencatat.
- **Saran catat**: muncul setelah ada notifikasi uang masuk/keluar dari aplikasi yang kamu centang di "Catat otomatis dari notifikasi". Ketuk untuk cek dan simpan.

## K. Catat suara lewat Bixby/Google, pintasan, dan favorit (v1.8)
- **Tekan lama ikon Mizan**: pilih Pengeluaran, Pemasukan, atau Catat suara.
- **Catat suara tanpa menekan Selesai**: kalau dibuka dari pintasan, widget, atau ikon "Catat Suara", Mizan berhenti mendengarkan sendiri begitu nominalnya terdengar, lalu menampilkan form. Kamu tetap menekan Simpan.
- **Bixby**: nyalakan Setelan > Input suara > Ikon "Catat Suara" di daftar aplikasi. Lalu di Bixby buka Perintah cepat (Quick commands), buat perintah baru, dan isi aksinya dengan mengetik `open Catat Suara`. Bixby belum mencantumkan Bahasa Indonesia, jadi kalau ucapan "catat suara" tidak dikenali, pakai kalimat pemicu berbahasa Inggris, misalnya "money note".
- **Google Assistant/Gemini**: setelah ikonnya dinyalakan, coba ucapkan "buka Catat Suara".
- **Favorit**: Setelan > Favorit sekali ketuk > Tambah. Ketuk favorit di Beranda untuk langsung mencatat; ada tombol Batalkan.
