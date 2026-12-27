// Mizan v1.2 - fitur tambahan. Dimuat setelah app.js; boot aplikasi ada di baris paling bawah.

/* ===== Menu tengah (tombol logo) ===== */
function closeFab(){$('#fabmenu').classList.remove('on');$('#scrim').classList.remove('on');$('#fabmenu').setAttribute('aria-hidden','true');const f=$('#fab');if(f){f.classList.remove('open');f.setAttribute('aria-expanded','false')}}
ACTS.fab=()=>{if(Voice.active())return;const m=$('#fabmenu');if(m.classList.contains('on'))return closeFab();m.classList.add('on');$('#scrim').classList.add('on');m.setAttribute('aria-hidden','false');const f=$('#fab');f.classList.add('open');f.setAttribute('aria-expanded','true')};
ACTS.cam=()=>{AppLock.holdOff(180);$('#camfile').value='';$('#camfile').click()};
ACTS.gal=()=>{AppLock.holdOff(180);$('#scanfile').value='';$('#scanfile').click()};
ACTS.quick=()=>openQuick();
document.addEventListener('click',e=>{if(e.target.closest('#fabmenu button')||e.target.id=='scrim')closeFab()});
document.addEventListener('keydown',e=>{if(e.key=='Escape')closeFab()});

/* ===== Transaksi berulang ===== */
const EVERY={day:'Tiap hari',week:'Tiap minggu',month:'Tiap bulan'},PER={day:'hari ini',week:'minggu ini',month:'bulan ini'};
const recs=()=>db.rec||[];
const recDone=r=>Jadwal.recHas(r,db.tx,today);
const pendingRec=()=>recs().filter(r=>!r.auto&&!recDone(r));
const recMeta=r=>[EVERY[r.every]+(r.every=='month'&&r.day?`, tgl ${r.day}`:'')+(r.every=='week'?`, ${HARI[r.dow??1]}`:''),r.type=='expense'?catOf(r.cat).name:TYPES()[r.type]].join(' · ');
const isPlus=r=>r.type=='income'||r.type=='withdraw';
function recRow(r,manage){const done=recDone(r);
 return`<div class="rrow"><div class="rt"><div class="d"><b>${esc(r.name)}</b><span>${esc(recMeta(r))}</span></div><span class="a ${isPlus(r)?'pos':'neg'}">${isPlus(r)?'+':'-'}${rp(r.amt)}</span></div>
 <div class="ra">${r.auto?`<span class="tag">Otomatis · ${Period.short(Jadwal.recNext(r,r.last))}</span>`:done?`<span class="tag">Sudah dicatat ${PER[r.every]}</span>`:'<span></span>'}<div class="acts"><button class="add sm" data-act="recnow" data-id="${r.id}">Catat</button>${manage?`<button class="soft sm" data-act="recedit" data-id="${r.id}" aria-label="Ubah ${esc(r.name)}">✎</button><button class="soft sm" data-act="recdel" data-id="${r.id}" aria-label="Hapus ${esc(r.name)}">✕</button>`:''}</div></div></div>`}
function recView(){const l=recs();
 return`<div class="stack">${card('Transaksi berulang',`<p class="muted" style="margin:0 0 12px">Simpan catatan yang nominalnya hampir sama, misalnya wifi atau uang transport. Tekan <b>Catat</b> untuk memasukkannya hari ini, atau nyalakan <b>Catat otomatis</b> lewat ✎ supaya masuk sendiri sesuai jadwal. Kalau harganya berubah, ubah di sini, catatan lama tidak ikut berubah.</p>`+(l.length?l.map(r=>recRow(r,true)).join(''):'<div class="empty">Belum ada transaksi berulang.</div>'),'<button class="add sm" data-act="recnew">+ Tambah</button>')}</div>`}
function pendingCard(){if(month!=today.slice(0,7))return'';const p=pendingRec();if(!p.length)return'';
 return card('Belum dicatat',p.map(r=>recRow(r,false)).join(''),'<button class="soft sm" data-view="rec">Kelola</button>','wide')}
