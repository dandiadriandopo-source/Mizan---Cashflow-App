// Saldo, periode pembanding, gajian, peringatan anggaran, backup, dan aplikasi toko di pembaca notifikasi.
const test=require('node:test'),eq=require('node:assert').deepStrictEqual,app=require('./_app.js');
const T=(id,type,amt,date,x={})=>({id,type,amt,date,note:'',...(type=='expense'?{cat:'c0'}:{}),...x});
const W=init=>[{id:'w1',name:'Bank',color:'#2563eb',init}];
const D='2026-12-23',on=(now,o)=>({now,...o});

test('dompet pertama: saldo yang diisi = saldo sekarang, catatan lama tidak ditambahkan lagi',()=>{
 const tx=[T('a','income',7500000,'2026-12-01'),T('b','expense',2500000,'2026-12-05'),T('c','expense',900000,'2027-01-02')];
 let a=app({tx},'',on(D));a.run('(openWal(null,"Bank"),1)');a.type('walbal','3000000');a.run('(FORMS.walform(),1)');
 eq(a.run('[totalBalance(),db.tx.length,upcoming()]'),[3000000,3,-900000]);
 a.run('(openWal(null,"Cash"),1)');a.type('walbal','200000');a.run('(FORMS.walform(),1)');eq(a.run('wallets().map(w=>balance(w.id))'),[3000000,200000]);
 // dicatat sebagai transaksi: hanya selisihnya
 a=app({tx},'',on(D));a.run('(openWal(null,"Bank"),1)');a.type('walbal','3000000');a.run('(walMode="tx",FORMS.walform(),1)');eq(a.run('[totalBalance(),db.tx.at(-1).type,db.tx.at(-1).amt]'),[3000000,'expense',2000000])});
test('transaksi bertanggal depan baru memengaruhi saldo saat tanggalnya tiba',()=>{
 const db={wallets:W(1000),tx:[T('a','expense',300,'2026-12-24')]};eq(app(db,'',on(D)).run('totalBalance()'),1000);eq(app(db,'',on('2026-12-24')).run('totalBalance()'),700)});
test('terbaru dulu di hari yang sama; mengubah catatan tidak mengubah urutan',()=>{
 const a=app({tx:['a','b','c'].map(i=>T(i,'expense',1000,D))},'',on(D));eq(a.run('Period.txs().map(t=>t.id)'),['c','b','a']);
 a.run('(open_(db.tx[0]),FORMS.form(),1)');eq(a.run('Period.txs().map(t=>t.id)'),['c','b','a'])});
test('daftar panjang bisa dimuat lagi',()=>{
 const a=app({tx:Array.from({length:130},(_,i)=>T('t'+i,'expense',1000,D))},'',on(D)),n=()=>a.run('txRes().split("class=\\"row txr\\"").length-1');
 eq(n(),100);eq(a.run('txRes().includes("30 belum tampil")'),true);a.run('(ACTS.txmore(),1)');eq(n(),130)});
test('pembanding: bulan berjalan sampai tanggal yang sama, bulan lampau penuh, tahun kabisat tidak bergeser',()=>{
 const cmp=(now,mode,s='')=>app({tx:[]},'',on(now,{ls:{'mizan-cmp':mode}})).run(`(${s||'1'},Period.cmpRange())`);
 eq(cmp('2026-12-05','prev'),{from:'2026-11-01',to:'2026-11-05'});
 eq(cmp('2026-03-30','prev'),{from:'2026-02-01',to:'2026-02-28'});
 eq(cmp('2026-12-05','prev','Period.shift(-1)'),{from:'2026-10-01',to:'2026-10-31'});
 eq(cmp('2029-01-10','yoy','Period.shift(-1)'),{from:'2027-12-01',to:'2027-12-31'});
 eq(cmp('2029-01-31','yoy'),{from:'2028-01-01',to:'2028-01-31'});
 eq(cmp('2026-12-05','yoy','Period.preset("ytd")'),{from:'2025-01-01',to:'2025-12-05'});
 eq(app({tx:[]},'',on('2026-12-05',{ls:{'mizan-cmp':'prev'}})).run('Period.cmpRange(true)'),{from:'2026-11-01',to:'2026-11-30'})});
