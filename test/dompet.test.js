// Menjalankan kode aplikasi yang asli (form catat & form dompet) dengan DOM tiruan minimal.
const test=require('node:test'),eq=require('node:assert').deepStrictEqual,app=require('./_app.js');
const W=(a=0,b=0)=>[{id:'w1',name:'Cash',color:'#2563eb',init:a},{id:'w2',name:'BCA',color:'#14b8a6',init:b}];
const old={id:'t',type:'expense',amt:50000,date:'2026-12-01',cat:'c0',note:''};
const bal=a=>a.run('[balance("w1"),balance("w2")]');

test('mengubah transaksi lama tanpa dompet tidak memindahkannya ke dompet terakhir',()=>{
 const a=app({wallets:W(),tx:[old]},'w2');eq(bal(a),[-50000,0]);
 a.run('(open_(db.tx[0]),1)');eq(a.get('#wal').value,'w1');a.get('#note').value='Kopi';a.get('#tags').value='kantor';a.run('(FORMS.form(),1)');
 eq(bal(a),[-50000,0]);eq(a.run('[db.tx[0].note,db.tx[0].tags,db.tx[0].w]'),['Kopi',['kantor'],'w1'])});
test('transaksi dengan dompet yang sudah dihapus tetap di dompet utama; catatan baru memakai dompet terakhir',()=>{
 const a=app({wallets:W(),tx:[{...old,w:'hilang'}]},'w2');a.run('(open_(db.tx[0]),1)');eq(a.get('#wal').value,'w1');
 a.run('(open_(null),1)');eq(a.get('#wal').value,'w2')});
test('mengganti nama dompet bersaldo minus tidak mengubah saldonya',()=>{
 const a=app({wallets:W(),tx:[{...old,w:'w1'}]});a.run('(openWal(wal("w1")),1)');eq(a.get('#walbal').value,'-50.000');eq(a.get('#walmodebox').hidden,true);
 a.get('#walname').value='Tunai';a.run('(FORMS.walform(),1)');eq(bal(a),[-50000,0]);eq(a.run('[wallets()[0].name,wallets()[0].init,db.tx.length]'),['Tunai',0,1])});
test('koreksi saldo minus, ke plus, dan catat sebagai transaksi',()=>{
 let a=app({wallets:W(),tx:[{...old,w:'w1'}]});a.run('(openWal(wal("w1")),1)');eq(a.type('walbal','-75.0001'),'-750.001');eq(a.type('walbal','-75000'),'-75.000');a.run('(FORMS.walform(),1)');eq(bal(a),[-75000,0]);
 a.run('(openWal(wal("w1")),1)');a.type('walbal','20000');a.run('(FORMS.walform(),1)');eq(bal(a),[20000,0]);
 a.run('(openWal(wal("w1")),1)');a.type('walbal','-5000');a.run('(walMode="tx",FORMS.walform(),1)');eq(bal(a),[-5000,0]);eq(a.run('[db.tx[1].type,db.tx[1].amt,db.tx[1].cat]'),['expense',25000,'c5'])});
test('kolom saldo kosong atau hanya tanda minus tidak mengubah saldo; nominal lain tetap tanpa minus',()=>{
 const a=app({wallets:W(1000),tx:[]});for(const v of['','-']){a.run('(openWal(wal("w1")),1)');a.type('walbal',v);a.run('(FORMS.walform(),1)');eq(bal(a),[1000,0])}
 eq(a.type('amt','-5000'),'5.000')});
test('dompet baru bersaldo minus',()=>{const a=app({wallets:W(),tx:[]});a.run('(openWal(null,"Kartu"),1)');a.type('walbal','-300000');a.run('(FORMS.walform(),1)');eq(a.run('balance(wallets()[2].id)'),-300000)});
test('ubah nama, gabung, hapus tag berlaku di semua catatan dan bisa dibatalkan',()=>{
 const a=app({wallets:W(),tx:[{...old,id:'a',tags:['kopi','kantor']},{...old,id:'b',tags:['kopi']},{...old,id:'c'}],rec:[{id:'r',tags:['kopi']}],bills:[{id:'g',tags:['kantor']}]});
 const tags=()=>a.run('[...db.tx,...db.rec,...db.bills].map(x=>x.tags||null)'),awal=tags();
 const ganti=(dari,ke)=>{a.run(`(txTag=${JSON.stringify(dari)},ACTS.tagedit(),1)`);a.get('#tagname').value=ke;a.run('(FORMS.tagform(),1)')};
 ganti('kopi',' #Ngopi ');eq(tags(),[['ngopi','kantor'],['ngopi'],null,['ngopi'],['kantor']]);eq(a.run('txTag'),'ngopi');
 a.run('($("#toast")._undo(),1)');eq(tags(),awal);
 ganti('kopi','kantor');eq(tags(),[['kantor'],['kantor'],null,['kantor'],['kantor']]);a.run('($("#toast")._undo(),1)');eq(tags(),awal);
 a.run('(ACTS.tagedit(),ACTS.tagdel(),1)');eq(tags(),[['kantor'],null,null,null,['kantor']]);a.run('($("#toast")._undo(),1)');eq(tags(),awal);
 ganti('kopi','a, b');eq(tags(),awal);ganti('kopi',' ');eq(tags(),awal)});
