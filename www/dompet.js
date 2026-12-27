// Mizan - Dompet/akun. Data: db.wallets=[{id,name,color,init,kw?}], tx.w = id dompet, transfer = {type:'transfer',w:dari,w2:ke,amt}.
// Dompet pertama = dompet utama: transaksi lama tanpa field `w` dihitung ke sana. Transfer tidak masuk pemasukan/pengeluaran/arus kas.
const wallets=()=>db.wallets||[];
const defWallet=()=>wallets()[0]?.id||'';
const wal=id=>wallets().find(w=>w.id==id);
const walOf=t=>t.w&&wal(t.w)?t.w:defWallet();
const saveWallets=()=>wallets().filter(w=>w.save);
const linked=t=>(t.type=='save'||t.type=='withdraw')&&!!wal(t.w2);   // tabungan yang disimpan di sebuah dompet
// Pengaruh ke total uang. Nabung ke dompet tabungan hanya memindahkan uang, jadi totalnya tetap.
const flowOf=t=>linked(t)?0:t.type=='income'||t.type=='withdraw'?t.amt:t.type=='expense'||t.type=='save'?-t.amt:0;
// Saldo dihitung sampai `until` (biasanya hari ini). Transaksi bertanggal depan baru memengaruhi saldo saat tanggalnya tiba.
function flowsFor(id,until=today){let s=0;for(const t of db.tx){if(t.date>until)continue;if(t.type=='transfer'){if(t.w==id)s-=t.amt;if(t.w2==id)s+=t.amt}
 else if(linked(t)){const d=t.type=='save'?t.amt:-t.amt;if(walOf(t)==id)s-=d;if(t.w2==id)s+=d}
 else if(walOf(t)==id)s+=flowOf(t)}return s}
// Menabung (+) atau mengambil tabungan (-): catatan Nabung/Tarik, dan transfer ke/dari dompet tabungan.
const saveOf=t=>t.type=='save'?t.amt:t.type=='withdraw'?-t.amt:t.type=='transfer'?((wal(t.w2)?.save?1:0)-(wal(t.w)?.save?1:0))*t.amt:0;
const netSaved=l=>l.reduce((s,t)=>s+saveOf(t),0);
const looseSave=(until=today)=>db.tx.reduce((s,t)=>t.type!='transfer'&&t.date<=until&&!linked(t)?s+saveOf(t):s,0);
const savingsTotal=(until=today)=>looseSave(until)+saveWallets().reduce((s,w)=>s+balance(w.id,until),0);
const spendable=(until=today)=>wallets().reduce((s,w)=>w.save?s:s+balance(w.id,until),0);
// Hitung sesuatu seolah daftar transaksinya `l`.
function withTx(l,f){const o=db.tx;db.tx=l;try{return f()}finally{db.tx=o}}
// Tabungan yang bisa diambil oleh penarikan t (tanpa menghitung t sendiri).
const saveLeft=t=>withTx(db.tx.filter(x=>x.id!=t.id),()=>{const u=t.date>today?t.date:today;return linked(t)?balance(t.w2,u):looseSave(u)});
// Catatan otomatis/berulang jenis Nabung & Tarik memakai dompet tabungan pertama yang bukan dompet asalnya.
function linkSave(t){if(t.type!='save'&&t.type!='withdraw')return t;const l=saveWallets();if(!l.length)return t;
 let s=l.find(w=>w.id!=walOf(t));if(!s){const o=wallets().find(w=>!w.save);if(!o)return t;s=l[0];t.w=o.id}
 t.w2=s.id;return t}
function fillSav(t){const l=saveWallets();$('#sav').innerHTML=l.map(w=>`<option value="${w.id}">${esc(w.name)}</option>`).join('')+'<option value="">Tanpa dompet tabungan</option>';
 $('#sav').value=t&&(t.type=='save'||t.type=='withdraw')?(linked(t)?t.w2:''):l[0]?.id||''}
// Dompet asal menjadi minus karena transaksi ini. old = isi sebelum diubah.
function walletWarn(t,old){
 if(!wallets().length||t.date>today||!['expense','save','transfer'].includes(t.type))return null;
 const id=walOf(t),now=balance(id),was=withTx(db.tx.filter(x=>x.id!=t.id).concat(old||[]),()=>balance(id));
 return now<0&&now<was&&(was>0||was==0&&t.type!='expense')?{level:2,text:`Saldo ${wal(id).name} jadi ${rp(now)}`}:null}