test('gajian: gaji yang maju, mundur, atau belum masuk',()=>{
 const pay=(now,tx)=>app({payday:25,tx},'',on(now)).run('(s=>[s.start,s.dates[0],s.dates.length,s.left])(paydayState(true))');
 const nov=T('n','income',7500000,'2026-11-25'),dec=T('d','income',7500000,'2026-12-23'),e=T('e','expense',300000,'2026-12-24');
 eq(pay('2026-12-26',[nov,dec,e]),['2026-12-23','2027-01-25',3,7200000]);   // maju, jadwal sudah lewat
 eq(pay('2026-12-24',[nov,dec,e]),['2026-12-23','2027-01-25',3,7200000]);   // maju, jadwal belum lewat
 eq(pay('2026-12-24',[nov,T('f','income',200000,'2026-12-22'),e]),['2026-11-25','2026-12-25',3,7400000]); // uang kecil bukan gaji
 eq(pay('2026-12-29',[nov,{...dec,date:'2026-12-28'},{...e,date:'2026-12-28'}]),['2026-12-28','2027-01-25',3,7200000]); // mundur
 eq(pay('2026-12-26',[nov]),['2026-12-25','2027-01-25',3,0])});
test('anggaran vs saldo: memakai sisa yang belum terpakai, diam kalau dompet belum diisi',()=>{
 const gap=(init,o={})=>app({wallets:W(init),tx:[T('e','expense',600000,'2026-12-10')],budgets:[{cat:'c0',from:'2026-12',amt:1000000}],...o},'',on(D)).run('budgetGap()');
 eq(gap(900000),{plan:400000,have:300000,gap:100000});eq(gap(1000000),null);eq(gap(0),null);eq(gap(900000,{wallets:[]}),null);
 eq(gap(900000,{budgets:[{cat:'c0',from:'2026-12',amt:1000000},{cat:'_all',from:'2026-12',amt:800000}]}),null)}); // batas total yang berlaku
test('backup: data kosong tidak ditulis otomatis; setelah Lupa PIN memakai seri file baru',async()=>{
 const out=[],cap={isNativePlatform:()=>true,nativePromise:async(p,m,x)=>{if(m=='writeBackup')out.push([x.name,JSON.parse(x.data).tx.length]);return{}}};
 const a=app({tx:[T('a','expense',1000,D)]},'',on(D,{files:['keamanan'],cap,ls:{'mizan-backup':'{"uri":"u","auto":true}'}}));
 const run=async m=>{a.run(`(Backup.run(${m}),1)`);await new Promise(r=>setTimeout(r,5))};
 await run(false);eq(out,[[`mizan-auto-${D}.json`,1]]);
 a.run('(prompt=()=>"HAPUS",syncReminders=()=>{},Inbox.wipe=()=>{},ACTS.lockforgot(),1)');eq(a.run('db.tx.length'),0);
 await run(false);eq(out.length,1);
 a.run('(db.tx.push({id:"z",type:"income",amt:5,date:today}),1)');await run(false);eq(out.length,2);eq(/^mizan-auto-2026-12-23-[a-z0-9]{1,12}\.json$/.test(out[1][0]),true)});
