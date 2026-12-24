// Mizan - Favorit: catatan yang sering dipakai, disimpan dengan sekali ketuk. Tanpa jadwal (yang berjadwal ada di Transaksi berulang).
// Data: db.favs?:[{id,name,type:'expense'|'income',amt,cat?,w?}], opsional dan ikut backup.
const FAVTYPES={expense:'Pengeluaran',income:'Pemasukan'},FAVK='mizan-favhint';
const favs=()=>db.favs||[];
const favOk=l=>l===undefined||(Array.isArray(l)&&l.every(f=>f&&/^[\w-]+$/.test(f.id)&&typeof f.name=='string'&&f.type in FAVTYPES&&Number.isSafeInteger(f.amt)&&f.amt>0&&(f.type!='expense'||typeof f.cat=='string')&&(f.w===undefined||typeof f.w=='string')));
const favAmt=f=>(f.type=='income'?'+':'-')+rp(f.amt);
function favNow(id){
 const f=favs().find(x=>x.id==id);if(!f)return;
 const t={id:uid(),type:f.type,amt:f.amt,date:today,note:f.name};if(f.type=='expense')t.cat=f.cat;if(f.w&&wal(f.w))t.w=f.w;
 const n=db.tx.filter(x=>x.date==today&&x.type==t.type&&x.amt==t.amt&&x.note==t.note).length+1;
 putTx(t);persist();
 if(Period.P.kind=='month')month=today.slice(0,7);else if(today<Period.range().from||today>Period.range().to){Period.preset('m0');month=today.slice(0,7)}
 tapGuard=Date.now()+600;render();   // ketukan ganda tidak mencatat dua kali
 const w=spendWarn(t);
 toast(`Tercatat: ${f.name} ${rp(f.amt)}${n>1?` (${n}x hari ini)`:''}${w?' · '+w.text:''}`,()=>{db.tx=db.tx.filter(x=>x.id!=t.id);persist();render()},w?(w.level==2?'bad':'warn'):'ok')}
const favTile=f=>`<button type="button" class="ftile" data-act="favnow" data-id="${f.id}" aria-label="Catat ${esc(f.name)} ${rp(f.amt)}"><span>${esc(f.name)}</span><b class="${f.type=='income'?'pos':'neg'}">${favAmt(f)}</b></button>`;
function favCard(){
 const l=favs();
 if(l.length)return card('Favorit',`<div class="favs">${l.slice(0,6).map(favTile).join('')}</div>`,'<button class="soft sm" data-view="fav">Atur</button>','wide');
 let off=false;try{off=!!localStorage.getItem(FAVK)}catch{}
 return off||db.tx.length<3?'':card('Favorit','<p class="muted" style="margin:0 0 10px">Punya pengeluaran yang sering sama, misalnya kopi atau parkir? Simpan sebagai favorit, lalu catat dengan sekali ketuk.</p><div class="acts"><button class="soft" data-act="favlater">Tidak perlu</button><button class="add" data-act="favnew">Buat favorit</button></div>','','wide')}
function favView(){const l=favs();
 return`<div class="stack">${card('Favorit',`<p class="muted" style="margin:0 0 12px">Ketuk favorit di Beranda untuk langsung mencatatnya hari ini. Kalau salah ketuk, tekan Batalkan. Enam yang teratas tampil di Beranda.</p>`+(l.length?l.map((f,i)=>`<div class="rrow"><div class="rt"><div class="d"><b>${esc(f.name)}</b><span>${esc([f.type=='expense'?catOf(f.cat).name:FAVTYPES[f.type],wal(f.w)?.name].filter(Boolean).join(' · '))}</span></div><span class="a ${f.type=='income'?'pos':'neg'}">${favAmt(f)}</span></div>
 <div class="ra"><button class="add sm" data-act="favnow" data-id="${f.id}">Catat</button><div class="acts">${i?`<button class="soft sm" data-act="favup" data-id="${f.id}" aria-label="Naikkan ${esc(f.name)}">↑</button>`:''}<button class="soft sm" data-act="favedit" data-id="${f.id}" aria-label="Ubah ${esc(f.name)}">✎</button><button class="soft sm" data-act="favdel" data-id="${f.id}" aria-label="Hapus ${esc(f.name)}">✕</button></div></div></div>`).join(''):'<div class="empty">Belum ada favorit.</div>'),'<button class="add sm" data-act="favnew">+ Tambah</button>')}</div>`}
let favEdit=null,favType='expense';
function drawFav(){$('#favtypes').innerHTML=Object.entries(FAVTYPES).map(([k,v])=>`<button type="button" data-act="favtype" data-v="${k}" class="${favType==k?'on':''}">${v}</button>`).join('');$('#favcatwrap').hidden=favType!='expense'}
function openFav(f){favEdit=f?.id||null;favType=f?.type||'expense';$('#favtitle').textContent=f?'Ubah favorit':'Favorit baru';
 $('#favname').value=f?.name||'';$('#favamt').value=f?f.amt.toLocaleString('id-ID'):'';$('#faverr').textContent='';
 $('#favcat').innerHTML=db.cats.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');$('#favcat').value=f?.cat||db.cats[0].id;
 fillWal('#favwal','#favwalwrap',f?.w);drawFav();$('#favdlg').showModal()}
ACTS.favnow=b=>favNow(b.dataset.id);
ACTS.favnew=()=>openFav();
ACTS.favedit=b=>openFav(favs().find(f=>f.id==b.dataset.id));
ACTS.favtype=b=>{favType=b.dataset.v;drawFav()};
ACTS.favup=b=>{const l=favs(),i=l.findIndex(f=>f.id==b.dataset.id);if(i>0){[l[i-1],l[i]]=[l[i],l[i-1]];persist();render()}};
ACTS.favdel=b=>{const f=favs().find(x=>x.id==b.dataset.id);if(f&&confirm(`Hapus favorit "${f.name}"? Catatan yang sudah tercatat tidak ikut terhapus.`)){db.favs=favs().filter(x=>x.id!=f.id);persist();render()}};
ACTS.favlater=()=>{try{localStorage.setItem(FAVK,'1')}catch{}render();toast('Favorit bisa dibuat kapan saja di Setelan')};
FORMS.favform=()=>{const err=m=>{$('#faverr').textContent=m},name=$('#favname').value.trim().slice(0,60),amt=+$('#favamt').value.replace(/\D/g,'');
 if(!name)return err('Beri nama dulu, misal: Kopi.');
 if(!amt)return err('Nominal harus lebih dari 0.');
 if(favType=='expense'&&!$('#favcat').value)return err('Pilih kategori dulu.');
 const f={id:favEdit||uid(),name,type:favType,amt};if(favType=='expense')f.cat=$('#favcat').value;if(wallets().length)f.w=$('#favwal').value;
 const l=(db.favs=favs()),i=l.findIndex(x=>x.id==f.id);i>=0?l[i]=f:l.push(f);
 persist();tapGuard=Date.now()+400;$('#favdlg').close();render();toast('Favorit disimpan',null,'ok')};
