# Prompt lanjutan

Lampirkan zip terakhir ke chat AI baru, lalu paste teks di bawah.

---

Lanjutkan project aplikasi "Mizan" (dulu Dompetku; nama DB dan appId sengaja tetap) di zip terlampir. Jangan bikin ulang dari nol.

Konteks:
- Web app di `www/` (HTML, CSS, JS murni, tanpa framework), dibungkus jadi Android dengan Capacitor 8.
- `www/app.js` = inti (IndexedDB, dashboard, transaksi + pencarian, form catat, scan flow, event). `www/speech-parse.js` = parser ucapan Indonesia -> transaksi (murni fungsi, diuji di Node). `www/voice.js` = controller input suara (press-and-hold pada `#fab`, overlay, preview lewat form `#dlg`). `www/anggaran.js` = anggaran per kategori. `www/keamanan.js` = objek `AppLock` (PIN+sidik jari, jangan dinamai `Lock`: bentrok dengan Web Locks API bawaan browser) dan `Backup` (backup otomatis ke folder SAF). `www/periode.js` = objek `Period` (periode global: bulan / rentang / preset, perbandingan, pemilih). `www/grafik.js` = semua grafik & kartu (arus kas: line/bars/cum/heat; kategori: stack/donut/tree; per-bulan; legenda; ringkasan; `PALETTE`). `www/dompet.js` = dompet/akun, saldo, transfer. `www/notif-bank.js` = `parseNotif`, objek `Inbox` (usulan dari notifikasi bank/e-wallet). `www/fitur.js` = fitur tambahan (menu tengah, transaksi berulang, target tabungan, editor kategori, ukuran font, notifikasi custom, Setelan) dan **boot aplikasi di baris paling bawah**, jadi harus dimuat terakhir. Pola: `ACTS[nama]` untuk tombol `data-act`, `FORMS[idForm]` untuk submit form.
- IndexedDB: db `dompetku`, store `kv`, key `dompetku-v1`, bentuk `{cats:[{id,name,color,kw?}], tx:[{id,type,amt,date,note,cat,rid?}], budgets?:[{cat:'c0'|'_all',from:'YYYY-MM',amt}], wallets?:[{id,name,color,init,kw?}] (tx.w = id dompet; dompet pertama = utama, tx lama tanpa w dihitung ke sana; type 'transfer' = {w:dari,w2:ke}, TIDAK masuk pemasukan/pengeluaran), rem?:["20:00"], rec?:[{id,name,type,amt,every:'day'|'month',day?,cat?}], goals?:[{from:'YYYY-MM',amt}], notif?:{title,body,sound}}`. Semua field setelah `tx` opsional supaya data lama tetap valid. `valid()` dipakai juga untuk impor backup.
- `www/scan.js` OCR offline (Tesseract.js di `www/vendor/`, bahasa `ind`) + parser nominal, tanggal, kategori. Kalau ragu, field dikosongkan dan user isi sendiri. Hasil scan selalu direview user sebelum disimpan.
- Desain: #2563eb, latar #eff3fc (terang) / #060a18 (gelap), kartu radius 20px, pill. UI bahasa Indonesia. Ikon: SVG inline satu gaya (garis 1.7, ujung bulat) di objek `ICON` di app.js. Di HP: tab bawah 4 item + tombol logo di tengah (jangan dipindah, permintaan pemilik) yang membuka popup (Foto struk, Scan dari galeri, Catat manual, Transaksi berulang). Di desktop: nav teks di header.
- Catatan: `prompt()` bawaan WebView Capacitor tidak mengisi nilai awal, jadi jangan dipakai untuk edit. Pakai dialog sendiri (contoh: `#catdlg`).

Status v2.2.1 (versionCode 18), pembaca notifikasi dan foto nota panjang:
- [x] Foto nota panjang: cahaya diratakan sebelum OCR dan pemilihan total lebih teliti (`www/scan.js`, diuji di `test/scan.test.js`).
- [x] Aturan jenis dan nominal ada di dua tempat (`notifType`/`notifAmounts` di JS, `MizanText.type`/`amount` di Java). Keduanya diuji dengan contoh yang sama di `test/notif-contoh.json`; tambah contoh baru di sana.
- [x] Transaksi gagal, promo, dan tagihan belum dibayar tidak masuk usulan (`MizanText.isNotTransaction`).
- [x] `MizanNotifService` menyambung ulang sendiri dan membaca notifikasi yang terlewat selagi terputus (`catchUp`, penanda `seen`).
- [ ] BELUM dites di HP: contoh di `test/notif-contoh.json` disusun sendiri, belum dari notifikasi bank asli.

