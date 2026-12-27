// Mizan - Grafik & visualisasi. Semua SVG/HTML buatan sendiri (tanpa library), mengikuti periode global (Period).
const GR={cf:(()=>{try{return localStorage.getItem('mizan-cfmode')||'line'}catch{return'line'}})(),cat:(()=>{try{return localStorage.getItem('mizan-catmode')||'stack'}catch{return'stack'}})(),hl:-1};
const grSave=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const pctS=n=>(Math.round(n*10)/10).toLocaleString('id-ID')+' %';
const rpShort=n=>n>=1e9?(n/1e9).toFixed(1).replace('.0','').replace('.',',')+' M':n>=1e6?(n/1e6).toFixed(1).replace('.0','').replace('.',',')+' jt':n>=1e3?Math.round(n/1e3)+' rb':String(n);
const flowTx=r=>db.tx.filter(t=>t.type!='transfer'&&Period.inR(t,r));
const sumT=(l,k)=>l.reduce((s,t)=>s+(t.type==k?t.amt:0),0);
const PALETTE=['#2563eb','#7c5cf0','#14b8a6','#f59e0b','#f0626b','#ec6cb9','#84cc16','#38bdf8','#fb923c','#94a3b8'];

/* ---------- agregasi ---------- */
function agg(r){
 const n=Period.diff(r.from,r.to)+1,kind=n<=62?'day':n<=190?'week':'month',b=[];
 const mk=(from,to,label)=>({from,to,label,inc:0,exp:0,sv:0});
 if(kind=='day')for(let i=0;i<n;i++){const d=Period.addDays(r.from,i);b.push(mk(d,d,+d.slice(8)))}
 else if(kind=='week'){let s=r.from;while(s<=r.to){let e=Period.addDays(s,6);if(e>r.to)e=r.to;b.push(mk(s,e,`${+s.slice(8)}/${+s.slice(5,7)}`));s=Period.addDays(e,1)}}
 else{let m=r.from.slice(0,7);while(m<=r.to.slice(0,7)){const mr=Period.monthRange(m);b.push(mk(mr.from<r.from?r.from:mr.from,mr.to>r.to?r.to:mr.to,BULAN[+m.slice(5)-1].slice(0,3)));m=Period.shiftMonth(m,1)}}
 const idx=d=>kind=='day'?Period.diff(r.from,d):kind=='week'?Math.floor(Period.diff(r.from,d)/7):b.findIndex(x=>d>=x.from&&d<=x.to);
 for(const t of db.tx){if(!Period.inR(t,r))continue;const x=b[idx(t.date)];if(!x)continue;
  if(t.type=='income')x.inc+=t.amt;else if(t.type=='expense')x.exp+=t.amt;x.sv+=saveOf(t)}
 let bal=0;b.forEach(x=>{bal+=x.inc-x.exp-x.sv;x.bal=bal;x.cum=0});
 let c=0;b.forEach(x=>{c+=x.exp;x.cum=c});
 return{kind,b};
}
function bname(kind,x){
 if(kind=='day')return`${+x.from.slice(8)} ${BULAN[+x.from.slice(5,7)-1].slice(0,3)}`;
 if(kind=='week')return`${Period.short(x.from).slice(0,-5)}–${Period.short(x.to).slice(0,-5)}`;
 return`${BULAN[+x.from.slice(5,7)-1]} ${x.from.slice(0,4)}`;
}
function catData(r){
 const m={};flowTx(r).forEach(t=>{if(t.type=='expense'){const k=t.cat||'?';m[k]=(m[k]||0)+t.amt}});
 const all=Object.entries(m).map(([id,v])=>({id,v,name:catOf(id).name,color:catOf(id).color})).sort((a,b)=>b.v-a.v);
 const total=all.reduce((s,x)=>s+x.v,0),keep=[];let rest=0,restN=0;
 all.forEach((x,i)=>{if(i<7&&x.v/total>=.03)keep.push(x);else{rest+=x.v;restN++}});
 if(restN==1)keep.push(all.find(x=>!keep.includes(x)));else if(restN)keep.push({id:'_rest',v:rest,name:`Lainnya (${restN})`,color:'#9aa3b2'});
 return{all,list:keep,total};
}
const delta=(cur,prev,upGood)=>{if(!(prev>0))return'';const c=(cur-prev)/prev*100;if(!isFinite(c))return'';if(!Math.round(c))return'<em class="dl">Tetap</em>';const good=upGood?c>=0:c<=0;return`<em class="dl ${good?'g':'b'}">${c>=0?'▲':'▼'}${Math.abs(Math.round(c))}%</em>`};

