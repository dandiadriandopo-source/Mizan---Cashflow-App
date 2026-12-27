// Mizan - Grafik & visualisasi. Semua SVG/HTML buatan sendiri (tanpa library), mengikuti rentang di halaman Statistik.
const GR={cat:(()=>{try{return localStorage.getItem('mizan-catmode')||'stack'}catch{return'stack'}})(),hl:-1};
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
function catData(r){
 const m={};flowTx(r).forEach(t=>{if(t.type=='expense'){const k=t.cat||'?';m[k]=(m[k]||0)+t.amt}});
 const all=Object.entries(m).map(([id,v])=>({id,v,name:catOf(id).name,color:catOf(id).color})).sort((a,b)=>b.v-a.v);
 const total=all.reduce((s,x)=>s+x.v,0),keep=[];let rest=0,restN=0;
 all.forEach((x,i)=>{if(i<7&&x.v/total>=.03)keep.push(x);else{rest+=x.v;restN++}});
 if(restN==1)keep.push(all.find(x=>!keep.includes(x)));else if(restN)keep.push({id:'_rest',v:rest,name:`Lainnya (${restN})`,color:'#9aa3b2'});
 return{all,list:keep,total};
}
const delta=(cur,prev,upGood)=>{if(!(prev>0))return'';const c=(cur-prev)/prev*100;if(!isFinite(c))return'';if(!Math.round(c))return'<em class="dl">Tetap</em>';const good=upGood?c>=0:c<=0;return`<em class="dl ${good?'g':'b'}">${c>=0?'▲':'▼'}${Math.abs(Math.round(c))}%</em>`};

/* ---------- kartu: kategori ---------- */
const CATMODES=[['stack','Bar'],['donut','Donut'],['tree','Treemap']];
function catSummary(d,prevTot,curTot=d.total,lbl=''){
 const t=d.list[0];if(!t)return'';
 let s=`Pengeluaran terbesar di <b style="color:${t.color}">${esc(t.name)}</b>: ${rp(t.v)} (${Math.round(t.v/d.total*100)}% dari ${rp(d.total)}).`;
 if(prevTot>0){const c=Math.round((curTot-prevTot)/prevTot*100);s+=` Total ${c>=0?'naik':'turun'} ${Math.abs(c)}% dibanding ${lbl}.`}
 return s;
}
function legendHtml(d,prev,cur=d){
 return`<div class="legend">${d.list.map((x,i)=>{
  let dl='';if(prev&&x.id!='_rest')dl=delta(cur.all.find(a=>a.id==x.id)?.v||0,prev.all.find(a=>a.id==x.id)?.v||0,false);
  return`<button type="button" class="lgi ${GR.hl==i?'on':''} ${GR.hl>=0&&GR.hl!=i?'dim':''}" data-act="cathl" data-i="${i}" aria-pressed="${GR.hl==i}"><i style="background:${x.color}"></i><span class="ln"><small>${esc(x.name)}</small><b>${rp(x.v)}</b></span><span class="pill">${pctS(x.v/d.total*100)}${dl}</span></button>`}).join('')}</div>`;
}
function categoryCard(){
 const d=catData(statRange());
 if(!d.total)return card('Pengeluaran per kategori','<div class="empty">Belum ada pengeluaran pada rentang ini</div>','','wide');
 const x=statPrev(),prev=catData(x.prev),cur=catData(x.cur);
 return card('Pengeluaran per kategori',`<p class="sum">${catSummary(d,prev.total,cur.total,Period.rangeLabel(x.prev.from,x.prev.to))}</p>
 <div class="seg scroll" role="tablist" aria-label="Jenis tampilan kategori">${CATMODES.map(([k,v])=>`<button type="button" role="tab" data-act="catmode" data-v="${k}" class="${GR.cat==k?'on':''}" aria-selected="${GR.cat==k}">${v}</button>`).join('')}</div>
 <div id="catviz" class="catviz"></div>${legendHtml(d,prev,cur)}`,'','wide');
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
 const box=$('#catviz');if(!box)return;const d=catData(statRange());if(!d.total)return;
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
 const d=catData(statRange()),i=+b.dataset.i,x=d.list[i];if(!x)return;
 if(GR.hl==i){ // ketuk lagi -> lihat transaksinya
  if(x.id=='_rest'){toast('Ini gabungan kategori kecil. Ketuk kategori di tab Transaksi untuk melihatnya.');return}
  const r=statRange();if(r.from.slice(8)=='01'&&r.to==Period.monthRange(r.from.slice(0,7)).to){Period.P.kind='month';month=r.from.slice(0,7)}else Period.custom(r.from,r.to);
  txCat=x.id;filter='expense';GR.hl=-1;view='tx';render();scrollTo(0,0);return}
 GR.hl=i;refreshCat();
};
ACTS.txcatclear=()=>{txCat='';render()};