Status v2.2.0 (versionCode 17), warna mode terang "Senja Lembut" (blok `v2.2` di akhir `style.css`):
- Hanya warna mode terang yang berubah: latar biru, ungu, dan peach lembut, aksen indigo, sorotan grafik koral. Mode gelap dan susunan halaman tetap.
- Tombol utama berlogo Mizan dan tombol simpan tetap biru Mizan (`--b`).
- Tag bisa diganti nama, digabung, atau dihapus sekaligus (`swapTag` di `www/tagihan.js`); saat mengubah catatan, tombol angka muncul setelah Nominal diketuk.

Status v2.1.0 (versionCode 16), desain "Cahaya Biru" (blok `v2.1` di akhir `style.css`):
- [x] Beranda: saldo, 4 kotak bulan ini, ringkasan anggaran, transaksi. Tombol cepat dihapus atas permintaan pemilik, jangan dikembalikan.
- [x] Statistik punya rentang sendiri (`statRange()`: Minggu, Bulan, 3 Bulan, Tahun), terpisah dari `Period`. Kartu cash flow lama (kumulatif, kalender) dan kartu per bulan dihapus.
- [x] Kategori dan anggaran satu halaman (`budView` di `www/anggaran.js`, view `bud`). View `set` sudah tidak ada.
- [x] `www/warna.js` = pemilih warna sendiri untuk kategori dan dompet. Jangan pakai `<input type=color>` di bagian yang digambar ulang `render()`: pilihannya hilang.
- [ ] BELUM dites di HP: menggeser kotak warna dan tombol back di dalam pemilih warna.

Status v2.0.0 (versionCode 15), tampilan baru:
- [x] Tema navy + cahaya biru (blok `v2.0` di akhir `style.css`). `--p` = latar halaman, tetapi di dalam `.c`, `.list`, dan dialog nilainya menjadi warna petak (`--tile`).
- [x] Menu bawah: Beranda, Statistik, tombol logo (tengah), Transaksi, Tabungan. Setelan lewat ikon di kanan atas Beranda. Halaman anak (`SUBS`) kembali ke `prevMain`.
- [x] `www/statistik.js`: batang harian/mingguan/bulanan. Kartu kategori, cash flow, dan per bulan pindah dari Beranda ke sini.
- [x] Baris transaksi diketuk untuk mengubah; tombol hapus ada di dalam form (`#txdel`). Form catat memakai ikon kategori (nilainya tetap di `<select id="cat">` yang tersembunyi) dan tombol angka sendiri di HP.
- [x] Pembanding bawaan sekarang "Sebelumnya" untuk yang belum pernah memilih. Tombol mata di Beranda (`mizan-hide`) hanya menyamarkan tampilan.
- [ ] BELUM dites di HP: form catat dengan keyboard HP, warna status bar, tombol back.

Status v1.8.0 (versionCode 14):
- [x] Pintasan ikon (`res/xml/shortcuts.xml`): expense, income, voice. Tujuan intent dibaca di `MainActivity.actionOf` (diuji di JVM); intent dari daftar aplikasi terakhir diabaikan.
- [x] Ikon kedua "Catat Suara" (`activity-alias` `.CatatSuara`, mati secara bawaan) untuk Bixby/Google. Dinyalakan lewat `MizanSpeech.voiceIcon`. Jangan ganti nama alias, dan biarkan di bawah MainActivity.
- [x] `Voice.auto()`: dipakai `Launch`, selesai sendiri begitu nominal terdengar, dan mencoba lagi kalau mikrofon masih dipegang asisten.
- [x] `www/favorit.js`: `db.favs?:[{id,name,type:'expense'|'income',amt,cat?,w?}]`, opsional.
- [ ] BELUM dites di HP: membuka "Catat Suara" lewat Bixby/Google, pintasan ikon di launcher.

