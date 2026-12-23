// Mizan - Anggaran per kategori. Data: db.budgets=[{cat:'c0'|'_all', from:'YYYY-MM', amt}]
// Riwayat per bulan (seperti target tabungan): mengubah anggaran hanya berlaku dari bulan itu ke depan; amt 0 = dihapus mulai bulan itu.
const budList=()=>[...(db.budgets||[])].sort((a,b)=>a.from.localeCompare(b.from));
function budgetFor(cat,m){let a=null;for(const x of budList())if(x.cat==cat&&x.from<=m)a=x;return a&&a.amt>0?a.amt:null}
const spentOf=(cat,m)=>db.tx.reduce((s,t)=>t.type=='expense'&&t.date.startsWith(m)&&(cat=='_all'||t.cat==cat)?s+t.amt:s,0);
function budStat(cat,m){const b=budgetFor(cat,m);if(!b)return null;const sp=spentOf(cat,m),p=sp/b;return{cat,b,sp,p,lv:p>=1?'over':p>=.8?'warn':'ok',left:b-sp}}
const budName=k=>k=='_all'?'Total pengeluaran':catOf(k).name;
function budText(s,m){
 if(s.left<0)return`Lewat ${rp(-s.left)}`;
 let t=`Sisa ${rp(s.left)}`;
 if(m==today.slice(0,7)){const[y,n]=m.split('-').map(Number),d=new Date(y,n,0).getDate()-new Date().getDate()+1;if(d>0&&s.left>0)t+=` · ±${rp(Math.floor(s.left/d))}/hari`}
 return t}
function budRow(s,m,manage){
 const col=s.cat=='_all'?'var(--b)':catOf(s.cat).color;
 return`<div class="brow"><div class="rt"><div class="d"><b><i class="dot" style="background:${col}"></i>${esc(budName(s.cat))}</b><span>${rp(s.sp)} dari ${rp(s.b)}</span></div>${manage?`<button class="soft sm" data-act="budset" data-id="${s.cat}">Ubah</button>`:''}</div>
 <div class="track"><i class="${s.lv}" style="width:${Math.min(100,s.p*100)}%"></i></div>
 <div class="gl"><span class="${s.lv}">${budText(s,m)}</span><span>${Math.round(s.p*100)}%</span></div></div>`}
function budView(){const m=month,tot=budStat('_all',m);
 const withB=db.cats.map(c=>budStat(c.id,m)).filter(Boolean).sort((a,b)=>b.p-a.p);
 const none=db.cats.filter(c=>!budgetFor(c.id,m));
 return`<div class="stack">${card('Anggaran '+monthLabel(m),`<p class="muted" style="margin:0 0 4px">Batasi pengeluaran tiap kategori. Kamu akan diberi tahu saat mencapai 80% dan 100%. Mengubah anggaran hanya berlaku dari bulan ini ke depan.</p>
  ${tot?budRow(tot,m,true):`<div class="brow"><div class="rt"><div class="d"><b>Total pengeluaran</b><span>Belum ada batas total</span></div><button class="soft sm" data-act="budset" data-id="_all">Atur</button></div></div>`}
  ${withB.map(s=>budRow(s,m,true)).join('')}${budgetGapNote()}`)}
  ${dayLimitCard()}
  ${none.length?card('Belum punya anggaran',none.map(c=>`<div class="row"><div class="d"><b><i class="dot" style="background:${c.color}"></i>${esc(c.name)}</b><span>Terpakai ${rp(spentOf(c.id,m))} bulan ini</span></div><button data-act="budset" data-id="${c.id}">Atur</button></div>`).join('')):''}</div>`}
// Sisa anggaran yang belum terpakai dibanding uang di dompet sampai akhir bulan. Hanya peringatan; diam kalau dompet belum diisi.
function budgetGap(){
 if(!wallets().length||!(wallets().some(w=>w.init)||db.tx.some(t=>t.type=='income')))return null;
 const m=today.slice(0,7),tot=budStat('_all',m),l=tot?[tot]:db.cats.map(c=>budStat(c.id,m)).filter(Boolean),plan=l.reduce((s,x)=>s+Math.max(0,x.left),0),have=spendable(Period.monthRange(m).to);
 return plan>0&&plan>have?{plan,have,gap:plan-have}:null}
function budgetGapNote(){const g=month==today.slice(0,7)&&budgetGap();
 return g?`<p class="err" role="alert" style="margin:10px 0 0">Sisa anggaran ${rp(g.plan)}, tetapi saldo dompet ${upcoming()?'sampai akhir bulan ':''}${rp(g.have)}. Kurang ${rp(g.gap)} kalau semua anggaran terpakai. Abaikan kalau masih ada pemasukan bulan ini.</p>`:''}
function budgetCard(){
 if(!(db.budgets||[]).some(x=>x.amt>0))return card('Anggaran per kategori','<div class="empty">Batasi pengeluaran tiap kategori supaya tidak kebablasan.<br><button class="primary" data-view="bud">Atur anggaran</button></div>','','wide');
 const m=month,items=['_all',...db.cats.map(c=>c.id)].map(k=>budStat(k,m)).filter(Boolean).sort((a,b)=>b.p-a.p).slice(0,3);
 if(!items.length)return'';
 return card('Anggaran bulan ini',items.map(s=>budRow(s,m,false)).join('')+budgetGapNote(),'<button class="soft sm" data-view="bud">Kelola</button>','wide')}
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
