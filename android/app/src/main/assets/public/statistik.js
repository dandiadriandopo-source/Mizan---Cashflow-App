// Mizan - Halaman Statistik: pengeluaran (batang) dan saldo (garis) per Minggu, Bulan, 3 Bulan, atau Tahun, lalu pengeluaran per kategori.
// Rentangnya sendiri, terpisah dari periode di halaman lain: tanggal acuan (ST.at) menentukan minggu/bulan/tahun mana yang tampil.
const STABS=[['week','Minggu'],['month','Bulan'],['q','3 Bulan'],['year','Tahun']];
const ST={tab:(()=>{try{const t=localStorage.getItem('mizan-stat2');return STABS.some(([k])=>k==t)?t:'week'}catch{return'week'}})(),at:'',sel:-1};
const stAt=()=>ST.at||today;
function statRange(){
 const d=stAt(),m=d.slice(0,7);
 if(ST.tab=='week'){const from=Period.addDays(d,-(Period.parse(d).getDay()+6)%7);return{from,to:Period.addDays(from,6)}}
 if(ST.tab=='month')return Period.monthRange(m);
 if(ST.tab=='q')return{from:Period.shiftMonth(m,-2)+'-01',to:Period.monthRange(m).to};
 return{from:d.slice(0,4)+'-01-01',to:d.slice(0,4)+'-12-31'}}
// Rentang sebelumnya yang sama panjang. Rentang yang masih berjalan dibandingkan sampai tanggal yang sama saja.
function statPrev(){
 const r=statRange(),run=r.from<=today&&r.to>today,cur=run?{from:r.from,to:today}:r;
 if(ST.tab=='week')return{cur,prev:{from:Period.addDays(cur.from,-7),to:Period.addDays(cur.to,-7)}};
 const n={month:-1,q:-3,year:-12}[ST.tab],m=Period.shiftMonth(cur.to.slice(0,7),n);
 return{cur,prev:{from:Period.shiftMonth(r.from.slice(0,7),n)+'-01',to:run?Period.sameDay(m,today.slice(8)):Period.monthRange(m).to}}}
// Saldo di akhir sebuah tanggal. Tanpa dompet: jumlah semua catatan sampai tanggal itu.
const saldoAt=d=>wallets().length?totalBalance(d):db.tx.reduce((s,t)=>t.date<=d?s+flowOf(t):s,0);
function statData(){
 const r=statRange(),b=[],mn=m=>BULAN[+m.slice(5)-1];
 if(ST.tab=='week')for(let i=0;i<7;i++){const d=Period.addDays(r.from,i),h=HARI[Period.parse(d).getDay()];b.push({from:d,to:d,label:h.slice(0,3),name:`${h}, ${dayShort(d)}`})}
 else if(ST.tab=='month'){const m=r.from.slice(0,7),last=+r.to.slice(8);for(let a=1;a<=last;a+=7){const e=Math.min(last,a+6);b.push({from:`${m}-${p2(a)}`,to:`${m}-${p2(e)}`,label:`${a}–${e}`,name:`${a}–${e} ${mn(m)}`})}}
 else for(let m=r.from.slice(0,7);m<=r.to.slice(0,7);m=Period.shiftMonth(m,1))b.push({...Period.monthRange(m),label:ST.tab=='q'?mn(m).slice(0,3):mn(m)[0],name:monthLabel(m)});
 b.forEach(x=>{const l=flowTx(x);x.v=sumT(l,'expense');x.inc=sumT(l,'income');x.bal=x.from<=today?saldoAt(x.to<today?x.to:today):null});
 const past=b.filter(x=>x.from<=today),{cur,prev}=statPrev(),l=db.tx.filter(t=>Period.inR(t,r));
 return{b,r,prev,avg:past.length?Math.round(past.reduce((s,x)=>s+x.v,0)/past.length):0,at:Math.max(0,past.length-1),
  now:sumT(flowTx(cur),'expense'),was:sumT(flowTx(prev),'expense'),tot:b.reduce((s,x)=>s+x.v,0),start:saldoAt(Period.addDays(r.from,-1)),inc:sum(l,'income'),sv:netSaved(l)}}