function recNow(id){const r=recs().find(x=>x.id==id);if(!r)return;
 if(recDone(r)&&!confirm(`"${r.name}" sudah dicatat ${PER[r.every]}. Catat lagi?`))return;
 const twin=recTwin(r,today);
 if(twin&&confirm(`Sudah ada catatan yang sama:\n${txLine(twin)}\n\nPakai catatan itu untuk “${r.name}”? Batal: buat catatan baru.`)){putTx({...twin,rid:r.id,occ:today});persist();const q=$('#quick');if(q.open)q.close();render();return toast('Catatan yang ada dipakai',()=>{putTx(twin);persist();render()},'ok')}
 const t={id:uid(),type:r.type,amt:r.amt,date:today,note:r.name.slice(0,100),rid:r.id};if(r.type=='expense')t.cat=r.cat;if(r.w&&wal(r.w))t.w=r.w;if(r.tags?.length)t.tags=[...r.tags];
 linkSave(t);if(t.type=='withdraw'&&t.amt>saveLeft(t))return toast(`Tabungan yang tercatat hanya ${rp(Math.max(0,saveLeft(t)))}`,null,'warn');
 db.tx.push(t);persist();const q=$('#quick');if(q.open)q.close();month=today.slice(0,7);render();
 const w=spendWarn(t);toast(`Tercatat: ${r.name} ${rp(r.amt)}${w?' · '+w.text:''}`,()=>{db.tx=db.tx.filter(x=>x.id!=t.id);persist();render()},w?(w.level==2?'bad':'warn'):'ok')}
function openQuick(){const l=[...recs()].sort((a,b)=>recDone(a)-recDone(b));
 $('#quick').innerHTML=`<div class="h"><h2>Catat cepat</h2><button type="button" class="x" data-close aria-label="Tutup">✕</button></div>`+(l.length?l.map(r=>recRow(r,false)).join('')+`<div class="acts" style="margin-top:12px"><button class="soft" data-view="rec" style="flex:1">Kelola transaksi berulang</button></div>`:'<div class="empty">Belum ada transaksi berulang.<br><button class="primary" data-view="rec">Buat sekarang</button></div>');
 $('#quick').showModal()}
let rtype='expense',revery='month',redit=null;
function drawRec(){$('#rtypes').innerHTML=Object.entries(FORMTYPES()).map(([k,v])=>`<button type="button" data-act="rtype" data-v="${k}" class="${rtype==k?'on':''}">${v}</button>`).join('');
 $('#revery').innerHTML=Object.entries(EVERY).map(([k,v])=>`<button type="button" data-act="revery" data-v="${k}" class="${revery==k?'on':''}">${v}</button>`).join('');
 $('#rcatwrap').hidden=rtype!='expense';$('#rdaywrap').hidden=revery!='month';$('#rdowwrap').hidden=revery!='week'}
function openRec(r){fillWal('#rwal','#rwalwrap',r&&walOf(r));$('#rdow').innerHTML=[1,2,3,4,5,6,0].map(i=>`<option value="${i}">${HARI[i]}</option>`).join('');$('#rdow').value=String(r?.dow??new Date().getDay());$('#rauto').checked=!!r?.auto;setTags('rtags',r?.tags);redit=r?.id||null;rtype=r?.type||'expense';revery=r?.every||'month';$('#rtitle').textContent=r?'Ubah transaksi berulang':'Transaksi berulang baru';
 $('#rname').value=r?.name||'';$('#ramt').value=r?r.amt.toLocaleString('id-ID'):'';$('#rday').value=r?.day||'';
 $('#rcat').innerHTML=db.cats.map(c=>`<option value="${c.id}" ${r?.cat==c.id?'selected':''}>${esc(c.name)}</option>`).join('');
 $('#rerr').textContent='';drawRec();$('#recdlg').showModal()}
ACTS.recnew=()=>openRec();
ACTS.recedit=b=>openRec(recs().find(r=>r.id==b.dataset.id));
ACTS.recnow=b=>recNow(b.dataset.id);
ACTS.recdel=b=>{const r=recs().find(x=>x.id==b.dataset.id);if(r&&confirm(`Hapus "${r.name}"? Catatan yang sudah tercatat tidak ikut terhapus.`)){db.rec=recs().filter(x=>x.id!=r.id);persist();render()}};
ACTS.rtype=b=>{rtype=b.dataset.v;drawRec()};
ACTS.revery=b=>{revery=b.dataset.v;drawRec()};
FORMS.recform=()=>{const name=$('#rname').value.trim(),amt=+$('#ramt').value.replace(/\D/g,''),day=Math.floor(+$('#rday').value);
 if(!name)return $('#rerr').textContent='Beri nama dulu, misal: Wifi bulanan.';
 if(!amt)return $('#rerr').textContent='Nominal harus lebih dari 0.';
 if(rtype=='expense'&&!$('#rcat').value)return $('#rerr').textContent='Pilih kategori dulu.';
 const auto=$('#rauto').checked,old=recs().find(x=>x.id==redit),tags=getTags('rtags');
 if(auto&&revery=='month'&&!(day>=1&&day<=31))return $('#rerr').textContent='Isi tanggal 1 sampai 31 supaya bisa dicatat otomatis.';
 const r={id:redit||uid(),name:name.slice(0,60),type:rtype,amt,every:revery};
 if(rtype=='expense')r.cat=$('#rcat').value;if(revery=='month'&&day>=1&&day<=31)r.day=day;if(revery=='week')r.dow=+$('#rdow').value;if(tags.length)r.tags=tags;
 // jadwal sama: lanjutkan dari yang terakhir diproses; baru atau berubah: mulai hari ini, tidak mengisi mundur
 if(auto){r.auto=true;r.last=old?.auto&&old.every==r.every&&old.day==r.day&&old.dow==r.dow?old.last:Jadwal.addDays(today,-1)}
 if(wallets().length)r.w=$('#rwal').value;
 const l=(db.rec=recs()),i=l.findIndex(x=>x.id==r.id);i>=0?l[i]=r:l.push(r);
 persist();const made=autoRun();$('#recdlg').close();render();if(made.length)toast(`Tercatat otomatis: ${r.name} ${rp(r.amt)}`,null,'ok')};

