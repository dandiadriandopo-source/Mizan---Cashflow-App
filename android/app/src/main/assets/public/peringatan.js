// Mizan - Smart Spending Alert. Semua hitungan di HP (Jadwal.analyze), tidak ada data yang dikirim.
// Kenaikan membandingkan bulan ini dengan tanggal yang sama di bulan lalu (jumlah hari selalu sama).
// Setelan: db.alerts?={off?:true,push?:false,pct?}. Yang sudah ditutup/dikirim: localStorage `mizan-alerts` (bukan di db/backup).
const Alerts=(()=>{
 const AK='mizan-alerts',PCTS=[10,15,25,50];
 const cfg=()=>({off:false,push:true,pct:15,...(db.alerts||{})});
 const setCfg=o=>{db.alerts={...(db.alerts||{}),...o};persist();render()};
 const st=()=>{let v=null;try{v=JSON.parse(localStorage.getItem(AK))}catch{}return{off:{},sent:{},sched:null,...(v&&typeof v=='object'?v:{})}};
 const save=s=>{const m=today.slice(0,7),keep=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k.slice(0,7)>=m));try{localStorage.setItem(AK,JSON.stringify({off:keep(s.off),sent:keep(s.sent),sched:s.sched}))}catch{}};
 const run=(day=today,tx=db.tx)=>Jadwal.analyze({tx,today:day,cats:db.cats.map(c=>c.id),budget:c=>budgetFor(c,day.slice(0,7)),pct:cfg().pct});
 // Ditutup user = tidak muncul lagi bulan ini, kecuali keadaannya memburuk ke tingkat berikutnya.
 const active=()=>{if(cfg().off)return[];const o=st().off;return run().items.filter(x=>x.lv>(o[x.key]||0))};
 const span=r=>`${+r.from.slice(8)}–${+r.to.slice(8)} ${BULAN[+r.to.slice(5,7)-1].slice(0,3)}`;
 const nm=c=>c=='_all'?'Total pengeluaran':catOf(c).name;
 function text(x,w){
  if(x.kind=='budget'){
   if(x.over>0)return[x.cat=='_all'?'Total pengeluaran melebihi anggaran':`Pengeluaran ${nm(x.cat)} melebihi anggaran`,`${rp(x.over)} di atas batas ${rp(x.budget)}`];
   if(!x.over)return[`Anggaran ${x.cat=='_all'?'total':nm(x.cat)} sudah habis`,`Terpakai semua, ${rp(x.budget)}`];
   return[`Anggaran ${x.cat=='_all'?'total':nm(x.cat)} terpakai ${Math.floor(x.amt/x.budget*100)}%`,`Sisa ${rp(-x.over)} sampai akhir bulan`]}
  if(x.kind=='rise')return[`${nm(x.cat)} naik ${x.pct}%`,`${rp(x.amt)} pada ${span(w.cur)}, sebelumnya ${rp(x.prev)} pada ${span(w.prev)}`];
  return[`${nm(x.cat)} menjadi kategori terbesar`,`${rp(x.amt)} pada ${span(w.cur)}. Bulan lalu di tanggal yang sama: ${nm(x.was)}`]}
 const row=(x,w)=>{const[a,b]=text(x,w),bad=x.lv==3;
  return`<div class="arow ${bad?'bad':''}"><i class="ti">${svg(x.kind=='top'?ICON.info:x.kind=='rise'?ICON.inc:ICON.alert)}</i><button type="button" class="ago" data-act="alertgo" data-v="${esc(x.cat)}"><b>${esc(a)}</b><span>${esc(b)}</span></button><button type="button" class="ax" data-act="alertoff" data-k="${esc(x.key)}" data-lv="${x.lv}" aria-label="Tutup peringatan ${esc(a)}">✕</button></div>`};
 function card_(){const l=active();if(!l.length)return'';const w=run().win;
  return card(`Peringatan pengeluaran (${l.length})`,l.slice(0,3).map(x=>row(x,w)).join(''),`<button class="soft sm" data-view="alert">${l.length>3?'Lihat semua':'Atur'}</button>`,'wide')}
 function view_(){
  const c=cfg(),r=run(),l=active(),w=r.win,hid=r.items.length-l.length;
  const note=w.ok?`Kenaikan dihitung dari ${span(w.cur)} dibanding ${span(w.prev)}, sama-sama ${w.days} hari.`
   :w.why=='awal'?`Perbandingan dengan bulan lalu muncul setelah ada ${Jadwal.MIN_DAYS} hari di bulan ini.`
   :'Perbandingan muncul setelah catatanmu mencakup minimal 7 tanggal yang sama di bulan lalu.';
  return`<div class="stack">${card('Peringatan pengeluaran',c.off?'<div class="empty">Peringatan sedang dimatikan.</div>':(l.length?l.map(x=>row(x,w)).join(''):`<div class="empty">Tidak ada peringatan${hid?' baru':''}. Pengeluaranmu masih wajar.</div>`)
   +(r.top?`<p class="sum" style="margin:12px 0 0">Terbesar bulan ini: <b>${esc(nm(r.top.cat))}</b>, ${rp(r.top.amt)} (${Math.round(r.top.share*100)}% dari ${rp(r.total)}).</p>`:'')
   +`<p class="muted" style="margin:8px 0 0">${note}</p>`,hid&&!c.off?`<button class="soft sm" data-act="alertreset">Tampilkan ${hid} yang ditutup</button>`:'')}
  ${card('Pengaturan peringatan',`<label class="chk"><input type="checkbox" ${c.off?'':'checked'} data-act="alerton"><span>Analisis pengeluaran<small>Dihitung di HP ini, tanpa internet.</small></span></label>
   <label class="chk" style="margin-top:12px"><input type="checkbox" ${c.push?'checked':''} ${c.off?'disabled':''} data-act="alertpush"><span>Kirim notifikasi<small>${native()?'Ringkasan jam 19.00 kalau ada peringatan baru.':'Notifikasi hanya muncul di aplikasi Android.'}</small></span></label>
   <p class="muted" style="margin:16px 0 6px">Beri tahu kalau kategori naik minimal</p><div class="seg">${PCTS.map(p=>`<button type="button" data-act="alertpct" data-v="${p}" class="${c.pct==p?'on':''}">${p}%</button>`).join('')}</div>
   <p class="muted" style="margin:8px 0 0">Kenaikan di bawah ${rp(Jadwal.MIN_RISE)} diabaikan. Batas anggaran diatur di menu Anggaran.</p>
   <button class="soft" data-view="bud" style="margin-top:10px">Atur anggaran</button>`)}</div>`}
 ACTS.alertgo=b=>{const c=b.dataset.v;txCat=c=='_all'?'':c;txTag='';txq='';filter='expense';Period.preset('m0');view='tx';render();scrollTo(0,0)};
 ACTS.alertoff=b=>{const s=st();s.off[b.dataset.k]=+b.dataset.lv;save(s);render();planSoon()};
 ACTS.alertreset=()=>{const s=st();s.off={};save(s);render();planSoon()};
 ACTS.alerton=t=>setCfg({off:!t.checked});
 ACTS.alertpush=t=>{const on=t.checked;setCfg({push:on});if(on)askNotif().then(ok=>{if(ok)syncPlan();else if(native())toast('Izin notifikasi belum aktif. Nyalakan di Pengaturan HP > Aplikasi > Mizan > Notifikasi.',null,'warn')})};
 ACTS.alertpct=b=>setCfg({pct:+b.dataset.v});
 // Notifikasi ringkasan berikutnya (jam 19.00). Data hanya berubah lewat aplikasi, jadi isinya bisa dihitung sekarang untuk tanggal itu.
 function digest(now=new Date()){
  const s=st();if(s.sched&&s.sched.at<=+now){for(const k in s.sched.keys)s.sent[k]=Math.max(s.sent[k]||0,s.sched.keys[k])}
  s.sched=null;const c=cfg();let out=null;
  if(!c.off&&c.push){
   let day=dstr(now),t=at(day,19);if(t-now<60e3){day=Jadwal.addDays(day,1);t=at(day,19)}
   const r=run(day),l=r.items.filter(x=>x.lv>Math.max(s.off[x.key]||0,s.sent[x.key]||0));
   if(l.length){out={at:t,title:l.length==1?text(l[0],r.win)[0]:`${l.length} peringatan pengeluaran`,body:l.length==1?text(l[0],r.win)[1]+'.':l.slice(0,3).map(x=>text(x,r.win)[0]).join('. ')+'.'};
    s.sched={at:+t,keys:Object.fromEntries(l.map(x=>[x.key,x.lv]))}}}
  save(s);return out}
 // Peringatan langsung saat transaksi BARU membuat kategorinya melewati ambang kenaikan.
 function riseWarn(t){
  if(cfg().off||t.type!='expense')return null;const f=x=>x.kind=='rise'&&x.cat==t.cat,a=run().items.find(f);if(!a)return null;
  const b=run(today,db.tx.filter(x=>x.id!=t.id)).items.find(f);return b&&b.lv>=a.lv?null:{level:1,text:`${nm(t.cat)} naik ${a.pct}% dibanding tanggal yang sama bulan lalu`}}
 return{card:card_,view:view_,active,digest,riseWarn,run,text,count:()=>active().length};
})();
// Yang paling gawat dulu. old = isi transaksi sebelum diubah.
const spendWarn=(t,old)=>[budgetWarn(t,old),walletWarn(t,old),dayWarn(t,old),old?null:Alerts.riseWarn(t)].filter(Boolean).sort((a,b)=>b.level-a.level)[0]||null;
