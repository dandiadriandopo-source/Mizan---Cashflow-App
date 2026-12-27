// Mizan - Halaman Statistik: grafik batang pengeluaran (harian/mingguan/bulanan), lalu kategori, cash flow, dan per bulan dari grafik.js.
const STABS=[['day','Harian'],['week','Mingguan'],['month','Bulanan']];
const ST={tab:(()=>{try{return localStorage.getItem('mizan-stat')||'week'}catch{return'week'}})(),sel:-1};
// Batang mengikuti periode yang dipilih: 7 hari terakhirnya, minggu di bulan terakhirnya, atau 6 bulan sampai bulan itu.
function statData(tab=ST.tab){
 const r=Period.range(),end=today>=r.from&&today<r.to?today:r.to,mon=BULAN[+month.slice(5)-1],b=[];
 if(tab=='day')for(let i=6;i>=0;i--){const d=Period.addDays(end,-i);b.push({from:d,to:d,label:HARI[Period.parse(d).getDay()].slice(0,3),name:`${HARI[Period.parse(d).getDay()]}, ${dayShort(d)}`})}
 else if(tab=='month')for(let i=5;i>=0;i--){const m=Period.shiftMonth(month,-i);b.push({...Period.monthRange(m),label:BULAN[+m.slice(5)-1].slice(0,3),name:monthLabel(m)})}
 else{const last=+Period.monthRange(month).to.slice(8);for(let a=1;a<=last;a+=7){const e=Math.min(last,a+6);b.push({from:`${month}-${p2(a)}`,to:`${month}-${p2(e)}`,label:`${a}–${e}`,name:`${a}–${e} ${mon}`})}}
 b.forEach(x=>{x.v=sumT(flowTx(x),'expense')});
 const at=b.findIndex(x=>end>=x.from&&end<=x.to),tot=b.reduce((s,x)=>s+x.v,0);
 return{b,at:at<0?b.length-1:at,note:tab=='day'?`Total 7 hari ${rp(tot)}`:tab=='week'?`Total ${mon} ${rp(tot)}`:`Rata-rata ${rp(Math.round(tot/b.length))} per bulan`}}
function statCard(){
 const{b,at,note}=statData(),i=ST.sel>=0&&ST.sel<b.length?ST.sel:at,hi=Math.max(1,...b.map(x=>x.v));
 return`<div class="seg stabs" role="group" aria-label="Rentang batang">${STABS.map(([k,v])=>`<button type="button" data-act="sttab" data-v="${k}" aria-pressed="${ST.tab==k}" class="${ST.tab==k?'on':''}">${v}</button>`).join('')}</div>
 <section class="c stc"><small>Pengeluaran · ${b[i].name}</small><b class="n big">${rp(b[i].v)}</b><small>${note}</small>
 <div class="vbars">${b.map((x,k)=>`<button type="button" class="vb ${k==i?'on':''}" data-act="stbar" data-i="${k}" aria-pressed="${k==i}" aria-label="${x.name}, ${rp(x.v)}"><span class="col"><i style="height:${Math.max(3,x.v/hi*100)}%"></i></span><em>${x.label}</em></button>`).join('')}</div></section>`}
function statView(){ST.sel=-1;
 return`<div class="grid"><div id="stbox" class="wide">${statCard()}</div><div id="catcard" class="dc">${categoryCard()}</div>${cashflowCard()}${monthsCard()}</div>`}
const drawStat=()=>{$('#stbox').innerHTML=statCard()};
ACTS.sttab=b=>{ST.tab=b.dataset.v;ST.sel=-1;grSave('mizan-stat',ST.tab);drawStat()};
ACTS.stbar=b=>{ST.sel=+b.dataset.i;drawStat()};