/* ===== Target tabungan per bulan ===== */
const goalList=()=>[...(db.goals||[])].sort((a,b)=>a.from.localeCompare(b.from));
function goalFor(m){let g=null;for(const x of goalList())if(x.from<=m)g=x;return g&&g.amt>0?g.amt:null}
const netSave=m=>db.tx.reduce((s,t)=>t.date.startsWith(m)?s+saveOf(t):s,0);
function goalStatus(m){const tg=goalFor(m);if(!tg)return null;const net=netSave(m),gap=tg-net,cur=today.slice(0,7);
 return{tg,net,gap,st:m>cur?'future':net>=tg?'ok':m<cur?'miss':'on'}}
function goalText(g,m){
 if(g.st=='ok')return{t:g.gap<0?`Target tercapai, lebih ${rp(-g.gap)}`:'Target tercapai pas',c:'pos'};
 if(g.st=='miss')return{t:`Meleset ${rp(g.gap)} dari target`,c:'neg'};
 if(g.st=='future')return{t:'Bulan ini belum dimulai',c:''};
 const[y,n]=m.split('-').map(Number),left=new Date(y,n,0).getDate()-new Date().getDate()+1;
 return{t:`Masih kurang ${rp(g.gap)}`,c:'',sub:left>0?`Sisa ${left} hari, sekitar ${rp(Math.ceil(g.gap/left))} per hari`:''}}
function goalCard(compact){const g=goalStatus(month);
 if(!g)return compact?'':card('Target tabungan',`<div class="empty">Belum ada target untuk ${monthLabel(month)}.<br><button class="primary" data-act="goal">Atur target</button></div>`,'','wide');
 const x=goalText(g,month),pct=Math.max(0,Math.min(100,g.net/g.tg*100));
 return card('Target tabungan '+monthLabel(month),`<div class="goal"><b class="${x.c}">${x.t}</b>${x.sub?`<span class="muted">${x.sub}</span>`:''}
 <div class="track"><i style="width:${pct}%;background:${g.st=='miss'?'var(--red)':'var(--b)'}"></i></div>
 <div class="gl"><span>Tertabung ${rp(g.net)}</span><span>Target ${rp(g.tg)}</span></div></div>`,compact?'<button class="soft sm" data-view="save">Detail</button>':'<button class="soft sm" data-act="goal">Ubah</button>','wide')}
function goalHistory(){const out=[];let d=new Date(+month.slice(0,4),+month.slice(5)-1,1);
 for(let i=0;i<6;i++){const m=`${d.getFullYear()}-${p2(d.getMonth()+1)}`,g=goalStatus(m);if(g&&g.st!='future'){const x=goalText(g,m);out.push(`<div class="row"><div class="d"><b>${monthLabel(m)}</b><span>${rp(g.net)} dari ${rp(g.tg)}</span></div><span class="a ${x.c}">${g.st=='ok'?'Tercapai':g.st=='miss'?'Meleset '+rp(g.gap):'Berjalan'}</span></div>`)}d.setMonth(d.getMonth()-1)}
 return out.length?card('Riwayat target (6 bulan sampai '+monthLabel(month)+')',out.join(''),'','wide'):''}