/* ---------- kartu: arus kas ---------- */
const CFMODES=[['line','Saldo'],['bars','Batang'],['cum','Kumulatif'],['heat','Kalender']];
function cashflowCard(){
 return card('Cash flow',`<div class="seg scroll" role="tablist" aria-label="Jenis grafik">${CFMODES.map(([k,v])=>`<button type="button" role="tab" data-act="cfmode" data-v="${k}" class="${GR.cf==k?'on':''}" aria-selected="${GR.cf==k}">${v}</button>`).join('')}</div>
 <div id="cfbox" class="cfbox"></div><div class="lg" id="cflg"></div><div class="tip" id="tip">Sentuh grafik untuk lihat detail</div>`);
}
const LEG=(c,t)=>`<span><i style="background:${c}"></i>${t}</span>`;
function drawCF(){
 const box=$('#cfbox');if(!box)return;
 const r=Period.range(),W=Math.max(260,box.clientWidth),tip=$('#tip'),lg=$('#cflg');
 if(GR.cf=='heat'){box.innerHTML=heatHtml(r,W);lg.innerHTML=`<span>Sedikit</span><span class="hscale">${[1,2,3,4,5].map(i=>`<i class="hc l${i}"></i>`).join('')}</span><span>Banyak</span>`;return}
 const A=agg(r),b=A.b,n=b.length,fz=11*FS(),L=6,R=6,T=12,B=178,slot=(W-L-R)/n,X=i=>L+(i+.5)*slot;
 let h='',tipFor,cy;
 const zero=Y=>`<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--p)"/>`;
 if(GR.cf=='line'){
  const lo=Math.min(0,...b.map(x=>x.bal)),hi=Math.max(1,...b.map(x=>x.bal),...b.map(x=>x.exp)),Y=v=>B-(v-lo)/(hi-lo)*(B-T);
  h+='<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#2563eb" stop-opacity=".14"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/></linearGradient></defs>'+zero(Y);
  b.forEach((x,i)=>{if(x.exp)h+=`<rect class="bar" style="--i:${i}" x="${X(i)-slot*.3}" y="${Y(x.exp)}" width="${slot*.6}" height="${Y(0)-Y(x.exp)}" rx="${Math.min(5,slot*.3)}" fill="#e8747c" opacity=".75"/>`});
  const path=b.reduce((a,x,i)=>{if(!i)return`M${X(0)},${Y(x.bal)}`;const c=(X(i-1)+X(i))/2;return a+`C${c},${Y(b[i-1].bal)} ${c},${Y(x.bal)} ${X(i)},${Y(x.bal)}`},'');
  h+=`<path class="area" d="${path}L${X(n-1)},${Y(0)}L${X(0)},${Y(0)}Z" fill="url(#g)"/><path class="ln" pathLength="1" d="${path}" fill="none" stroke="#2563eb" stroke-width="1.8"/>`;
  tipFor=i=>`${bname(A.kind,b[i])}: saldo ${rp(b[i].bal)}, pengeluaran ${rp(b[i].exp)}`;cy=i=>Y(b[i].bal);
  lg.innerHTML=LEG('#2563eb','Saldo berjalan')+LEG('#e8747c',A.kind=='day'?'Pengeluaran harian':A.kind=='week'?'Pengeluaran mingguan':'Pengeluaran bulanan');
 }else if(GR.cf=='bars'){
  const hi=Math.max(1,...b.map(x=>Math.max(x.inc,x.exp))),Y=v=>B-v/hi*(B-T),bw=Math.max(2,Math.min(16,slot*.36));
  h+=zero(Y);
  b.forEach((x,i)=>{if(x.inc)h+=`<rect class="bar" style="--i:${i}" x="${X(i)-bw-1}" y="${Y(x.inc)}" width="${bw}" height="${B-Y(x.inc)}" rx="${Math.min(4,bw/2)}" fill="#2563eb"/>`;
   if(x.exp)h+=`<rect class="bar" style="--i:${i}" x="${X(i)+1}" y="${Y(x.exp)}" width="${bw}" height="${B-Y(x.exp)}" rx="${Math.min(4,bw/2)}" fill="#e8747c"/>`});
  tipFor=i=>`${bname(A.kind,b[i])}: masuk ${rp(b[i].inc)}, keluar ${rp(b[i].exp)}`;cy=i=>Y(Math.max(b[i].inc,b[i].exp));
  lg.innerHTML=LEG('#2563eb','Pemasukan')+LEG('#e8747c','Pengeluaran');
 }else{ // kumulatif vs jalur anggaran / periode pembanding
  let cmp=null,note='';const bud=Period.isMonth()?budgetFor('_all',month):null,cr=Period.cmpRange(true);
  if(bud){cmp=b.map((x,i)=>bud*(i+1)/n);note='Jalur anggaran'}
  else if(cr){const C=agg(cr).b;cmp=b.map((x,i)=>C[i]?C[i].cum:C[C.length-1]?.cum||0);note='Pengeluaran '+Period.cmpLabel(true)}
  const hi=Math.max(1,...b.map(x=>x.cum),...(cmp||[0]),bud||0),Y=v=>B-v/hi*(B-T);
  h+='<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#e8747c" stop-opacity=".18"/><stop offset="1" stop-color="#e8747c" stop-opacity="0"/></linearGradient></defs>'+zero(Y);
  if(bud)h+=`<line x1="0" x2="${W}" y1="${Y(bud)}" y2="${Y(bud)}" stroke="#d6545e" stroke-dasharray="2 4"/><text x="${W-4}" y="${Y(bud)+fz+3}" font-size="${fz}" fill="#d6545e" text-anchor="end">Batas ${rpShort(bud)}</text>`;
  if(cmp)h+=`<path d="${cmp.map((v,i)=>(i?'L':'M')+X(i)+','+Y(v)).join('')}" fill="none" stroke="var(--m)" stroke-width="1.6" stroke-dasharray="5 4"/>`;
  const path=b.map((x,i)=>(i?'L':'M')+X(i)+','+Y(x.cum)).join('');
  h+=`<path class="area" d="${path}L${X(n-1)},${Y(0)}L${X(0)},${Y(0)}Z" fill="url(#g)"/><path class="ln" pathLength="1" d="${path}" fill="none" stroke="#e8747c" stroke-width="2"/>`;
  tipFor=i=>`${bname(A.kind,b[i])}: total keluar ${rp(b[i].cum)}${cmp?` · ${note.toLowerCase()} ${rp(Math.round(cmp[i]))}`:''}`;cy=i=>Y(b[i].cum);
  lg.innerHTML=LEG('#e8747c','Pengeluaran kumulatif')+(cmp?`<span><i class="dash"></i>${note}</span>`:'<span>Aktifkan “Bandingkan” di Periode untuk garis pembanding</span>');
 }
 [0,Math.floor((n-1)/2),n-1].filter((v,i,a)=>a.indexOf(v)==i).forEach(i=>h+=`<text x="${X(i)}" y="203" font-size="${fz}" fill="var(--m)" text-anchor="${i==0?'start':i==n-1?'end':'middle'}">${b[i].label}</text>`);
 box.innerHTML=`<svg class="chart" id="chart" role="img" aria-label="Grafik cash flow">${h}<g id="cur"></g></svg>`;
 const s=$('#chart');
 const upd=e=>{const i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-s.getBoundingClientRect().left-L)/slot)));
  $('#cur').innerHTML=`<line x1="${X(i)}" x2="${X(i)}" y1="${T}" y2="${B}" stroke="var(--t)" stroke-dasharray="2 3"/><circle cx="${X(i)}" cy="${cy(i)}" r="4.5" fill="#2563eb" stroke="#fff" stroke-width="1.5"/>`;tip.textContent=tipFor(i)};
 s.onpointermove=upd;s.onpointerup=upd;s.onpointerdown=e=>{if(e.pointerType!='touch')upd(e)};
}
function heatHtml(r,W){
 const n=Period.diff(r.from,r.to)+1;
 if(n>124)return'<div class="empty">Kalender tersedia untuk rentang sampai 4 bulan.<br><button class="soft" data-act="cfmode" data-v="bars">Pakai grafik batang</button></div>';
 const by={};flowTx(r).forEach(t=>{const o=by[t.date]||(by[t.date]={inc:0,exp:0});if(t.type=='expense')o.exp+=t.amt;else if(t.type=='income')o.inc+=t.amt});
 const vals=Object.values(by).map(x=>x.exp).filter(Boolean).sort((a,b)=>a-b),q=p=>vals.length?vals[Math.min(vals.length-1,Math.floor(p*vals.length))]:0,th=[q(.25),q(.5),q(.75),q(.92)];
 const lv=v=>!v?0:v<=th[0]?1:v<=th[1]?2:v<=th[2]?3:v<=th[3]?4:5;
 const dow=(Period.parse(r.from).getDay()+6)%7,start=Period.addDays(r.from,-dow),weeks=Math.ceil((Period.diff(start,r.to)+1)/7),cs=Math.max(10,Math.min(40,Math.floor((W-34)/weeks)-3));
 let cols='',months='',prevM='';
 for(let w=0;w<weeks;w++){
  const d0=Period.addDays(start,w*7),mm=d0.slice(5,7);months+=`<span style="width:${cs+3}px">${mm!=prevM?BULAN[+mm-1].slice(0,3):''}</span>`;prevM=mm;
  for(let k=0;k<7;k++){const d=Period.addDays(d0,k);
   cols+=d<r.from||d>r.to?'<span class="hc out"></span>':`<button type="button" class="hc l${lv((by[d]||{}).exp||0)} ${d==today?'now':''}" data-act="heat" data-d="${d}" data-e="${(by[d]||{}).exp||0}" data-i="${(by[d]||{}).inc||0}" aria-label="${Period.short(d)}: keluar ${rp((by[d]||{}).exp||0)}"></button>`}
 }
 return`<div class="heat" style="--cs:${cs}px"><div class="hday"><span>Sen</span><span></span><span>Rab</span><span></span><span>Jum</span><span></span><span>Min</span></div><div><div class="hmon">${months}</div><div class="hgrid">${cols}</div></div></div>`;
}
ACTS.heat=b=>{$('#tip').textContent=`${Period.short(b.dataset.d)}: keluar ${rp(+b.dataset.e)}, masuk ${rp(+b.dataset.i)}`};
ACTS.cfmode=b=>{GR.cf=b.dataset.v;grSave('mizan-cfmode',GR.cf);document.querySelectorAll('[data-act=cfmode]').forEach(x=>{const on=x.dataset.v==GR.cf;if(x.closest('.seg')){x.classList.toggle('on',on);x.setAttribute('aria-selected',on)}});$('#tip').textContent=GR.cf=='heat'?'Ketuk kotak untuk lihat detail hari':'Sentuh grafik untuk lihat detail';drawCF()};