Status v1.7.2 (versionCode 13):
- [x] Nominal tanpa Rp dari SeaBank ("sebesar 40.940"): `BARE_AMT` di speech-parse.js dan `BARE` di MizanText.java, jaga tetap sama.

Status v1.7.1 (versionCode 12):
- [x] Pulihkan backup: `#file` dipindah ke index.html. Jangan taruh input file di dalam `#view`, karena Setelan digambar ulang saat kembali dari pemilih file.

Status v1.7.0 (versionCode 11):
- [x] Saldo = sampai hari ini (`balance(id,until)`); transaksi bertanggal depan tampil sebagai "Akan datang". Dompet pertama: saldo awal dihitung mundur dari catatan lama (`newWalBase`).
- [x] Simpan/ubah transaksi lewat `putTx`, urutkan lewat `newest` (urutan array = urutan dicatat). Pembanding bulan berjalan memakai tanggal yang sama (`Period.curRange/cmpRange`). Gajian mengikuti tanggal gaji masuk (`salaryOn`, maks. 7 hari dari jadwal).
- [x] `budgetGap()`: peringatan kalau sisa anggaran > saldo sampai akhir bulan, tidak memblokir.
- [x] Backup otomatis punya seri (`mizan-auto-TANGGAL-seri.json`): seri baru setelah Lupa PIN / hapus semua / pulihkan. Rotasi hanya di seri yang sama, data kosong tidak ditulis otomatis.
- [x] Dompet tabungan (`wallet.save`): transfer ke sana = menabung (`saveOf`), Nabung/Tarik menyimpan `w2` (`linked`). Total tabungan = `savingsTotal()`, penarikan dibatasi `saveLeft()`.
- [x] Pembayaran sebagian: `tx.part`; status tagihan memberi `rest`, `parts`, `partSum`. Batas harian (`limitSpent`) tidak menghitung tagihan dan catatan berulang bulanan.
- [x] Catatan ganda: `askDouble()` di form (tagihan, berulang, transfer sendiri, catatan sama), `recTwin()` untuk berulang otomatis; `tx.solo` = user bilang bukan jadwal.
- [x] Backup ditulis ke file sementara dulu (`MizanBackupWriter`). `allowBackup=false` + `data_extraction_rules.xml`.
- [x] Kebijakan privasi: `www/privasi.js` (halaman `priv`, dialog persetujuan, dan `npm run privasi` untuk play-store). Izin akses notifikasi hanya dibuka lewat `askNotifConsent`.
- [x] Aplikasi toko (`SHOPS` di notif-bank.js, `isShop` di MizanText.java, jaga tetap sama): promo disaring di native.

Status v1.6.0 (versionCode 10), widget baru & pengingat otomatis:
- [x] 11 widget (`MizanWidgets.Kind`): provider di `MizanWidgetProviders.java`, kecuali Catat suara di `MizanWidgetProvider` (nama kelas jangan diubah, dipakai widget yang sudah terpasang). Semua digambar `MizanWidgets.java` dengan RemoteViews: daftar `Variant` (tata letak + ukuran minimum dp); Android 12+ memakai `RemoteViews(Map<SizeF,...>)`, versi lama memilih dari opsi widget. Layout `w_*.xml` dipakai bersama.
- [x] Tema widget: warna `w_*` di values/values-night untuk "Ikut HP"; `MizanSkin.java` memasang warna tetap kalau user memilih Terang/Gelap. RemoteViews tidak bisa memakai font Urbanist, jadi widget memakai font sistem.
- [x] Ketukan widget: `MainActivity.ACTION_OPEN` + `EXTRA_TO` -> `pendingAction` -> `Launch.go` / `Auto.go` di JS. Ikon mata: `MizanAlarmReceiver.ACTION_TOGGLE` (berkas `widget-mask`).
- [x] `www/gajian.js`: `db.payday` (1..31) dan `db.daylimit`, keduanya opsional. BELUM ada: siklus keuangan untuk laporan, dan target tabungan bernama/lebih dari satu; widget memakai bulan kalender dan target bulanan yang ada.
- [x] `www/widget.js` (objek `Auto`) mengirim ringkasan ke native lewat `MizanWidget.update` tiap `persist()` / usulan berubah. Disimpan di noBackupFilesDir. Nominal disembunyikan = angkanya tidak dikirim. Default: tampil, kecuali kunci PIN aktif. Pengaturan: localStorage `mizan-auto`.
- [x] Pengingat harian (`MizanAlarmReceiver` + `MizanAlerts.daily`, alarm tidak presisi, dipasang ulang setelah boot): hanya muncul kalau hari itu belum ada catatan. Transaksi bertanda `auto:true` tidak dihitung sebagai mencatat.
- [x] Notifikasi saran catat (`MizanAlerts.suggest`): dari `MizanNotifService`, hanya kalau nominal dan arah uang jelas dan bukan promo/gagal/tagihan. Layar kunci hanya "Ada saran catatan baru". Filter rahasia ada di `MizanText.isSecret` (diuji di JVM) dan memeriksa semua teks notifikasi.
- [x] Uji otomatis di GitHub Actions: `testDebugUnitTest` (parser + semua ukuran widget lewat Robolectric), gambar widget di artifact `Pratinjau-widget`.
- [ ] BELUM dites di HP asli: ukuran widget di launcher tiap merek, alarm saat HP hemat baterai, notifikasi saran dari aplikasi bank sungguhan.

