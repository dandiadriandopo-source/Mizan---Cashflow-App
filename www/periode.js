// Mizan - Periode global. Dashboard, grafik, ringkasan, dan daftar transaksi mengikuti periode yang sama.
// kind 'month' = satu bulan kalender (variabel global `month` tetap jadi sumber kebenaran, dipakai juga oleh anggaran & target).
// kind 'range' = rentang bebas / preset; `month` diset ke bulan akhir rentang sebagai "bulan jangkar" untuk fitur bulanan.
const Period=(()=>{
 const ls=(k,d)=>{try{return localStorage.getItem(k)||d}catch{return d}};
 const P={kind:'month',from:'',to:'',id:'m0'};
 let cmp=ls('mizan-cmp','prev');            // off | prev | yoy
 const iso=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
 const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
 const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
 const diff=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
 const monthRange=m=>{const[y,n]=m.split('-').map(Number);return{from:`${m}-01`,to:iso(new Date(y,n,0))}};
 const short=s=>{const[y,m,d]=s.split('-');return`${+d} ${BULAN[m-1].slice(0,3)} ${y}`};
 const shiftMonth=(m,n)=>{const[y,k]=m.split('-').map(Number),d=new Date(y,k-1+n,1);return`${d.getFullYear()}-${p2(d.getMonth()+1)}`};
 const range=()=>P.kind=='month'?monthRange(month):{from:P.from,to:P.to};
 const PRESETS=[['m0','Bulan ini'],['m1','Bulan lalu'],['3m','3 bulan terakhir'],['6m','6 bulan terakhir'],['ytd','Tahun ini'],['all','Semua data']];
 function setRange(id,from,to){P.kind='range';P.id=id;P.from=from;P.to=to;month=to.slice(0,7)}
 function preset(id){
  const t=today,cur=t.slice(0,7);
  if(id=='m0'){P.kind='month';P.id='m0';month=cur}
  else if(id=='m1'){P.kind='month';P.id='m1';month=shiftMonth(cur,-1)}
  else if(id=='3m')setRange(id,`${shiftMonth(cur,-2)}-01`,t);
  else if(id=='6m')setRange(id,`${shiftMonth(cur,-5)}-01`,t);
  else if(id=='ytd')setRange(id,`${t.slice(0,4)}-01-01`,t);
  else if(id=='all'){const first=db.tx.reduce((m,x)=>x.date<m?x.date:m,t);setRange(id,first,t)}
 }
 function label(){
  if(P.kind=='month')return monthLabel(month);
  const r=range();return P.id=='all'?'Semua data':`${short(r.from)} – ${short(r.to)}`;
 }
 // Label pendek untuk kepala halaman: "Des 2026", "3 bulan terakhir", atau "1 Okt – 27 Des".
 function brief(mo){
  if(mo||P.kind=='month')return BULAN[+month.slice(5)-1].slice(0,3)+' '+month.slice(0,4);
  const p=PRESETS.find(x=>x[0]==P.id);if(p)return p[1];const y=P.from.slice(0,4)==P.to.slice(0,4);return y?`${short(P.from).slice(0,-5)} – ${short(P.to).slice(0,-5)}`:`${short(P.from)} – ${short(P.to)}`;
 }
 const inR=(t,r)=>t.date>=r.from&&t.date<=r.to;
 const inPeriod=t=>inR(t,range());
 function shift(dir){
  if(P.kind=='month'){month=shiftMonth(month,dir);P.id='m0';return}
  const r=range(),len=diff(r.from,r.to)+1;P.id='custom';P.from=addDays(r.from,dir*len);P.to=addDays(r.to,dir*len);month=P.to.slice(0,7);
 }
 // Periode yang masih berjalan dibandingkan sampai hari ini saja, dengan tanggal yang sama di periode pembanding.
 const running=()=>{const r=range();return r.from<=today&&r.to>today};
 const curRange=()=>{const r=range();return running()?{from:r.from,to:today}:r};
 const sameDay=(m,d)=>{const e=monthRange(m).to,x=`${m}-${d}`;return x<e?x:e};
 // full: seluruh periode pembanding (untuk garis di grafik kumulatif)
 function cmpRange(full){
  if(cmp=='off')return null;const r=range(),c=full?r:curRange();
  if(P.kind=='month'){const m=shiftMonth(month,cmp=='yoy'?-12:-1),mr=monthRange(m);return c.to==r.to?mr:{from:mr.from,to:sameDay(m,c.to.slice(8))}}
  if(cmp=='yoy'){const y=s=>sameDay(shiftMonth(s.slice(0,7),-12),s.slice(8));return{from:y(c.from),to:y(c.to)}}
  const from=addDays(r.from,-diff(r.from,r.to)-1);return{from,to:addDays(from,diff(c.from,c.to))};
 }
 const cmpLabel=full=>(!full&&running()?P.kind=='month'?'tanggal yang sama ':'hari yang sama di ':'')+(cmp=='yoy'?'tahun lalu':P.kind=='month'?'bulan lalu':'periode sebelumnya');
 // Nama singkat sebuah rentang: "November", "Jul–Sep", "2025", "1–27 Nov", atau "1 Jul – 27 Sep".
 function rangeLabel(a,b){
  const am=a.slice(0,7),bm=b.slice(0,7),n=(m,l)=>BULAN[+m.slice(5)-1].slice(0,l),yr=a.slice(0,4)==b.slice(0,4),y=yr&&a.slice(0,4)==today.slice(0,4)?'':' '+b.slice(0,4);
  if(a==am+'-01'&&b==monthRange(bm).to)return am==bm?n(am)+y:yr&&am.slice(5)=='01'&&bm.slice(5)=='12'?a.slice(0,4):`${n(am,3)}${yr?'':' '+a.slice(0,4)}–${n(bm,3)}${y}`;
  return a==b?`${+a.slice(8)} ${n(am,3)}${y}`:am==bm?`${+a.slice(8)}–${+b.slice(8)} ${n(am,3)}${y}`:`${+a.slice(8)} ${n(am,3)}${yr?'':' '+a.slice(0,4)} – ${+b.slice(8)} ${n(bm,3)}${y}`}
 /* ---- dialog pemilih ---- */
 let monthOnly=false;
 function open(mo){
  monthOnly=!!mo;const d=document.getElementById('perdlg'),r=range();
  d.innerHTML=`<div class="h"><h2>${monthOnly?'Pilih bulan':'Periode'}</h2><button type="button" class="x" data-close aria-label="Tutup">✕</button></div>
  ${monthOnly?'':`<div class="chips pre">${PRESETS.map(([k,v])=>`<button type="button" class="chip pick ${P.id==k&&((k=='m0'||k=='m1')?P.kind=='month':true)?'on':''}" data-act="perset" data-v="${k}">${v}</button>`).join('')}</div>`}
  <label>Bulan tertentu<input type="month" id="permonth" value="${month}"></label>
  ${monthOnly?'':`<label>Rentang bebas</label><div class="inline"><input type="date" id="perfrom" value="${r.from}" aria-label="Dari tanggal"><input type="date" id="perto" value="${r.to}" aria-label="Sampai tanggal"></div>
  <p class="err" id="pererr" role="alert"></p><button class="primary" type="button" data-act="perapply" style="margin-top:6px">Terapkan rentang</button>
  <label style="margin-top:14px">Bandingkan dengan</label><div class="seg full">${[['off','Tidak'],['prev','Sebelumnya'],['yoy','Tahun lalu']].map(([k,v])=>`<button type="button" data-act="percmp" data-v="${k}" class="${cmp==k?'on':''}">${v}</button>`).join('')}</div>`}`;
  d.showModal();
 }
 const done=()=>{document.getElementById('perdlg').close();render()};
 ACTS.peropen=()=>open(['save','bud'].includes(view));
 ACTS.perset=b=>{preset(b.dataset.v);done()};
 ACTS.perapply=()=>{const f=$('#perfrom').value,t=$('#perto').value;
  if(!f||!t)return $('#pererr').textContent='Isi tanggal mulai dan akhir.';
  if(f>t)return $('#pererr').textContent='Tanggal mulai harus sebelum tanggal akhir.';
  if(diff(f,t)>3660)return $('#pererr').textContent='Rentang terlalu panjang (maksimal 10 tahun).';
  setRange('custom',f,t);done()};
 ACTS.percmp=b=>{cmp=b.dataset.v;try{localStorage.setItem('mizan-cmp',cmp)}catch{}done()};
 document.addEventListener('change',e=>{if(e.target.id=='permonth'&&e.target.value){P.kind='month';P.id='m0';month=e.target.value;done()}});
 return{P,range,curRange,label,brief,inR,inPeriod,shift,preset,cmpRange,cmpLabel,rangeLabel,sameDay,custom:(a,b)=>setRange('custom',a,b),open,addDays,parse,iso,diff,monthRange,short,shiftMonth,
  get cmp(){return cmp},isMonth:()=>P.kind=='month',
  txs:()=>newest(db.tx.filter(inPeriod))};
})();