// Kartu target dengan lingkaran progres. Tanpa target: ajakan mengaturnya.
function goalHero(){const g=goalStatus(month);if(!g)return goalCard(false);
 const x=goalText(g,month),p=Math.max(0,Math.min(100,g.net/g.tg*100)),C=2*Math.PI*52;
 return`<section class="ghero wide"><div class="ring"><svg viewBox="0 0 124 124" role="img" aria-label="${Math.round(p)} persen target tercapai"><circle cx="62" cy="62" r="52"/>${p?`<circle class="on" cx="62" cy="62" r="52" stroke-dasharray="${p/100*C} ${C}" transform="rotate(-90 62 62)"/>`:''}</svg><b>${Math.round(p)}%</b></div>
 <div class="gd"><small>Target ${monthLabel(month)}</small><b class="n" ${fit(rp(g.tg))}>${rp(g.tg)}</b><span>Tertabung ${rp(g.net)}</span><span>${x.t}</span>${x.sub?`<span>${x.sub}</span>`:''}</div><button type="button" class="gedit" data-act="goal" aria-label="Ubah target">${svg(ICON.pen)}</button></section>`}
function saveBars(){const l=[5,4,3,2,1,0].map(i=>{const m=Period.shiftMonth(month,-i);return{m,v:netSave(m)}}),hi=Math.max(1,...l.map(x=>x.v));
 return l.some(x=>x.v)?card('Nabung per bulan',`<div class="vbars sb">${l.map(x=>`<div class="vb ${x.m==month?'on':''}"><small>${x.v<0?'-':''}${rpShort(Math.abs(x.v))}</small><span class="col"><i style="height:${Math.max(3,Math.max(0,x.v)/hi*100)}%"></i></span><em>${BULAN[+x.m.slice(5)-1].slice(0,3)}</em></div>`).join('')}</div>`,'','wide'):''}
function saveView(){const all=savingsTotal(),l=inMonth().filter(t=>saveOf(t));
 return`<div class="grid"><section class="hero2 wide"><small>Total tabungan</small><div class="hv"><b class="n big" ${fit(rp(all))}>${rp(all)}</b></div><div class="hs"><span>Nabung bersih ${esc(monthLabel(month))}</span><b class="n ${netSaved(l)<0?'neg':'pos'}">${rp(netSaved(l))}</b></div></section>
 ${goalHero()}
 <div class="two wide"><button class="inv" data-add="save">${svg(ICON.plus)}Nabung</button><button class="soft big" data-add="withdraw">Tarik</button></div>
 ${saveBars()}
 ${sec('Riwayat bulan ini',l.length?rows(l):'<div class="empty">Belum ada catatan tabungan di bulan ini.</div>')}
 ${wallets().length&&!saveWallets().length?'<p class="muted wide" style="margin:0 4px">Punya rekening khusus tabungan? Tandai sebagai <b>Dompet tabungan</b> di menu Dompet, supaya transfer ke sana dihitung menabung.</p>':''}
 ${goalHistory()}</div>`}
ACTS.goal=()=>{const cur=goalFor(month);$('#goalamt').value=cur?cur.toLocaleString('id-ID'):'';$('#goalerr').textContent='';
 $('#goalhint').textContent=`Berlaku mulai ${monthLabel(month)} dan seterusnya. Bulan sebelumnya tidak berubah.`;$('#goalclear').hidden=!cur;$('#goaldlg').showModal()};
FORMS.goalform=()=>{const amt=+$('#goalamt').value.replace(/\D/g,'');if(!amt)return $('#goalerr').textContent='Isi nominal target lebih dari 0.';
 db.goals=(db.goals||[]).filter(g=>g.from!=month).concat({from:month,amt});persist();$('#goaldlg').close();render();toast('Target tabungan disimpan')};
ACTS.goalclear=()=>{if(!confirm(`Hapus target mulai ${monthLabel(month)}?`))return;db.goals=(db.goals||[]).filter(g=>g.from!=month).concat({from:month,amt:0});persist();$('#goaldlg').close();render()};

/* ===== Kategori: cari + ubah (nama, warna, kata kunci) ===== */
let catq='',ceId=null,ceKw=[];
const splitKw=s=>[...new Set(s.split(/[,\n]/).map(x=>x.toLowerCase().replace(/\s+/g,' ').trim()).filter(Boolean))];
function catList(){const q=catq.trim().toLowerCase(),l=db.cats.filter(c=>!q||(c.name+','+kwOf(c)).toLowerCase().includes(q));
 return l.length?l.map(c=>{const k=splitKw(kwOf(c));return`<div class="row"><div class="d"><b><i class="dot" style="background:${c.color}"></i>${esc(c.name)}</b><span>${k.length?esc(k.slice(0,4).join(', '))+(k.length>4?` +${k.length-4}`:''):'Belum ada kata kunci'}</span></div><button data-act="catedit" data-id="${c.id}">Ubah</button><button data-delcat="${c.id}" aria-label="Hapus kategori ${esc(c.name)}">✕</button></div>`}).join(''):'<div class="empty">Tidak ada kategori yang cocok.</div>'}
