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
 const a=app({tx:Array.from({length:130},(_,i)=>T('t'+i,'expense',1000,D))},'',on(D)),n=()=>a.run('txRes().split("class=\\"row\\"").length-1');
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
 const pay=(now,tx)=>app({payday:25,tx},'',on(now,{files:['gajian']})).run('(s=>[s.start,s.dates[0],s.dates.length,s.left])(paydayState(true))');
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
 const a=app({wallets:[...W(0),{id:'j',name:'Jago',color:'#2563eb',init:0},{id:'s',name:'SeaBank',color:'#2563eb',init:0}],tx:[]},'',on(D,{files:['speech-parse','notif-bank'],ls:{'mizan-notif':JSON.stringify({on:true,pkgs:['com.bca'],custom:[wat,'com.lain.app'],labels:{[wat]:'Watson'}})}}));
 const p=(pkg,title,text)=>a.run(`(({r,src})=>[src,r.type,r.amt,r.cat,r.wallet||null])(parseNotif(${JSON.stringify({pkg,title,text})}))`);
 eq(p(jago,'Pembayaran berhasil','Total Rp18.000'),['Kopi Jago','expense',18000,'c0',null]);
 eq(p(wat,'Pesanan kamu diterima','Total Rp120.000').slice(0,3),['Watsons','expense',120000]);
 eq(p(wat,'Refund','Pengembalian dana Rp50.000 berhasil').slice(0,3),['Watsons','income',50000]);
 eq(p(sea,'Transfer Masuk','Anda menerima Rp500.000 dari BUDI'),['SeaBank','income',500000,null,'s']);
 a.run('(window.Capacitor={isNativePlatform:()=>true,nativePromise:async()=>({})},1)');
 const html=a.run('Inbox.settingsHtml()');eq(html.split(wat).length-1,2);eq(html.includes(`checked data-act="napp" data-v="${wat}"`),true);eq(html.includes('com.lain.app'),true)});
