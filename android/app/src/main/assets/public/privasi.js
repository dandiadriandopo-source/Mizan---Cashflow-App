// Mizan - Kebijakan privasi dan persetujuan akses notifikasi. Satu sumber untuk halaman di aplikasi, dialog persetujuan,
// dan play-store/privacy-policy.html (buat ulang dengan: npm run privasi). Ubah `versi` kalau isinya berubah berarti.
(function(root){
const IG='<a href="https://instagram.com/dedaneevaca" target="_blank" rel="noopener">Instagram @dedaneevaca</a>';
const P={versi:'2026-12-23',tanggal:'24 Desember 2026',
 intro:'Mizan adalah aplikasi pencatat keuangan pribadi yang bekerja di perangkatmu. Kebijakan ini menjelaskan data apa yang diakses Mizan, untuk apa, di mana disimpan, dan pilihan yang kamu miliki.',
 bagian:[
 ['Ringkasan',`<ul><li>Catatan keuanganmu disimpan di perangkatmu. Pengembang tidak menerima dan tidak bisa melihatnya.</li><li>Mizan tidak memiliki akun, server, iklan, atau pelacak.</li><li>Mizan tidak menjual atau membagikan datamu.</li><li>Akses notifikasi, mikrofon, kamera, dan sidik jari bersifat opsional.</li></ul>`],
 ['Data yang disimpan',`<p>Mizan menyimpan data yang kamu masukkan: transaksi, kategori, dompet dan saldo, anggaran, target tabungan, tagihan, transaksi berulang, favorit, serta pengaturan aplikasi. Semuanya disimpan di ruang penyimpanan aplikasi pada perangkat dan tidak dienkripsi secara terpisah oleh Mizan.</p><p>Jika kunci PIN diaktifkan, yang disimpan adalah hasil pengacakan satu arah dari PIN, bukan PIN itu sendiri. PIN mengunci tampilan aplikasi, bukan mengenkripsi datanya.</p>`],
 ['Akses notifikasi (opsional)',`<p>Fitur “Catat otomatis dari notifikasi” hanya aktif setelah kamu menyetujuinya di Mizan dan memberi izin di pengaturan Android.</p><ul><li><b>Yang diproses:</b> judul, isi, waktu, dan nama aplikasi dari notifikasi milik aplikasi yang kamu centang. Notifikasi dari aplikasi lain diabaikan.</li><li><b>Yang disimpan:</b> hanya notifikasi yang memuat nominal Rupiah. Notifikasi yang dikenali memuat OTP, PIN, atau kode rahasia langsung diabaikan dan tidak disimpan.</li><li><b>Tujuan:</b> membuat usulan catatan transaksi. Tidak ada transaksi yang tercatat sebelum kamu memeriksa dan menyimpannya.</li><li><b>Pembagian:</b> isi notifikasi diproses di perangkat dan tidak dikirim ke pengembang atau pihak lain.</li><li><b>Tampilan:</b> usulan dapat muncul di widget dan sebagai notifikasi Mizan. Di layar kunci, nominal dan nama aplikasinya disembunyikan.</li><li><b>Masa simpan:</b> usulan berlaku paling lama 7 hari, dan dihapus saat kamu mencatat, mengabaikan, atau mematikan fitur ini.</li></ul><p>Kamu bisa mematikannya kapan saja di Setelan Mizan, atau mencabut izinnya di Pengaturan Android, bagian Akses notifikasi.</p>`],
 ['Izin lainnya',`<ul><li><b>Kamera dan gambar:</b> untuk membaca struk yang kamu foto atau pilih. Pembacaan dilakukan di perangkat, dan gambarnya tidak diunggah atau disimpan oleh Mizan.</li><li><b>Mikrofon:</b> untuk mencatat dengan suara saat kamu memintanya. Suara diproses oleh layanan pengenalan suara di perangkatmu. Mizan meminta pemrosesan offline secara bawaan, tetapi jika paket bahasanya tidak tersedia, layanan tersebut (misalnya milik Google) dapat memakai internet sesuai kebijakan privasinya. Mizan tidak menyimpan rekaman suara. Jika kamu membuka Mizan lewat asisten suara seperti Bixby atau Google, ucapan kepada asisten itu diproses oleh penyedianya, dan Mizan hanya menerima perintah untuk terbuka.</li><li><b>Sidik jari:</b> pemeriksaan dilakukan oleh Android. Mizan hanya menerima hasil berhasil atau gagal.</li><li><b>Mengirim notifikasi, getar, dan berjalan setelah HP dinyalakan:</b> untuk pengingat, tagihan, dan peringatan pengeluaran yang dibuat di perangkat.</li><li><b>Internet:</b> dibutuhkan oleh komponen tampilan aplikasi. Mizan tidak memakainya untuk mengirim catatan keuanganmu.</li></ul>`],
 ['Widget',`<p>Widget yang kamu pasang menampilkan ringkasan keuangan di layar utama dan dapat dilihat siapa pun yang memegang HP dalam keadaan terbuka. Nominalnya bisa disembunyikan di Setelan.</p>`],
 ['Backup',`<p>Data Mizan dikecualikan dari backup Google. File backup hanya dibuat jika kamu mengunduhnya atau memilih folder untuk backup otomatis. File itu berisi seluruh catatanmu sebagai teks biasa dan tidak dilindungi PIN, jadi simpan di tempat yang aman.</p><p>Jika kamu menyimpannya di layanan seperti Google Drive atau membagikannya lewat aplikasi lain, kebijakan privasi layanan tersebut berlaku.</p>`],
 ['Menghapus data',`<p>Kamu bisa menghapus transaksi satu per satu, memakai “Hapus semua data” di Setelan, atau mencopot aplikasi. File backup yang sudah kamu simpan di folder lain perlu dihapus sendiri. Karena pengembang tidak memiliki salinan datamu, data yang terhapus tidak bisa dipulihkan tanpa file backup.</p>`],
 ['Anak-anak',`<p>Mizan adalah alat keuangan umum dan tidak ditujukan khusus untuk anak-anak. Mizan tidak mengumpulkan data pribadi siapa pun ke server pengembang.</p>`],
 ['Perubahan kebijakan',`<p>Jika cara Mizan memakai data berubah, kebijakan ini diperbarui bersama tanggal berlakunya. Perubahan pada akses notifikasi akan dimintakan persetujuan lagi.</p>`],
 ['Kontak',`<p>Pertanyaan tentang privasi dapat dikirim ke pengembang Mizan melalui pesan ${IG}. Jangan mengirim PIN, OTP, nomor rekening, atau file backup.</p>`]]};
P.isi=h=>`<p>${P.intro}</p>`+P.bagian.map(([t,x])=>`<${h}>${t}</${h}>${x}`).join('\n');
P.halaman=()=>`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kebijakan Privasi Mizan</title></head>
<body style="font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:auto;padding:24px;color:#1b1f27">
<h1>Kebijakan Privasi Mizan</h1>
<p>Berlaku sejak ${P.tanggal}</p>
${P.isi('h2')}
</body></html>
`;
if(typeof module!=='undefined'&&module.exports){module.exports=P;return}
root.PRIVASI=P;
root.privView=()=>`<div class="stack"><section class="c priv"><p class="muted">Berlaku sejak ${P.tanggal}</p>${P.isi('h3')}</section></div>`;

/* ---- persetujuan sebelum izin akses notifikasi ---- */
let ya=null;
// lanjut() hanya dipanggil kalau user mencentang dan menekan Setuju. Menutup dialog bukan persetujuan.
root.askNotifConsent=lanjut=>{
 let d=$('#privdlg');if(!d){d=document.createElement('dialog');d.id='privdlg';d.setAttribute('aria-labelledby','privt');document.body.append(d);d.addEventListener('close',()=>{ya=null})}
 d.innerHTML=`<div class="h"><h2 id="privt">Izinkan Mizan membaca notifikasi?</h2><button type="button" class="x" data-close aria-label="Tutup">✕</button></div>
 <p style="margin:0 0 8px">Mizan mengakses <b>isi notifikasi</b> dari aplikasi bank, e-wallet, dan toko yang kamu centang, untuk <b>mengusulkan catatan transaksi</b>.</p>
 <ul class="plist"><li>Akses ini tetap berjalan saat Mizan ditutup atau tidak dipakai.</li><li>Hanya notifikasi bernominal Rupiah yang disimpan, paling lama 7 hari. OTP dan kode rahasia yang dikenali diabaikan.</li><li>Diproses di HP ini. Tidak dikirim ke pengembang atau pihak lain.</li><li>Usulan bisa tampil di widget dan notifikasi Mizan. Tidak ada yang tercatat sebelum kamu simpan.</li><li>Bisa dimatikan kapan saja di Setelan.</li></ul>
 <h3 class="privh">Kebijakan privasi</h3><div class="privbox priv" tabindex="0" role="region" aria-label="Kebijakan privasi lengkap">${P.isi('h4')}</div>
 <label class="chk" style="margin:14px 0"><input type="checkbox" id="privok" data-act="privcek"><span>Saya sudah membaca dan menyetujui Mizan mengakses notifikasi seperti dijelaskan di atas.</span></label>
 <div class="acts"><button type="button" class="soft" data-close>Tidak setuju</button><button type="button" class="add" id="privgo" data-act="privgo" disabled>Setuju dan lanjut</button></div>`;
 ya=lanjut;d.showModal()};
ACTS.privcek=t=>{$('#privgo').disabled=!t.checked};
ACTS.privgo=()=>{if(!$('#privok').checked||!ya)return;const f=ya;$('#privdlg').close();f()};
})(typeof window!=='undefined'?window:globalThis);
