// Mizan - Hari gajian dan batas pengeluaran harian. Keduanya opsional dan ikut backup:
//  db.payday = 1..31 (bulan yang lebih pendek memakai hari terakhirnya), db.daylimit = nominal per hari.
// Laporan aplikasi tetap per bulan kalender; hari gajian hanya dipakai untuk hitung mundur dan sisa uang sejak gajian terakhir.
const payRule=()=>({every:'month',day:db.payday});
// Gaji sering masuk maju (libur) atau mundur beberapa hari. Cari pemasukan gaji yang sebenarnya, paling jauh PAY_NEAR hari dari jadwal.
// Dianggap gaji: catatannya menyebut gaji, atau nominalnya minimal setengah dari pemasukan terbesar dua bulan terakhir (refund & uang kecil tidak ikut).
const PAY_NEAR=7;
function salaryOn(due,t){
 const from=Jadwal.addDays(due,-PAY_NEAR),end=Jadwal.addDays(due,PAY_NEAR),to=end<t?end:t,inc=flowTx({from:Jadwal.addDays(t,-62),to:t}).filter(x=>x.type=='income');
 const top=inc.reduce((m,x)=>Math.max(m,x.amt),0),named=x=>/\b(gaji|gajian|salary|payroll|upah)\b/i.test(x.note||'');
 return inc.filter(x=>x.date>=from&&x.date<=to&&(named(x)||x.amt*2>=top)).sort((a,b)=>named(b)-named(a)||b.amt-a.amt||a.date.localeCompare(b.date))[0]?.date}
// {start: gaji terakhir masuk (hari ini termasuk), dates: gajian berikutnya} atau null kalau belum diatur
function paydayDates(n=3){if(!db.payday)return null;const t=todayStr();
 const last=Jadwal.recDates(payRule(),Jadwal.addDays(t,-62),t).pop(),dates=Jadwal.recDates(payRule(),t,Jadwal.addDays(t,31*n+62),n+1);
 const early=Jadwal.diff(t,dates[0])<=PAY_NEAR&&salaryOn(dates[0],t);   // gaji berikutnya sudah masuk lebih awal
 return early?{start:early,dates:dates.slice(1)}:{start:salaryOn(last,t)||last,dates:dates.slice(0,n)}}
const payLeft=start=>{const l=flowTx({from:start,to:todayStr()});return sumT(l,'income')-sumT(l,'expense')-netSaved(db.tx.filter(t=>t.date>=start&&t.date<=todayStr()))};
function paydayState(show){const p=paydayDates();return p&&{...p,...(show?{left:payLeft(p.start)}:{})}}
function paydayCard(){
 const p=paydayDates(1),opt=Array.from({length:31},(_,i)=>`<option value="${i+1}" ${db.payday==i+1?'selected':''}>Tanggal ${i+1}</option>`).join('');
 return card('Hari gajian',`<label>Gajian setiap<select id="payday"><option value="">Belum diatur</option>${opt}</select></label>
  <p class="muted" style="margin:10px 0 0">${p?`Berikutnya ${Period.short(p.dates[0])}, ${Jadwal.diff(todayStr(),p.dates[0])} hari lagi. Sisa uang sejak gaji terakhir (${Period.short(p.start)}): ${rp(payLeft(p.start))}.`:'Dipakai untuk hitung mundur gajian di widget.'} Kalau bulannya lebih pendek, dipakai hari terakhir bulan itu. Laporan tetap per bulan kalender.</p>`)}
document.addEventListener('change',e=>{if(e.target.id!='payday')return;const v=+e.target.value;if(v)db.payday=v;else delete db.payday;persist();render();toast(v?'Hari gajian disimpan':'Hari gajian dihapus',null,'ok')});

const daySpent=d=>sumT(flowTx({from:d,to:d}),'expense');
// Batas harian untuk belanja sehari-hari: pembayaran tagihan/cicilan dan catatan berulang bulanan tidak dihitung.
const dayCounts=t=>t.type=='expense'&&!t.bid&&!(t.rid&&(db.rec||[]).some(r=>r.id==t.rid&&r.every=='month'));
const limitSpent=d=>db.tx.reduce((s,t)=>t.date==d&&dayCounts(t)?s+t.amt:s,0);
function dayWarn(t,old){
 const b=db.daylimit;if(!b||t.date!=today||!dayCounts(t))return null;
 const sp=limitSpent(today),was=sp-t.amt+(old&&old.date==today&&dayCounts(old)?old.amt:0);
 return was<=b&&sp>b?{level:2,text:`Batas harian terlewati ${rp(sp-b)}`}:was<b*.8&&sp>=b*.8&&sp<=b?{level:1,text:`Batas harian tinggal ${rp(b-sp)}`}:null}
function dayLimitCard(compact){
 if(compact&&!db.daylimit)return'';
 const b=db.daylimit,sp=limitSpent(todayStr()),p=b?sp/b:0,lv=p>=1?'over':p>=.8?'warn':'ok';
 return card('Batas harian',`${b?`<div class="track"><i class="${lv}" style="width:${Math.min(100,p*100)}%"></i></div><div class="gl"><span class="${lv}">${sp>b?`Lewat ${rp(sp-b)}`:`Sisa ${rp(b-sp)}`} hari ini</span><span>${rp(sp)} dari ${rp(b)}</span></div>`:'<p class="muted" style="margin:0 0 10px">Tentukan paling banyak berapa yang boleh dipakai dalam sehari.</p>'}${compact?'':`<p class="muted" style="margin:8px 0 0">Tagihan, cicilan, dan catatan berulang bulanan tidak dihitung.</p>
  <form class="inline" id="dayform" style="margin-top:12px"><input id="dayamt" class="money" inputmode="numeric" placeholder="Misal 100.000" value="${b?b.toLocaleString('id-ID'):''}" aria-label="Batas pengeluaran per hari"><button class="add">Simpan</button></form>
  ${b?'<button class="soft sm" type="button" data-act="dayclear" style="margin-top:8px">Hapus batas</button>':''}`}`,compact?'<button class="soft sm" data-view="bud">Atur</button>':'',compact?'wide':'')}
FORMS.dayform=()=>{const v=+$('#dayamt').value.replace(/\D/g,'');if(!v)return toast('Isi nominal lebih dari 0',null,'warn');db.daylimit=v;persist();render();toast('Batas harian disimpan',null,'ok')};
ACTS.dayclear=()=>{delete db.daylimit;persist();render()};