Tagihan, berulang otomatis, tag, peringatan (v1.6.0):
- [x] `www/jadwal.js` = objek `Jadwal`, murni fungsi (tanggal jadwal, status tagihan, tag, analisis), tes: `npm test`. `www/tagihan.js` = tagihan/cicilan, `autoRun()`, tag, notifikasi `syncPlan()`. `www/peringatan.js` = objek `Alerts`.
- [x] Field baru, semua opsional: `bills?:[{id,name,kind:'bill'|'loan',amt,cat,w?,every:'once'|'week'|'month'|'year',due,n?,paid0?,skip?,remind,tags?}]`, `alerts?:{off?,push?,pct?}`, `rec[].auto/last/dow/tags` (every juga bisa 'week'), `tx.tags/occ/auto/bid/due`. Data lama tidak ditulis ulang saat dibuka. Lunas/belum dihitung dari transaksi ber-`bid`+`due`, jangan disimpan terpisah.
- [x] `persist()` memancarkan event `mizan-changed`. LocalNotifications id 5000-5899 = tagihan, 5900 = ringkasan peringatan.
- [ ] BELUM dites di HP: notifikasi tagihan (09.00) dan ringkasan peringatan (19.00).

Status v1.5.1 (versionCode 9):
- [x] Perbaikan nominal notifikasi: `notifAmounts()` (speech-parse.js) hanya mengambil angka berawalan Rp/IDR; saldo akhir ("saldo Rp..", "sisa saldo"), biaya admin, nomor rekening/referensi tidak pernah jadi nominal; "transfer saldo senilai Rp600.000" tetap dikenali sebagai nominal. Regex `\brp\b` salah untuk "Rp600" (p dan angka sama-sama karakter kata): pakai `rp(?![a-z])`.
- [x] Saldo dompet vs cash flow: form dompet menanyakan "Saldo awal / Koreksi saldo" (hanya saldo dompet berubah) vs "Catat pemasukan/pengeluaran" (membuat transaksi, mengubah cash flow). Dashboard: kartu utama = "Total saldo" bila ada dompet (chip: Arus kas periode, Nabung bersih), kalau belum ada dompet = "Arus kas <periode>"; tombol ⓘ menjelaskan.
- [x] Aplikasi notifikasi tambahan punya nama tampilan (cfg.labels), label sumber di usulan.
- [x] Widget layar utama + pintasan tekan-lama ikon "Catat suara": `MizanWidgetProvider`, `MainActivity.ACTION_VOICE` / `pendingAction`, `MizanSpeech.launchAction`, JS `Launch` (fitur.js). Widget TIDAK merekam sendiri (batasan Android): satu ketukan membuka Mizan langsung mendengarkan (mode ketuk), setelah PIN/sidik jari bila aktif (event `mizan-unlocked`).
- [ ] BELUM dikompilasi/dites di HP: widget (resource XML sudah divalidasi sintaksnya), pintasan ikon, `onNewIntent`.

