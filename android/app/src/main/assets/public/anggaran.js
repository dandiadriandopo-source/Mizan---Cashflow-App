// Mizan - Kategori dan anggaran dalam satu halaman. Data: db.budgets=[{cat:'c0'|'_all', from:'YYYY-MM', amt}]
// Riwayat per bulan (seperti target tabungan): mengubah anggaran hanya berlaku dari bulan itu ke depan; amt 0 = dihapus mulai bulan itu.
const budList=()=>[...(db.budgets||[])].sort((a,b)=>a.from.localeCompare(b.from));
function budgetFor(cat,m){let a=null;for(const x of budList())if(x.cat==cat&&x.from<=m)a=x;return a&&a.amt>0?a.amt:null}
const spentOf=(cat,m)=>db.tx.reduce((s,t)=>t.type=='expense'&&t.date.startsWith(m)&&(cat=='_all'||t.cat==cat)?s+t.amt:s,0);
function budStat(cat,m){const b=budgetFor(cat,m);if(!b)return null;const sp=spentOf(cat,m),p=sp/b;return{cat,b,sp,p,lv:p>=1?'over':p>=.8?'warn':'ok',left:b-sp}}
const budName=k=>k=='_all'?'Total pengeluaran':catOf(k).name;
const budText=s=>s.left<0?`Lewat ${rp(-s.left)}`:`Sisa ${rp(s.left)}`;
// Sisa batas dibagi hari yang tersisa. Hanya untuk bulan berjalan.
function budDaily(s,m){
 let t='';
 if(m==today.slice(0,7)){const[y,n]=m.split('-').map(Number),d=new Date(y,n,0).getDate()-new Date().getDate()+1;if(d>0&&s.left>0)t=`Masih bisa sekitar ${rp(Math.floor(s.left/d))} per hari`}
 return t}
// Gabungan seluruh batas bulan m: batas total kalau diatur, kalau tidak jumlah batas per kategori.
function budSum(m){
 const l=db.cats.map(c=>budStat(c.id,m)).filter(Boolean),t=budStat('_all',m);if(!t&&!l.length)return null;
 const b=t?t.b:l.reduce((s,x)=>s+x.b,0),sp=t?t.sp:l.reduce((s,x)=>s+x.sp,0),p=sp/b;
 return{b,sp,p,left:b-sp,lv:p>=1?'over':p>=.8?'warn':'ok',total:!!t,l}}
const budHead=x=>`<div class="budh"><span><b class="n" ${fit(rp(Math.abs(x.left)))}>${rp(Math.abs(x.left))}</b> <small>${x.left<0?'lewat':'tersisa'}</small></span><b>${Math.round(x.p*100)}%</b></div><span class="cb"><i class="${x.lv}" style="width:${Math.min(100,x.p*100)}%"></i></span>`;
// Bagian Anggaran di Beranda.
function budHome(){
 const x=budSum(month),n=k=>x.l.filter(s=>s.lv==k).length;
 return`<section class="sec wide">${secHead('tag','Anggaran',`<button class="lk" data-view="bud">Atur</button>`)}${x?`<button type="button" class="c budc" data-view="bud">${budHead(x)}${x.l.length?`<span class="budl"><span><i class="ok"></i>Aman <b>${n('ok')}</b></span><span><i class="warn"></i>Hampir habis <b>${n('warn')}</b></span><span><i class="over"></i>Lewat <b>${n('over')}</b></span></span>`:''}</button>${budgetGapNote()}`
  :'<div class="c empty">Belum ada anggaran bulan ini. Batasi pengeluaran supaya tidak kebablasan.<br><button class="primary" data-view="bud">Atur anggaran</button></div>'}</section>`}
/* ---------- halaman Kategori dan anggaran ---------- */
let katOpen='',catq='';
const catIco=(c,cls='')=>`<i class="ci ${cls}" style="background:${c.color};color:${Warna.ink(c.color)}">${svg(ICON[catIcon(c)])}</i>`;
function katList(){
 const m=month,q=catq.trim().toLowerCase(),l=db.cats.filter(c=>!q||(c.name+','+kwOf(c)).toLowerCase().includes(q)).map(c=>({c,sp:spentOf(c.id,m),s:budStat(c.id,m)})).sort((a,b)=>!!b.s-!!a.s||b.sp-a.sp);
 if(!l.length)return'<div class="empty">Tidak ada kategori yang cocok.</div>';
 const line=(t,v,at)=>`<button type="button" class="kd" ${at}><span>${t}</span><b>${v}</b>${svg(ICON.pen)}</button>`;
 return l.map(({c,s,sp})=>{const on=katOpen==c.id,kw=splitKw(kwOf(c));
  return`<div class="kat"><button type="button" class="kh" data-act="kat" data-id="${c.id}" aria-expanded="${on}">${catIco(c)}<span class="kb"><span class="kl"><b>${esc(c.name)}</b><b class="n">${rp(sp)}</b></span><span class="cb"><i style="width:${s?Math.min(100,s.p*100):0}%;background:${c.color}"></i></span><span class="kl sm">${s?`<span class="${s.lv}">${budText(s)}</span><span>batas ${rp(s.b)}</span>`:'<span>Belum ada batas</span>'}</span></span></button>
  ${on?`<div class="kx">${s&&budDaily(s,m)?`<p class="muted">${budDaily(s,m)}</p>`:''}${line('Batas per bulan',s?rp(s.b):'Atur',`data-act="budset" data-id="${c.id}"`)}${line('Warna',`<i class="sw" style="background:${c.color}"></i>${c.color.slice(1).toUpperCase()}`,`data-act="catcolor" data-id="${c.id}"`)}${line('Nama dan kata kunci',kw.length?esc(kw.slice(0,3).join(', '))+(kw.length>3?` +${kw.length-3}`:''):'Ubah',`data-act="catedit" data-id="${c.id}"`)}</div>`:''}</div>`}).join('')}