/* ---------- kartu: kategori ---------- */
const CATMODES=[['stack','Bar'],['donut','Donut'],['tree','Treemap']];
function catSummary(d,prevTot,curTot=d.total){
 const t=d.list[0];if(!t)return'';
 let s=`Pengeluaran terbesar di <b style="color:${t.color}">${esc(t.name)}</b>: ${rp(t.v)} (${Math.round(t.v/d.total*100)}% dari ${rp(d.total)}).`;
 if(prevTot>0){const c=Math.round((curTot-prevTot)/prevTot*100);s+=` Total ${c>=0?'naik':'turun'} ${Math.abs(c)}% dibanding ${Period.cmpLabel()}.`}
 return s;
}
function legendHtml(d,prev,cur=d){
 return`<div class="legend">${d.list.map((x,i)=>{
  let dl='';if(prev&&x.id!='_rest')dl=delta(cur.all.find(a=>a.id==x.id)?.v||0,prev.all.find(a=>a.id==x.id)?.v||0,false);
  return`<button type="button" class="lgi ${GR.hl==i?'on':''} ${GR.hl>=0&&GR.hl!=i?'dim':''}" data-act="cathl" data-i="${i}" aria-pressed="${GR.hl==i}"><i style="background:${x.color}"></i><span class="ln"><small>${esc(x.name)}</small><b>${rp(x.v)}</b></span><span class="pill">${pctS(x.v/d.total*100)}${dl}</span></button>`}).join('')}</div>`;
}
function categoryCard(){
 const d=catData(Period.range());
 if(!d.total)return card('Pengeluaran per kategori','<div class="empty">Belum ada pengeluaran pada periode ini</div>');
 const cr=Period.cmpRange(),prev=cr?catData(cr):null,cur=cr?catData(Period.curRange()):d;
 return card('Pengeluaran per kategori',`<p class="sum">${catSummary(d,prev?.total,cur.total)}</p>
 <div class="seg scroll" role="tablist" aria-label="Jenis tampilan kategori">${CATMODES.map(([k,v])=>`<button type="button" role="tab" data-act="catmode" data-v="${k}" class="${GR.cat==k?'on':''}" aria-selected="${GR.cat==k}">${v}</button>`).join('')}</div>
 <div id="catviz" class="catviz"></div>${legendHtml(d,prev,cur)}`,'','');
}
function squarify(items,x,y,w,h){
 const tot=items.reduce((s,i)=>s+i.v,0),out=[];let rest=items.map(i=>({...i,a:i.v/tot*w*h}));
 const worst=(row,side)=>{const s=row.reduce((a,i)=>a+i.a,0),mx=Math.max(...row.map(i=>i.a)),mn=Math.min(...row.map(i=>i.a));return Math.max(side*side*mx/(s*s),s*s/(side*side*mn))};
 while(rest.length){
  const side=Math.min(w,h);let row=[rest[0]],wr=worst(row,side);
  for(let k=1;k<rest.length;k++){const t=[...row,rest[k]],wn=worst(t,side);if(wn<=wr){row=t;wr=wn}else break}
  const sm=row.reduce((s,i)=>s+i.a,0);
  if(w>=h){const cw=sm/h;let yy=y;row.forEach(i=>{const hh=i.a/cw;out.push({...i,x,y:yy,w:cw,h:hh});yy+=hh});x+=cw;w-=cw}
  else{const rh=sm/w;let xx=x;row.forEach(i=>{const ww=i.a/rh;out.push({...i,x:xx,y,w:ww,h:rh});xx+=ww});y+=rh;h-=rh}
  rest=rest.slice(row.length);
 }
 return out;
}
function drawCat(){
 const box=$('#catviz');if(!box)return;const d=catData(Period.range());if(!d.total)return;
 const W=Math.max(240,box.clientWidth),dim=i=>GR.hl>=0&&GR.hl!=i;
 if(GR.cat=='stack'){
  box.innerHTML=`<div class="sbar" role="img" aria-label="Komposisi pengeluaran per kategori">${d.list.map((x,i)=>`<button type="button" class="${dim(i)?'dim':''}" data-act="cathl" data-i="${i}" style="flex:${x.v};background:${x.color}" aria-label="${esc(x.name)} ${pctS(x.v/d.total*100)}"></button>`).join('')}</div>`;
 }else if(GR.cat=='donut'){
  const R=70,C=2*Math.PI*R,gap=d.list.length>1?2.5:0;let off=0;
  const segs=d.list.map((x,i)=>{const len=x.v/d.total*C,dash=Math.max(0,len-gap),s=`<circle cx="95" cy="95" r="${R}" fill="none" stroke="${x.color}" stroke-width="26" stroke-dasharray="${dash} ${C-dash}" stroke-dashoffset="${-off}" transform="rotate(-90 95 95)" class="${dim(i)?'dim':''}" data-act="cathl" data-i="${i}" style="cursor:pointer"/>`;off+=len;return s}).join('');
  const hl=GR.hl>=0?d.list[GR.hl]:null;
  box.innerHTML=`<svg class="donut" viewBox="0 0 190 190" role="img" aria-label="Donut pengeluaran per kategori">${segs}<text x="95" y="88" text-anchor="middle" font-size="12" fill="var(--m)">${hl?esc(hl.name):'Total'}</text><text x="95" y="110" text-anchor="middle" font-size="17" font-weight="600" fill="var(--t)">${rpShort(hl?hl.v:d.total)}</text></svg>`;
 }else{
  const H=210,rects=squarify(d.list.map((x,i)=>({...x,i})),0,0,W,H);
  box.innerHTML=`<div class="tree" style="height:${H}px">${rects.map(x=>`<button type="button" class="tm ${dim(x.i)?'dim':''}" data-act="cathl" data-i="${x.i}" style="left:${x.x}px;top:${x.y}px;width:${x.w}px;height:${x.h}px;--c:${x.color}" aria-label="${esc(x.name)} ${pctS(x.v/d.total*100)}">${x.w>70&&x.h>46?`<span><small>${esc(x.name)}</small><b>${Math.round(x.v/d.total*100)}%</b></span>`:''}</button>`).join('')}</div>`;
 }
}
function refreshCat(){const h=$('#catcard');if(!h)return;h.innerHTML=categoryCard();drawCat()}
ACTS.catmode=b=>{GR.cat=b.dataset.v;GR.hl=-1;grSave('mizan-catmode',GR.cat);refreshCat()};
ACTS.cathl=b=>{
 const d=catData(Period.range()),i=+b.dataset.i,x=d.list[i];if(!x)return;
 if(GR.hl==i){ // ketuk lagi -> lihat transaksinya
  if(x.id=='_rest'){toast('Ini gabungan kategori kecil. Ketuk kategori di tab Transaksi untuk melihatnya.');return}
  txCat=x.id;filter='expense';GR.hl=-1;view='tx';render();scrollTo(0,0);return}
 GR.hl=i;refreshCat();
};
ACTS.txcatclear=()=>{txCat='';render()};