function setView(){return`<div class="stack">${card('Kategori pengeluaran',`<form class="inline" id="catform"><input type="color" id="ccolor" value="${PALETTE[db.cats.length%PALETTE.length]}" aria-label="Warna kategori"><input id="cname" placeholder="Nama kategori baru" maxlength="40" aria-label="Nama kategori baru" required><button class="add">Tambah</button></form>
 <div class="acts" style="margin-top:10px"><button type="button" class="soft" data-act="catpalette">Pakai palet warna baru</button></div>
 <div class="search" style="margin-top:12px">${svg(ICON.search)}<input type="search" id="catq" placeholder="Cari kategori atau kata kunci..." value="${esc(catq)}" aria-label="Cari kategori" autocomplete="off"></div><div id="catlist">${catList()}</div>`)}</div>`}
function drawChips(){$('#cechips').innerHTML=ceKw.length?ceKw.map((k,i)=>`<span class="chip">${esc(k)}<button type="button" data-act="kwdel" data-i="${i}" aria-label="Hapus ${esc(k)}">✕</button></span>`).join(''):'<span class="muted">Belum ada kata kunci.</span>'}
function addKw(){const n=splitKw($('#cekw').value);if(n.length){ceKw=[...new Set([...ceKw,...n])];drawChips()}$('#cekw').value=''}
ACTS.catedit=b=>{const c=db.cats.find(x=>x.id==b.dataset.id);if(!c)return;ceId=c.id;ceKw=splitKw(kwOf(c));
 $('#cename').value=c.name;$('#cecolor').value=c.color;$('#cekw').value='';$('#ceerr').textContent='';$('#cereset').hidden=!(c.id in KW);drawChips();$('#catdlg').showModal()};
ACTS.catpalette=()=>{if(!confirm('Ganti warna semua kategori dengan palet baru yang lebih beragam? Nama dan datamu tidak berubah, hanya warnanya.'))return;db.cats.forEach((c,i)=>{c.color=PALETTE[i%PALETTE.length]});persist();render();toast('Palet warna baru dipakai',null,'ok')};
ACTS.kwadd=addKw;
ACTS.kwdel=b=>{ceKw.splice(+b.dataset.i,1);drawChips()};
ACTS.kwreset=()=>{ceKw=splitKw(KW[ceId]||'');drawChips()};
document.addEventListener('keydown',e=>{if(e.target.id=='cekw'&&(e.key=='Enter'||e.key==',')){e.preventDefault();addKw()}});
FORMS.catedit=()=>{const c=db.cats.find(x=>x.id==ceId);if(!c)return;const n=$('#cename').value.trim();if(!n)return $('#ceerr').textContent='Nama tidak boleh kosong.';
 addKw();c.name=n.slice(0,40);c.color=$('#cecolor').value;c.kw=ceKw.join(',');persist();$('#catdlg').close();render();toast('Kategori disimpan')};
FORMS.catform=()=>{const n=$('#cname').value.trim();if(!n)return;db.cats.push({id:uid(),name:n,color:$('#ccolor').value});persist();render()};
document.addEventListener('input',e=>{if(e.target.id=='catq'){catq=e.target.value;$('#catlist').innerHTML=catList()}});

/* ===== Ukuran tulisan ===== */
const FSK='mizan-fs';
function getFs(){try{const v=+localStorage.getItem(FSK);return v>=.8&&v<=1.6?v:1}catch{return 1}}
function setFs(v){v=Math.round(Math.min(1.6,Math.max(.8,v))*100)/100;document.documentElement.style.setProperty('--fs',v);try{localStorage.setItem(FSK,v)}catch{}chart();return v}
function syncFs(v){const s=$('#fs');if(s)s.value=Math.round(v*100);const l=$('#fsval');if(l)l.textContent=Math.round(v*100)+'%';document.querySelectorAll('[data-act=fs]').forEach(b=>b.classList.toggle('on',Math.abs(+b.dataset.v-v)<.01))}
ACTS.fs=b=>syncFs(setFs(+b.dataset.v));
document.addEventListener('input',e=>{if(e.target.id=='fs')syncFs(setFs(e.target.value/100))});