Status v1.5 (versionCode 8):
- [x] Periode global (`Period`): bulan, 3/6 bulan, tahun ini, semua data, rentang bebas; panah menggeser; Dashboard, grafik, KPI, dan daftar transaksi ikut. Anggaran/target tetap bulanan (bulan jangkar = bulan akhir rentang). Bandingkan: periode sebelumnya / tahun lalu (▲▼ di KPI & kategori, garis pembanding di grafik kumulatif)
- [x] Kategori: bar bertumpuk + keterangan (kategori <3% digabung "Lainnya"), donut, treemap, kalimat ringkasan, ketuk = sorot, ketuk lagi = lihat transaksinya; kartu "Pengeluaran per bulan" untuk rentang >=2 bulan
- [x] Arus kas 4 mode (Saldo, Batang, Kumulatif vs jalur anggaran/pembanding, Kalender panas); mode dipilih user diingat (localStorage mizan-cfmode / mizan-catmode / mizan-cmp)
- [x] Dompet: saldo per dompet ("saldo sekarang" menghitung ulang saldo awal), transfer antar dompet, pemilih dompet di form catat/berulang, dompet dikenali dari ucapan ("pakai gopay"; kata ambigu seperti "dana" butuh kata penghubung; "dana darurat" bukan dompet)
- [x] Usulan dari notifikasi (opt-in): plugin `MizanNotif` + `MizanNotifService` (NotificationListenerService), filter di native (paket pilihan user, wajib ada nominal Rp/IDR, buang OTP/kode rahasia), antrean di noBackupFilesDir, JS mem-parse (saldo/biaya admin dibuang), usulan di localStorage `mizan-inbox` (TIDAK di db/backup, kedaluwarsa 7 hari), tidak ada yang tercatat otomatis
- [ ] BELUM dikompilasi/dites di HP: MizanNotifService/Plugin/Store.java, daftar nama paket aplikasi bank/e-wallet (dari ingatan, mungkin ada yang keliru; user bisa menambah paket sendiri), perilaku NotificationListenerService di berbagai merek HP (battery optimization bisa mematikan service)
- [ ] Kebijakan privasi (play-store/privacy-policy.html) sudah ditambah bagian izin

