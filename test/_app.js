// Menjalankan kode aplikasi yang asli dengan DOM tiruan minimal. Dipakai oleh berkas *.test.js.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const cat=[{id:'c0',name:'Makan',color:'#2563eb'},{id:'c5',name:'Lainnya',color:'#a9c4e6'}];
// o.now: 'YYYY-MM-DD' sebagai hari ini; o.files: berkas www tambahan; o.ls: isi awal localStorage; o.cap: tiruan Capacitor
function app(db,last,o={}){
 const els={},ls={'mizan-lastwal':last,...o.ls};
 const el=()=>({value:'',textContent:'',innerHTML:'',dataset:{},style:{},firstChild:{},classList:{add(){},remove(){},toggle(){},contains:()=>false},setAttribute(){},addEventListener(){},append(){},open:false,showModal(){this.open=true},close(){this.open=false}});
 const get=s=>els[s]||(els[s]=el()),on={};
 const document={querySelector:get,getElementById:i=>get('#'+i),querySelectorAll:()=>[],createElement:el,documentElement:el(),body:el(),dispatchEvent(){},addEventListener:(t,f)=>(on[t]=on[t]||[]).push(f)};
 const c=vm.createContext({document,console,structuredClone,setTimeout:()=>0,clearTimeout(){},setInterval(){},clearInterval(){},alert(){},confirm:()=>true,addEventListener(){},Event:class{},HTMLElement:class{},matchMedia:()=>({matches:false,addEventListener(){}}),localStorage:{getItem:k=>ls[k]??null,setItem:(k,v)=>{ls[k]=v}},navigator:{},performance:{now:()=>0}});
 c.window=c;if(o.cap)c.Capacitor=o.cap;
 if(o.now)vm.runInContext(`{const D=Date,n=+new D('${o.now}T10:00:00');Date=class extends D{constructor(...a){a.length?super(...a):super(n)}static now(){return n}}}`,c);
 for(const f of['scan','jadwal','app','warna','anggaran','periode','grafik','statistik','dompet','tagihan','peringatan','gajian','favorit',...(o.files||[])])vm.runInContext(fs.readFileSync(path.join(__dirname,'../www',f+'.js'),'utf8'),c,{filename:f+'.js'});
 vm.runInContext('render=()=>{};persist=()=>{};globalThis.Inbox??={saved(){}};',c);
 c.__d=JSON.stringify({cats:cat,...db});vm.runInContext('db=JSON.parse(__d)',c);
 const run=s=>JSON.parse(vm.runInContext(`JSON.stringify(${s})`,c));
 return{run,get,ls,on,type:(id,v)=>{const t=get('#'+id);t.id=id;t.value=v;t.classList.contains=k=>k=='money';on.input.forEach(f=>f({target:t}));return t.value}}}
module.exports=app;