// Batas atas sumbu yang bulat dan bisa dibagi tiga (3, 6, 9, 12, 15 ... kali kelipatan sepuluh).
function niceMax(v){if(v<=0)return 3e5;const e=10**Math.floor(Math.log10(v));for(const k of[1.5,3,4.5,6,7.5,9,12])if(k*e>=v)return k*e;return 15*e}
const axS=n=>(n<0?'-':'')+rpShort(Math.abs(Math.round(n)));
// Tinggi bidang grafik 114px, sama dengan .plot .col di style.css.
const axis=l=>l.map(([y,t])=>`<span class="gx" style="top:${(y*1.14).toFixed(1)}px"><em>${t}</em></span>`).join('');
const cols=(d,i,f)=>d.b.map((x,k)=>`<button type="button" class="vb ${k==i?'on':''}" data-act="stbar" data-i="${k}" aria-pressed="${k==i}" ${f(x,k)}</button>`).join('');
function statCard(){
 const d=statData(),{b,r}=d,i=ST.sel>=0&&ST.sel<b.length?ST.sel:d.at,x=b[i],hi=niceMax(Math.max(...b.map(y=>y.v))),pl=Period.rangeLabel(d.prev.from,d.prev.to),unit={week:'per hari',month:'per minggu',q:'per bulan',year:'per bulan'}[ST.tab];
 const pt=b.map((y,k)=>[(k+.5)/b.length*100,y.bal]).filter(p=>p[1]!==null),vs=pt.map(p=>p[1]),raw=[Math.min(...vs),Math.max(...vs)],last=vs.at(-1)??d.start,df=last-d.start;
 // Sumbu saldo tidak harus mulai dari nol supaya naik turunnya terlihat, dengan jarak di atas dan bawah garis.
 const pad=Math.max((raw[1]-raw[0])*.15,Math.abs(raw[1])*.02,raw[0]==raw[1]?5e4:1),lo=raw[0]>=0?Math.max(0,raw[0]-pad):raw[0]-pad,top=raw[1]+pad,Y=v=>100-(v-lo)/(top-lo)*100;
 const best=b.reduce((a,y)=>y.v>a.v?y:a,b[0]),pct=d.inc>0?Math.max(0,Math.min(100,d.sv/d.inc*100)):0,C=2*Math.PI*43;
 return`<div class="seg stabs" role="group" aria-label="Rentang grafik">${STABS.map(([k,v])=>`<button type="button" data-act="sttab" data-v="${k}" aria-pressed="${ST.tab==k}" class="${ST.tab==k?'on':''}">${v}</button>`).join('')}</div>
 <div class="stnav"><button type="button" class="rbtn" data-act="stgeser" data-v="-1" aria-label="Sebelumnya">${svg(ICON.back)}</button><b aria-live="polite">${Period.rangeLabel(r.from,r.to)}</b><button type="button" class="rbtn nx" data-act="stgeser" data-v="1" aria-label="Berikutnya" ${r.to>=today?'disabled':''}>${svg(ICON.back)}</button></div>
 <div class="stgrid"><section class="c stc"><div class="sth"><div><small>Pengeluaran</small><span><b class="n">${rp(d.avg)}</b> <small>${unit}</small></span></div><div>${delta(d.now,d.was,false)}<small>${d.was?'dari '+pl:'Total '+rp(d.tot)}</small></div></div>
 <div class="plot">${axis([1,2/3,1/3,0].map(k=>[100-k*100,axS(hi*k)]))}${d.avg?`<i class="avg" style="top:${((1-d.avg/hi)*114).toFixed(1)}px"></i>`:''}<div class="vbars">${cols(d,i,y=>`aria-label="${y.name}, keluar ${rp(y.v)}"><span class="col"><i style="height:${y.v?Math.max(2,y.v/hi*100):0}%"></i></span><em>${y.label}</em>`)}</div></div>
 <p class="stp">${x.name}: keluar <b>${rp(x.v)}</b>${x.inc?`, masuk <b>${rp(x.inc)}</b>`:''}</p></section>
 <section class="c stc"><div class="sth"><div><small>${wallets().length?'Saldo':'Arus kas berjalan'}</small><b class="n">${rp(last)}</b></div><div>${df?`<em class="dl ${df>0?'g':'b'}">${df>0?'Naik':'Turun'} ${rpShort(Math.abs(df))}</em>`:'<em class="dl">Tetap</em>'}<small>sejak ${dayShort(Period.addDays(r.from,-1))}</small></div></div>
 ${vs.length?`<div class="plot">${axis([[0,axS(top)],[50,axS((top+lo)/2)],[100,axS(lo)]])}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${pt.map(([X,v],k)=>(k?'L':'M')+X.toFixed(2)+' '+Y(v).toFixed(2)).join('')}"/></svg><div class="vbars">${cols(d,i,(y,k)=>`aria-label="${y.name}, saldo ${y.bal===null?'belum ada':rp(y.bal)}"><span class="col">${y.bal===null?'':`<u style="top:${Y(y.bal).toFixed(2)}%"></u>`}</span><em>${y.label}</em>`)}</div></div>
 <p class="stp">${x.name}: ${x.bal===null?'belum terjadi':`saldo <b>${rp(x.bal)}</b>`}</p>`:'<div class="empty">Rentang ini belum dimulai.</div>'}</section></div>
 <div class="two"><section class="c mini"><div><small>Ditabung</small><b class="n">${axS(d.sv)}</b><small>${d.inc?Math.round(d.sv/d.inc*100)+'% dari masuk':'belum ada masuk'}</small></div><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/>${pct?`<circle class="on" cx="50" cy="50" r="43" stroke-dasharray="${pct/100*C} ${C}" transform="rotate(-90 50 50)"/>`:''}</svg></section>
 <section class="c mini"><div><small>Terbanyak</small><b>${best.v?ST.tab=='week'?best.name.split(',')[0]:ST.tab=='month'?best.label+' '+BULAN[+best.from.slice(5,7)-1].slice(0,3):best.name.split(' ')[0]:'-'}</b><small>${best.v?rp(best.v):'belum ada'}</small></div></section></div>`}