/* ===== Notifikasi: pengingat, isi, dan suara ===== */
const SOUNDS=[['default','Bawaan HP'],['mizan_lonceng','Lonceng'],['mizan_dering','Dering'],['mizan_tetes','Tetes'],['mizan_koin','Koin'],['silent','Senyap']];
const NDEF={title:'Waktunya catat keuangan',body:'Ada pengeluaran atau pemasukan hari ini? Catat di Mizan yuk.',sound:'default'};
const notif=()=>({...NDEF,...(db.notif||{})});
const LN=(m,o={})=>window.Capacitor.nativePromise('LocalNotifications',m,o);
async function allowNotif(){AppLock.holdOff(60);let p=await LN('checkPermissions');if(p.display!='granted')p=await LN('requestPermissions');
 if(p.display!='granted'){alert('Izin notifikasi belum aktif. Nyalakan di Pengaturan HP > Aplikasi > Mizan > Notifikasi.');return false}return true}
// Di Android, suara menempel ke "channel", jadi tiap pilihan suara punya channel sendiri.
async function ensureChannel(s){const id='mizan-rem-'+s,nm=SOUNDS.find(x=>x[0]==s)?.[1]||s,o={id,name:'Pengingat ('+nm+')',description:'Pengingat catat keuangan',importance:s=='silent'?2:4,vibration:s!='silent',visibility:1};
 if(s.startsWith('mizan_'))o.sound=s+'.wav';await LN('createChannel',o);return id}
let remQueue=Promise.resolve();
function syncReminders(){if(!native())return;remQueue=remQueue.then(async()=>{
 const p=await LN('getPending');const old=p.notifications.filter(n=>n.id>=1000&&n.id<2500);
 if(old.length)await LN('cancel',{notifications:old.map(n=>({id:n.id}))});
 const r=db.rem||[];if(!r.length||!await allowNotif())return;
 const n=notif(),ch=await ensureChannel(n.sound);
 await LN('schedule',{notifications:r.map(x=>{const[h,m]=x.split(':').map(Number);return{id:1000+h*60+m,title:n.title,body:n.body,channelId:ch,sound:n.sound.startsWith('mizan_')?n.sound+'.wav':undefined,schedule:{on:{hour:h,minute:m},allowWhileIdle:true}}})});
}).catch(e=>alert('Pengingat gagal dipasang: '+(e?.message||e)))}
function nprev(){const t=$('#ntitle')?.value||NDEF.title,b=$('#nbody')?.value||NDEF.body;return`<img src="logo.png" alt="" width="34" height="34"><div><b id="npt">${esc(t)}</b><span id="npb">${esc(b)}</span></div>`}
ACTS.remdel=b=>{db.rem=(db.rem||[]).filter(x=>x!=b.dataset.v);persist();render();syncReminders()};
ACTS.nplay=()=>{const s=$('#nsound').value;if(!s.startsWith('mizan_'))return toast(s=='silent'?'Senyap: tanpa suara':'Memakai suara notifikasi bawaan HP');new Audio('sounds/'+s+'.wav').play().catch(()=>{})};
ACTS.ntest=async()=>{try{if(!await allowNotif())return;const s=$('#nsound').value,ch=await ensureChannel(s);
 await LN('schedule',{notifications:[{id:999,title:$('#ntitle').value.trim()||NDEF.title,body:$('#nbody').value.trim()||NDEF.body,channelId:ch,sound:s.startsWith('mizan_')?s+'.wav':undefined}]})}catch(x){alert('Tes gagal: '+(x?.message||x))}};
FORMS.remform=()=>{const v=$('#remtime').value.slice(0,5);if(!v)return;db.rem=[...new Set([...(db.rem||[]),v])].sort();persist();render();syncReminders()};
FORMS.notifform=()=>{db.notif={title:$('#ntitle').value.trim()||NDEF.title,body:$('#nbody').value.trim()||NDEF.body,sound:$('#nsound').value};persist();syncReminders();toast('Notifikasi disimpan')};
document.addEventListener('input',e=>{if(e.target.id=='ntitle'||e.target.id=='nbody')$('#nprev').innerHTML=nprev()});
document.addEventListener('change',e=>{if(e.target.id=='nsound')ACTS.nplay()});