const balance=(id,until=today)=>(wal(id)?.init||0)+flowsFor(id,until);
const totalBalance=(until=today)=>wallets().reduce((s,w)=>s+balance(w.id,until),0);
const upcoming=()=>db.tx.reduce((s,t)=>t.date>today?s+flowOf(t):s,0);
// Dompet pertama menampung semua catatan lama yang belum punya dompet; dompet berikutnya mulai dari nol.
const newWalBase=()=>wallets().length?0:db.tx.reduce((s,t)=>t.date<=today?s+flowOf(t):s,0);
const lastWal=()=>{try{const v=localStorage.getItem('mizan-lastwal');return v&&wal(v)?v:''}catch{return''}};
const setLastWal=v=>{try{localStorage.setItem('mizan-lastwal',v)}catch{}};
const nextColor=()=>PALETTE[wallets().length%PALETTE.length];
function fillWal(sel,wrap,val){
 const ws=wallets();$(wrap).hidden=!ws.length;if(!ws.length)return;
 $(sel).innerHTML=ws.map(w=>`<option value="${w.id}">${esc(w.name)}</option>`).join('');
 $(sel).value=val&&wal(val)?val:(lastWal()||defWallet());
}
const money=n=>`<span class="${n<0?'neg':''}">${rp(n)}</span>`;