/* ---------- kartu: per bulan (rentang >= 2 bulan) ---------- */
function monthsCard(){
 if(Period.spanMonths()<2||!catData(Period.range()).total)return'';
 return card('Pengeluaran per bulan',`<div id="mbox" class="mbox"></div><div class="lg" id="mlg"></div><div class="tip" id="mtip">Ketuk kolom untuk melihat rincian</div>`,'','');
}
function drawMonths(){
 const box=$('#mbox');if(!box)return;
 const r=Period.range(),d=catData(r),top=d.list.filter(x=>x.id!='_rest').slice(0,5),W=Math.max(260,box.clientWidth);
 const months=[];let m=r.from.slice(0,7);while(m<=r.to.slice(0,7)){months.push(m);m=Period.shiftMonth(m,1)}
 const data=months.map(k=>{const mr=Period.monthRange(k),o={k,tot:0,seg:top.map(()=>0),other:0};
  flowTx({from:mr.from<r.from?r.from:mr.from,to:mr.to>r.to?r.to:mr.to}).forEach(t=>{if(t.type!='expense')return;o.tot+=t.amt;const j=top.findIndex(x=>x.id==t.cat);if(j>=0)o.seg[j]+=t.amt;else o.other+=t.amt});return o});
 const n=data.length,L=6,R=6,T=22,B=170,slot=(W-L-R)/n,bw=Math.min(54,slot*.62),hi=Math.max(1,...data.map(x=>x.tot)),Y=v=>B-v/hi*(B-T),fz=11*FS();
 let h=`<line x1="0" x2="${W}" y1="${B}" y2="${B}" stroke="var(--p)"/>`;
 data.forEach((x,i)=>{
  let y=B;const cx=L+(i+.5)*slot;
  const parts=[...x.seg.map((v,j)=>[v,top[j].color]),[x.other,'#9aa3b2']];
  parts.forEach(([v,c])=>{if(!v)return;const hh=B-Y(v);y-=hh;h+=`<rect x="${cx-bw/2}" y="${y}" width="${bw}" height="${Math.max(1,hh-1)}" rx="3" fill="${c}"/>`});
  h+=`<rect x="${cx-slot/2}" y="${T-14}" width="${slot}" height="${B-T+14}" fill="transparent" data-act="mcol" data-i="${i}" style="cursor:pointer"/>`;
  h+=`<text x="${cx}" y="${Y(x.tot)-5}" font-size="${fz}" fill="var(--m)" text-anchor="middle">${rpShort(x.tot)}</text><text x="${cx}" y="188" font-size="${fz}" fill="var(--m)" text-anchor="middle">${BULAN[+x.k.slice(5)-1].slice(0,3)}</text>`;
 });
 box.innerHTML=`<svg class="chart mchart" viewBox="0 0 ${W} 196" width="${W}" height="196" role="img" aria-label="Pengeluaran per bulan per kategori">${h}</svg>`;
 $('#mlg').innerHTML=top.map(x=>LEG(x.color,esc(x.name))).join('')+LEG('#9aa3b2','Lainnya');
 box._data={data,top};
}
ACTS.mcol=b=>{const box=$('#mbox'),{data,top}=box._data,x=data[+b.dataset.i];
 let big=-1,bv=0;x.seg.forEach((v,j)=>{if(v>bv){bv=v;big=j}});if(x.other>bv){big=-2;bv=x.other}
 $('#mtip').textContent=`${monthLabel(x.k)}: ${rp(x.tot)}${bv?` · terbesar ${big>=0?top[big].name:'Lainnya'} ${rp(bv)}`:''}`};

/* ---------- pintu masuk ---------- */
function chart(){drawCF();drawCat();drawMonths()}
