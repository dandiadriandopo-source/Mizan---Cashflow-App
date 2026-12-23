// Menjalankan kode aplikasi yang asli (form catat & form dompet) dengan DOM tiruan minimal.
const test=require('node:test'),eq=require('node:assert').deepStrictEqual,vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const cat=[{id:'c0',name:'Makan',color:'#2563eb'},{id:'c5',name:'Lainnya',color:'#a9c4e6'}];
function app(db,last){
 const els={},ls={'mizan-lastwal':last};
 const el=()=>({value:'',textContent:'',innerHTML:'',dataset:{},style:{},firstChild:{},classList:{add(){},remove(){},toggle(){},contains:()=>false},setAttribute(){},addEventListener(){},append(){},open:false,showModal(){this.open=true},close(){this.open=false}});
 const get=s=>els[s]||(els[s]=el()),on={};
 const document={querySelector:get,getElementById:i=>get('#'+i),querySelectorAll:()=>[],createElement:el,documentElement:el(),body:el(),dispatchEvent(){},addEventListener:(t,f)=>(on[t]=on[t]||[]).push(f)};
 const c=vm.createContext({document,console,structuredClone,setTimeout:()=>0,clearTimeout(){},setInterval(){},alert(){},confirm:()=>true,addEventListener(){},Event:class{},HTMLElement:class{},matchMedia:()=>({matches:false,addEventListener(){}}),localStorage:{getItem:k=>ls[k]??null,setItem:(k,v)=>{ls[k]=v}},navigator:{},performance:{now:()=>0}});
 c.window=c;
 for(const f of['scan','jadwal','app','anggaran','periode','grafik','dompet','tagihan','peringatan'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../www',f+'.js'),'utf8'),c,{filename:f+'.js'});
 vm.runInContext('render=()=>{};persist=()=>{};var Inbox={saved(){}};',c);
 c.__d=JSON.stringify({cats:cat,...db});vm.runInContext('db=JSON.parse(__d)',c);
 const run=s=>JSON.parse(vm.runInContext(`JSON.stringify(${s})`,c));
 return{run,get,type:(id,v)=>{const t=get('#'+id);t.id=id;t.value=v;t.classList.contains=k=>k=='money';on.input.forEach(f=>f({target:t}));return t.value}}}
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