test('SeaBank, Kopi Jago, Watsons: jenis, kategori, dompet, dan tidak dobel dengan tambahan manual',()=>{
 const jago='com.jagocoffee.jago',wat='com.watsons.id.android',sea='id.co.bankbkemobile.digitalbank';
 const a=app({wallets:[...W(0),{id:'j',name:'Jago',color:'#2563eb',init:0},{id:'s',name:'SeaBank',color:'#2563eb',init:0}],tx:[]},'',on(D,{files:['speech-parse','privasi','notif-bank'],ls:{'mizan-notif':JSON.stringify({on:true,pkgs:['com.bca'],custom:[wat,'com.lain.app'],labels:{[wat]:'Watson'}})}}));
 const p=(pkg,title,text)=>a.run(`(({r,src})=>[src,r.type,r.amt,r.cat,r.wallet||null])(parseNotif(${JSON.stringify({pkg,title,text})}))`);
 eq(p(jago,'Pembayaran berhasil','Total Rp18.000'),['Kopi Jago','expense',18000,'c0',null]);
 eq(p(wat,'Pesanan kamu diterima','Total Rp120.000').slice(0,3),['Watsons','expense',120000]);
 eq(p(wat,'Refund','Pengembalian dana Rp50.000 berhasil').slice(0,3),['Watsons','income',50000]);
 eq(p(sea,'Transfer Masuk','Anda menerima Rp500.000 dari BUDI'),['SeaBank','income',500000,null,'s']);
 a.run('(window.Capacitor={isNativePlatform:()=>true,nativePromise:async()=>({})},1)');
 const html=a.run('Inbox.settingsHtml()');eq(html.split(wat).length-1,2);eq(html.includes(`checked data-act="napp" data-v="${wat}"`),true);eq(html.includes('com.lain.app'),true)});
const S=(a,b,save=true)=>[{id:'w1',name:'Bank',color:'#2563eb',init:a},{id:'w2',name:'Tabungan',color:'#14b8a6',init:b,save}];
test('dompet tabungan: transfer dan Nabung sama-sama dihitung menabung, total saldo tetap',()=>{
 const a=app({wallets:S(5000000,0),goals:[{from:'2026-12',amt:1000000}],tx:[T('a','transfer',400000,D,{w:'w1',w2:'w2'}),T('b','save',600000,D,{w:'w1',w2:'w2'}),T('c','withdraw',100000,D,{w:'w1',w2:'w2'})]},'',on(D));
 eq(a.run('[totalBalance(),spendable(),balance("w2"),savingsTotal(),netSaved(db.tx),agg({from:today,to:today}).b[0].sv]'),[5000000,4100000,900000,900000,900000,900000])});
test('tabungan tanpa dompet tetap seperti dulu, dan bisa dihubungkan tanpa mengubah saldo',()=>{
 const a=app({wallets:S(5000000,1500000,false),tx:[T('b','save',1500000,D,{w:'w1'})]},'',on(D));
 eq(a.run('[totalBalance(),savingsTotal()]'),[5000000,1500000]);
 a.run('(openWal(wal("w2")),$("#walsave").checked=true,FORMS.walform(),1)');eq(a.run('[balance("w1"),balance("w2"),savingsTotal(),db.tx[0].w2]'),[3500000,1500000,1500000,'w2'])});
const save=(a,type,amt,x={})=>{a.run(`(open_(null,"${type}"),$("#dlg").open=true,1)`);a.get('#amt').value=String(amt);for(const k in x)a.get('#'+k).value=x[k];a.run('(FORMS.form(),1)');return a.get('#err').textContent};
test('penarikan tidak bisa melebihi tabungan yang tercatat',()=>{
 let a=app({wallets:W(0),tx:[T('b','save',500000,D,{w:'w1'})]},'',on(D));eq(save(a,'withdraw',2000000).includes('hanya Rp500.000'),true);eq(a.run('db.tx.length'),1);
 save(a,'withdraw',500000);eq(a.run('[db.tx.length,savingsTotal()]'),[2,0]);
 a=app({wallets:S(0,300000),tx:[]},'',on(D));eq(save(a,'withdraw',400000,{wal:'w1'}).includes('di Tabungan hanya Rp300.000'),true)});