function statView(){return`<div class="grid"><div id="stbox" class="wide">${statCard()}</div><div id="catcard" class="dc wide">${categoryCard()}</div></div>`}
const drawStat=()=>{$('#stbox').innerHTML=statCard();refreshCat()};
const chart=drawCat;
ACTS.sttab=b=>{ST.tab=b.dataset.v;ST.sel=GR.hl=-1;grSave('mizan-stat2',ST.tab);drawStat()};
ACTS.stbar=b=>{ST.sel=+b.dataset.i;$('#stbox').innerHTML=statCard()};
ACTS.stgeser=b=>{const n=+b.dataset.v,d=stAt(),r=statRange();
 if(n>0&&r.to>=today)return;
 const x=ST.tab=='week'?Period.addDays(r.from,7*n):Period.shiftMonth(d.slice(0,7),n*{month:1,q:3,year:12}[ST.tab])+'-01';
 ST.at=x>today?'':x;ST.sel=GR.hl=-1;if(ST.at){const y=statRange();if(y.from<=today&&y.to>=today)ST.at=''}drawStat()};
// Dari Beranda atau widget: tampilkan bulan yang sedang dilihat.
function statGo(){ST.tab='month';ST.sel=GR.hl=-1;ST.at=month==today.slice(0,7)?'':month+'-01';view='stat';render();scrollTo(0,0)}
ACTS.statgo=statGo;
