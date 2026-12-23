const test=require('node:test'),eq=require('node:assert').deepStrictEqual;
const J=require('../www/jadwal.js');
const ex=(date,cat,amt,o={})=>({id:'x',type:'expense',date,cat,amt,...o});

test('tanggal 31 jatuh di hari terakhir bulan pendek lalu kembali ke 31',()=>{
 eq(J.addMonths('2027-01-31',1),'2027-02-28');eq(J.addMonths('2027-01-31',2),'2027-03-31');eq(J.addMonths('2028-02-29',12),'2029-02-28');
 eq(J.recDates({every:'month',day:31},'2027-01-31','2027-04-30'),['2027-02-28','2027-03-31','2027-04-30'])});
test('jadwal harian dan mingguan',()=>{
 eq(J.recDates({every:'day'},'2026-12-29','2027-01-01'),['2026-12-30','2026-12-31','2027-01-01']);
 eq(J.recDates({every:'week',dow:1},'2026-12-21','2027-01-04'),['2026-12-28','2027-01-04']);
 eq(J.recNext({every:'month',day:5},'2026-12-23'),'2027-01-05')});
test('berulang otomatis: jadwal terlewat dikejar, tidak ganda, yang dihapus tidak kembali',()=>{
 const r={id:'r',auto:true,every:'month',day:5,last:'2026-09-30'};
 eq(J.recDue(r,[],'2026-12-23'),{dates:['2026-10-05','2026-11-05','2026-12-05'],last:'2026-12-23'});
 eq(J.recDue(r,[{rid:'r',date:'2026-11-02'}],'2026-12-23').dates,['2026-10-05','2026-12-05']);           // November sudah dicatat manual
 eq(J.recDue(r,[{rid:'r',date:'2026-12-01',occ:'2026-11-05'}],'2026-12-23').dates,['2026-10-05','2026-12-05']); // tanggal diubah user
 eq(J.recDue({...r,last:'2026-12-23'},[],'2026-12-23').dates,[]);
 eq(J.recDue({...r,auto:undefined},[],'2026-12-23').dates,[])});
test('tagihan: tunggakan, bayar, tandai lunas',()=>{
 const b={id:'b',every:'month',due:'2026-10-10'};
 let s=J.billState(b,[],'2026-12-23');eq(s.next,'2026-10-10');eq(s.late,['2026-10-10','2026-11-10','2026-12-10']);
 s=J.billState({...b,skip:['2026-10-10']},[{bid:'b',due:'2026-11-10'}],'2026-12-23');eq(s.next,'2026-12-10');eq(s.late.length,1);
 s=J.billState(b,['2026-10-10','2026-11-10','2026-12-10'].map(due=>({bid:'b',due})),'2026-12-23');eq(s.next,'2027-01-10');eq(s.late,[]);
 eq(J.billState({id:'o',every:'once',due:'2026-12-01'},[{bid:'o',due:'2026-12-01'}],'2026-12-23').closed,true)});
test('cicilan: hitungan, pelunasan, dan ganti jadwal',()=>{
 const b={id:'b',every:'month',due:'2026-12-10',n:12,paid0:3};
 let s=J.billState(b,[],'2026-12-23');eq([s.done,s.left,s.no],[3,9,4]);
 const tx=[{bid:'b',due:'2026-12-10'}];s=J.billState(b,tx,'2026-12-23');eq([s.done,s.left,s.no,s.next],[4,8,5,'2027-01-10']);
 const m=J.billReschedule(b,tx,'2026-12-23','2027-01-25','month',4);s=J.billState(m,tx,'2026-12-23');eq([s.done,s.left,s.next],[4,8,'2027-01-25']);
 const all=[];for(let k=0;k<9;k++)all.push({bid:'b',due:J.billDate(b,k)});s=J.billState(b,all,'2026-12-23');eq([s.closed,s.left,s.done],[true,0,12])});
test('tag dirapikan',()=>eq(J.splitTags(' #Kopi, kantor ;kopi,, Liburan  Bali'),['kopi','kantor','liburan bali']));

const base={cats:['a','b','c'],budget:()=>null};
const old=ex('2026-10-01','c',1);
test('perbandingan memakai jumlah hari yang sama',()=>{
 const w=t=>{const x=J.windows([old,ex('2027-01-01','a',1)],t);return[x.cur,x.prev,x.days]};
 eq(w('2026-12-23'),[{from:'2026-12-01',to:'2026-12-23'},{from:'2026-11-01',to:'2026-11-23'},23]);
 eq(w('2027-03-31'),[{from:'2027-03-01',to:'2027-03-28'},{from:'2027-02-01',to:'2027-02-28'},28]);   // Februari pendek
 // pengeluaran sesudah tanggal yang sama di bulan lalu tidak ikut
 const r=J.analyze({...base,today:'2026-12-10',tx:[old,ex('2026-11-05','a',100000),ex('2026-11-28','a',900000),ex('2026-12-05','a',125000)]});
 eq(r.items.map(x=>[x.kind,x.cat,x.pct,x.prev]),[['rise','a',25,100000]])});
test('mulai mencatat di tengah bulan lalu: kedua sisi dipotong sama, atau tidak dibandingkan',()=>{
 const w=J.windows([ex('2026-11-15','a',1)],'2026-12-23');eq([w.ok,w.cur.from,w.prev.from,w.days],[true,'2026-12-15','2026-11-15',9]);
 eq(J.windows([ex('2026-11-20','a',1)],'2026-12-23').ok,false);eq(J.windows([ex('2026-12-02','a',1)],'2026-12-23').ok,false);
 eq(J.windows([old],'2026-12-05').why,'awal');eq(J.windows([],'2026-12-23').ok,false)});
test('ambang kenaikan, kategori terbesar, dan anggaran',()=>{
 const tx=[old,ex('2026-11-03','a',500000),ex('2026-11-04','b',300000),ex('2026-11-04','c',10000),
  ex('2026-12-03','a',400000),ex('2026-12-04','b',600000),ex('2026-12-04','c',30000),{type:'transfer',date:'2026-12-04',amt:9e6},{type:'income',date:'2026-12-04',amt:9e6}];
 const r=J.analyze({...base,tx,today:'2026-12-23',budget:c=>({b:500000,a:450000,_all:5000000})[c]});
 eq(r.items.map(x=>[x.kind,x.cat,x.lv]),[['budget','b',3],['budget','a',1],['rise','b',3],['top','b',1]]);   // c naik 200% tapi hanya Rp20.000
 eq(r.items[0].over,100000);eq(r.total,1030000);
 eq(J.analyze({...base,tx,today:'2026-12-23',pct:150}).items.map(x=>x.kind),['top'])});