const loan={id:'b1',name:'Motor',kind:'loan',amt:900000,cat:'c0',every:'month',due:'2026-12-20',n:12,remind:3};
test('cicilan sebagian belum lunas sampai jumlahnya cukup; catatan lama tanpa tanda tetap lunas',()=>{
 const st=tx=>app({bills:[loan],tx},'',on(D)).run('(s=>[s.next,s.done,s.rest,s.partSum])(bState(db.bills[0]))'),p=(id,amt)=>T(id,'expense',amt,D,{bid:'b1',due:'2026-12-20',part:true});
 eq(st([p('x',100000)]),['2026-12-20',0,800000,100000]);eq(st([p('x',100000),p('y',800000)]),['2027-01-20',1,900000,0]);
 eq(st([T('z','expense',100000,D,{bid:'b1',due:'2026-12-20'})]),['2027-01-20',1,900000,0]);
 const a=app({bills:[loan],tx:[]},'',on(D));a.run('(ACTS.billpay({dataset:{id:"b1"}}),1)');a.get('#payamt').value='100000';a.run('(FORMS.payform(),1)');eq(a.run('[db.tx[0].part,bState(db.bills[0]).rest]'),[true,800000]);
 a.run('(ACTS.billpay({dataset:{id:"b1"}}),1)');eq(a.get('#payamt').value,'800.000');a.run('(FORMS.payform(),1)');eq(a.run('[bState(db.bills[0]).done,bState(db.bills[0]).next]'),[1,'2027-01-20'])});
test('batas harian: memberi peringatan, tagihan dan berulang bulanan tidak dihitung',()=>{
 const x=T('n','expense',150000,D),a=app({daylimit:100000,rec:[{id:'r',name:'Kos',type:'expense',amt:1,every:'month',cat:'c0'}],tx:[T('k','expense',1200000,D,{bid:'b'}),T('m','expense',300000,D,{rid:'r'}),x]},'',on(D));
 eq(a.run('limitSpent(today)'),150000);eq(a.run('dayWarn(db.tx[2])'),{level:2,text:'Batas harian terlewati Rp50.000'});eq(a.run('dayWarn(db.tx[0])'),null);
 eq(a.run('dayWarn(db.tx[2],{...db.tx[2],amt:140000})'),null)});   // sudah lewat sebelum diubah
test('peringatan dompet minus dan edit yang melewati anggaran',()=>{
 const a=app({wallets:[...W(5000000),{id:'c',name:'Cash',color:'#2563eb',init:100000}],budgets:[{cat:'c0',from:'2026-12',amt:1000000}],tx:[T('t','transfer',5000000,D,{w:'c',w2:'w1'}),T('e','expense',2000000,D,{w:'w1'})]},'',on(D));
 eq(a.run('walletWarn(db.tx[0]).text'),'Saldo Cash jadi -Rp4.900.000');eq(a.run('spendWarn(db.tx[1],{...db.tx[1],amt:50000}).text'),'Anggaran Makan terlewati Rp1.000.000');eq(a.run('spendWarn(db.tx[1],{...db.tx[1],amt:1500000})'),null)});
test('catatan ganda: tagihan, berulang, transfer sendiri, dan catatan yang sama',()=>{
 const two=[...W(0),{id:'g',name:'GoPay',color:'#2563eb',init:0}],yes='(confirm=()=>true,1)',no='(confirm=()=>false,1)';
 let a=app({bills:[{...loan,kind:'bill',n:undefined,amt:350000}],tx:[]},'',on(D));save(a,'expense',350000,{cat:'c0'});eq(a.run('[db.tx[0].bid,db.tx[0].due,bState(db.bills[0]).next]'),['b1','2026-12-20','2027-01-20']);
 const rec=[{id:'r1',name:'Wifi',type:'expense',amt:275000,every:'month',day:23,cat:'c0',auto:true,last:'2026-12-22'}];
 a=app({rec,tx:[T('m','expense',275000,'2026-12-22')]},'',on(D));a.run('(autoRun(),1)');eq(a.run('[db.tx.length,db.tx[0].rid,db.tx[0].occ]'),[1,'r1',D]);
 a=app({rec,tx:[]},'',on(D));a.run(no);save(a,'expense',275000,{cat:'c0'});a.run('(autoRun(),1)');eq(a.run('[db.tx.length,db.tx[0].solo]'),[2,true]);
 a=app({wallets:two,tx:[T('o','expense',500000,D,{w:'w1'})]},'',on(D));a.run(yes);save(a,'income',500000,{wal:'g'});eq(a.run('db.tx.map(t=>[t.type,t.w,t.w2])'),[['transfer','w1','g']]);
 a=app({tx:[T('o','expense',20000,D)]},'',on(D));a.run(no);save(a,'expense',20000,{cat:'c0'});eq(a.run('db.tx.length'),1);a.run(yes);save(a,'expense',20000,{cat:'c0'});eq(a.run('db.tx.length'),2)});