/* ---------- tampilan ---------- */
function walletStrip(){
 const ws=wallets();
 if(!ws.length)return db.tx.length>=3?card('Dompet','<div class="empty">Pisahkan uangmu per dompet (Cash, Bank, GoPay) dan lihat saldo masing-masing.<br><button class="primary" data-view="wal">Atur dompet</button></div>','','wide'):'';
 return card('Dompet',`<div class="wstrip">${ws.map(w=>`<div class="wtile" style="--c:${w.color}"><i></i><small>${esc(w.name)}</small><b>${money(balance(w.id))}</b></div>`).join('')}</div>`,`<button class="ibtn" data-act="info" data-v="saldo" aria-label="Penjelasan saldo">${svg(ICON.info)}</button><button class="soft sm" data-view="wal">Kelola</button>`,'wide');
}
function walView(){
 const ws=wallets(),SEEDS=['Cash','Bank','GoPay','OVO','DANA','ShopeePay'];
 if(!ws.length)return`<div class="stack">${card('Dompet & saldo',`<p class="muted" style="margin:0 0 10px">Buat dompet untuk melihat saldo per akun. Pilih salah satu untuk mulai:</p><div class="chips">${SEEDS.map(s=>`<button type="button" class="chip pick" data-act="walseed" data-v="${s}">${s}</button>`).join('')}</div><button class="soft" data-act="walnew" style="margin-top:6px">Dompet lain…</button>`)}</div>`;
 const ic=w=>svg(ICON[w.save?'save':/bank|bca|bri|bni|mandiri|bsi|jago|sea|cimb|blu|permata/i.test(w.name)?'bank':/gopay|ovo|dana|pay|linkaja/i.test(w.name)?'phone':/cash|tunai|kas/i.test(w.name)?'cash':'wallet']);
 const tile=(w,i)=>`<button type="button" class="wt ${i==0?'main':''} ${w.save?'sv':''}" data-act="waledit" data-id="${w.id}" aria-label="Atur dompet ${esc(w.name)}, saldo ${rp(balance(w.id))}"><span class="wn"><i class="ri">${ic(w)}</i>${esc(w.name)}${i==0?'<em class="tag">Utama</em>':''}${w.save?'<em class="tag">Tabungan</em>':''}</span><b class="n" ${fit(rp(balance(w.id)))}>${money(balance(w.id))}</b><i class="wdot" style="background:${w.color}"></i></button>`;
 const tr=newest(db.tx.filter(t=>t.type=='transfer')).slice(0,5);
 return`<div class="stack"><section class="hero2 mid"><small>Total saldo</small><div class="hv"><b class="n big" ${fit(rp(totalBalance()))}>${money(totalBalance())}</b></div></section>
 <div class="wgrid">${ws.map(tile).join('')}<button type="button" class="wt new" data-act="walnew">${svg(ICON.plus)}Tambah dompet</button></div>
 <button class="inv" data-act="trfnew" ${ws.length<2?'disabled':''}>${svg(ICON.swap)}Pindahkan saldo</button>
 ${tr.length?sec('Transfer terakhir',rows(tr)):''}
 <p class="muted" style="margin:0 4px">Ketuk dompet untuk mengatur nama, saldo, atau warnanya. Transaksi lama yang belum punya dompet dihitung ke dompet <b>Utama</b>.</p></div>`;
}
let walEdit=null,walMode='init';
// Isi kolom saldo sebagai angka, termasuk minus. null = belum diisi.
const walBal=()=>{const s=$('#walbal').value;return/\d/.test(s)?(/^\s*[-−]/.test(s)?-1:1)*+s.replace(/\D/g,''):null};
// Saldo dompet != cash flow. Saat saldo diisi/diubah, user memilih: koreksi saldo (cash flow tidak berubah) atau catat sebagai pemasukan/pengeluaran.
function walModeUi(){
 const w=walEdit?wal(walEdit):null,raw=walBal(),v=raw||0,base=w?balance(w.id):newWalBase(),d=v-base;
 const show=raw!==null&&d!==0;$('#walmodebox').hidden=!show;if(!show){walMode='init';return}
 const inc=d>0,amt=rp(Math.abs(d));
 $('#walmode').innerHTML=`<button type="button" data-act="walmode" data-v="init" class="${walMode=='init'?'on':''}">${w?'Koreksi saldo':'Saldo awal'}</button><button type="button" data-act="walmode" data-v="tx" class="${walMode=='tx'?'on':''}">${inc?'Catat pemasukan':'Catat pengeluaran'} ${amt}</button>`;
 $('#walmodehint').textContent=walMode=='init'
  ?(w?'Hanya saldo dompet yang berubah. Pemasukan, pengeluaran, dan cash flow tidak berubah.':'Uang yang sudah ada sebelum kamu mulai mencatat. Tidak dihitung sebagai pemasukan.'+(base?' Catatan lamamu sudah diperhitungkan, jadi saldo dompet tepat '+rp(v)+'.':''))
  :(inc?'Muncul sebagai transaksi pemasukan di Dashboard dan menambah cash flow bulan ini.':'Muncul sebagai transaksi pengeluaran (kategori Lainnya) dan mengurangi cash flow bulan ini.');
}
ACTS.walmode=b=>{walMode=b.dataset.v;walModeUi()};
document.addEventListener('input',e=>{if(e.target.id=='walbal')walModeUi()});
const INFO={
 saldo:['Total saldo','Posisi uangmu hari ini: saldo awal + semua pemasukan − pengeluaran, sejak mulai mencatat. Dompet tabungan ikut dihitung; tabungan yang tidak punya dompet tidak. Transaksi bertanggal depan belum dihitung sampai tanggalnya tiba. Angka ini tidak bergantung pada periode yang dipilih.'],
 arus:['Arus kas','Pergerakan uang pada periode yang dipilih: pemasukan − pengeluaran − nabung. Mengisi atau mengoreksi saldo dompet tidak dihitung, kecuali kamu memilih mencatatnya sebagai pemasukan atau pengeluaran.']
};
ACTS.info=b=>{const[t,x]=INFO[b.dataset.v]||['',''];$('#infotitle').textContent=t;$('#infotext').textContent=x;$('#infodlg').showModal()};
function openWal(w,seed){
 walEdit=w?.id||null;$('#waltitle').textContent=w?'Atur dompet':'Dompet baru';
 $('#walname').value=w?.name||seed||'';Warna.put('walcolor',w?.color||nextColor());$('#walkw').value=w?.kw||'';$('#walsave').checked=!!w?.save;
 $('#walbal').value=w?balance(w.id).toLocaleString('id-ID'):'';$('#walbal').placeholder='0';$('#walerr').textContent='';
 walMode='init';$('#walballbl').firstChild.textContent=w?'Saldo sekarang (Rp). Ubah untuk menyesuaikan':'Saldo sekarang (Rp): uang yang ada di dompet ini hari ini';walModeUi();
 $('#walmain').hidden=!w||wallets()[0]?.id==w.id;$('#waldel').hidden=!w;$('#waldlg').showModal();
}
ACTS.walnew=()=>openWal(null);
ACTS.walseed=b=>openWal(null,b.dataset.v);
ACTS.waledit=b=>openWal(wal(b.dataset.id));
FORMS.walform=()=>{
 const name=$('#walname').value.trim().slice(0,30),bal=walBal();
 if(!name)return $('#walerr').textContent='Beri nama dompet dulu.';
 if(wallets().some(w=>w.id!=walEdit&&w.name.toLowerCase()==name.toLowerCase()))return $('#walerr').textContent='Nama dompet sudah dipakai.';
 const kw=$('#walkw').value.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).join(','),color=$('#walcolor').value;
 const ws=(db.wallets=wallets()),hadSave=saveWallets().length>0,isSave=$('#walsave').checked;let adj=null,cur;
 if(walEdit){const w=cur=wal(walEdit);w.name=name;w.color=color;if(kw)w.kw=kw;else delete w.kw;
  if(bal!==null&&bal!==balance(w.id)){const d=bal-balance(w.id);
   if(walMode=='tx')adj={type:d>0?'income':'expense',amt:Math.abs(d),note:'Penyesuaian saldo',w:w.id};
   else w.init=bal-flowsFor(w.id)}}                 // koreksi: hitung saldo awal agar saldo cocok, cash flow tidak berubah
 else{const base=newWalBase(),w={id:uid(),name,color,init:0};if(kw)w.kw=kw;ws.push(w);cur=w;
  const d=bal===null?0:bal-base;
  if(d){if(walMode=='tx')adj={type:d>0?'income':'expense',amt:Math.abs(d),note:'Saldo awal',w:w.id};else w.init=d}}
 if(adj){const t={id:uid(),date:today,...adj};if(t.type=='expense')t.cat=(db.cats.find(c=>/lain/i.test(c.name))||db.cats.at(-1)).id;db.tx.push(t)}
 if(isSave)cur.save=true;else delete cur.save;
 // Dompet tabungan pertama: tabungan lama yang belum punya dompet bisa dihubungkan, tanpa mengubah saldo dompet ini.
 const loose=isSave&&!hadSave?db.tx.filter(t=>(t.type=='save'||t.type=='withdraw')&&!linked(t)&&walOf(t)!=cur.id):[],sumL=netSaved(loose);
 if(loose.length&&confirm(`Tabungan ${rp(sumL)} yang sudah kamu catat disimpan di dompet “${name}”?\n\nOK: dihubungkan, saldo dompet tetap ${rp(balance(cur.id))}.\nBatal: tetap dihitung terpisah.`)){
  const want=balance(cur.id),ids=new Set(loose.map(t=>t.id));db.tx=db.tx.map(t=>ids.has(t.id)?{...t,w2:cur.id}:t);cur.init=(cur.init||0)+want-balance(cur.id)}
 persist();$('#waldlg').close();render();toast('Dompet disimpan',null,'ok');
};
ACTS.walmain=()=>{const w=wal(walEdit);if(!w||!confirm(`Jadikan “${w.name}” dompet utama? Transaksi lama tanpa dompet akan dihitung ke dompet ini.`))return;
 db.wallets=[w,...wallets().filter(x=>x.id!=w.id)];persist();$('#waldlg').close();render()};
