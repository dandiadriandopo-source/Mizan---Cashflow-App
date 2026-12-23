// Mizan - Hari gajian dan batas pengeluaran harian. Keduanya opsional dan ikut backup:
//  db.payday = 1..31 (bulan yang lebih pendek memakai hari terakhirnya), db.daylimit = nominal per hari.
// Laporan aplikasi tetap per bulan kalender; hari gajian hanya dipakai untuk hitung mundur dan sisa uang sejak gajian terakhir.
const payRule=()=>({every:'month',day:db.payday});
// {start: gajian terakhir (hari ini termasuk), dates: gajian berikutnya} atau null kalau belum diatur
function paydayDates(n=3){if(!db.payday)return null;const t=todayStr();
 return{start:Jadwal.recDates(payRule(),Jadwal.addDays(t,-62),t).pop(),dates:Jadwal.recDates(payRule(),t,Jadwal.addDays(t,31*n+31),n)}}
const payLeft=start=>{const l=flowTx({from:start,to:todayStr()});return sumT(l,'income')+sumT(l,'withdraw')-sumT(l,'expense')-sumT(l,'save')};
function paydayState(show){const p=paydayDates();return p&&{...p,...(show?{left:payLeft(p.start)}:{})}}
function paydayCard(){
 const p=paydayDates(1),opt=Array.from({length:31},(_,i)=>`<option value="${i+1}" ${db.payday==i+1?'selected':''}>Tanggal ${i+1}</option>`).join('');
 return card('Hari gajian',`<label>Gajian setiap<select id="payday"><option value="">Belum diatur</option>${opt}</select></label>
  <p class="muted" style="margin:10px 0 0">${p?`Berikutnya ${Period.short(p.dates[0])}, ${Jadwal.diff(todayStr(),p.dates[0])} hari lagi. Sisa uang sejak gajian terakhir (${Period.short(p.start)}): ${rp(payLeft(p.start))}.`:'Dipakai untuk hitung mundur gajian di widget.'} Kalau bulannya lebih pendek, dipakai hari terakhir bulan itu. Laporan tetap per bulan kalender.</p>`)}
document.addEventListener('change',e=>{if(e.target.id!='payday')return;const v=+e.target.value;if(v)db.payday=v;else delete db.payday;persist();render();toast(v?'Hari gajian disimpan':'Hari gajian dihapus',null,'ok')});

const daySpent=d=>sumT(flowTx({from:d,to:d}),'expense');
function dayLimitCard(){
 const b=db.daylimit,sp=daySpent(todayStr()),p=b?sp/b:0,lv=p>=1?'over':p>=.8?'warn':'ok';
 return card('Batas harian',`${b?`<div class="track"><i class="${lv}" style="width:${Math.min(100,p*100)}%"></i></div><div class="gl"><span class="${lv}">${sp>b?`Lewat ${rp(sp-b)}`:`Sisa ${rp(b-sp)}`} hari ini</span><span>${rp(sp)} dari ${rp(b)}</span></div>`:'<p class="muted" style="margin:0 0 10px">Tentukan paling banyak berapa yang boleh dipakai dalam sehari.</p>'}
  <form class="inline" id="dayform" style="margin-top:12px"><input id="dayamt" class="money" inputmode="numeric" placeholder="Misal 100.000" value="${b?b.toLocaleString('id-ID'):''}" aria-label="Batas pengeluaran per hari"><button class="add">Simpan</button></form>
  ${b?'<button class="soft sm" type="button" data-act="dayclear" style="margin-top:8px">Hapus batas</button>':''}`)}
FORMS.dayform=()=>{const v=+$('#dayamt').value.replace(/\D/g,'');if(!v)return toast('Isi nominal lebih dari 0',null,'warn');db.daylimit=v;persist();render();toast('Batas harian disimpan',null,'ok')};
ACTS.dayclear=()=>{delete db.daylimit;persist();render()};
