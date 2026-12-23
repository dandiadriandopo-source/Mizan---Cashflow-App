// Mizan - Pemilih pilihan sendiri, pengganti dialog bawaan Android untuk semua <select>.
// <select> asli tetap ada dan tetap menyimpan nilainya, jadi kode lain cukup memakai .value dan event 'input'/'change' seperti biasa.
// Berlaku otomatis untuk <select> baru (juga yang dibuat lewat innerHTML), tanpa pendaftaran.
const Picker=(()=>{
 const d=document.createElement('dialog');d.id='seldlg';d.setAttribute('aria-labelledby','seltitle');
 document.body.append(d);                    // paling akhir di body: tombol back Android menutup dialog terakhir lebih dulu
 let cur=null;
 const title=s=>s.getAttribute('aria-label')||[...(s.closest('label')?.childNodes||[])].filter(n=>n.nodeType==3).map(n=>n.textContent.trim()).find(Boolean)||'Pilih';
 const opts=()=>[...d.querySelectorAll('.opt:not([disabled])')];
 function open(s){
  if(s.disabled||d.open)return;cur=s;
  d.innerHTML=`<div class="h"><h2 id="seltitle">${esc(title(s))}</h2><button type="button" class="x" data-close aria-label="Tutup">✕</button></div>
  <div class="opts" role="listbox" aria-labelledby="seltitle">${[...s.options].map((o,i)=>`<button type="button" class="opt" role="option" data-i="${i}" aria-selected="${o.selected}" ${o.disabled?'disabled':''}><span>${esc(o.text)}</span><i>${svg(ICON.check)}</i></button>`).join('')}</div>`;
  d.showModal();const on=d.querySelector('[aria-selected=true]')||opts()[0];on?.focus({preventScroll:true});on?.scrollIntoView({block:'nearest'});
 }
 function pick(i){const s=cur,ch=s.selectedIndex!=i;d.close();
  if(ch){s.selectedIndex=i;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))}}
 const sel=e=>e.target instanceof HTMLSelectElement&&!e.target.multiple?e.target:null;
 document.addEventListener('mousedown',e=>{if(sel(e))e.preventDefault()});   // mencegah popup bawaan
 document.addEventListener('click',e=>{const s=sel(e);if(s){e.preventDefault();open(s)}});
 document.addEventListener('keydown',e=>{const s=sel(e);if(s&&['Enter',' ','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open(s)}});
 d.addEventListener('click',e=>{const b=e.target.closest('.opt');if(b)pick(+b.dataset.i);else if(e.target==d){const r=d.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)d.close()}});
 d.addEventListener('keydown',e=>{const l=opts(),i=l.indexOf(document.activeElement),n={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:l.length-1}[e.key];if(n!==undefined){e.preventDefault();l[Math.max(0,Math.min(l.length-1,n))]?.focus()}});
 d.addEventListener('close',()=>{if(d.open)return;const s=cur;cur=null;if(s?.isConnected)s.focus({preventScroll:true})});
 return{open};
})();