ACTS.waldel=()=>{const w=wal(walEdit);if(!w)return;
 if(db.tx.some(t=>t.w==w.id||t.w2==w.id))return alert('Dompet ini masih dipakai di transaksi. Pindahkan atau hapus transaksinya dulu.');
 if(wallets()[0].id==w.id&&db.tx.some(t=>!t.w&&t.type!='transfer'))return alert('Ini dompet utama dan masih ada transaksi lama tanpa dompet. Jadikan dompet lain sebagai utama dulu.');
 const left=balance(w.id);
 if(!confirm(`Hapus dompet “${w.name}”?${left?`\n\nSaldonya ${rp(left)} ikut hilang dari total saldo. Kalau uangnya masih ada, batalkan lalu pindahkan dulu ke dompet lain.`:''}`))return;
 db.wallets=wallets().filter(x=>x.id!=w.id);[...(db.rec||[]),...(db.favs||[])].forEach(r=>{if(r.w==w.id)delete r.w});persist();$('#waldlg').close();render()};
/* ---------- transfer antar dompet ---------- */
let trfEdit=null;
function openTransfer(t){
 trfEdit=t?.id||null;const ws=wallets(),o=ws.map(w=>`<option value="${w.id}">${esc(w.name)}</option>`).join('');
 $('#trffrom').innerHTML=o;$('#trfto').innerHTML=o;
 $('#trffrom').value=t?.w||defWallet();$('#trfto').value=t?.w2||(ws.find(w=>w.id!=(t?.w||defWallet()))||{}).id;
 $('#trfamt').value=t?t.amt.toLocaleString('id-ID'):'';$('#trfdate').value=t?.date||today;$('#trfnote').value=t?.note||'';$('#trferr').textContent='';
 $('#trftitle').textContent=t?'Ubah transfer':'Pindahkan saldo';$('#trfdel').hidden=!t;$('#trfdlg').showModal();
}
ACTS.trfnew=()=>{if(wallets().length<2)return alert('Buat minimal 2 dompet dulu.');openTransfer(null)};
FORMS.trfform=()=>{
 const a=+$('#trfamt').value.replace(/\D/g,''),f=$('#trffrom').value,to=$('#trfto').value,d=$('#trfdate').value;
 if(f==to)return $('#trferr').textContent='Dompet asal dan tujuan harus berbeda.';
 if(!a)return $('#trferr').textContent='Nominal harus lebih dari 0.';if(!d)return $('#trferr').textContent='Isi tanggal dulu.';
 const t={id:trfEdit||uid(),type:'transfer',amt:a,date:d,note:$('#trfnote').value.trim().slice(0,100),w:f,w2:to};
 const old=db.tx.find(x=>x.id==t.id);putTx(t);persist();$('#trfdlg').close();render();const wn=walletWarn(t,old);toast('Saldo dipindahkan'+(wn?' · '+wn.text:''),null,wn?'bad':'ok');
};
ACTS.trfdel=()=>{if(!trfEdit||!confirm('Hapus transfer ini?'))return;db.tx=db.tx.filter(x=>x.id!=trfEdit);persist();$('#trfdlg').close();render()};