/* ===== Setelan ===== */
const menuRow=(ic,label,attr)=>`<button class="mrow" ${attr}><i class="ic">${svg(ICON[ic])}</i><span>${label}</span><i class="chev">${svg(ICON.chev)}</i></button>`;
function prefView(){const t=themePref(),r=db.rem||[],n=notif(),fs=getFs();return`<div class="stack">
 ${card('Kelola',menuRow('tag','Kategori dan kata kunci','data-view="set"')+menuRow('wallet','Dompet & saldo','data-view="wal"')+menuRow('inbox',`Usulan dari notifikasi${Inbox.count()?' ('+Inbox.count()+')':''}`,'data-view="inbox"')+menuRow('budget','Anggaran per kategori','data-view="bud"')+menuRow('bill','Tagihan & cicilan','data-view="bill"')+menuRow('rec','Transaksi berulang','data-view="rec"')+menuRow('star','Favorit sekali ketuk','data-view="fav"')+menuRow('bell',`Peringatan pengeluaran${Alerts.count()?' ('+Alerts.count()+')':''}`,'data-view="alert"')+menuRow('lock','Kebijakan privasi','data-view="priv"')+menuRow('info','Tentang aplikasi','data-view="about"'))}
 ${card('Tampilan',`<div class="seg theme">${[['system','Ikut HP'],['light','Terang'],['dark','Gelap']].map(([k,v])=>`<button data-act="theme" data-v="${k}" class="${t==k?'on':''}">${v}</button>`).join('')}</div>`)}
 ${card('Ukuran tulisan',`<div class="fsrow"><span class="muted">A</span><input type="range" id="fs" min="80" max="160" step="5" value="${Math.round(fs*100)}" aria-label="Ukuran tulisan"><span style="font-size:1.4em" class="muted">A</span></div>
  <div class="seg" style="margin-top:10px">${[[.9,'Kecil'],[1,'Normal'],[1.15,'Besar'],[1.3,'Sangat besar']].map(([v,l])=>`<button data-act="fs" data-v="${v}" class="${Math.abs(fs-v)<.01?'on':''}">${l}</button>`).join('')}</div>
  <div class="fsprev"><b>Makan siang</b><span>Hari ini · <em id="fsval">${Math.round(fs*100)}%</em></span><b class="neg">-Rp25.000</b></div>`)}
 ${AppLock.settingsHtml()}
 ${Backup.settingsHtml()}
 ${Inbox.settingsHtml()}
 ${card('Input suara',`<p class="muted" style="margin:0 0 10px">Tahan tombol logo di tengah, bicara, lalu lepas. Contoh: “beli kopi lima belas ribu”, “terima gaji tujuh juta”. Hasilnya selalu ditampilkan dulu untuk kamu cek sebelum disimpan.</p>
  <label class="chk"><input type="checkbox" ${Voice.offlinePref()?'checked':''} data-act="voiceoffline" aria-label="Utamakan pengenalan suara offline"><span>Utamakan pengenalan suara offline<small>Kalau paket bahasa Indonesia offline terpasang di HP, suara diproses di perangkat. Kalau tidak, Android bisa memakai layanan Google lewat internet.</small></span></label>
  ${native()?`<label class="chk" style="margin-top:12px"><input type="checkbox" ${Voice.icon()?'checked':''} data-act="voiceicon" aria-label="Tampilkan ikon Catat Suara di daftar aplikasi"><span>Ikon “Catat Suara” di daftar aplikasi<small>Membuka Mizan langsung mendengarkan. Nyalakan ini supaya Bixby atau Google bisa membukanya sebagai aplikasi “Catat Suara”. Kunci PIN tetap berlaku.</small></span></label>`:''}
  <p class="muted" style="margin:10px 0 0">Status: <b id="vstatus">memeriksa…</b></p>`)}
 ${paydayCard()}
 ${Auto.settingsHtml()}
 ${card('Pengingat jam tetap',`<p class="muted" style="margin:0 0 10px">Selalu muncul di jam ini, sudah mencatat atau belum.</p><form class="inline" id="remform"><input type="time" id="remtime" value="20:00" aria-label="Jam pengingat" required><button class="add">Tambah</button></form>${r.map(x=>`<div class="row"><div class="d"><b>${x}</b><span>Setiap hari</span></div><button data-act="remdel" data-v="${x}" aria-label="Hapus pengingat ${x}">✕</button></div>`).join('')||'<p class="muted">Belum ada pengingat.</p>'}${native()?'':'<p class="muted">Notifikasi hanya muncul di aplikasi Android.</p>'}`)}
 ${card('Isi dan suara notifikasi',`<form id="notifform"><label>Judul<input id="ntitle" maxlength="60" value="${esc(n.title)}"></label><label>Kalimat pesan<input id="nbody" maxlength="140" value="${esc(n.body)}"></label>
  <label>Suara<div class="inline"><select id="nsound">${SOUNDS.map(([k,v])=>`<option value="${k}" ${n.sound==k?'selected':''}>${v}</option>`).join('')}</select><button type="button" class="soft icbtn" data-act="nplay" aria-label="Putar contoh suara">${svg(ICON.play)}Putar</button></div></label>
  <div class="nprev" id="nprev">${nprev()}</div><div class="acts" style="margin-top:12px"><button class="primary" style="flex:1;margin:0">Simpan</button>${native()?'<button type="button" class="soft" data-act="ntest" style="height:44px">Tes notifikasi</button>':''}</div></form>`)}
 ${card('Backup manual',`<p class="muted">Data tersimpan di perangkat ini saja. Backup rutin supaya aman kalau ganti HP atau data browser terhapus.</p><div class="acts"><button class="soft" id="export">Unduh backup</button><button class="soft" id="import">Pulihkan backup</button></div><div class="h" style="margin:22px 0 4px"><h2>Coba aplikasinya</h2></div><p class="muted">Isi data contoh di bulan ini, atau hapus semua untuk mulai dari nol.</p><div class="acts"><button class="soft" id="demo">Isi data contoh</button><button class="soft neg" id="wipe">Hapus semua data</button></div>`)}</div>`}

