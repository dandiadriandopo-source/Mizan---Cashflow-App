// Mizan - hitungan jadwal, tagihan, tag, dan analisis pengeluaran. Murni fungsi (tanpa DOM, tanpa jaringan), diuji di Node: npm test.
(function(root){
const pad=n=>String(n).padStart(2,'0');
const isDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return false;const[y,m,d]=s.split('-').map(Number),x=new Date(y,m-1,d);return x.getFullYear()==y&&x.getMonth()==m-1&&x.getDate()==d};
const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const diff=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
const daysIn=(y,m)=>new Date(y,m,0).getDate();                       // m: 1..12
// Tanggal ke-n bulan setelahnya; tanggal 31 jatuh di hari terakhir untuk bulan yang lebih pendek.
function addMonths(s,n){const[y,m,d]=s.split('-').map(Number),x=new Date(y,m-1+n,1),Y=x.getFullYear(),M=x.getMonth()+1;return`${Y}-${pad(M)}-${pad(Math.min(d,daysIn(Y,M)))}`}

/* ---------- transaksi berulang ---------- */
// r: {every:'day'|'week'|'month', dow?:0-6 (Minggu=0), day?:1-31, last?:'YYYY-MM-DD'}
const monday=s=>addDays(s,-((parse(s).getDay()+6)%7));
const period=(r,s)=>r.every=='day'?s:r.every=='week'?monday(s):s.slice(0,7);
// Tanggal jadwal setelah `after` sampai `until` (inklusif), paling banyak `max`.
function recDates(r,after,until,max=1000){
 const out=[];
 if(r.every=='month'){
  let m=after.slice(0,7)+'-01';
  while(m<=until&&out.length<max){const[y,k]=m.split('-').map(Number),d=`${y}-${pad(k)}-${pad(Math.min(r.day||1,daysIn(y,k)))}`;if(d>after&&d<=until)out.push(d);m=addMonths(m,1)}
  return out}
 let d=addDays(after,1);
 if(r.every=='week')d=addDays(d,((r.dow??1)-parse(d).getDay()+7)%7);
 while(d<=until&&out.length<max){out.push(d);d=addDays(d,r.every=='week'?7:1)}
 return out}
const recNext=(r,after)=>recDates(r,after,addDays(after,62),1)[0];
// Sudah ada catatan untuk periode (hari/minggu/bulan) tempat tanggal d berada?
const recHas=(r,tx,d)=>tx.some(t=>t.rid==r.id&&period(r,t.occ||t.date)==period(r,d));
// Transaksi yang harus dibuat sekarang. `last` = batas jadwal yang sudah diproses, jadi catatan yang dihapus user tidak muncul lagi.
function recDue(r,tx,today){
 if(!r.auto||!isDate(r.last)||r.last>=today)return{dates:[],last:r.last};
 const all=recDates(r,r.last,today),done=new Set(tx.filter(t=>t.rid==r.id).map(t=>period(r,t.occ||t.date)));
 return{dates:all.filter(d=>!done.has(period(r,d))),last:all.length>=1000?all[all.length-1]:today}}

/* ---------- tagihan & cicilan ---------- */
// b: {id, every:'once'|'week'|'month'|'year', due, n? (total cicilan), paid0? (sudah dibayar sebelum jadwal ini), skip?:[tanggal]}
const billDate=(b,k)=>b.every=='once'?(k?null:b.due):b.every=='week'?addDays(b.due,7*k):addMonths(b.due,b.every=='year'?12*k:k);
const billCount=b=>b.every=='once'?1:b.n?Math.max(0,b.n-(b.paid0||0)):Infinity;
// Pembayaran sebagian (t.part) dijumlahkan per jatuh tempo; lunas setelah jumlahnya mencapai nominal tagihan.
const billParts=(b,tx)=>{const m={};for(const t of tx)if(t.bid==b.id&&t.due&&t.part)m[t.due]=(m[t.due]||0)+t.amt;return m};
const billPaidSet=(b,tx)=>{const s=new Set(b.skip||[]),p=billParts(b,tx);for(const t of tx)if(t.bid==b.id&&t.due&&!t.part)s.add(t.due);for(const d in p)if(p[d]>=b.amt)s.add(d);return s};
// Status satu tagihan: jatuh tempo terdekat yang belum dibayar, tunggakan, dan kemajuan cicilan.
function billState(b,tx,today,ahead=today){
 const parts=billParts(b,tx),paid=billPaidSet(b,tx),n=billCount(b),late=[],open=[];let next=null,k=0,hit=0;
 for(;k<n&&k<5000;k++){const d=billDate(b,k);if(!d)break;
  if(paid.has(d)){hit++;continue}
  if(!next)next={date:d,k};
  if(d<today)late.push(d);
  if(d<=ahead)open.push(d);
  if(d>today&&d>ahead&&!(b.n&&hit<paid.size))break}
 const total=b.every=='once'?1:b.n||null,done=(b.paid0||0)+hit;
 for(const d in parts)if(paid.has(d))delete parts[d];   // tinggal cicilan yang baru dibayar sebagian
 return{parts,rest:next?b.amt-(parts[next.date]||0):0,partSum:Object.values(parts).reduce((s,v)=>s+v,0),next:next&&next.date,no:next&&(b.paid0||0)+next.k+1,late,open,total,done,left:total===null?null:Math.max(0,total-done),closed:!next}}
// Ubah jadwal tanpa kehilangan hitungan cicilan yang sudah dibayar.
function billReschedule(b,tx,today,next,every,paidTotal){
 const o={...b,due:next,every};delete o.skip;delete o.paid0;
 const paid=billPaidSet(o,tx);let k=0;for(let i=0;i<5000;i++){const d=billDate(o,i);if(!d||(o.n&&i>=o.n))break;if(paid.has(d))k++;else if(d>today)break}
 if(o.n)o.paid0=Math.max(0,paidTotal-k);
 return o}

/* ---------- tag ---------- */
const TAG_MAX=10;
function splitTags(s){const out=[];for(const x of String(s||'').split(/[,\n;#]+/)){const t=x.toLowerCase().replace(/\s+/g,' ').trim().slice(0,24).trim();if(t&&!out.includes(t))out.push(t)}return out.slice(0,TAG_MAX)}

/* ---------- Smart Spending Alert ---------- */
const MIN_DAYS=7, MIN_RISE=25000;
const spendBy=(tx,from,to)=>{const m={};for(const t of tx)if(t.type=='expense'&&t.date>=from&&t.date<=to){const k=t.cat||'?';m[k]=(m[k]||0)+t.amt}return m};
// Bulan berjalan vs tanggal yang sama di bulan lalu, selalu jumlah hari yang sama.
// Bulan pendek: keduanya dipotong. Pencatatan baru dimulai di tengah bulan lalu: keduanya mulai dari tanggal itu.
function windows(tx,today){
 const m=today.slice(0,7),pm=addMonths(m+'-01',-1).slice(0,7),[py,pk]=pm.split('-').map(Number);
 const to=Math.min(+today.slice(8),daysIn(py,pk));let first='';
 for(const t of tx)if(!first||t.date<first)first=t.date;
 if(!first||first>`${pm}-${pad(to)}`)return{ok:false,why:'data'};
 const from=first>pm+'-01'?+first.slice(8):1,days=to-from+1;
 const w={days,cur:{from:`${m}-${pad(from)}`,to:`${m}-${pad(to)}`},prev:{from:`${pm}-${pad(from)}`,to:`${pm}-${pad(to)}`}};
 return days<MIN_DAYS?{ok:false,why:first>pm+'-01'&&to>=MIN_DAYS?'data':'awal',...w}:{ok:true,...w}}
const topOf=m=>{const l=Object.entries(m).sort((a,b)=>b[1]-a[1]);return l.length&&(l.length<2||l[0][1]>l[1][1])?{cat:l[0][0],amt:l[0][1]}:null};
// budget(cat) -> batas bulan ini atau null. Hasil: daftar {kind,cat,lv,...} urut dari yang paling penting.
function analyze({tx,today,cats,budget,pct=15}){
 const m=today.slice(0,7),month=spendBy(tx,m+'-01',today),total=Object.values(month).reduce((s,v)=>s+v,0),w=windows(tx,today),items=[];
 for(const cat of['_all',...cats]){const b=budget(cat);if(!b)continue;const sp=cat=='_all'?total:month[cat]||0;
  if(sp>=b)items.push({kind:'budget',cat,lv:3,amt:sp,budget:b,over:sp-b});
  else if(sp>=b*.8)items.push({kind:'budget',cat,lv:1,amt:sp,budget:b,over:sp-b})}
 let top=topOf(month);if(top)top={...top,share:top.amt/total};
 if(w.ok){
  const cur=spendBy(tx,w.cur.from,w.cur.to),prev=spendBy(tx,w.prev.from,w.prev.to);
  for(const cat of cats){const a=cur[cat]||0,p=prev[cat]||0;if(!p)continue;const up=(a-p)/p*100;
   if(up>=pct&&a-p>=MIN_RISE)items.push({kind:'rise',cat,lv:up>=100?3:up>=50?2:1,amt:a,prev:p,pct:Math.round(up)})}
  const t1=topOf(cur),t0=topOf(prev);
  if(t1&&t0&&t1.cat!=t0.cat&&cats.includes(t1.cat))items.push({kind:'top',cat:t1.cat,lv:1,amt:t1.amt,was:t0.cat})}
 const ord={budget:0,rise:1,top:2};
 items.sort((a,b)=>(b.kind=='budget'&&b.lv==3)-(a.kind=='budget'&&a.lv==3)||ord[a.kind]-ord[b.kind]||b.lv-a.lv||(b.pct||0)-(a.pct||0));
 items.forEach(x=>{x.key=`${m}:${x.kind}:${x.cat}`});
 return{items,top,total,win:w}}

const api={isDate,addDays,addMonths,diff,period,recDates,recNext,recHas,recDue,billDate,billCount,billState,billReschedule,splitTags,windows,analyze,MIN_DAYS,MIN_RISE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Jadwal=api;
})(typeof window!=='undefined'?window:globalThis);