function budView(){const m=month,x=budSum(m);
 return`<div class="stack"><section class="c">${x?budHead(x):`<div class="budh"><span><b>Belum ada batas</b></span></div>`}
  <div class="budf"><span>${x?`${rp(x.sp)} terpakai dari ${rp(x.b)}${budDaily(x,m)?`. ${budDaily(x,m)}.`:''}`:`Terpakai ${rp(spentOf('_all',m))} bulan ini`}</span><button type="button" class="lk" data-act="budset" data-id="_all">${x?.total?'Ubah batas total':'Atur batas total'}</button></div>${budgetGapNote()}</section>
  <section class="c katc"><div class="h"><h2>Kategori</h2><button type="button" class="soft sm" data-act="catnew">${svg(ICON.plus)}Tambah</button></div>
  ${db.cats.length>8?`<div class="search">${svg(ICON.search)}<input type="search" id="catq" placeholder="Cari kategori atau kata kunci..." value="${esc(catq)}" aria-label="Cari kategori" autocomplete="off"></div>`:''}<div id="catlist">${katList()}</div>
  <button type="button" class="lk" data-act="catpalette">Bedakan warna semua kategori</button></section>
  <p class="muted" style="margin:0 4px">Ketuk kategori untuk mengatur batas, warna, dan namanya. Kamu diberi tahu saat pengeluaran mencapai 80% dan 100% dari batas. Mengubah batas berlaku dari bulan ini ke depan.</p>
  ${dayLimitCard()}</div>`}
ACTS.kat=b=>{katOpen=katOpen==b.dataset.id?'':b.dataset.id;$('#catlist').innerHTML=katList()};
// Sisa anggaran yang belum terpakai dibanding uang di dompet sampai akhir bulan. Hanya peringatan; diam kalau dompet belum diisi.
function budgetGap(){
 if(!wallets().length||!(wallets().some(w=>w.init)||db.tx.some(t=>t.type=='income')))return null;
 const m=today.slice(0,7),tot=budStat('_all',m),l=tot?[tot]:db.cats.map(c=>budStat(c.id,m)).filter(Boolean),plan=l.reduce((s,x)=>s+Math.max(0,x.left),0),have=spendable(Period.monthRange(m).to);
 return plan>0&&plan>have?{plan,have,gap:plan-have}:null}
function budgetGapNote(){const g=month==today.slice(0,7)&&budgetGap();
 return g?`<p class="err" role="alert" style="margin:10px 0 0">Sisa anggaran ${rp(g.plan)}, tetapi saldo dompet ${upcoming()?'sampai akhir bulan ':''}${rp(g.have)}. Kurang ${rp(g.gap)} kalau semua anggaran terpakai. Abaikan kalau masih ada pemasukan bulan ini.</p>`:''}
let budCat=null;
ACTS.budset=b=>{budCat=b.dataset.id;const cur=budgetFor(budCat,month);
 $('#budtitle').textContent='Anggaran: '+budName(budCat);$('#budamt').value=cur?cur.toLocaleString('id-ID'):'';$('#buderr').textContent='';
 $('#budhint').textContent=`Berlaku mulai ${monthLabel(month)} dan seterusnya. Bulan sebelumnya tidak berubah.`;$('#budclear').hidden=!cur;$('#buddlg').showModal()};
FORMS.budform=()=>{const amt=+$('#budamt').value.replace(/\D/g,'');if(!amt)return $('#buderr').textContent='Isi nominal anggaran lebih dari 0.';
 db.budgets=(db.budgets||[]).filter(x=>!(x.cat==budCat&&x.from==month)).concat({cat:budCat,from:month,amt});persist();$('#buddlg').close();render();const g=month==today.slice(0,7)&&budgetGap();toast(g?`Anggaran disimpan. Sisa anggaran melebihi saldo ${rp(g.gap)}`:'Anggaran disimpan',null,g?'warn':'ok')};
ACTS.budclear=()=>{if(!confirm(`Hapus anggaran ${budName(budCat)} mulai ${monthLabel(month)}?`))return;
 db.budgets=(db.budgets||[]).filter(x=>!(x.cat==budCat&&x.from==month)).concat({cat:budCat,from:month,amt:0});persist();$('#buddlg').close();render()};
// Peringatan saat transaksi baru atau yang diubah membuat pengeluaran melewati 80% / 100%. Mengembalikan {text,level} atau null.
function budgetWarn(t,old){
 if(t.type!='expense')return null;const m=t.date.slice(0,7),out=[];
 for(const k of[t.cat,'_all']){const b=budgetFor(k,m);if(!b)continue;const sp=spentOf(k,m),was=old?.type=='expense'&&old.date.startsWith(m)&&(k=='_all'||old.cat==k)?old.amt:0,p0=(sp-t.amt+was)/b,p1=sp/b,nm=k=='_all'?'Anggaran total':'Anggaran '+catOf(k).name;
  if(p0<1&&p1>=1)out.push({level:2,text:`${nm} terlewati ${rp(sp-b)}`});
  else if(p0<.8&&p1>=.8&&p1<1)out.push({level:1,text:`${nm} tinggal ${Math.round((1-p1)*100)}%`})}
 out.sort((a,b)=>b.level-a.level);return out[0]||null}