/* ===== Tombol back Android: tutup dulu yang terbuka, baru keluar ===== */
window.__mizanBack=()=>{
 if(AppLock.isOpen())return AppLock.back();
 if(Voice.active()){Voice.cancel();return true}
 const ds=[...document.querySelectorAll('dialog[open]')];
 if(ds.length){const d=ds[ds.length-1];if(d.id=='busy')$('#cancel').click();else d.close();return true}
 if($('#fabmenu').classList.contains('on')){closeFab();return true}
 if(SUBS.includes(view)){view=prevMain;render();return true}
 if(view!='home'){view='home';render();return true}
 return false};
new MutationObserver(()=>{const e=$('#vstatus');if(e&&e.textContent=='memeriksa…')Voice.status().then(t=>{const x=$('#vstatus');if(x)x.textContent=t})}).observe($('#view'),{childList:true});

/* ===== Dibuka dari widget, notifikasi, atau pintasan ikon: langsung ke tujuannya, setelah kunci PIN terbuka ===== */
const Launch=(()=>{
 let waiting='';
 // Dialog tanpa isian boleh ditutup; form yang sedang diisi (dan layar kunci) tidak diganggu.
 function clear(){
  const ds=[...document.querySelectorAll('dialog[open]')];
  if(ds.some(d=>['lock','busy','privdlg'].includes(d.id)||d.querySelector('form')))return false;
  ds.forEach(d=>d.close());return true;
 }
 const go=a=>setTimeout(()=>{
  if(!clear())return;
  if(a=='voice'){if(!Voice.active())Voice.auto()}
  else if(a.startsWith('inbox'))Inbox.open(a.slice(6));
  else Auto.go(a);
 },400);
 async function check(){
  if(!native())return;
  try{const r=await window.Capacitor.nativePromise('MizanSpeech','launchAction');
   if(r?.action){if(AppLock.isLocked())waiting=r.action;else go(r.action)}}catch{}
 }
 window.addEventListener('mizan-unlocked',()=>{if(waiting){const a=waiting;waiting='';go(a)}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 return{check};
})();

/* ===== Form catat: tombol angka disembunyikan selama keyboard HP dipakai mengetik ===== */
$('#form').addEventListener('focusin',e=>$('#form').classList.toggle('typing',['note','tags','catq2'].includes(e.target.id)));
$('#form').addEventListener('focusout',e=>{if(!e.relatedTarget)$('#form').classList.remove('typing')});
// Area status bar tembus di puncak halaman (cahaya biru), lalu tertutup begitu digulir.
addEventListener('scroll',()=>$('#statusbg').classList.toggle('on',scrollY>6),{passive:true});

/* ===== Boot ===== */
for(const[k,v]of[['cam','cam'],['gal','gal'],['pen','pen'],['rec','rec'],['mic','mic']])$('#ic-'+k).innerHTML=svg(ICON[v]);
applyTheme();
// Urutan buka: splash (1,4 dtk) -> layar kunci muncul tepat saat splash memudar -> isi. Isi tidak pernah terlihat di antaranya.
load().then(ok=>{
 if(ok){AppLock.applySecure();autoRun();render();Auto.start();Voice.loadIcon();planSoon();if(db.rem?.length)syncReminders();setTimeout(()=>Backup.maybe(),4000)}
 setTimeout(()=>{if(ok){AppLock.init();Launch.check()}$('#splash')?.classList.add('gone')},ok?1400:0)});
if('serviceWorker' in navigator&&!window.Capacitor?.isNativePlatform?.()&&location.protocol!='file:')navigator.serviceWorker.register('sw.js');