test('catatan baru bertanggal hari ini walau sedang melihat bulan lain',()=>{const a=app({tx:[]},'',on(D));a.run('(Period.shift(-1),open_(null),1)');eq(a.get('#date').value,D)});
test('halaman kebijakan privasi untuk Play Store sama dengan yang di aplikasi (npm run privasi)',()=>{
 eq(require('node:fs').readFileSync(require('node:path').join(__dirname,'../play-store/privacy-policy.html'),'utf8'),require('../www/privasi.js').halaman())});
test('pulihkan backup: berhasil dengan jalan kembali, dan file rusak tidak mengubah data',async()=>{
 const a=app({tx:[T('kini','income',1,D)]},'',on(D));a.run('(Backup={newSeries(){}},syncReminders=()=>{},msg=[],undo=null,alert=m=>msg.push(m),toast=(m,u)=>{msg.push(m);undo=u},1)');
 const pick=async s=>{a.on.change.forEach(f=>f({target:{id:'file',files:[{text:async()=>s}],dataset:{}}}));await new Promise(r=>setTimeout(r,5));return a.run('[db.tx.map(t=>t.id),msg.at(-1)]')};
 eq((await pick('bukan json'))[0],['kini']);eq((await pick('{"cats":[]}'))[0],['kini']);
 // bentuk data versi 1.2: tanpa dompet, tagihan, dan anggaran
 eq(await pick(JSON.stringify({cats:[{id:'c0',name:'Makan',color:'#2563eb'}],tx:[T('lama','expense',5000,'2026-01-02')],rem:['20:00']})),[['lama'],'Backup dipulihkan: 1 transaksi']);
 a.run('(undo(),1)');eq(a.run('db.tx[0].id'),'kini')});
test('kolom file tidak berada di bagian yang digambar ulang',()=>{
 const fs=require('node:fs'),dir=require('node:path').join(__dirname,'../www/'),view=fs.readdirSync(dir).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(dir+f,'utf8')).join('');
 eq(/<input[^>]*type="file"/.test(view),false);eq(fs.readFileSync(dir+'index.html','utf8').match(/<input type="file" id="\w+"/g).length,3)});
test('nominal tanpa Rp dibaca hanya kalau jelas (SeaBank QRIS)',()=>{
 const cats=[{id:'c0',name:'Makan & minum',color:'#2563eb'},{id:'c3',name:'Belanja',color:'#2563eb'}],a=app({cats,wallets:[{id:'s',name:'SeaBank',color:'#2563eb',init:0}],tx:[]},'',on(D,{files:['speech-parse','privasi','notif-bank']}));
 const p=(title,text)=>a.run(`(({r,src})=>[src,r.type,r.amt,r.cat,r.wallet||null,r.note])(parseNotif(${JSON.stringify({pkg:'id.co.bankbkemobile.digitalbank',title,text})}))`),amt=s=>a.run(`notifAmounts(${JSON.stringify(s)}).amt`);
 eq(p('Pembayaran QRIS berhasil','Pembayaran QRIS untuk PT Tokopedia sebesar 40.940 telah berhasil.'),['SeaBank','expense',40940,'c3','s','SeaBank: Pembayaran QRIS untuk PT Tokopedia']);
 eq(amt('Transfer masuk sebesar 1.500.000,00 dari BUDI'),1500000);eq(amt('Pembayaran sebesar Rp50.000, bonus senilai 10.000'),50000);
 for(const s of['No. ref 123.456.789','Kamu menerima 5.000 koin','Sisa saldo sebesar 2.350.000','biaya admin sebesar 2.500','tagihan nomor 40940','sebesar 10.000 USD'])eq([s,amt(s)],[s,0])});
