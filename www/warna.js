// Mizan - Pemilih warna sendiri, dipakai untuk kategori dan dompet. Warna selalu tersimpan sebagai #rrggbb.
// Pemilih bawaan HP tidak dipakai lagi: pilihannya bisa hilang saat halaman digambar ulang.
const Warna=(()=>{
 const SW=['#3b82f6','#8b6cf6','#14b8a6','#f59e0b','#f0626b','#ec6cb9','#84cc16','#94a3b8'];
 const lim=n=>Math.max(0,Math.min(1,n)),q=s=>document.getElementById(s);
 // hue 0-360, saturasi dan kecerahan 0-1
 function from(hex){
  const[r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),mx=Math.max(r,g,b),c=mx-Math.min(r,g,b);
  const h=!c?0:mx==r?((g-b)/c+6)%6:mx==g?(b-r)/c+2:(r-g)/c+4;
  return{h:h*60,s:mx?c/mx:0,v:mx}}
 function toHex({h,s,v}){
  const f=n=>{const k=(n+h/60)%6;return Math.round((v-v*s*Math.max(0,Math.min(k,4-k,1)))*255).toString(16).padStart(2,'0')};
  return'#'+f(5)+f(3)+f(1)}
 // Tulisan atau ikon di atas warna: putih, atau gelap kalau warnanya terang.
 const ink=hex=>[1,3,5].reduce((a,p,i)=>a+parseInt(hex.slice(p,p+2),16)*[.299,.587,.114][i],0)>165?'#10131c':'#fff';
 let c={h:0,s:0,v:0},old='#000000',done=null;
 const cur=()=>toHex(c);
 function draw(typing){
  const x=cur(),sv=q('cpsv'),dot=q('cpdot');
  sv.style.backgroundColor=toHex({h:c.h,s:1,v:1});dot.style.left=c.s*100+'%';dot.style.top=(1-c.v)*100+'%';dot.style.background=x;
  q('cphue').value=Math.round(c.h);q('cpnew').style.background=x;q('cpnew').style.color=ink(x);
  q('cpic').style.background=x;q('cpic').style.color=ink(x);q('cpbar').style.background=x;
  if(!typing)q('cphex').value=x.slice(1).toUpperCase();
  document.querySelectorAll('#cpsw button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==x))}
 const set=(n,typing)=>{c={...c,...n};q('cperr').textContent='';draw(typing)};
 // Warna abu-abu tidak punya hue, jadi posisi penggeser yang lama dipertahankan.
 const pick=(hex,typing)=>{const n=from(hex);if(!n.s)n.h=c.h;set(n,typing)};
 function open(hex,name,icon,cb){
  old=/^#[0-9a-f]{6}$/i.test(hex)?hex.toLowerCase():SW[0];done=cb;c=from(old);
  q('cpname').textContent=name;q('cpic').innerHTML=svg(ICON[icon]||ICON.tag);
  q('cpold').style.background=old;q('cpold').style.color=ink(old);
  q('cpsw').innerHTML=SW.map(s=>`<button type="button" data-act="cpsw" data-v="${s}" aria-label="Pakai warna ${s}"><i style="background:${s}"></i></button>`).join('');
  q('cperr').textContent='';draw();q('cpdlg').showModal()}
 const sv=q('cpsv');
 const drag=e=>{const r=sv.getBoundingClientRect();set({s:lim((e.clientX-r.left)/r.width),v:1-lim((e.clientY-r.top)/r.height)})};
 sv.addEventListener('pointerdown',e=>{try{sv.setPointerCapture(e.pointerId)}catch{}drag(e)});
 sv.addEventListener('pointermove',e=>{if(e.buttons)drag(e)});
 sv.addEventListener('keydown',e=>{const k={ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,.02],ArrowDown:[0,-.02]}[e.key];if(k){e.preventDefault();set({s:lim(c.s+k[0]),v:lim(c.v+k[1])})}});
 q('cphue').addEventListener('input',e=>set({h:Math.min(359.9,+e.target.value)}));
 q('cphex').addEventListener('input',e=>{const t=e.target.value=e.target.value.replace(/[^0-9a-f]/gi,'').slice(0,6).toUpperCase();if(t.length==6)pick('#'+t.toLowerCase(),true)});
 ACTS.cpsw=b=>pick(b.dataset.v);
 ACTS.cpundo=()=>pick(old);
 FORMS.cpform=()=>{
  if(q('cphex').value.length!=6)return q('cperr').textContent='Kode warna harus 6 angka atau huruf A sampai F.';
  const x=cur(),f=done;done=null;q('cpdlg').close();f?.(x)};
 // Tombol warna di dalam form: warnanya disimpan di value tombol, jadi tidak ikut hilang saat halaman digambar ulang.
 const put=(id,hex)=>{const b=q(id);b.value=hex;b.style.color=hex};
 ACTS.colpick=b=>open(b.value,(q(b.dataset.name)?.value||'').trim()||b.dataset.v,b.dataset.ic,x=>put(b.id,x));
 return{from,toHex,ink,open,put,SW}
})();
