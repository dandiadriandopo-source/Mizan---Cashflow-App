// Mizan v1.2 - inti: penyimpanan, dashboard, transaksi, scan. Fitur tambahan ada di fitur.js (dimuat setelah file ini).
const $=s=>document.querySelector(s);
const KEY='dompetku-v1';
const DEF=[['Makan & minum','#3b82f6'],['Transportasi','#14b8a6'],['Tagihan','#8b6cf6'],['Belanja','#f59e0b'],['Hiburan','#ec6cb9'],['Lainnya','#94a3b8']].map(([name,color],i)=>({id:'c'+i,name,color}));
const fresh=()=>({cats:structuredClone(DEF),tx:[]});
let db=fresh();
// Penyimpanan: IndexedDB. Data lama di localStorage dipindahkan otomatis saat pertama buka.
// Field tambahan (rec, goals, notif, rem) opsional, jadi data versi lama tetap valid dan tidak diubah.
let idb=null, queue=Promise.resolve();
function openDB(){return new Promise((ok,no)=>{const r=indexedDB.open('dompetku',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function idbGet(){return new Promise((ok,no)=>{const r=idb.transaction('kv').objectStore('kv').get(KEY);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function idbPut(v){return new Promise((ok,no)=>{const t=idb.transaction('kv','readwrite');t.objectStore('kv').put(v,KEY);t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)})}
async function load(){
 try{idb=await openDB();let s=await idbGet();
  if(s===undefined){try{const o=JSON.parse(localStorage.getItem(KEY));if(valid(o)){await idbPut(o);s=o}}catch{}}
  if(s!==undefined){if(!valid(s))throw new Error('data rusak');db=s}
  navigator.storage?.persist?.();return true;
 }catch(e){document.body.innerHTML='<p style="padding:30px;text-align:center">Database tidak bisa dibuka. Tutup lalu buka lagi aplikasinya. Data kamu tidak diubah.</p>';return false}
}
const okTags=l=>l===undefined||(Array.isArray(l)&&l.every(x=>typeof x=='string'));
function valid(s){
 const ok=s&&Array.isArray(s.cats)&&s.cats.length&&Array.isArray(s.tx)
  &&s.cats.every(c=>(c.kw===undefined||typeof c.kw=='string')&&/^[\w-]+$/.test(c.id)&&typeof c.name=='string'&&/^#[0-9a-f]{6}$/i.test(c.color))
  &&(s.rem===undefined||(Array.isArray(s.rem)&&s.rem.every(x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x))))
  &&s.tx.every(t=>/^[\w-]+$/.test(t.id)&&t.type in TYPES()&&Number.isSafeInteger(t.amt)&&t.amt>0&&/^\d{4}-\d{2}-\d{2}$/.test(t.date));
 return !!ok
  &&(s.rec===undefined||(Array.isArray(s.rec)&&s.rec.every(r=>r&&/^[\w-]+$/.test(r.id)&&r.type in TYPES()&&Number.isSafeInteger(r.amt)&&r.amt>0&&['day','week','month'].includes(r.every)&&typeof r.name=='string'&&okTags(r.tags))))
  &&(s.bills===undefined||(Array.isArray(s.bills)&&s.bills.every(b=>b&&/^[\w-]+$/.test(b.id)&&typeof b.name=='string'&&['bill','loan'].includes(b.kind)&&Number.isSafeInteger(b.amt)&&b.amt>0&&/^[\w-]+$/.test(b.cat)&&['once','week','month','year'].includes(b.every)&&Jadwal.isDate(b.due)&&(b.n===undefined||(Number.isSafeInteger(b.n)&&b.n>0&&b.n<=600))&&(b.paid0===undefined||(Number.isSafeInteger(b.paid0)&&b.paid0>=0))&&(b.skip===undefined||(Array.isArray(b.skip)&&b.skip.every(Jadwal.isDate)))&&okTags(b.tags))))
  &&(s.alerts===undefined||(!!s.alerts&&typeof s.alerts=='object'))
  &&s.tx.every(t=>okTags(t.tags))
  &&(s.goals===undefined||(Array.isArray(s.goals)&&s.goals.every(g=>g&&/^\d{4}-\d{2}$/.test(g.from)&&Number.isSafeInteger(g.amt)&&g.amt>=0)))
  &&(s.notif===undefined||(!!s.notif&&typeof s.notif=='object'))
  &&(s.wallets===undefined||(Array.isArray(s.wallets)&&s.wallets.every(w=>w&&/^[\w-]+$/.test(w.id)&&typeof w.name=='string'&&/^#[0-9a-f]{6}$/i.test(w.color)&&Number.isSafeInteger(w.init||0))))
  &&s.tx.every(t=>(t.w===undefined||typeof t.w=='string')&&(t.w2===undefined||typeof t.w2=='string')&&(t.type!='transfer'||(typeof t.w=='string'&&typeof t.w2=='string')))
  &&(s.budgets===undefined||(Array.isArray(s.budgets)&&s.budgets.every(b=>b&&typeof b.cat=='string'&&/^\d{4}-\d{2}$/.test(b.from)&&Number.isSafeInteger(b.amt)&&b.amt>=0)))
  &&favOk(s.favs)
  &&(s.payday===undefined||(Number.isInteger(s.payday)&&s.payday>=1&&s.payday<=31))
  &&(s.daylimit===undefined||(Number.isSafeInteger(s.daylimit)&&s.daylimit>0))}
function TYPES(){return{expense:'Pengeluaran',income:'Gaji / masuk',save:'Nabung',withdraw:'Tarik',transfer:'Transfer'}}
const FORMTYPES=()=>{const o=TYPES();delete o.transfer;return o};   // transfer dibuat dari menu Dompet, bukan form catat
function persist(){const snap=structuredClone(db);queue=queue.then(()=>idbPut(snap)).catch(()=>alert('Data gagal disimpan. Cek sisa penyimpanan HP kamu.'));document.dispatchEvent(new Event('mizan-changed'))}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp=n=>(n<0?'-':'')+'Rp'+Math.abs(n).toLocaleString('id-ID');
const p2=n=>String(n).padStart(2,'0');
const dstr=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const todayStr=()=>dstr(new Date());
let today=todayStr();
const BULAN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const monthLabel=m=>{const[y,n]=m.split('-');return BULAN[n-1]+' '+y};
let month=today.slice(0,7), view='home', filter='', txq='', txCat='', editing=null, type='expense', catPh=false;
const VIEWS={home:'Beranda',stat:'Statistik',tx:'Transaksi',save:'Tabungan',bud:'Kategori',wal:'Dompet',rec:'Berulang',pref:'Setelan'};
const TITLES={home:'Beranda',stat:'Statistik',tx:'Transaksi',save:'Tabungan',rec:'Transaksi berulang',bill:'Tagihan & cicilan',fav:'Favorit',alert:'Peringatan pengeluaran',bud:'Kategori dan anggaran',wal:'Dompet',inbox:'Usulan notifikasi',pref:'Setelan',about:'Tentang aplikasi',priv:'Kebijakan privasi'};
const ACTS={}, FORMS={}; // fitur.js mengisi ini
// Terbaru dulu: menurut tanggal, lalu urutan dicatat (db.tx selalu ditambah di belakang).
const newest=l=>[...l].reverse().sort((a,b)=>b.date.localeCompare(a.date));
// Simpan transaksi. Mengubah catatan lama tidak memindahkan urutannya.
function putTx(t){const i=db.tx.findIndex(x=>x.id==t.id);db.tx=i<0?[...db.tx,t]:db.tx.map((x,j)=>j==i?t:x)}
const inMonth=()=>newest(db.tx.filter(t=>t.date.startsWith(month)));
const sum=(l,k)=>l.reduce((s,t)=>s+(t.type==k?t.amt:0),0);
const catOf=id=>db.cats.find(c=>c.id==id)||{name:'Tanpa kategori',color:'#a9c4e6'};
const kwOf=c=>c.kw??KW[c.id]??'';
const card=(t,body,extra='',cls='')=>`<section class="c ${cls}"><div class="h"><h2>${t}</h2>${extra}</div>${body}</section>`;
const FS=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs'))||1;

// Ikon: garis 1.7, ujung membulat, satu gaya di seluruh aplikasi
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ICON={
 home:'<path class="f" d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
 tx:'<path d="M7 4v13"/><path d="m3.5 13.5 3.5 3.5 3.5-3.5"/><path d="M17 20V7"/><path d="m13.5 10.5 3.5-3.5 3.5 3.5"/>',
 stat:'<path d="M5 20v-7M12 20V4M19 20v-10"/>',
 save:'<circle class="f" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
 pref:'<path d="M4 7h8M16 7h4M4 17h3M11 17h9"/><circle class="f" cx="14" cy="7" r="2"/><circle class="f" cx="9" cy="17" r="2"/>',
 rec:'<path d="m17 3 3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13"/><path d="m7 21-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>',
 cam:'<path d="M3.5 8.5A2.5 2.5 0 0 1 6 6h1.5l1.4-2h6.2l1.4 2H18a2.5 2.5 0 0 1 2.5 2.5V17A2.5 2.5 0 0 1 18 19.5H6A2.5 2.5 0 0 1 3.5 17z"/><circle cx="12" cy="12.8" r="3.4"/>',
 gal:'<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 4 3.5 2.5-2L20 17"/>',
 pen:'<path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/><path d="m15 5 4 4"/>',
 tag:'<path d="M3.5 12.2V5.5a2 2 0 0 1 2-2h6.7a2 2 0 0 1 1.4.6l7 7a2 2 0 0 1 0 2.8l-6.7 6.7a2 2 0 0 1-2.8 0l-7-7a2 2 0 0 1-.6-1.4z"/><circle cx="8" cy="8" r="1.3"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
 plus:'<path d="M12 6v12M6 12h12"/>',
 star:'<path class="f" d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z"/>',
 chev:'<path d="m9 6 6 6-6 6"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
 play:'<path d="M8 5.5v13l10-6.5z"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
 inc:'<path d="M7 17 17 7"/><path d="M9 7h8v8"/>',
 dec:'<path d="M7 7l10 10"/><path d="M17 9v8H9"/>',
 wallet:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3.5"/><path d="M4 7.5V17a2.5 2.5 0 0 0 2.5 2.5H19a1 1 0 0 0 1-1V9.5a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 6"/><circle cx="16" cy="14" r=".9"/>',
 inbox:'<path d="M4 13.5 6.5 6a2 2 0 0 1 1.9-1.4h7.2A2 2 0 0 1 17.5 6L20 13.5"/><path d="M4 13.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5h-4.5a2 2 0 0 1-2 1.5h-3a2 2 0 0 1-2-1.5z"/>',
 food:'<path d="M7 3.5v6a2.5 2.5 0 0 0 5 0v-6M9.5 3.5v17M17 20.5v-7h-2.5V8c0-2.5 1-4.5 2.5-4.5z"/>',
 car:'<path d="M4 16.5v-4L6 7a1.5 1.5 0 0 1 1.4-1h9.2A1.5 1.5 0 0 1 18 7l2 5.5v4zM4 12.5h16M6 16.5V19M18 16.5V19"/>',
 bag:'<path d="M5.5 8h13l1 12h-15zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/>',
 fun:'<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M10 9.5v5l4.5-2.5z"/>',
 heart:'<path d="M12 19.5S4 14.8 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3c0 5.5-8 10.2-8 10.2z"/>',
 book:'<path d="M12 7c-2-1.5-4.5-2-8-2v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V5c-3.5 0-6 .5-8 2zM12 7v13"/>',
 bank:'<path d="M4 9.5 12 4.5l8 5zM6 10v7M10 10v7M14 10v7M18 10v7M4 19.5h16"/>',
 phone:'<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
 cash:'<rect x="3" y="6.5" width="18" height="11" rx="2.5"/><circle cx="12" cy="12" r="2.5"/>',
 dots:'<circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>',
 swap:'<path d="M4 8h15M15.5 4.5 19 8l-3.5 3.5M20 16H5M8.5 12.5 5 16l3.5 3.5"/>',
 into:'<path d="M17 7 7 17M15 17H7V9"/>',
 out:'<path d="M7 17 17 7M9 7h8v8"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
 eyeoff:'<path d="M10 5.7A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.7 3.4M6.3 7.3A15.5 15.5 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.5-1.2M4 4l16 16"/>',
 back:'<path d="m15 6-6 6 6 6"/>',
 down:'<path d="m7 10 5 5 5-5"/>',
 del:'<path d="M9 5.5h10A1.5 1.5 0 0 1 20.5 7v10a1.5 1.5 0 0 1-1.5 1.5H9L3.5 12zM11.5 9.5l5 5M16.5 9.5l-5 5"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 alert:'<path d="M12 7v6"/><path d="M12 17h.01"/>',
 budget:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17"/><rect x="4" y="8" width="16" height="11.5" rx="2.5"/><path d="M15.5 13.75h2"/>',
 bill:'<path d="M6 3.5h12v17l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6L6 18.9z"/><path d="M9 8h6M9 12h6"/>',
 bell:'<path class="f" d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10.3 20.5h3.4"/>',
 lock:'<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
 cloud:'<path d="M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 .5 9z"/><path d="m9.5 13 2.5-2.5 2.5 2.5"/><path d="M12 10.5V16"/>',
 finger:'<path d="M12 4a7 7 0 0 0-7 7v2"/><path d="M12 8a3 3 0 0 0-3 3v3a6 6 0 0 0 1 3.3"/><path d="M12 12v3a10 10 0 0 0 1.5 5"/><path d="M16 11a4 4 0 0 0-1.2-2.8"/><path d="M19 12v-1a7 7 0 0 0-3.5-6"/>'};

let toastT;
function toast(msg,undo,kind){const t=$('#toast');t.innerHTML=`${kind?`<i class="ti ${kind}">${svg(kind=='ok'?ICON.check:ICON.alert)}</i>`:''}<span>${esc(msg)}</span>${undo?'<button data-act="undo">Batalkan</button>':''}`;t._undo=undo||null;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),kind=='warn'||kind=='bad'?7500:5000)}
ACTS.undo=()=>{const t=$('#toast');t._undo?.();t._undo=null;t.classList.remove('on')};

// Ikon kategori ditebak dari namanya, jadi kategori buatan user ikut dapat ikon.
const CATIC=[[/makan|minum|kopi|jajan|resto|dapur|groser/i,'food'],[/transport|bensin|ojek|motor|mobil|parkir|perjalanan|mudik/i,'car'],[/tagihan|listrik|internet|pulsa|air|sewa|kos|cicil|pajak|langganan/i,'bill'],[/belanja|baju|fashion|skincare/i,'bag'],[/hibur|game|nonton|film|main|liburan/i,'fun'],[/sehat|obat|dokter|amal|sedekah|zakat|donasi|keluarga|anak/i,'heart'],[/didik|sekolah|kuliah|buku|kursus/i,'book'],[/lain/i,'dots']];
const catIcon=c=>CATIC.find(([r])=>r.test(c.name))?.[1]||'tag';
const txIcon=t=>t.type=='expense'?catIcon(catOf(t.cat)):{income:'into',save:'save',withdraw:'out',transfer:'swap'}[t.type];
const dayShort=d=>`${+d.slice(8)} ${BULAN[+d.slice(5,7)-1].slice(0,3)}${d.slice(0,4)==today.slice(0,4)?'':' '+d.slice(0,4)}`;
const dayName=d=>d==today?'Hari ini':d==Jadwal.addDays(today,-1)?'Kemarin':dayShort(d)+(d>today?' · akan datang':'');
// Satu baris transaksi. Ketuk untuk mengubah; tombol hapus ada di dalam form ubah.
function rows(l,q){return l.length?l.map(t=>{
 const tf=t.type=='transfer',kind=t.type=='expense'?catOf(t.cat).name:TYPES()[t.type],plus=t.type=='income'||t.type=='withdraw';
 const wn=tf||linked(t)?(tf||t.type=='save'?[tf?t.w:walOf(t),t.w2]:[t.w2,walOf(t)]).map(i=>wal(i)?.name||'?').join(' → '):wallets().length>1?wal(walOf(t))?.name||'':'';
 const name=tf?t.note||wn:t.note||kind,sub=[dayName(t.date),!tf||t.note?wn:'',t.note||tf?kind:'',t.auto?'otomatis':t.rid&&t.occ?'jadwal berulang':'',t.part?'sebagian':''].filter(Boolean).join(' · ');
 return`<div class="row txr">${t.type=='expense'?catIco(catOf(t.cat)):`<i class="ci k-${t.type}">${svg(ICON[txIcon(t)])}</i>`}<div class="d"><b>${esc(name)}</b><span>${esc(sub)}</span>${tagLine(t)}</div><span class="a ${plus?'pos':''}">${tf?'':plus?'+':'-'}${rp(t.amt)}</span><button type="button" class="rhit" data-edit="${t.id}" aria-label="Ubah ${esc(name)}, ${rp(t.amt)}"></button></div>`}).join(''):q?`<div class="empty">Tidak ada transaksi yang cocok dengan “${esc(q)}”.</div>`:'<div class="empty">Belum ada catatan.<br><button class="primary" data-add>+ Catat sekarang</button></div>'}
// Kepala bagian di Beranda: ikon bulat, judul, dan tautan di kanan.
const secHead=(ic,t,extra='')=>`<div class="h sh"><i class="si">${svg(ICON[ic])}</i>${t.startsWith('<')?t:`<h2>${t}</h2>`}${extra}</div>`;
const sec=(t,body,extra='')=>`<section class="sec wide"><div class="h"><h2>${t}</h2>${extra}</div><div class="list">${body}</div></section>`;
// Sembunyikan nominal di Beranda (tombol mata). Hanya tampilan, datanya tidak berubah.
// Panjang nominal untuk CSS: angka panjang mengecil supaya tidak terpotong ke baris baru.
const fit=s=>`style="--n:${String(s).length}"`;
const hidden_=()=>{try{return localStorage.getItem('mizan-hide')=='1'}catch{return false}};
ACTS.eye=()=>{try{localStorage.setItem('mizan-hide',hidden_()?'0':'1')}catch{}render()};
ACTS.bell=()=>{view=Inbox.count()?'inbox':'alert';render();scrollTo(0,0)};
function home(){
 const l=Period.txs(),inc=sum(l,'income'),exp=sum(l,'expense'),sv=netSaved(l),cf=inc-exp-sv,single=Period.isMonth(),hd=hidden_(),hasW=wallets().length>0,now=single&&month==today.slice(0,7);
 const r=Period.range(),tb=hasW?totalBalance():cf,up=hasW?upcoming():0,end=r.to<today?r.to:today,ch=hasW&&r.from<=today?totalBalance(end)-totalBalance(Period.addDays(r.from,-1)):null;
 const cr=Period.cmpRange(),pl=cr?db.tx.filter(t=>Period.inR(t,cr)):[],pi=sum(pl,'income'),pe=sum(pl,'expense'),ps=netSaved(pl),cn=cr?Period.rangeLabel(cr.from,cr.to):'';
 const tile=(ic,t,k,v,p,at)=>`<button type="button" class="tl4 ${k=='ex'?'on':''}" ${at}><span class="tt">${svg(ICON[ic])}${t}</span><b class="n" ${fit(rp(v))} data-kpi="${k}" data-v="${v}">${rp(v)}</b>${cr?`<small>${cn} <span class="n">${rp(p)}</span></small>`:''}</button>`;
 return`<div class="grid home ${hd?'sembunyi':''}"><section class="hero2 wide"><div class="hl"><small>${hasW?'Total saldo':'Arus kas '+esc(Period.label())}</small><button type="button" class="ibtn" data-act="info" data-v="${hasW?'saldo':'arus'}" aria-label="Penjelasan">${svg(ICON.info)}</button></div>
 <div class="hv"><b class="n big" ${fit(rp(tb))} data-kpi="${hasW?'bal':'cf0'}" data-v="${tb}">${rp(tb)}</b><button type="button" class="ibtn eye" data-act="eye" aria-pressed="${hd}" aria-label="${hd?'Tampilkan':'Sembunyikan'} nominal">${svg(ICON[hd?'eyeoff':'eye'])}</button></div>
 <div class="hs">${ch===null?'':`<span class="${ch<0?'neg':'pos'}">${ch<0?'Turun':ch?'Naik':'Tetap'}${ch?` <b class="n">${rp(Math.abs(ch))}</b>`:''} ${now?'bulan ini':esc(Period.rangeLabel(r.from,end))}</span>`}<button type="button" class="hw" data-view="wal">${hasW?wallets().length+' dompet':'Buat dompet'}${svg(ICON.chev)}</button></div>
 ${up?`<div class="chips2"><span class="chipw">Akan datang <b>${rp(up)}</b></span></div>`:''}</section>
 <section class="sec wide">${secHead('stat',`<button type="button" class="hp" data-act="peropen" aria-label="Pilih periode, sekarang ${esc(Period.label())}"><h2>${esc(single?BULAN[+month.slice(5)-1]+(month.slice(0,4)==today.slice(0,4)?'':' '+month.slice(0,4)):Period.brief())}</h2>${svg(ICON.down)}</button>`,'<button class="lk" data-act="statgo">Lihat grafik</button>')}
 <div class="tl4s">${tile('out','Keluar','ex',exp,pe,'data-act="txgo" data-v="expense"')}${tile('into','Masuk','in',inc,pi,'data-act="txgo" data-v="income"')}${tile('save','Ditabung','sv',sv,ps,'data-view="save"')}${tile('wallet','Arus kas','cf',cf,pi-pe-ps,'data-act="info" data-v="arus"')}</div></section>
 ${single?budHome():''}
 ${autoCard()}${Inbox.card()}
 <section class="sec wide">${secHead('tx','Transaksi terbaru','<button class="lk" data-view="tx">Lihat semua</button>')}<div class="list">${rows(l.slice(0,4))}</div></section>
 ${favCard()}${backupBanner()}${Auto.banner()}${Alerts.card()}${now?dayLimitCard(true):''}${billCard()}${walletStrip()}
 ${single?goalCard(true)+pendingCard():''}</div>`}
ACTS.txgo=b=>{filter=b.dataset.v;txCat='';view='tx';render();scrollTo(0,0)};
// Transaksi + pencarian (mencari di semua bulan kalau kolom cari diisi)
function hay(t){const[y,m,d]=t.date.split('-');return[t.type=='expense'?catOf(t.cat).name:'',TYPES()[t.type],t.note||'',t.amt,t.amt.toLocaleString('id-ID'),t.date,`${d}/${m}/${y}`,BULAN[+m-1],...(t.tags||[]).map(x=>'#'+x)].join(' ').toLowerCase()}
let txMax=100;
ACTS.txmore=()=>{txMax+=100;$('#txres').innerHTML=txRes()};
function txRes(){const q=txq.trim().toLowerCase(),toks=q.split(/\s+/).filter(Boolean).map(k=>k.replace(/^(rp|idr)\.?/,'')).filter(Boolean);
 let l=toks.length?newest(db.tx):Period.txs();
 if(txCat)l=l.filter(t=>t.type=='expense'&&t.cat==txCat);
 if(txTag)l=l.filter(t=>t.tags?.includes(txTag));
 l=l.filter(t=>!filter||t.type==filter);
 if(toks.length)l=l.filter(t=>{const h=hay(t);return toks.every(k=>h.includes(k))});
 const info=toks.length?`<p class="muted" style="margin:10px 4px 0">${l.length} hasil dari semua bulan</p>`:txTag?`<p class="muted" style="margin:10px 4px 0">#${esc(txTag)} · ${l.length} transaksi · keluar ${rp(sum(l,'expense'))}${sum(l,'income')?' · masuk '+rp(sum(l,'income')):''}</p><button type="button" class="soft sm tagedit" data-act="tagedit">${svg(ICON.pen)}Ubah tag</button>`:'';
 return info+txGroups(l,toks.length?txq.trim():'')+(l.length>txMax?`<button type="button" class="soft" data-act="txmore" style="width:100%;margin-top:12px">Muat lagi (${l.length-txMax} belum tampil)</button>`:'')}
// Dikelompokkan per minggu dalam bulan (1–7, 8–14, ...) dengan jumlah bersihnya. Transfer dan nabung ke dompet sendiri tidak mengubah jumlah.
function txGroups(l,q){
 if(!l.length)return`<div class="list">${rows(l,q)}</div>`;
 const key=d=>d.slice(0,7)+Math.min(4,Math.floor((+d.slice(8)-1)/7)),g=new Map();
 l.forEach((t,i)=>{const k=key(t.date);if(!g.has(k))g.set(k,{k,s:0,l:[]});const x=g.get(k);x.s+=t.type=='income'?t.amt:t.type=='expense'?-t.amt:0;if(i<txMax)x.l.push(t)});
 const label=k=>{if(k==key(today))return'Minggu ini';const m=k.slice(0,7),i=+k.slice(7),a=i*7+1,e=i==4?+Period.monthRange(m).to.slice(8):a+6;return`${a}${e>a?'–'+e:''} ${dayShort(m+'-01').slice(2)}`};
 return[...g.values()].filter(x=>x.l.length).map(x=>`<section class="wk"><div class="wkh"><h2>${label(x.k)}</h2>${x.s?`<span>${x.s>0?'+':''}${rp(x.s)}</span>`:''}</div><div class="list">${rows(x.l)}</div></section>`).join('')}
const TXF=[['','Semua'],['income','Masuk'],['expense','Keluar'],['save','Nabung'],['withdraw','Tarik'],['transfer','Transfer']];
function txView(){return`<div class="txv">${txCat?`<div class="chips"><span class="chip">Kategori: ${esc(catOf(txCat).name)}<button type="button" data-act="txcatclear" aria-label="Hapus filter kategori">✕</button></span></div>`:''}<div class="search">${svg(ICON.search)}<input type="search" id="txq" placeholder="Cari catatan, kategori, nominal, tanggal..." value="${esc(txq)}" aria-label="Cari transaksi" autocomplete="off"></div>${tagBar()}<div class="fchips" role="group" aria-label="Jenis transaksi">${TXF.map(([k,v])=>`<button type="button" data-filter="${k}" aria-pressed="${filter==k}" class="${filter==k?'on':''}">${v}</button>`).join('')}</div><div id="txres">${txRes()}</div></div>`}
function aboutView(){return`<div class="stack"><section class="c about"><img src="logo.png" alt="Logo Mizan" width="96" height="96"><h3>Mizan</h3><small>Versi 2.2.0</small>
 <p>Mizan berarti timbangan atau keseimbangan. Aplikasi ini membantu kamu mencatat pemasukan, pengeluaran, dan tabungan, termasuk dari scan bukti bayar. Semua data tersimpan di HP kamu.</p>
 <p>Developer</p><a class="add" href="https://instagram.com/dedaneevaca" target="_blank" rel="noopener">Instagram @dedaneevaca</a>
 <div class="acts" style="justify-content:center;margin-top:16px"><button class="soft" data-view="priv">Kebijakan privasi</button><button class="soft" data-view="pref">Kembali</button></div></section></div>`}

const native=()=>!!window.Capacitor?.isNativePlatform?.();
function themePref(){try{const t=localStorage.getItem('mizan-theme');return['light','dark'].includes(t)?t:'system'}catch{return'system'}}
const darkMq=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(t=themePref()){const d=t=='dark'||(t=='system'&&darkMq.matches);
 document.documentElement.dataset.theme=d?'dark':'light';
 document.querySelector('meta[name=theme-color]').content=d?'#060a18':'#f6f4fc';
 if(native())window.Capacitor.nativePromise('SystemBars','setStyle',{style:d?'DARK':'LIGHT'}).catch(()=>{})}
darkMq.addEventListener('change',()=>applyTheme());
ACTS.theme=b=>{try{localStorage.setItem('mizan-theme',b.dataset.v)}catch{}applyTheme(b.dataset.v);Auto.sync();render()};

// Navigasi: teks di desktop, tab bawah berikon + tombol logo di tengah di HP
// Halaman anak kembali ke halaman utama tempat ia dibuka.
const SUBS=['rec','bill','fav','alert','about','priv','bud','wal','inbox'];
let prevMain='home';
function drawNav(){
 $('#nav').innerHTML=Object.entries(VIEWS).map(([k,v])=>`<button data-view="${k}" class="${view==k||(['about','priv','bill','fav','alert'].includes(view)&&k=='pref')?'on':''}">${v}</button>`).join('');
 const act=SUBS.includes(view)?prevMain:view;
 const tab=(k,l)=>`<button class="tab ${act==k?'on':''}" data-view="${k}" ${act==k?'aria-current="page"':''}>${svg(ICON[k])}<span>${l}</span></button>`;
 $('#tabbar').innerHTML=tab('home','Beranda')+tab('stat','Statistik')+'<span class="slot"></span>'+tab('tx','Transaksi')+tab('save','Tabungan')
  +`<button class="fab" id="fab" data-act="fab" aria-label="Catat baru. Tekan lama untuk bicara" aria-haspopup="menu" aria-expanded="false"><img src="logo-white.png" alt="" width="32" height="32"><i class="mic">${svg(ICON.mic)}</i><i class="plus">${svg(ICON.plus)}</i></button>`}
let lastView='',lastMonth='';const lastNums={};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function tweenNums(){
 document.querySelectorAll('[data-kpi]').forEach(el=>{const k=el.dataset.kpi,to=+el.dataset.v,from=lastNums[k];lastNums[k]=to;
  if(from===undefined||from===to||reduced())return;const t0=performance.now(),D=520;
  const step=t=>{const p=Math.min(1,(t-t0)/D),e=1-Math.pow(1-p,3);el.textContent=rp(Math.round(from+(to-from)*e));if(p<1&&el.isConnected)requestAnimationFrame(step);else if(el.isConnected)el.textContent=rp(to)};
  requestAnimationFrame(step)})}
function render(){closeFab();if(!SUBS.includes(view))prevMain=view;document.body.dataset.view=view;
 $('#perlbl').textContent=view=='bud'&&month.slice(0,4)==today.slice(0,4)?Period.brief(1).slice(0,3):Period.brief(['save','bud'].includes(view));$('#belldot').hidden=!(Inbox.count()+Alerts.count());$('#title').textContent=TITLES[view];
 const bar=['home','stat','tx','save','bud'].includes(view);
 $('#cta').hidden=!bar;document.querySelector('.month').hidden=!bar||view=='stat';$('#back').hidden=!SUBS.includes(view)&&view!='pref';$('#back').dataset.view=view=='pref'?'home':prevMain;$('#back').innerHTML=svg(ICON.back);$('#back').setAttribute('aria-label','Kembali ke '+TITLES[$('#back').dataset.view]);
 drawNav();
 const pk=Period.label(),fresh=view!=lastView||pk!=lastMonth;lastView=view;lastMonth=pk;if(fresh)txMax=100;
 const v=$('#view');v.innerHTML=({home,stat:statView,tx:txView,save:saveView,rec:recView,bill:billView,fav:favView,alert:Alerts.view,bud:budView,wal:walView,inbox:Inbox.view,pref:prefView,about:aboutView,priv:privView}[view])();
 v.classList.remove('enter');if(fresh&&!reduced()){void v.offsetWidth;v.classList.add('enter')}
 chart();if(fresh)$('#chart')?.classList.add('anim');tweenNums();
 if(window.Voice)Voice.sync()}

// Form catat
function drawTypes(){$('#types').innerHTML=TXF.filter(([k])=>k in FORMTYPES()).sort((a,b)=>(b[0]=='expense')-(a[0]=='expense')).map(([k,v])=>`<button type="button" data-type="${k}" aria-pressed="${type==k}" class="${type==k?'on':''}">${v}</button>`).join('');$('#catwrap').hidden=type!='expense';
 const sv=type=='save'||type=='withdraw';$('#savwrap').hidden=!sv||!saveWallets().length;$('#savwrap').firstChild.textContent=type=='save'?'Disimpan ke':'Diambil dari'}
function fillCats(sel,q=''){const ql=q.trim().toLowerCase(),m=ql?db.cats.filter(c=>(c.name+','+kwOf(c)).toLowerCase().includes(ql)):db.cats;
 if(!m.length){$('#cat').innerHTML='<option value="">Tidak ada yang cocok</option>';return drawCats()}
 $('#cat').innerHTML=(catPh&&!ql?'<option value="">Pilih kategori</option>':'')+m.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
 $('#cat').value=ql?m[0].id:sel;drawCats(m)}
// Pilihan kategori berupa ikon. Nilainya tetap disimpan di <select id="cat"> yang tersembunyi.
function drawCats(l=[]){const v=$('#cat').value;$('#catgrid').innerHTML=l.length?l.map(c=>`<button type="button" class="cg ${c.id==v?'on':''}" data-act="catpick" data-v="${c.id}" aria-pressed="${c.id==v}"><i>${svg(ICON[catIcon(c)])}</i><span>${esc(c.name)}</span></button>`).join(''):'<p class="muted">Tidak ada kategori yang cocok.</p>'}
ACTS.catpick=b=>{$('#cat').value=b.dataset.v;document.querySelectorAll('.cg').forEach(x=>{const on=x==b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)})};
// Tombol angka di HP. Keyboard bawaan tidak muncul untuk kolom nominal supaya layar tetap lega.
ACTS.key=b=>{const i=$('#amt'),v=b.dataset.v;let d=i.value.replace(/\D/g,'');d=v=='del'?d.slice(0,-1):d+v;d=d.replace(/^0+/,'').slice(0,13);i.value=d?(+d).toLocaleString('id-ID'):'';$('#err').textContent=''};
ACTS.formscan=()=>{$('#dlg').close();Auto.openScan()};
ACTS.txdel=()=>{if(!editing||!confirm('Hapus catatan ini?'))return;const id=editing;db.tx=db.tx.filter(t=>t.id!=id);persist();tapGuard=Date.now()+400;$('#dlg').close();render()};
function open_(t,k='expense'){clearScan();editing=t?t.id:null;type=t?t.type:k;catPh=false;$('#ftitle').textContent=t?'Ubah catatan':'Catat baru';
 $('#amt').value=t?t.amt.toLocaleString('id-ID'):'';$('#note').value=t?.note||'';setTags('tags',t?.tags);$('#date').value=t?t.date:today;
 $('#catq2').value='';$('#catq2').hidden=db.cats.length<=6;fillCats(t?.cat||db.cats[0].id);fillWal('#wal','#walwrap',t&&walOf(t));fillSav(t);
 $('#err').textContent='';drawTypes();$('#txdel').hidden=!t;$('#formscan').hidden=!!t;$('#form').classList.toggle('typing',!!t);$('#amt').inputMode=matchMedia('(max-width:860px)').matches?'none':'numeric';$('#dlg').showModal();$('.fbody').scrollTop=0}
let previewUrl=null, scanId=0;
function clearScan(){$('#scaninfo').hidden=true;$('#voiceinfo').hidden=true;$('#amtchips').innerHTML='';if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null}
async function scan(file){const id=++scanId;$('#busy').showModal();let r=null;
 try{const text=await Promise.race([readReceipt(file),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),90000))]);r=parseReceipt(text,db.cats,today)}catch(e){console.warn(e)}
 if(id!=scanId)return;
 $('#busy').close();showResult(file,r)}
function showResult(file,r){open_(null,'expense');
 previewUrl=URL.createObjectURL(file);$('#preview').src=previewUrl;$('#scaninfo').hidden=false;
 catPh=true;fillCats(r?.cat||'');
 $('#amt').value=r?.amt?r.amt.toLocaleString('id-ID'):'';$('#date').value=r?.date||'';$('#note').value=r?.note||'';
 const miss=[];if(!r?.amt)miss.push('nominal');if(!r?.cat)miss.push('kategori');if(!r?.date)miss.push('tanggal');
 $('#scanmsg').textContent=!r?'Bukti bayar tidak bisa dibaca. Silakan isi sendiri.':miss.length?'Aku belum yakin soal '+miss.join(', ')+'. Tolong isi sendiri ya, dan cek yang lainnya.':'Semua terbaca. Cek dulu sebelum simpan.';
 if(r?.opts?.length>1){$('#amtchips').innerHTML=r.opts.map(v=>`<button type="button" class="chip pick" data-act="pickamt" data-v="${v}">${rp(v)}</button>`).join('');$('#scanmsg').textContent='Ada beberapa angka total di nota ini. Ketuk yang benar, lalu cek yang lainnya.'}}
$('#cancel').onclick=()=>{scanId++;$('#busy').close();open_(null,'expense')};
$('#busy').addEventListener('cancel',()=>scanId++);
let tapGuard=0; // setelah simpan, abaikan ketukan susulan yang bisa jatuh ke elemen di bawah dialog
document.addEventListener('click',e=>{if(Date.now()<tapGuard){e.stopImmediatePropagation();e.preventDefault()}},true);
FORMS.form=()=>{
 if(!$('#dlg').open)return; // cegah simpan ganda (ketuk dobel)
 const amt=+$('#amt').value.replace(/\D/g,''),date=$('#date').value;
 if(!type)return $('#err').textContent='Pilih jenis transaksi dulu.';
 if(!amt)return $('#err').textContent='Nominal harus lebih dari 0.';
 if(!date)return $('#err').textContent='Isi tanggal dulu.';
 if(type=='expense'&&!$('#cat').value)return $('#err').textContent='Pilih kategori dulu.';
 const old=db.tx.find(x=>x.id==editing);
 const t={id:editing||uid(),type,amt,date,note:$('#note').value.trim()};if(type=='expense')t.cat=$('#cat').value;if(old?.rid)t.rid=old.rid;
 if(old?.occ)t.occ=old.occ;if(old?.auto)t.auto=true;if(old?.bid&&type=='expense'){t.bid=old.bid;t.due=old.due;if(old.part)t.part=true}if(old?.solo)t.solo=true;
 const tags=getTags('tags');if(tags.length)t.tags=tags;
 if(wallets().length){t.w=$('#wal').value;
  if((type=='save'||type=='withdraw')&&saveWallets().length&&$('#sav').value){t.w2=$('#sav').value;if(t.w2==t.w)return $('#err').textContent='Dompet dan dompet tabungannya harus berbeda.'}}
 if(type=='withdraw'){const left=saveLeft(t);
  if(amt>left&&!(old?.type=='withdraw'&&amt<=old.amt&&old.w2==t.w2))return $('#err').textContent=`Tabungan yang tercatat ${linked(t)?'di '+wal(t.w2).name+' ':''}hanya ${rp(Math.max(0,left))}. Kalau sebenarnya lebih, ${linked(t)?'sesuaikan saldo dompetnya':'catat dulu lewat Nabung'}.`}
 const two=old?null:askDouble(t);if(two=='stop')return;
 if(t.w)setLastWal(t.w);
 if(two){persist();Inbox.saved();tapGuard=Date.now()+400;$('#dlg').close();render();return toast('Digabung menjadi satu transfer',two.undo,'ok')}
 putTx(t);persist();Inbox.saved();if(Period.P.kind=='month')month=date.slice(0,7);else if(date<Period.range().from||date>Period.range().to){Period.preset('m0');month=date.slice(0,7)}tapGuard=Date.now()+400;$('#dlg').close();render();
 const w=spendWarn(t,old);
 if(old)toast('Perubahan disimpan'+(w?' · '+w.text:''),null,w?(w.level==2?'bad':'warn'):'ok');
 else{toast(`Tersimpan: ${t.type=='expense'?catOf(t.cat).name:TYPES()[t.type]} ${rp(t.amt)}${w?' · '+w.text:''}`,()=>{db.tx=db.tx.filter(x=>x.id!=t.id);persist();render()},w?(w.level==2?'bad':'warn'):'ok')}};
function demo(){const a=(type,amt,day,note,cat)=>db.tx.push({id:uid(),type,amt,date:`${month}-${p2(day)}`,note,cat});
 a('income',7500000,1,'Gaji bulanan');a('save',1500000,2,'Dana darurat');a('expense',1200000,3,'Kos','c2');a('expense',85000,4,'Makan siang','c0');a('expense',350000,6,'Bensin','c1');a('expense',640000,8,'Belanja bulanan','c3');a('expense',920000,10,'Makan 1 minggu','c0');a('expense',180000,12,'Nonton','c4');a('expense',760000,15,'Makan & kopi','c0');a('income',800000,16,'Freelance');a('expense',275000,17,'Internet','c2');
 if(!(db.rec||[]).length)db.rec=[{id:uid(),name:'Wifi bulanan',type:'expense',amt:275000,every:'month',day:17,cat:'c2'}];
 if(!(db.goals||[]).length)db.goals=[{from:month,amt:2000000}];
 if(!(db.budgets||[]).length)db.budgets=[{cat:'c0',from:month,amt:2000000},{cat:'_all',from:month,amt:5000000}]}

document.addEventListener('click',e=>{const b=e.target.closest('button,[data-act]:not(input)');if(!b)return;const D=b.dataset;
 if(D.act){ACTS[D.act]?.(b,D);return}
 if('add' in D)open_(null,D.add||'expense');
 else if('close' in D)b.closest('dialog').close();
 else if(D.type){type=D.type;drawTypes()}
 else if(D.view){const q=$('#quick');if(q.open)q.close();view=D.view;render();scrollTo(0,0)}
 else if(D.month){Period.shift(+D.month);render()}
 else if('filter' in D){filter=D.filter;txMax=100;render()}
 else if(D.edit){const t=db.tx.find(x=>x.id==D.edit);if(t)t.type=='transfer'?openTransfer(t):open_(t)}
 else if(D.del){if(confirm('Hapus catatan ini?')){db.tx=db.tx.filter(t=>t.id!=D.del);persist();render()}}
 else if('scan' in D){AppLock.holdOff(180);$('#scanfile').value='';$('#scanfile').click()}
 else if(D.delcat){if(db.cats.length<2)return alert('Minimal harus ada satu kategori.');if(db.tx.some(t=>t.type=='expense'&&t.cat==D.delcat))return alert('Kategori ini masih dipakai di transaksi. Pindahkan atau hapus transaksinya dulu.');if((db.rec||[]).some(r=>r.type=='expense'&&r.cat==D.delcat))return alert('Kategori ini masih dipakai di transaksi berulang. Ubah dulu transaksi berulangnya.');if((db.favs||[]).some(f=>f.type=='expense'&&f.cat==D.delcat))return alert('Kategori ini masih dipakai di favorit. Ubah dulu favoritnya.');if((db.bills||[]).some(b=>b.cat==D.delcat))return alert('Kategori ini masih dipakai di tagihan. Ubah dulu tagihannya.');if(confirm('Hapus kategori ini?')){db.cats=db.cats.filter(c=>c.id!=D.delcat);db.budgets=(db.budgets||[]).filter(x=>x.cat!=D.delcat);$('#catdlg').close();persist();render()}}
 else if(b.id=='export'){if(native())return nativeExport();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download=`mizan-backup-${today}.json`;a.click();Backup.mark('unduh manual');setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 else if(b.id=='import'){AppLock.holdOff(180);$('#file').value='';$('#file').click()}
 else if(b.id=='demo'){if(!inMonth().length||confirm('Bulan ini sudah ada data. Tetap tambahkan data contoh?')){demo();persist();view='home';render()}}
 else if(b.id=='wipe'){if(confirm('Hapus SEMUA data? Ini tidak bisa dibatalkan.')){Backup.newSeries();db=fresh();Inbox.wipe();persist();render();syncReminders()}}
});
// Pulihkan dari file backup. #file ada di index.html, di luar #view: Setelan digambar ulang saat kembali dari pemilih file,
// dan kolom file yang ikut tergantikan membuat pilihan user hilang tanpa pesan apa pun.
async function restoreFile(f){
 let s;
 try{s=JSON.parse(await f.text())}catch{return alert('File ini tidak bisa dibaca sebagai backup. Pilih file mizan-backup-….json atau mizan-auto-….json. Datamu tidak berubah.')}
 if(!valid(s))return alert('File ini bukan backup Mizan yang utuh. Datamu tidak berubah.');
 const dates=s.tx.map(t=>t.date).sort(),old=db;
 if(!confirm(`Data sekarang (${old.tx.length} transaksi) akan diganti dengan isi backup: ${s.tx.length} transaksi${dates.length?`, terakhir ${Period.short(dates.at(-1))}`:''}. Lanjut?`))return;
 const put=x=>{Backup.newSeries();db=x;persist();render();syncReminders()};
 put(s);if(autoRun().length)render();
 toast(`Backup dipulihkan: ${s.tx.length} transaksi`,()=>put(old),'ok')}
document.addEventListener('change',async e=>{
 if((e.target.id=='scanfile'||e.target.id=='camfile')&&e.target.files[0])return scan(e.target.files[0]);
 if(e.target.id=='month'&&e.target.value){month=e.target.value;render()}
 if(e.target.id=='file'&&e.target.files[0])return restoreFile(e.target.files[0]);
});
document.addEventListener('input',e=>{const t=e.target;
 if(t.classList.contains('money')){const n=t.value.replace(/\D/g,'').slice(0,13);t.value=(t.id=='walbal'&&/^\s*[-−]/.test(t.value)?'-':'')+(n?(+n).toLocaleString('id-ID'):'')} // hanya saldo dompet yang boleh minus
 else if(t.id=='txq'){txq=t.value;txMax=100;$('#txres').innerHTML=txRes()}
 else if(t.id=='catq2')fillCats($('#cat').value,t.value)});
document.addEventListener('submit',e=>{e.preventDefault();FORMS[e.target.id]?.(e)});
// kotak centang dengan data-act (klik handler utama hanya menangani <button>)
document.addEventListener('change',e=>{const t=e.target;if(t.type=='checkbox'&&t.dataset.act)ACTS[t.dataset.act]?.(t,t.dataset)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){const t=todayStr();if(t!=today){today=t;render()}}});
async function nativeExport(){try{AppLock.holdOff(180);const C=window.Capacitor,r=await C.nativePromise('Filesystem','writeFile',{path:`mizan-backup-${today}.json`,data:JSON.stringify(db),directory:'CACHE',encoding:'utf8'});await C.nativePromise('Share','share',{title:'Backup Mizan',files:[r.uri]});Backup.mark('dibagikan')}catch(e){if(!/cancel/i.test(e?.message||''))alert('Backup gagal: '+(e?.message||e))}}
addEventListener('resize',()=>chart());