test('favorit: sekali ketuk mencatat hari ini, bisa dibatalkan, dan data rusak ditolak saat memulihkan',()=>{
 const f={id:'f1',name:'Kopi',type:'expense',amt:18000,cat:'c0',w:'hilang'};
 const a=app({favs:[f],wallets:W(100000),tx:[]},'',on(D));
 a.run('(favNow("f1"),1)');
 eq(a.run('db.tx.map(({id,...t})=>t)'),[{type:'expense',amt:18000,date:D,note:'Kopi',cat:'c0'}]);   // dompet yang sudah dihapus tidak ikut
 eq(a.run('totalBalance()'),82000);
 a.run('($("#toast")._undo(),1)');eq(a.run('db.tx.length'),0);
 eq(a.run('valid(db)'),true);eq(a.run('valid({...db,favs:[{...db.favs[0],amt:0}]})'),false);eq(a.run('valid({...db,favs:undefined})'),true);
 a.run('(openFav(),1)');a.type('favamt','5000');a.run('($("#favname").value="Parkir",$("#favcat").value="c5",FORMS.favform(),1)');
 eq(a.run('favs().map(f=>[f.name,f.amt,f.cat,f.w])'),[['Kopi',18000,'c0','hilang'],['Parkir',5000,'c5','w1']])});
test('statistik: Minggu, Bulan, 3 Bulan, Tahun menjumlah pengeluaran dan saldo di akhir tiap batang',()=>{
 const a=app({wallets:W(1000),tx:[T('a','expense',100,'2026-12-03'),T('b','expense',50,'2026-12-05'),T('c','income',999,'2026-12-05'),T('d','expense',30,'2026-11-30'),T('e','expense',7,'2026-12-20')]},'',on('2026-12-05')),v=(t,k='v')=>a.run(`(ST.tab="${t}",d=statData(),[d.b.map(x=>x.${k}),d.at])`);
 eq(v('week'),[[30,0,0,100,0,50,0],5]);eq(v('month'),[[150,0,7,0,0],0]);eq(v('q'),[[0,30,157],2]);eq(v('year'),[[0,0,0,0,0,0,0,0,0,0,30,157],11]);
 eq(v('week','bal')[0],[970,970,970,870,870,1819,null]);eq(a.run('[d.start,d.avg]'),[1000,30]);   // hari yang belum terjadi tidak ikut rata-rata
 a.run('(ST.tab="month",ACTS.stgeser({dataset:{v:-1}}),1)');eq(a.run('[statRange(),statPrev().prev]'),[{from:'2026-11-01',to:'2026-11-30'},{from:'2026-10-01',to:'2026-10-31'}]);
 a.run('(ACTS.stgeser({dataset:{v:1}}),1)');eq(a.run('[ST.at,statPrev().prev]'),['',{from:'2026-11-01',to:'2026-11-05'}]);
 a.run('(ACTS.stgeser({dataset:{v:1}}),1)');eq(a.run('statRange().to'),'2026-12-31');
 eq(a.run('[1,2,40,299,300,301,1234567].map(niceMax)'),[1.5,3,45,300,300,450,1500000]);
 eq(a.run('[["2026-11-01","2026-11-30"],["2026-07-01","2026-09-30"],["2025-01-01","2025-12-31"],["2026-11-01","2026-11-27"],["2025-12-29","2026-01-04"]].map(x=>Period.rangeLabel(...x))'),['November','Jul–Sep','2025','1–27 Nov','29 Des 2025 – 4 Jan 2026'])});
