// Mizan - Usulan transaksi dari notifikasi bank / e-wallet. OPT-IN penuh:
// - hanya aplikasi yang kamu centang yang dibaca (native menyaring berdasar nama paket)
// - native hanya menyimpan notifikasi yang memuat nominal "Rp/IDR" dan bukan OTP/kode rahasia; sisanya dibuang saat itu juga
// - teks tidak dikirim ke mana pun; diproses di HP, disimpan di penyimpanan privat app, usulan kedaluwarsa 7 hari
// - tidak ada yang tercatat otomatis: setiap usulan harus kamu cek dan simpan sendiri
const APPS=[['com.gojek.gopay','GoPay'],['ovo.id','OVO'],['id.dana','DANA'],['com.shopee.id','ShopeePay'],['com.telkom.mwallet','LinkAja'],['com.jago.digitalBanking','Jago'],['com.bca','BCA'],['com.bca.mybca.omni.android','myBCA'],['id.co.bri.brimo','BRI'],['id.bmri.livin','Mandiri'],['src.com.bni','BNI'],['com.bsm.activity2','BSI'],['com.bcadigital.blu','blu'],['id.co.cimbniaga.mobile.android','CIMB'],['net.myinfosys.PermataMobileX','Permata']];
const INC_STRONG=/\b(menerima|diterima|terima|dana masuk|uang masuk|saldo masuk|transfer masuk|kredit|cashback|refund|pengembalian dana|gaji|kamu dapat|anda mendapat)\b/i;
const EXP_STRONG=/\b(transfer keluar|berhasil transfer|transfer ke|pembayaran|pembelian|belanja|bayar|debit|tarik tunai|kirim uang|dikirim ke|pengeluaran|purchase|payment)\b/i;
const TOPUP=/\b(top[- ]?up|isi saldo)\b/i;
function parseNotif(n){
 const src=(APPS.find(a=>a[0]==n.pkg)||[,'Notifikasi'])[1];
 // buang bagian yang bukan nominal transaksi: saldo akhir, biaya admin, limit
 let t=`${n.title||''}. ${n.text||''}`.replace(/\s+/g,' ')
  .replace(/(sisa\s+)?saldo[^.]{0,40}?(rp\.?\s*|idr\s*)[\d.,]+/gi,' ')
  .replace(/(biaya\s+(admin|layanan|transfer)|admin|fee|limit|poin|kuota)[^.]{0,30}?(rp\.?\s*|idr\s*)[\d.,]+/gi,' ');
 const date=dstr(new Date(n.at||Date.now()));
 const r=parseSpeech(t,db.cats,date,findCategory,[]);
 r.dateExplicit=false;r.date=date;                               // tanggal = waktu notifikasi masuk
 const iI=t.search(INC_STRONG),iE=t.search(EXP_STRONG);
 let type='';
 if(/\b(menerima|diterima|terima)\b/i.test(t)&&iI>=0)type='income';
 else if(iI>=0&&iE<0)type='income';else if(iE>=0&&iI<0)type='expense';
 else if(iI>=0&&iE>=0)type=iI<iE?'income':'expense';
 r.flags={...r.flags};delete r.flags.typeNone;delete r.flags.typeTie;delete r.flags.typeFromCat;
 if(type===''&&TOPUP.test(t)){r.flags.topup=true}
 r.type=type;if(type!='expense'){r.cat=null;delete r.flags.catUnsure}else if(!r.cat)r.flags.catUnsure=true;
 if(!type&&!r.flags.topup)r.flags.typeNone=true;
 // dompet dari aplikasi sumber
 const hint=src.toLowerCase().split(' '),f=findWallet(hint,db.wallets||[]);if(f.id)r.wallet=f.id;
 // keterangan dari isi notifikasi saja (judul sering generik/berulang), tanpa kata "berhasil"
 const body=(n.text||'').replace(/(sisa\s+)?saldo[^.]{0,40}?(rp\.?\s*|idr\s*)[\d.,]+/gi,' ').replace(/(biaya\s+(admin|layanan|transfer)|admin|fee|limit|poin|kuota)[^.]{0,30}?(rp\.?\s*|idr\s*)[\d.,]+/gi,' ');
 let base=(parseSpeech(body,db.cats,date,findCategory,[]).note||'').replace(/\b(berhasil|sukses)\b/gi,'').replace(/\s+/g,' ').trim();
 if(base.length<4)base=(r.note||n.title||'').replace(/\b(berhasil|sukses)\b/gi,'').replace(/\s+/g,' ').trim();
 r.note=`${src}: ${base}`.replace(/:\s*$/,'').slice(0,100);r.heard=`${n.title||''} ${n.text||''}`.replace(/\s+/g,' ').trim().slice(0,160);
 return{r,src};
}
const Inbox=(()=>{
 const IK='mizan-inbox',CK='mizan-notif';
 const jget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
 const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
 const items=()=>jget(IK,[]).filter(x=>Date.now()-x.at<7*864e5);
 const cfg=()=>({on:false,pkgs:[],custom:[],...jget(CK,{})});
 const setCfg=o=>jset(CK,{...cfg(),...o});
 const N=(m,o)=>window.Capacitor.nativePromise('MizanNotif',m,o||{});
 let st={listener:false,known:false},pending=null;
 const allPkgs=()=>{const c=cfg();return[...new Set([...c.pkgs,...c.custom])]};
 async function sync(){if(!native())return;const c=cfg();try{await N('configure',{on:c.on,packages:c.on?allPkgs():[]})}catch{}}
 async function refreshStatus(){if(!native())return;try{const r=await N('status');st={listener:!!r.listener,known:true}}catch{st={listener:false,known:true}}if(view=='pref'&&!document.querySelector('dialog[open]'))render()}
 const dupe=r=>r.amt&&db.tx.some(t=>t.type==r.type&&t.amt==r.amt&&t.date==r.date);
 function ingest(raw){
  if(!raw?.length)return 0;const list=items();let added=0;
  for(const n of raw){
   if(list.some(x=>x.pkg==n.pkg&&x.sig==`${n.title}|${n.text}`&&Math.abs(x.at-n.at)<10*60e3))continue;
   const{r,src}=parseNotif(n);
   if(!r.amts.length&&!r.flags.amtMany)continue;
   list.push({id:uid(),at:n.at||Date.now(),pkg:n.pkg,src,sig:`${n.title}|${n.text}`,r});added++;
  }
  jset(IK,list.sort((a,b)=>b.at-a.at).slice(0,40));return added;
 }
 async function pull(){
  if(!native()||!cfg().on)return;
  try{const r=await N('drain');const n=ingest(r?.items||[]);if(n&&!document.querySelector('dialog[open]')&&['home','inbox'].includes(view))render()}catch{}
 }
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
 ACTS.inbacc=b=>{const x=items().find(i=>i.id==b.dataset.id);if(!x)return;pending=x.id;
  openParsed(x.r,{title:'Usulan dari notifikasi',heardLabel:x.src,extra:x.r.flags.topup?'Top up adalah pindahan saldo antar dompet: lebih tepat dicatat lewat “Pindahkan saldo” di menu Dompet.':''})};
 ACTS.inbskip=b=>{jset(IK,items().filter(i=>i.id!=b.dataset.id));render()};
 ACTS.inballskip=()=>{if(confirm('Abaikan semua usulan?')){jset(IK,[]);render()}};
 const saved=()=>{if(pending){jset(IK,items().filter(i=>i.id!=pending));pending=null}};
 /* ---- pengaturan ---- */
 ACTS.nenable=()=>{
  if(!confirm('Mizan akan MEMBACA notifikasi dari aplikasi bank/e-wallet yang kamu pilih, hanya yang memuat nominal Rupiah (OTP dan kode rahasia diabaikan).\n\n• Diproses di HP, tidak dikirim ke mana pun\n• Tidak ada yang tercatat otomatis, kamu cek dulu setiap usulan\n• Bisa dimatikan kapan saja\n\nLanjut ke layar izin Android?'))return;
  setCfg({on:true});sync();render();AppLock.holdOff(180);N('openSettings').catch(()=>alert('Buka Pengaturan > Notifikasi > Akses notifikasi, lalu aktifkan Mizan.'));
 };
 ACTS.ngrant=()=>{AppLock.holdOff(180);N('openSettings').catch(()=>{})};
 ACTS.ndisable=async()=>{if(!confirm('Matikan pembacaan notifikasi dan hapus semua usulan yang tersimpan?'))return;setCfg({on:false});jset(IK,[]);try{await N('configure',{on:false,packages:[]});await N('drain')}catch{}render();toast('Pembacaan notifikasi dimatikan')};
 ACTS.napp=t=>{const c=cfg(),p=t.dataset.v,s=new Set(c.pkgs);t.checked?s.add(p):s.delete(p);setCfg({pkgs:[...s]});sync()};
 ACTS.ncustomadd=()=>{const v=($('#ncustom').value||'').trim();if(!/^[a-zA-Z][\w]*(\.[\w]+)+$/.test(v))return alert('Nama paket tidak valid. Contoh: com.contoh.aplikasi');setCfg({custom:[...new Set([...cfg().custom,v])]});sync();render()};
 ACTS.ncustomdel=b=>{setCfg({custom:cfg().custom.filter(x=>x!=b.dataset.v)});sync();render()};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshStatus();pull()}});
 setInterval(()=>{if(!document.hidden)pull()},20000);
 function settingsHtml(){
  const c=cfg();
  if(!native())return card('Catat otomatis dari notifikasi','<p class="muted">Fitur ini hanya tersedia di aplikasi Android.</p>');
  if(!c.on)return card('Catat otomatis dari notifikasi',`<p class="muted" style="margin:0 0 10px">Mizan bisa membaca notifikasi bank/e-wallet (“Transfer keluar Rp50.000”) lalu menawarkan “Catat?”. Kamu tetap harus mengecek dan menyimpan sendiri.</p>
   <ul class="plist"><li>Hanya aplikasi yang kamu centang yang dibaca</li><li>Hanya notifikasi bernominal Rupiah; OTP dan kode rahasia diabaikan</li><li>Diproses di HP, tidak dikirim ke mana pun</li></ul><button class="primary" style="margin:8px 0 0" data-act="nenable">Aktifkan…</button>`);
  return card('Catat otomatis dari notifikasi',`${st.known&&!st.listener?`<p class="err" role="alert">Izin akses notifikasi belum aktif di Android, jadi belum ada yang terbaca.</p><button class="primary" style="margin:0 0 10px" data-act="ngrant">Buka layar izin</button>`:''}
   <p class="muted" style="margin:0 0 6px">Centang aplikasi yang boleh dibaca:</p>
   ${APPS.map(([p,n])=>`<label class="chk" style="margin:6px 0"><input type="checkbox" ${c.pkgs.includes(p)?'checked':''} data-act="napp" data-v="${p}" aria-label="${n}"><span>${n}<small>${p}</small></span></label>`).join('')}
   ${c.custom.map(p=>`<div class="row"><div class="d"><b>${esc(p)}</b><span>Aplikasi tambahan</span></div><button data-act="ncustomdel" data-v="${esc(p)}" aria-label="Hapus">✕</button></div>`).join('')}
   <div class="inline" style="margin-top:8px"><input id="ncustom" placeholder="Nama paket aplikasi lain" autocomplete="off"><button class="soft" data-act="ncustomadd">Tambah</button></div>
   <p class="muted" style="margin:10px 0 0">Kalau notifikasi sebuah aplikasi tidak muncul, nama paketnya mungkin berbeda dari daftar ini: tambahkan lewat kolom di atas. Usulan kedaluwarsa setelah 7 hari dan teks singkatnya disimpan di HP sampai kamu catat atau abaikan.</p>
   <div class="acts" style="margin-top:10px"><button class="soft neg" data-act="ndisable">Matikan & hapus usulan</button></div>`);
 }
 setTimeout(()=>{sync();refreshStatus();pull()},1500);
 return{card:card_,view:view_,settingsHtml,saved,count:()=>items().length};
})();