Status v1.4.1 (versionCode 7):
- [x] Logo baru (cincin + titik, #2761e9) menggantikan logo lama di SEMUA tempat: www/logo.png, logo-white.png (tombol tengah), icon-192/512, play-store/icon-512, mipmap launcher (legacy, round, adaptive foreground), splash semua densitas, dan ikon notifikasi monokrom `ic_stat_icon_config_sample` (+ `smallIcon` di capacitor.config.json). Sumber asli: JPEG 2048px, diekstrak ke alpha PNG lewat kanal merah.
- [x] Urutan buka: splash web 1,4 dtk -> layar kunci muncul saat splash memudar (AppLock.init dipanggil dari boot di fitur.js, bukan langsung setelah load)

Status v1.4 (versionCode 6):
- [x] Anggaran per kategori + total (riwayat per bulan, amt 0 = dihapus mulai bulan itu), bar hijau/kuning/merah, peringatan toast saat transaksi BARU melewati 80%/100%, kartu di Dashboard, halaman `bud`
- [x] Kunci PIN 4/6 digit (PBKDF2 120k, disimpan di localStorage `mizan-lock`, TIDAK di db/backup), sidik jari via plugin `MizanSecurity` (framework BiometricPrompt, Android 9+), lockout bertahap setelah 5x salah, kunci otomatis (langsung/30dtk/1/5 menit) + penutup logo di recents, `AppLock.holdOff(detik)` supaya kamera/izin/share tidak memicu kunci, opsi FLAG_SECURE, Lupa PIN = hapus data (ketik HAPUS)
- [x] Backup otomatis: user memilih folder sekali (plugin `MizanBackup`, Storage Access Framework), file `mizan-auto-YYYY-MM-DD.json`, simpan 7 terakhir, jalan saat app dibuka/ditutup bila sudah waktunya (1/3/7 hari); banner Dashboard bila >7 hari belum backup. File TIDAK dienkripsi.
- [x] Perbaikan: kotak centang ber-`data-act` tidak berfungsi (termasuk "Utamakan offline" di v1.3.1), atribut `hidden` kalah oleh CSS (`[hidden]{display:none!important}`)
- [ ] BELUM dikompilasi/dites di HP: MizanSecurityPlugin.java, MizanBackupPlugin.java (SAF + rotasi), BiometricPrompt, FLAG_SECURE. Dites di browser dengan plugin disimulasikan (43 pemeriksaan).

Status v1.3 (versionCode 4):
- [x] Input suara: tahan tombol logo (>=380 ms) untuk bicara, lepas untuk proses, geser ke atas untuk batal; ketuk sebentar tetap membuka menu; mode ketuk lewat menu "Catat dengan suara" (aksesibilitas). Backend: plugin native `android/app/src/main/java/com/dompetku/app/MizanSpeechPlugin.java` (SpeechRecognizer id-ID, izin RECORD_AUDIO, `<queries>` RecognitionService), cadangan Web Speech API untuk browser. Hasil SELALU lewat preview, simpan hanya setelah user menekan Simpan.
- [x] Parser: nominal kata/angka/slang (15 ribu, 15k, lima belas rebu, 2,5 juta, satu juta lima ratus), tanggal (kemarin, tanggal 5 desember, 2 hari lalu), jenis (4 tipe Mizan), kategori lewat `findCategory` (kini cocok imbuhan ringan). Ambigu = dikosongkan + pesan, bukan ditebak. Struktur data transaksi TIDAK berubah (tidak ada metode bayar/kategori pemasukan di model).
- [x] Tombol back Android lewat `window.__mizanBack()` dipanggil dari `MainActivity` (tutup suara/dialog/menu/sub-halaman dulu)
- [x] UI: hero cash flow + kartu pemasukan/pengeluaran, transisi halaman, angka tween, grafik animasi, dialog jadi bottom sheet di HP, toast sukses + Batalkan, pengaman ketuk ganda setelah simpan, tombol tengah 62px
- [ ] BELUM dikompilasi/dites di HP: plugin Java (tidak ada Android SDK di sandbox), izin mikrofon runtime, SpeechRecognizer id-ID, paket offline, `Capacitor.Plugins.MizanSpeech.addListener` untuk teks sementara/level suara (kalau gagal, suara tetap jalan tanpa teks live)
- [ ] iPhone: belum dikerjakan (Web Speech API cadangan sudah ada, tapi proyek iOS belum dibuat)

Status v1.2 (versionCode 3):
- [x] Transaksi berulang (harian/bulanan), satu tombol Catat, ada Batalkan, penanda "Sudah dicatat"
- [x] Target tabungan per bulan dengan riwayat target (mengubah target tidak mengubah bulan lalu), tampil "Meleset RpX"
- [x] Cari transaksi (semua bulan), cari kategori (nama + kata kunci), cari di form catat kalau kategori > 6
- [x] Editor kategori: nama, warna, kata kunci (chip, bisa tambah/hapus/kembalikan bawaan)
- [x] Notifikasi custom: judul, kalimat, suara (4 nada bawaan di `android/app/src/main/res/raw`, Senyap, Bawaan HP) lewat channel per suara
- [x] Foto struk dari kamera (`<input capture>` + izin CAMERA), foto besar diperkecil sebelum OCR
- [x] Ukuran font (slider 80-160%, `--fs`, localStorage `mizan-fs`)
- [x] Nav baru + popup tengah, Setelan jadi menu Kelola
- [x] Dites di browser (Playwright, viewport HP + desktop, data format lama)
- [ ] BELUM dites di HP: kamera (izin runtime + FileProvider), nada & channel notifikasi, notifikasi terjadwal tepat waktu, status bar, tombol back
- [ ] App ID masih `com.dompetku.app`, putuskan sebelum upload ke Play Store

Setelah mengubah `www/`, jalankan `npx cap sync android`.

Yang mau saya kerjakan sekarang: [tulis di sini / paste error]

Aturan: jangan merusak data user. Kalau token/limit hampir habis, berikan file terakhir yang bisa jalan plus prompt ini dalam versi terbaru.