test('pemilih warna: kode warna bolak-balik tanpa bergeser',()=>{const a=app({tx:[]},'',on(D));
 eq(a.run('Array.from({length:5000},(_,i)=>"#"+(i*3355).toString(16).padStart(6,"0")).filter(x=>Warna.toHex(Warna.from(x))!=x)'),[]);eq(a.run('["#ffffff","#2563eb","#ffc861"].map(Warna.ink)'),['#10131c','#fff','#10131c'])});
test('warna dari pemilih dipakai saat menyimpan dompet, dan batal tidak mengubahnya',()=>{
 const a=app({wallets:W(0),tx:[]},'',on(D)),pick=v=>a.run(`(ACTS.colpick($("#walcolor")),ACTS.cpsw({dataset:{v:"${v}"}}),1)`);
 a.run('(openWal(wal("w1")),$("#walcolor").id="walcolor",$("#walcolor").dataset={name:"walname",v:"Dompet baru",ic:"wallet"},1)');
 pick('#ec6cb9');eq(a.get('#walcolor').value,'#2563eb');a.run('(FORMS.cpform(),render(),FORMS.walform(),1)');eq(a.run('db.wallets[0].color'),'#ec6cb9');
 a.run('(openWal(wal("w1")),1)');pick('#84cc16');a.run('(ACTS.cpundo(),FORMS.cpform(),FORMS.walform(),1)');eq(a.run('db.wallets[0].color'),'#ec6cb9')});
test('ringkasan anggaran: memakai batas total, atau jumlah batas kategori kalau total belum diatur',()=>{
 const tx=[T('a','expense',900,D),{...T('b','expense',300,D),cat:'c5'}],b=[{cat:'c0',from:'2026-12',amt:1000}],s=x=>app({tx,budgets:x},'',on(D)).run('(x=>x&&[x.b,x.sp,x.left,x.lv,x.total])(budSum("2026-12"))');
 eq(s([]),null);eq(s(b),[1000,900,100,'warn',false]);eq(s([...b,{cat:'_all',from:'2026-12',amt:1000}]),[1000,1200,-200,'over',true])});
test('daftar transaksi dikelompokkan per minggu dengan jumlah bersih, transfer tidak dihitung',()=>{
 const a=app({wallets:W(0),tx:[T('a','expense',100,'2026-12-03'),T('b','income',400,'2026-12-05'),{...T('t','transfer',999,'2026-12-05'),w:'w1',w2:'w2'},T('c','expense',70,'2026-12-09')]},'',on('2026-12-05')),h=a.run('txRes()');
 eq([...h.matchAll(/<h2>(.*?)<\/h2>(?:<span>(.*?)<\/span>)?/g)].map(m=>[m[1],m[2]]),[['8–14 Des','-Rp70'],['Minggu ini','+Rp300']])});
test('contoh notifikasi bank dan e-wallet: jenis dan nominal (contoh yang sama diuji di MizanTextTest.java)',()=>{
 const a=app({tx:[],wallets:[]},'',on(D,{files:['speech-parse','privasi','notif-bank']}));
 for(const c of require('./notif-contoh.json')){if(['skip','secret'].includes(c.type))continue; // disaring di Android sebelum sampai ke sini
  eq([c.text,...a.run(`(({r})=>[r.flags.topup?"topup":r.type,r.amt])(parseNotif(${JSON.stringify(c)}))`)],[c.text,c.type,c.amt])}});
test('dompet cocok dengan aplikasi sumber: DANA, blu, myBCA, Gojek',()=>{
 const w=['DANA','blu','BCA','GoPay','Dana Darurat'].map((name,i)=>({id:'w'+i,name,color:'#2563eb',init:0}));
 const a=app({tx:[],wallets:w},'',on(D,{files:['speech-parse','privasi','notif-bank']})),p=pkg=>a.run(`parseNotif({pkg:"${pkg}",title:"Pembayaran berhasil",text:"Rp10.000 ke TOKO"}).r.wallet||null`);
 eq(['id.dana','com.bcadigital.blu','com.bca.mybca.omni.android','com.bca','com.gojek.app','com.gojek.gopay','ovo.id'].map(p),['w0','w1','w2','w2','w3','w3',null])});
