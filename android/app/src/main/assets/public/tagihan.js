// Mizan - Tagihan & cicilan, pencatatan berulang otomatis, dan tag transaksi. Hitungan tanggal ada di jadwal.js.
// Data (semua opsional, data lama tetap valid):
//  db.bills=[{id,name,kind:'bill'|'loan',amt,cat,w?,every:'once'|'week'|'month'|'year',due,n?,paid0?,skip?,remind,tags?}]
//  pembayaran = transaksi biasa dengan bid (id tagihan) + due (jatuh tempo yang dibayar). Menghapus transaksinya = belum dibayar lagi.
//  rec: auto?:true + last (jadwal yang sudah diproses), every bisa 'week' + dow; transaksi hasilnya punya rid, occ, auto:true
//  tx.tags?:['kopi','kantor']

/* ===== Tag ===== */
let txTag='';
const tagLine=t=>t.tags?.length?`<span class="tgs">${t.tags.map(x=>`<button type="button" class="tg" data-act="tagpick" data-v="${esc(x)}" aria-label="Lihat transaksi bertag ${esc(x)}">#${esc(x)}</button>`).join('')}</span>`:'';
function topTags(n){const m={};for(const t of db.tx)for(const x of t.tags||[])m[x]=(m[x]||0)+1;return Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,n).map(x=>x[0])}
function tagBar(){const l=topTags(12);if(txTag&&!l.includes(txTag))l.unshift(txTag);
 return l.length?`<div class="chips tagbar" role="group" aria-label="Filter tag">${l.map(x=>`<button type="button" class="chip pick ${x==txTag?'on':''}" aria-pressed="${x==txTag}" data-act="tagfilter" data-v="${esc(x)}">#${esc(x)}</button>`).join('')}</div>`:''}
ACTS.tagfilter=b=>{txTag=txTag==b.dataset.v?'':b.dataset.v;render()};
ACTS.tagpick=b=>{txTag=b.dataset.v;txCat='';filter='';txq='';view='tx';render();scrollTo(0,0)};
// Kolom tag: teks dipisah koma + saran dari tag yang sering dipakai. Saran digambar terpisah, kolomnya sendiri tidak pernah digambar ulang.
const setTags=(id,tags)=>{$('#'+id).value=(tags||[]).join(', ');drawTagSug(id)};
const getTags=id=>Jadwal.splitTags($('#'+id).value);
function drawTagSug(id){const has=getTags(id),l=topTags(20).filter(x=>!has.includes(x)).slice(0,6);
 $('#'+id+'sug').innerHTML=l.map(x=>`<button type="button" class="chip pick" data-act="tagadd" data-for="${id}" data-v="${esc(x)}">#${esc(x)}</button>`).join('')}
ACTS.tagadd=b=>{const id=b.dataset.for;setTags(id,[...getTags(id),b.dataset.v])};
document.addEventListener('input',e=>{if(e.target.dataset?.tags!==undefined)drawTagSug(e.target.id)});

// Ubah nama atau hapus satu tag di semua transaksi, transaksi berulang, dan tagihan. to='' berarti hapus.
// Nama yang sudah ada berarti digabung. Mengembalikan fungsi untuk membatalkan.
const tagged=()=>[db.tx,db.rec||[],db.bills||[]].flat();
function swapTag(from,to){const old=new Map();
 for(const x of tagged())if(x.tags?.includes(from)){old.set(x.id,x.tags);
  const l=[...new Set(x.tags.map(t=>t==from?to:t).filter(Boolean))];if(l.length)x.tags=l;else delete x.tags}
 return()=>{for(const x of tagged())if(old.has(x.id))x.tags=old.get(x.id)}}
function tagDone(from,to,msg){const back=swapTag(from,to);txTag=to;persist();tapGuard=Date.now()+400;$('#tagdlg').close();render();
 toast(msg,()=>{back();txTag=from;persist();render()},'ok')}
let tagOld='';
ACTS.tagedit=()=>{if(!txTag)return;tagOld=txTag;const n=tagged().filter(x=>x.tags?.includes(tagOld)).length;
 $('#tagname').value=tagOld;$('#taginfo').textContent=`Dipakai di ${n} catatan, termasuk transaksi berulang dan tagihan. Semuanya ikut berubah.`;$('#tagerr').textContent='';$('#tagdlg').showModal()};
ACTS.tagdel=()=>{if(confirm(`Hapus tag #${tagOld} dari semua catatan? Catatannya sendiri tidak dihapus.`))tagDone(tagOld,'',`Tag #${tagOld} dihapus`)};
FORMS.tagform=()=>{const l=Jadwal.splitTags($('#tagname').value),n=l[0];
 if(l.length!=1)return $('#tagerr').textContent=l.length?'Isi satu nama tag saja, tanpa koma.':'Nama tag tidak boleh kosong.';
 if(n==tagOld)return $('#tagdlg').close();
 const ada=tagged().some(x=>x.tags?.includes(n));
 if(ada&&!confirm(`Tag #${n} sudah ada. Gabungkan #${tagOld} ke #${n}?`))return;
 tagDone(tagOld,n,ada?`Tag digabung ke #${n}`:`Tag diubah menjadi #${n}`)};

/* ===== Transaksi berulang otomatis ===== */
const HARI=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const AUTOLOG='mizan-autolog';
const autoIds=()=>{try{const v=JSON.parse(localStorage.getItem(AUTOLOG));return Array.isArray(v)?v:[]}catch{return[]}};
const setAutoIds=l=>{try{localStorage.setItem(AUTOLOG,JSON.stringify(l.slice(-200)))}catch{}};
const txLine=t=>`${t.note||(t.type=='expense'?catOf(t.cat).name:TYPES()[t.type])}, ${rp(t.amt)}, ${Period.short(t.date)}`;
const near=(a,b,n)=>Math.abs(Jadwal.diff(a,b))<=n;
// Catatan manual yang sebenarnya jadwal r di tanggal itu: jenis, nominal, dan kategori sama; bulanan boleh beda 3 hari.
const recTwin=(r,date)=>newest(db.tx).find(t=>!t.rid&&!t.bid&&!t.solo&&t.type==r.type&&t.amt==r.amt&&(r.type!='expense'||t.cat==r.cat)&&near(t.date,date,r.every=='month'?3:0));
// Dipanggil saat aplikasi dibuka, kembali ke depan, dan setelah jadwal disimpan. Jadwal yang terlewat dicatat dengan tanggal aslinya.
function autoRun(){
 const made=[];let changed=false;
 for(const r of db.rec||[]){if(!r.auto)continue;
  if(!Jadwal.isDate(r.last)){r.last=Jadwal.addDays(today,-1);changed=true}
  const d=Jadwal.recDue(r,db.tx,today);
  for(const date of d.dates){const id=`a-${r.id}-${date}`;if(db.tx.some(t=>t.id==id))continue;
   const m=recTwin(r,date);if(m){putTx({...m,rid:r.id,occ:date});changed=true;continue}   // sudah dicatat sendiri
   const t={id,type:r.type,amt:r.amt,date,note:r.name.slice(0,100),rid:r.id,occ:date,auto:true};
   if(r.type=='expense')t.cat=r.cat;if(r.tags?.length)t.tags=[...r.tags];
   if(wallets().length)t.w=wal(r.w)?r.w:defWallet();
   db.tx.push(linkSave(t));made.push(t)}
  if(d.last!=r.last){r.last=d.last;changed=true}}
 if(changed)persist();
 if(made.length)setAutoIds([...autoIds(),...made.map(t=>t.id)]);
 return made}
function autoCard(){const ids=new Set(autoIds()),l=newest(db.tx.filter(t=>ids.has(t.id)));if(!l.length)return'';
 return card(`Tercatat otomatis (${l.length})`,rows(l.slice(0,3))+(l.length>3?`<p class="muted" style="margin:10px 4px 0">${l.length-3} lainnya ada di tab Transaksi.</p>`:''),'<button class="soft sm" data-act="autook">Oke</button>','wide')}
ACTS.autook=()=>{setAutoIds([]);render()};

/* ===== Tagihan & cicilan ===== */
const BEVERY={once:'Sekali',week:'Mingguan',month:'Bulanan',year:'Tahunan'};
const bills=()=>db.bills||[];
const bState=(b,ahead)=>Jadwal.billState(b,db.tx,today,ahead);
const dueText=d=>{const n=Jadwal.diff(today,d);return n<0?`terlambat ${-n} hari`:n==0?'hari ini':n==1?'besok':`${n} hari lagi`};
const billMeta=(b,s)=>[b.kind=='loan'?'Cicilan':'Tagihan',BEVERY[b.every].toLowerCase(),catOf(b.cat).name].join(' · ');
function billRow(b,s,manage){
 const late=s.late.length;
 const when=s.closed?'Lunas':`${Period.short(s.next)} · <span class="${late?'over':Jadwal.diff(today,s.next)<=3?'warn':''}">${dueText(s.next)}</span>`;
 const loan=b.n?`<div class="track" role="img" aria-label="${s.done} dari ${b.n} cicilan dibayar"><i class="ok" style="width:${Math.min(100,s.done/b.n*100)}%"></i></div><div class="gl"><span>${s.done} dari ${b.n} dibayar</span><span>Sisa ${rp(s.left*b.amt-s.partSum)}</span></div>`:'';
 return`<div class="brow"><div class="rt"><div class="d"><b><i class="dot" style="background:${catOf(b.cat).color}"></i>${esc(b.name)}</b><span>${esc(billMeta(b,s))}</span></div><span class="a">${rp(b.amt)}</span></div>
 ${!s.closed&&s.rest<b.amt?`<div class="gl"><span>Sudah dibayar ${rp(b.amt-s.rest)}</span><span class="warn">Kurang ${rp(s.rest)}</span></div>`:''}${loan}<div class="gl duel"><span>${when}</span>${late>1?`<span class="over">${late} belum dibayar</span>`:''}</div>
 <div class="acts bacts">${s.closed?'<span class="tag">Selesai</span>':`<button class="add sm" data-act="billpay" data-id="${b.id}">Bayar</button>`}${manage?`<button class="soft sm" data-act="billedit" data-id="${b.id}" aria-label="Ubah ${esc(b.name)}">Ubah</button><button class="soft sm" data-act="billdel" data-id="${b.id}" aria-label="Hapus ${esc(b.name)}">Hapus</button>`:''}</div></div>`}
const billSorted=()=>bills().map(b=>({b,s:bState(b)})).sort((x,y)=>x.s.closed-y.s.closed||(x.s.next||'').localeCompare(y.s.next||''));
function billView(){
 const end=Period.monthRange(today.slice(0,7)).to,l=billSorted(),open=l.filter(x=>!x.s.closed),done=l.filter(x=>x.s.closed);
 let sum=0,cnt=0;for(const{b}of open){const s=bState(b,end),n=s.open.length;sum+=n*b.amt-s.open.reduce((a,d)=>a+(s.parts[d]||0),0);cnt+=n}
 const debt=open.reduce((a,{b,s})=>a+(b.kind=='loan'&&b.n?s.left*b.amt-s.partSum:0),0);
 return`<div class="stack">${card('Tagihan & cicilan',(l.length?`<div class="wtot big"><small>Perlu dibayar sampai akhir bulan ini${cnt?` (${cnt})`:''}</small><b class="n">${rp(sum)}</b></div>${debt?`<p class="muted" style="margin:0 0 4px">Sisa semua cicilan ${rp(debt)}</p>`:''}`:'')
  +(open.length?open.map(x=>billRow(x.b,x.s,true)).join(''):`<div class="empty">${l.length?'Semua tagihan sudah lunas.':'Catat tagihan listrik, internet, atau cicilan supaya tidak terlewat jatuh tempo.'}</div>`)
  +'<p class="muted" style="margin:12px 0 0">Menekan Bayar hanya mencatat pengeluaran di Mizan. Pembayarannya tetap kamu lakukan sendiri.</p>','<button class="add sm" data-act="billnew">+ Tambah</button>')}
 ${done.length?card('Selesai',done.map(x=>billRow(x.b,x.s,true)).join('')):''}</div>`}
function billCard(){
 const soon=Jadwal.addDays(today,7),l=billSorted().filter(x=>!x.s.closed&&x.s.next<=soon);if(!l.length)return'';
 return card('Tagihan terdekat',l.slice(0,3).map(x=>billRow(x.b,x.s,false)).join(''),`<button class="soft sm" data-view="bill">${l.length>3?`Lihat semua (${l.length})`:'Kelola'}</button>`,'wide')}

let bedit=null,bkind='bill',bevery='month',bnext='';
function drawBill(){
 $('#bkind').innerHTML=[['bill','Tagihan'],['loan','Cicilan']].map(([k,v])=>`<button type="button" data-act="bkind" data-v="${k}" class="${bkind==k?'on':''}">${v}</button>`).join('');
 $('#bevery').innerHTML=Object.entries(BEVERY).filter(([k])=>bkind=='bill'||k!='once').map(([k,v])=>`<button type="button" data-act="bevery" data-v="${k}" class="${bevery==k?'on':''}">${v}</button>`).join('');
 $('#bloan').hidden=bkind!='loan'}
function openBill(b){
 bedit=b?.id||null;bkind=b?.kind||'bill';bevery=b?.every||'month';const s=b&&bState(b);bnext=s?.next||'';
 $('#btitle').textContent=b?'Ubah '+(bkind=='loan'?'cicilan':'tagihan'):'Tagihan baru';
 $('#bname').value=b?.name||'';$('#bamt').value=b?b.amt.toLocaleString('id-ID'):'';
 $('#bcat').innerHTML=db.cats.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
 $('#bcat').value=b?.cat||(db.cats.find(c=>/tagih/i.test(c.name))||db.cats[0]).id;
 $('#bdue').value=b?bnext:today;$('#bn').value=b?.n||'';$('#bpaid').value=b?.n?s.done:'';
 $('#bremind').value=String(b?.remind??3);fillWal('#bwal','#bwalwrap',b&&walOf(b));setTags('btags',b?.tags);
 $('#berr').textContent='';drawBill();$('#billdlg').showModal()}
ACTS.billnew=()=>openBill();
ACTS.billedit=b=>{const x=bills().find(i=>i.id==b.dataset.id);if(x)openBill(x)};
ACTS.bkind=b=>{bkind=b.dataset.v;if(bkind=='loan'&&bevery=='once')bevery='month';drawBill()};
ACTS.bevery=b=>{bevery=b.dataset.v;drawBill()};
ACTS.billdel=b=>{const x=bills().find(i=>i.id==b.dataset.id);if(x&&confirm(`Hapus "${x.name}"? Pembayaran yang sudah tercatat di transaksi tidak ikut terhapus.`)){db.bills=bills().filter(i=>i.id!=x.id);persist();render()}};
FORMS.billform=()=>{
 if(!$('#billdlg').open)return;
 const err=m=>{$('#berr').textContent=m},old=bills().find(x=>x.id==bedit),name=$('#bname').value.trim().slice(0,60),amt=+$('#bamt').value.replace(/\D/g,''),due=$('#bdue').value,n=Math.floor(+$('#bn').value),paid=Math.floor(+$('#bpaid').value||0);
 if(!name)return err('Beri nama dulu, misal: Listrik.');
 if(!amt)return err('Nominal harus lebih dari 0.');
 const closed=old&&!bnext;
 if(!due&&!closed)return err('Isi tanggal jatuh tempo.');
 if(bkind=='loan'){if(!(n>=1&&n<=600))return err('Isi jumlah cicilan, antara 1 dan 600 kali.');if(paid<0||paid>n)return err('Cicilan yang sudah dibayar tidak boleh lebih dari jumlah cicilan.')}
 let b={id:old?.id||uid(),name,kind:bkind,amt,cat:$('#bcat').value,every:bevery,due:old?.due||due,remind:+$('#bremind').value};
 if(bkind=='loan')b.n=n;
 if(old?.skip)b.skip=old.skip;if(old?.paid0&&bkind=='loan')b.paid0=old.paid0;
 if(old&&due&&due!=bnext)db.tx=db.tx.map(t=>t.bid==old.id&&t.part&&t.due==bnext?{...t,due}:t);   // bayaran sebagian ikut ke jatuh tempo barunya
 if(old&&due&&(due!=bnext||bevery!=old.every))b=Jadwal.billReschedule(b,db.tx,today,due,bevery,paid);
 else if(bkind=='loan'){ // jadwal tetap: sesuaikan hanya jumlah yang sudah dibayar sebelum memakai Mizan
  const hit=old?bState({...b,paid0:0}).done:0;b.paid0=Math.max(0,paid-hit)}
 const tags=getTags('btags');if(tags.length)b.tags=tags;
 if(wallets().length)b.w=$('#bwal').value;
 const l=(db.bills=bills()),i=l.findIndex(x=>x.id==b.id);i>=0?l[i]=b:l.push(b);
 persist();tapGuard=Date.now()+400;$('#billdlg').close();render();toast(b.kind=='loan'?'Cicilan disimpan':'Tagihan disimpan',null,'ok');
 if(b.remind>=0)askNotif().then(syncPlan)};

/* ---- pencatatan ganda ---- */
// Dipanggil sebelum transaksi baru dari form disimpan. t bisa diberi tanda tagihan/jadwal.
// Hasil: null = simpan seperti biasa, 'stop' = batal menyimpan, {undo} = sudah digabung dengan catatan yang ada.
function askDouble(t){
 if(t.w&&(t.type=='income'||t.type=='expense')){
  const o=newest(db.tx).find(x=>x.type==(t.type=='income'?'expense':'income')&&x.amt==t.amt&&walOf(x)!=t.w&&near(x.date,t.date,1)&&!x.bid&&!x.rid);
  if(o){const[a,b]=t.type=='income'?[walOf(o),t.w]:[t.w,walOf(o)];
   if(confirm(`Ini pindahan uangmu sendiri dari ${wal(a).name} ke ${wal(b).name}?\n\nSudah ada catatan: ${txLine(o)}\n\nOK: gabungkan menjadi satu transfer.\nBatal: simpan sebagai ${t.type=='income'?'pemasukan':'pengeluaran'}.`)){
    putTx({id:o.id,type:'transfer',amt:o.amt,date:o.date,note:o.note||t.note,w:a,w2:b});return{undo:()=>{putTx(o);persist();render()}}}
   return null}}
 if(t.type=='expense')for(const b of bills()){const s=bState(b);
  if(s.closed||!near(s.next,t.date,10)||!(t.amt==s.rest||(t.note||'').toLowerCase().includes(b.name.toLowerCase())))continue;
  if(confirm(`Ini pembayaran “${b.name}” yang jatuh tempo ${Period.short(s.next)}?\n\nOK: tagihannya ikut ditandai dibayar.\nBatal: simpan sebagai transaksi biasa.`)){t.bid=b.id;t.due=s.next;if(t.amt<s.rest&&b.kind=='loan')t.part=true;return null}}
 for(const r of db.rec||[]){if(r.type!=t.type||r.amt!=t.amt||(r.type=='expense'&&r.cat!=t.cat)||Jadwal.recHas(r,db.tx,t.date))continue;
  if(confirm(`Ini “${r.name}” dari transaksi berulang?\n\nOK: jadwal itu dianggap sudah dicatat.\nBatal: simpan sebagai transaksi biasa.`)){t.rid=r.id;t.occ=t.date;return null}
  t.solo=true}
 const x=newest(db.tx).find(x=>x.type==t.type&&x.amt==t.amt&&x.date==t.date&&(x.cat==t.cat||Inbox.pending?.()));
 return x&&!confirm(`Sudah ada catatan yang sama:\n${txLine(x)}\n\nTetap simpan sebagai catatan baru?`)?'stop':null}

/* ---- bayar ---- */
let payId=null,payDue='',payRest=0,payPart=false;
// Nominal di bawah tagihan: bayar sebagian (sisanya tetap terutang) atau memang segitu tagihannya.
function drawPay(){const a=+$('#payamt').value.replace(/\D/g,''),less=a>0&&a<payRest;$('#paymodebox').hidden=!less;if(!less)return;
 $('#paymode').innerHTML=[[1,'Bayar sebagian'],[0,'Lunas segini']].map(([k,v])=>`<button type="button" data-act="paymode" data-v="${k}" class="${payPart==!!k?'on':''}">${v}</button>`).join('');
 $('#payhint').textContent=payPart?`Kurang ${rp(payRest-a)} dan masih ditagih.`:'Jatuh tempo ini dianggap lunas.'}
ACTS.paymode=b=>{payPart=b.dataset.v=='1';drawPay()};
document.addEventListener('input',e=>{if(e.target.id=='payamt')drawPay()});
ACTS.billpay=e=>{const b=bills().find(x=>x.id==e.dataset.id);if(!b)return;const s=bState(b);if(s.closed)return;
 payId=b.id;payDue=s.next;payRest=s.rest;payPart=b.kind=='loan'||s.rest<b.amt;$('#paytitle').textContent='Bayar '+b.name;
 $('#payinfo').textContent=`Jatuh tempo ${Period.short(s.next)}${b.n?`, cicilan ${s.no} dari ${b.n}`:''}.${s.rest<b.amt?` Sudah dibayar ${rp(b.amt-s.rest)}, kurang ${rp(s.rest)}.`:''} Nominal boleh diubah kalau tagihannya berbeda.`;
 $('#payamt').value=s.rest.toLocaleString('id-ID');drawPay();$('#paydate').value=today;fillWal('#paywal','#paywalwrap',walOf(b));$('#payerr').textContent='';$('#paydlg').showModal()};
FORMS.payform=()=>{
 if(!$('#paydlg').open)return;const b=bills().find(x=>x.id==payId);if(!b)return;
 const amt=+$('#payamt').value.replace(/\D/g,''),date=$('#paydate').value;
 if(!amt)return $('#payerr').textContent='Nominal harus lebih dari 0.';if(!date)return $('#payerr').textContent='Isi tanggal dulu.';
 const part=amt<payRest&&payPart,done=(msg,undo)=>{persist();tapGuard=Date.now()+400;$('#paydlg').close();render();toast(msg,undo,'ok')};
 const twin=newest(db.tx).find(x=>x.type=='expense'&&!x.bid&&x.amt==amt&&(near(x.date,payDue,10)||near(x.date,date,3)));
 if(twin&&confirm(`Sudah ada catatan yang sama:\n${txLine(twin)}\n\nPakai catatan itu sebagai pembayaran “${b.name}”? Batal: buat catatan baru.`)){
  putTx({...twin,bid:b.id,due:payDue,...(part?{part}:{})});return done('Catatan yang ada dipakai',()=>{putTx(twin);persist();render()})}
 const s=bState(b),t={id:uid(),type:'expense',amt,date,note:(b.name+(b.n?` (cicilan ${s.no}/${b.n})`:'')).slice(0,100),cat:b.cat,bid:b.id,due:payDue};if(part)t.part=true;
 if(b.tags?.length)t.tags=[...b.tags];if(wallets().length)t.w=$('#paywal').value;
 db.tx.push(t);persist();tapGuard=Date.now()+400;$('#paydlg').close();render();
 const w=spendWarn(t);toast(`${part?'Dibayar sebagian':'Dibayar'}: ${b.name} ${rp(amt)}${w?' · '+w.text:''}`,()=>{db.tx=db.tx.filter(x=>x.id!=t.id);persist();render()},w?(w.level==2?'bad':'warn'):'ok')};
// Sudah dibayar dan sudah tercatat (misal dari usulan notifikasi): tandai lunas tanpa membuat pengeluaran kedua.
ACTS.payskip=()=>{const b=bills().find(x=>x.id==payId);if(!b)return;const d=payDue;b.skip=[...(b.skip||[]),d];persist();$('#paydlg').close();render();
 toast('Ditandai lunas tanpa catatan baru',()=>{const x=bills().find(i=>i.id==b.id);if(!x)return;x.skip=(x.skip||[]).filter(i=>i!=d);if(!x.skip.length)delete x.skip;persist();render()},'ok')};

/* ===== Notifikasi tagihan & peringatan: dijadwalkan di HP, id 5000-5999 (pengingat harian memakai 1000-2499) ===== */
async function askNotif(){if(!native())return false;try{let p=await LN('checkPermissions');if(p.display!='granted'){AppLock.holdOff(60);p=await LN('requestPermissions')}return p.display=='granted'}catch{return false}}
const at=(d,h)=>{const x=Period.parse(d);x.setHours(h,0,0,0);return x};
function billNotifs(now=Date.now()){
 const out=[];
 for(const b of bills()){if(!(b.remind>=0))continue;
  const st=bState(b,Jadwal.addDays(today,62));
  for(const d of st.open.filter(d=>d>=Jadwal.addDays(today,-1)).slice(0,4))
   for(const[off,txt]of new Map([[-b.remind,b.remind==1?'jatuh tempo besok':`jatuh tempo ${b.remind} hari lagi`],[0,'jatuh tempo hari ini'],[1,'lewat jatuh tempo kemarin. Sudah dibayar? Tandai di Mizan']])){
    const w=at(Jadwal.addDays(d,off),9);if(+w>now)out.push({at:w,title:(b.kind=='loan'?'Cicilan: ':'Tagihan: ')+b.name,body:`${rp(b.amt-(st.parts[d]||0))} ${txt}.`})}}
 return out.sort((a,b)=>a.at-b.at).slice(0,100)}
function syncPlan(){if(!native())return;remQueue=remQueue.then(async()=>{
 const old=(await LN('getPending')).notifications.filter(n=>n.id>=5000&&n.id<6000);
 if(old.length)await LN('cancel',{notifications:old.map(n=>({id:n.id}))});
 if((await LN('checkPermissions')).display!='granted')return;
 const list=billNotifs().map((n,i)=>({...n,id:5000+i})),dg=Alerts.digest();if(dg)list.push({...dg,id:5900});
 if(!list.length)return;
 const s=notif().sound,ch='mizan-info-'+s,snd=s.startsWith('mizan_')?s+'.wav':undefined,o={id:ch,name:'Tagihan & peringatan ('+(SOUNDS.find(x=>x[0]==s)?.[1]||s)+')',description:'Jatuh tempo tagihan dan peringatan pengeluaran',importance:s=='silent'?2:4,vibration:s!='silent',visibility:0};
 if(snd)o.sound=snd;await LN('createChannel',o);
 await LN('schedule',{notifications:list.map(n=>({id:n.id,title:n.title,body:n.body,largeBody:n.body,channelId:ch,sound:snd,schedule:{at:n.at.toISOString(),allowWhileIdle:true}}))});
}).catch(e=>console.warn('Notifikasi tagihan gagal dijadwalkan',e))}
let planT;
const planSoon=()=>{clearTimeout(planT);planT=setTimeout(syncPlan,800)};
document.addEventListener('mizan-changed',planSoon);
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(autoRun().length)render();planSoon()});
