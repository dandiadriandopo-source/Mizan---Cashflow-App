// Mizan - Usulan transaksi dari notifikasi bank / e-wallet. OPT-IN penuh:
// - hanya aplikasi yang kamu centang yang dibaca (native menyaring berdasar nama paket)
// - native hanya menyimpan notifikasi yang memuat nominal "Rp/IDR" dan bukan OTP/kode rahasia; sisanya dibuang saat itu juga
// - teks tidak dikirim ke mana pun; diproses di HP, disimpan di penyimpanan privat app, usulan kedaluwarsa 7 hari
// - usulan terbaru juga tampil di widget dan notifikasi saran (lihat widget.js); di layar kunci tanpa nominal
// - tidak ada yang tercatat otomatis: setiap usulan harus kamu cek dan simpan sendiri
const APPS=[['com.gojek.gopay','GoPay'],['com.gojek.app','Gojek'],['ovo.id','OVO'],['id.dana','DANA'],['com.shopee.id','ShopeePay'],['com.shopeepay.id','ShopeePay (aplikasi)'],['com.telkom.mwallet','LinkAja'],['com.jago.digitalBanking','Jago'],['com.bca','BCA'],['com.bca.mybca.omni.android','myBCA'],['id.co.bri.brimo','BRI'],['id.bmri.livin','Mandiri'],['src.com.bni','BNI'],['id.bni.wondr','wondr BNI'],['com.bsm.activity2','BSI'],['co.id.bankbsi.superapp','BYOND BSI'],['com.bcadigital.blu','blu'],['id.co.cimbniaga.mobile.android','CIMB'],['net.myinfosys.PermataMobileX','Permata'],['id.co.bankbkemobile.digitalbank','SeaBank'],['com.jagocoffee.jago','Kopi Jago'],['com.watsons.id.android','Watsons']];
// Nama aplikasi yang beda dengan nama dompetnya.
const ALIAS={'com.bca.mybca.omni.android':'bca','com.gojek.app':'gopay'};
// Aplikasi toko: bukan dompet, bawaannya pengeluaran, kategori ditebak dari kata ini. Promonya disaring di native (MizanText.isShopNoise).
const SHOPS={'com.jagocoffee.jago':'kopi','com.watsons.id.android':'belanja'};
// Aturan jenis di bawah sama dengan MizanText.java; keduanya diuji dengan contoh yang sama di test/notif-contoh.json.
const INC_STRONG=/\b(?:menerima|diterima|terima|(?:dana|uang|saldo|transfer|transaksi) masuk|(?:sudah|telah) masuk|masuk ke (?:rekening|saldo|kantong|akun|dompet)\w*|pemasukan|kiriman|dikirimi|kredit|dikredit(?:kan)?|cashback|refund|pengembalian dana|dikembalikan|gaji|kamu dapat|anda mendapat)\b/i;
const EXP_STRONG=/\b(?:(?:transfer|uang|dana|saldo|transaksi) keluar|berhasil transfer|transfer ke|pembayaran|pembelian|belanja|bayar|membayar|dibayarkan|(?:telah|sudah|berhasil) dibayar|debit|debet|didebit(?:kan)?|didebet(?:kan)?|tarik tunai|penarikan|kirim uang|mengirim|mentransfer|terkirim|dikirim ke|pengeluaran|berkurang|dipotong|terpotong|transaksi(?: qris)? di|purchase|payment)\b/i;
const TOPUP=/\b(?:top[- ]?up|isi saldo)\b/i;
const IN_SEND=/\b(?:mengirim|mentransfer|transfer|kirim)\b[^.]{0,40}\b(?:kepadamu|kepada\s+(?:kamu|anda)|ke\s+(?:rekening|kantong|saldo|akun|dompet)(?:mu|(?:\s+\w+){0,2}\s+(?:kamu|anda)))\b/i;   // "BUDI mengirim Rp200.000 ke Kantong Utama kamu"
const SELF_SEND=/\b(?:kamu|anda)\s+(?:\w+\s+){0,2}(?:mengirim|mentransfer|transfer|kirim)\b/i;
const SENT=/\bpembayaran(?:mu|\s+(?:kamu|anda|tagihan))\b[^.]{0,60}\b(?:diterima|terima)\b|\btransfer\s+ke\b[^.]*\bditerima\b|\bditerima\s+oleh\s+(?!kamu|anda)/i;   // "Pembayaran kamu telah diterima" = uang keluar
const typeText=s=>s.replace(/(?:\brp(?![a-z])\.?|\bidr(?![a-z]))\s*\d[\d.,]*(?:\s*(?:rb|ribu|jt|juta)\b)?/gi,' ').replace(BARE_AMT,'$1 ').replace(/\bkartu\s+(?:kredit|debit)\b/gi,' ').replace(/\bterima\s?kasih\b/gi,' ').replace(/\s+/g,' ').trim();
// 'income', 'expense', atau '' kalau tidak jelas. Isi saldo sengaja '' karena itu pindahan antar dompet.
function notifType(t){
 if(BACK.test(t)||IN_SEND.test(t)&&!SELF_SEND.test(t))return'income';
 if(SENT.test(t))return'expense';
 const i=t.search(INC_STRONG),e=t.search(EXP_STRONG),top=TOPUP.test(t);
 const inc=()=>top&&!REFUND.test(t)?'':'income';
 if(/\b(?:menerima|diterima|terima)\b/i.test(t)||i>=0&&(e<0||i<e))return inc();
 if(e>=0)return'expense';
 return/\bbertambah\b/i.test(t)?inc():'';
}
const REFUND=/\b(?:refund|pengembalian dana|dana dikembalikan|telah dikembalikan|cashback)\b/i;
const BACK=/\b(?:gagal|ditolak|dibatalkan)\b.*\bdikembalikan\b/i;
function parseNotif(n){
 const lbl=(()=>{try{return JSON.parse(localStorage.getItem('mizan-notif')||'{}').labels||{}}catch{return{}}})();
 const src=(APPS.find(a=>a[0]==n.pkg)||[])[1]||lbl[n.pkg]||(n.pkg||'').split('.').pop().replace(/^./,c=>c.toUpperCase())||'Notifikasi';
 const title=(n.title||'').replace(/\s+/g,' ').trim(),full=`${title}. ${n.text||''}`.replace(/\s+/g,' ');
 const date=dstr(new Date(n.at||Date.now()));
 // 1) NOMINAL: angka berawalan Rp/IDR, atau "sebesar 40.940" (BARE_AMT); saldo akhir, biaya admin, nomor rekening & referensi tidak pernah jadi nominal
 const A=notifAmounts(full);
 // 2) teks bersih (tanpa nominal, saldo, nomor referensi/rekening) untuk jenis, kategori, dan keterangan
 const clean=full
  .replace(/(?:sisa\s+)?saldo(?!\s+(?:senilai|sebesar|sejumlah|nominal))(?:\s+[\w'’]+){0,3}\s*[:\-=]?\s*(?:\brp(?![a-z])\.?|\bidr(?![a-z]))\s*\d[\d.,]*/gi,' ')
  .replace(/(?:\brp(?![a-z])\.?|\bidr(?![a-z]))\s*\d[\d.,]*(?:\s*(?:rb|ribu|jt|juta)\b)?/gi,' ')
  .replace(BARE_AMT,'$1 ')
  .replace(/\b(?:ref(?:erensi)?|no\.?\s*ref|nomor|no|id|trx|rek(?:ening)?|kartu|va)\b\.?\s*(?:number|no\.?|num|id)?\s*[:#]?\s*[A-Za-z0-9\-_.*]{3,}/gi,' ')
  .replace(/\b\S*\d{5,}\S*\b/g,' ').replace(/\bterima\s?kasih\b/gi,' ').replace(/\s+/g,' ').trim();
 const r=parseSpeech(clean,db.cats,date,findCategory,[]);
 r.amt=A.amt;r.amts=A.amts;r.date=date;r.dateExplicit=false;
 r.flags={...r.flags};['amtNone','amtBare','amtMany','typeNone','typeTie','typeFromCat'].forEach(k=>delete r.flags[k]);
 if(A.many)r.flags.amtMany=true;else if(!A.amt)r.flags.amtNone=true;
 // 3) jenis
 const tt=typeText(full);let type=notifType(tt);
 const shop=SHOPS[n.pkg];if(shop&&(type||!TOPUP.test(tt)))type=REFUND.test(tt)?'income':'expense'; // "Pesanan diterima" di toko bukan uang masuk
 if(type===''&&TOPUP.test(tt))r.flags.topup=true;
 r.type=type;if(type!='expense'){r.cat=null;delete r.flags.catUnsure}else if(!r.cat&&shop&&(r.cat=findCategory(shop,db.cats)))delete r.flags.catUnsure;else if(!r.cat)r.flags.catUnsure=true;
 if(!type&&!r.flags.topup)r.flags.typeNone=true;
 // 4) dompet dari aplikasi sumber
 // "dompet" di depan: tanpa itu nama DANA dan blu dianggap kata biasa dan tidak pernah cocok
 const w=x=>{x=x.toLowerCase();const l=db.wallets||[],same=l.filter(d=>d.name.trim().toLowerCase()==x);return same.length==1?same[0]:findWallet(['dompet',...x.split(' ')],l)},f=shop?{}:w(src),g=f.id||shop||f.many||!ALIAS[n.pkg]?f:w(ALIAS[n.pkg]);if(g.id)r.wallet=g.id;
 // 5) keterangan: judul kalau informatif ("Transfer Masuk"), kalau tidak ambil dari isi; tambah pihak lawan bila ada
 const useTitle=title.length>=4&&title.length<=40&&/(transfer|pembayaran|pembelian|top.?up|dana|tarik|setor|belanja|bayar|debit|kredit)/i.test(title);
 let base=useTitle?title:(r.note||'');
 base=base.replace(/\b(berhasil|sukses)\b/gi,'').replace(/\s+/g,' ').trim();
 const cp=clean.match(/\b(dari|ke|kepada|oleh|untuk)\s+(?!Anda\b|Kamu\b)((?:(?:PT|CV)\.|[A-Z][\w'&-]*(?:\.\w+)*)(?:\s+[A-Z][\w'&-]*(?:\.\w+)*){0,3})/);
 if(cp&&!base.toLowerCase().includes(cp[2].toLowerCase()))base+=` ${cp[1].toLowerCase()} ${cp[2]}`;
 if(base.length<4)base=title||'Transaksi';
 r.note=`${src}: ${base}`.slice(0,100);
 r.heard=`${title} ${n.text||''}`.replace(/\s+/g,' ').trim().slice(0,160);
 return{r,src};
}
const Inbox=(()=>{
 const IK='mizan-inbox',CK='mizan-notif';
 const jget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
 const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
 const items=()=>jget(IK,[]).filter(x=>Date.now()-x.at<7*864e5);
 const saveItems=l=>{jset(IK,l);Auto.sync()};
 // Paket yang dulu ditambah manual lalu masuk daftar bawaan dipindah ke daftar centang, supaya tidak tampil dobel.
 const cfg=()=>{const c={on:false,pkgs:[],custom:[],...jget(CK,{})},known=c.custom.filter(p=>APPS.some(a=>a[0]==p));
  return known.length?{...c,pkgs:[...new Set([...c.pkgs,...known])],custom:c.custom.filter(p=>!known.includes(p))}:c};
 const setCfg=o=>jset(CK,{...cfg(),...o});
 const N=(m,o)=>window.Capacitor.nativePromise('MizanNotif',m,o||{});
 let st={listener:false,known:false},pending=null;
 const allPkgs=()=>{const c=cfg();return[...new Set([...c.pkgs,...c.custom])]};
 async function sync(){if(!native())return;Auto.sync();const c=cfg();try{await N('configure',{on:c.on,packages:c.on?allPkgs():[]})}catch{}}
 async function refreshStatus(){if(!native())return;try{const r=await N('status');st={listener:!!r.listener,known:true}}catch{st={listener:false,known:true}}if(view=='pref'&&!document.querySelector('dialog[open]'))render()}
 const dupe=r=>r.amt&&db.tx.some(t=>t.type==r.type&&t.amt==r.amt&&t.date==r.date);
 function ingest(raw){
  if(!raw?.length)return 0;const list=items();let added=0;
  for(const n of raw){
   if(list.some(x=>x.pkg==n.pkg&&x.sig==`${n.title}|${n.text}`&&Math.abs(x.at-n.at)<10*60e3))continue;
   const{r,src}=parseNotif(n);
   if(!r.amts.length&&!r.flags.amtMany)continue;
   list.push({id:uid(),...(/^\w{1,64}$/.test(n.nid||'')?{nid:n.nid}:{}),at:n.at||Date.now(),pkg:n.pkg,src,sig:`${n.title}|${n.text}`,r});added++;
  }
  saveItems(list.sort((a,b)=>b.at-a.at).slice(0,40));return added;
 }
 async function pull(){
  if(!native()||!cfg().on)return;
  try{const r=await N('drain');const n=ingest(r?.items||[]);if(n&&!document.querySelector('dialog[open]')&&['home','inbox'].includes(view))render()}catch{}
 }
 // dari widget / notifikasi saran: buka usulan itu, atau daftar usulan kalau sudah tidak ada
 async function open(id){
  await pull();
  const x=id&&items().find(i=>i.id==id||i.nid==id);
  if(x&&!document.querySelector('dialog[open]'))return ACTS.inbacc({dataset:{id:x.id}});
  view='inbox';render();scrollTo(0,0);if(id&&!x)toast('Usulan itu sudah dicatat, diabaikan, atau kedaluwarsa');
 }
 function forWidget(max,show){
  const c=cfg();if(!c.on)return{listening:false};
  return{listening:true,names:{...Object.fromEntries(APPS),...(c.labels||{})},
   inbox:items().slice(0,max).map(x=>({id:x.id,src:x.src,type:x.r.type,at:x.at,...(show&&x.r.amt?{amt:x.r.amt}:{})}))};
 }
 const wipe=()=>{saveItems([]);if(native())N('drain').catch(()=>{})};
 const label=x=>x.r.type=='income'?'Uang masuk':x.r.type=='expense'?'Pengeluaran':x.r.flags.topup?'Top up':'Transaksi';
 function row(x,full){
  const r=x.r,sign=r.type=='income'?'+':r.type=='expense'?'-':'',amt=r.amt?`${sign}${rp(r.amt)}`:(r.amts.length>1?'Pilih nominal':'?');
  return`<div class="rrow"><div class="rt"><div class="d"><b>${esc(x.src)} · ${label(x)}</b><span>${esc(r.heard)}</span></div><span class="a ${r.type=='income'?'pos':'neg'}">${amt}</span></div>
  <div class="ra">${dupe(r)?'<span class="tag">Mirip catatan yang sudah ada</span>':'<span></span>'}<div class="acts"><button class="soft sm" data-act="inbskip" data-id="${x.id}">Abaikan</button><button class="add sm" data-act="inbacc" data-id="${x.id}">Catat</button></div></div></div>`}
 const card_=()=>{const l=items();if(!l.length)return'';return card(`Usulan dari notifikasi (${l.length})`,l.slice(0,2).map(x=>row(x)).join(''),l.length>2?'<button class="soft sm" data-view="inbox">Lihat semua</button>':'','wide')};
 function view_(){
  const l=items();
  return`<div class="stack">${card('Usulan dari notifikasi',(l.length?l.map(x=>row(x,true)).join(''):'<div class="empty">Tidak ada usulan. Saat notifikasi bank atau e-wallet yang kamu pilih masuk, usulannya muncul di sini.</div>'),l.length?'<button class="soft sm" data-act="inballskip">Abaikan semua</button>':'')}</div>`;
 }
 ACTS.inbacc=b=>{const x=items().find(i=>i.id==b.dataset.id);if(!x)return;
  openParsed(x.r,{title:'Usulan dari notifikasi',heardLabel:x.src,extra:x.r.flags.topup?'Top up adalah pindahan saldo antar dompet: lebih tepat dicatat lewat “Pindahkan saldo” di menu Dompet.':''});pending=x.id};
 $('#dlg').addEventListener('close',()=>{pending=null}); // batal = usulan tetap ada, dan tidak ikut terhapus oleh catatan lain
 ACTS.inbskip=b=>{saveItems(items().filter(i=>i.id!=b.dataset.id));render()};
 ACTS.inballskip=()=>{if(confirm('Abaikan semua usulan?')){saveItems([]);render()}};
 const saved=()=>{if(pending){saveItems(items().filter(i=>i.id!=pending));pending=null}};
 /* ---- pengaturan ---- */
 ACTS.nenable=()=>{
  askNotifConsent(()=>{setCfg({on:true,setuju:PRIVASI.versi,setujuAt:Date.now()});sync();render();openAccess()});
 };
 const openAccess=()=>{AppLock.holdOff(180);N('openSettings').catch(()=>alert('Buka Pengaturan > Notifikasi > Akses notifikasi, lalu aktifkan Mizan.'))};
 // Layar izin Android tidak pernah dibuka sebelum versi kebijakan yang berlaku disetujui.
 ACTS.ngrant=()=>cfg().setuju==PRIVASI.versi?openAccess():ACTS.nenable();
 ACTS.ndisable=async()=>{if(!confirm('Matikan pembacaan notifikasi dan hapus semua usulan yang tersimpan?'))return;setCfg({on:false,setuju:''});saveItems([]);try{await N('configure',{on:false,packages:[]});await N('drain')}catch{}render();toast('Pembacaan notifikasi dimatikan')};
 ACTS.napp=t=>{const c=cfg(),p=t.dataset.v,s=new Set(c.pkgs);t.checked?s.add(p):s.delete(p);setCfg({pkgs:[...s]});sync()};
 FORMS.ncustomform=()=>{const v=($('#ncustom').value||'').trim(),nm=($('#ncustomname').value||'').trim().slice(0,24);if(!/^[a-zA-Z][\w]*(\.[\w]+)+$/.test(v))return alert('Nama paket tidak valid. Contoh: com.contoh.aplikasi');const c=cfg();setCfg({custom:[...new Set([...c.custom,v])],labels:{...(c.labels||{}),...(nm?{[v]:nm}:{})}});sync();render()};
 ACTS.ncustomdel=b=>{setCfg({custom:cfg().custom.filter(x=>x!=b.dataset.v)});sync();render()};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshStatus();pull()}});
 setInterval(()=>{if(!document.hidden)pull()},20000);
 function settingsHtml(){
  const c=cfg();
  if(!native())return card('Catat otomatis dari notifikasi','<p class="muted">Fitur ini hanya tersedia di aplikasi Android.</p>');
  if(!c.on)return card('Catat otomatis dari notifikasi',`<p class="muted" style="margin:0 0 10px">Mizan bisa membaca notifikasi bank/e-wallet (“Transfer keluar Rp50.000”) lalu menawarkan “Catat?”. Kamu tetap harus mengecek dan menyimpan sendiri.</p>
   <ul class="plist"><li>Hanya aplikasi yang kamu centang yang dibaca</li><li>Hanya notifikasi bernominal Rupiah; OTP dan kode rahasia diabaikan</li><li>Diproses di HP, tidak dikirim ke mana pun</li></ul><button class="primary" style="margin:8px 0 0" data-act="nenable">Aktifkan…</button><button class="soft" style="margin:8px 0 0;width:100%" data-view="priv">Baca kebijakan privasi</button>`);
  return card('Catat otomatis dari notifikasi',`${st.known&&!st.listener?`<p class="err" role="alert">Izin akses notifikasi belum aktif di Android, jadi belum ada yang terbaca.</p><button class="primary" style="margin:0 0 10px" data-act="ngrant">Buka layar izin</button>`:''}
   <p class="muted" style="margin:0 0 6px">Centang aplikasi yang boleh dibaca:</p>
   ${APPS.map(([p,n])=>`<label class="chk" style="margin:6px 0"><input type="checkbox" ${c.pkgs.includes(p)?'checked':''} data-act="napp" data-v="${p}" aria-label="${n}"><span>${n}<small>${p}</small></span></label>`).join('')}
   ${c.custom.map(p=>`<div class="row"><div class="d"><b>${esc((c.labels||{})[p]||p)}</b><span>${esc(p)}</span></div><button data-act="ncustomdel" data-v="${esc(p)}" aria-label="Hapus">✕</button></div>`).join('')}
   <form id="ncustomform"><label>Nama aplikasi (opsional)<input id="ncustomname" placeholder="Misal: SeaBank" maxlength="24" autocomplete="off"></label><label>Nama paket<input id="ncustom" placeholder="Misal: com.contoh.aplikasi" autocomplete="off" autocapitalize="none" spellcheck="false"></label><button class="soft" style="margin-top:10px">Tambah aplikasi</button></form>
   <p class="muted" style="margin:10px 0 0">Kalau notifikasi sebuah aplikasi tidak muncul, nama paketnya mungkin berbeda dari daftar ini: tambahkan lewat kolom di atas. Usulan kedaluwarsa setelah 7 hari dan teks singkatnya disimpan di HP sampai kamu catat atau abaikan.</p>
   <div class="acts" style="margin-top:10px"><button class="soft neg" data-act="ndisable">Matikan & hapus usulan</button></div>`);
 }
 setTimeout(()=>{sync();refreshStatus();pull()},1500);
 return{card:card_,view:view_,settingsHtml,saved,pending:()=>!!pending,open,forWidget,wipe,on:()=>cfg().on,count:()=>items().length};
})();
