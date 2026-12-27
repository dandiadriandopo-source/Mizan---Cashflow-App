// Mizan - Widget layar utama, pengingat "seharian belum mencatat", dan notifikasi saran catat.
// JS mengirim ringkasan kecil ke native (MizanWidget.update) tiap data berubah; native yang menggambar widget dan mengirim notifikasi,
// jadi semuanya tetap jalan saat Mizan tertutup. Yang dikirim hanya total dan usulan terbaru, bukan daftar transaksi.
// Pengaturan ada di localStorage `mizan-auto`, tidak ikut backup.
const Auto=(()=>{
 const K='mizan-auto',MAX=5;
 const KINDS=[['balance','Total saldo'],['budget','Anggaran'],['cash','Arus kas'],['goal','Target tabungan'],['bills','Tagihan'],['scan','Scan struk'],['quick','Catat cepat'],['voice','Catat suara'],['payday','Hari gajian'],['limit','Batas harian'],['suggest','Saran catatan']];
 const read=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch{return{}}};
 const cfg=()=>({remind:true,time:'21:00',suggest:true,...read()});
 const set=o=>{try{localStorage.setItem(K,JSON.stringify({...read(),...o}))}catch{}sync()};
 const W=(m,o)=>window.Capacitor.nativePromise('MizanWidget',m,o||{});
 // Belum dipilih user: nominal tampil, kecuali kunci PIN aktif (orang yang mengunci Mizan tidak ingin angkanya terbuka di layar utama).
 const showAmt=()=>cfg().amt??!AppLock.cfgOn();
 // id transaksi diawali waktu pembuatannya (lihat uid() di app.js)
 const madeOn=t=>{const ms=parseInt(String(t.id).slice(0,8),36);return ms>1577836800000&&ms<Date.now()+864e5?dstr(new Date(ms)):''};
 const noted=day=>db.tx.some(t=>!t.auto&&(t.date==day||madeOn(t)==day));
 function state(){
  const c=cfg(),day=todayStr(),show=showAmt(),m=day.slice(0,7),next=Period.shiftMonth(m,1),spent=daySpent(day),lim=limitSpent(day);
  return{day,hide:!show,remind:c.remind,remindAt:c.time,suggest:c.suggest,notedOn:noted(day)?day:'',
   theme:themePref(),months:{[m]:monthState(m,show),[next]:monthState(next,show)},
   ...(show?{dayOut:spent,...(wallets().length?{balance:totalBalance()}:{})}:{}),hasWallet:wallets().length>0,
   limit:db.daylimit?{...money_(show,{cap:db.daylimit,used:lim}),pct:pct(lim,db.daylimit)}:null,
   payday:paydayState(show),
   bills:billSorted().filter(x=>!x.s.closed).slice(0,5).map(({b,s})=>({name:b.name,due:s.next,late:s.late.length,...money_(show,{amt:s.rest})})),
   ...Inbox.forWidget(MAX,show)};
 }
 const pct=(a,b)=>Math.max(0,Math.round(a/b*100));
 const money_=(show,o)=>show?o:{};   // nominal disembunyikan = tidak dikirim ke native; persentase tetap boleh
 // Bulan depan ikut dikirim (anggaran & target yang berlaku) supaya widget tetap benar saat bulan berganti sebelum Mizan dibuka.
 function monthState(m,show){
  const r=Period.monthRange(m),l=flowTx(r),inc=sumT(l,'income'),exp=sumT(l,'expense'),sv=netSaved(db.tx.filter(t=>Period.inR(t,r)));
  // tanpa anggaran total: jumlahkan anggaran per kategori
  const t=budStat('_all',m),k=t?[t]:db.cats.map(c=>budStat(c.id,m)).filter(Boolean),b=sum_(k,'b'),sp=sum_(k,'sp'),g=goalStatus(m);
  const weeks=[];agg(r).b.forEach((d,i)=>{const w=weeks[Math.min(4,Math.floor(i/7))]||(weeks[Math.min(4,Math.floor(i/7))]=[0,0]);w[0]+=d.inc;w[1]+=d.exp});
  return{...money_(show,{in:inc,out:exp,net:inc-exp-sv,weeks}),
   budget:b?{...money_(show,{cap:b,used:sp}),pct:pct(sp,b),total:!!t}:null,
   goal:g?{...money_(show,{cap:g.tg,used:g.net}),pct:pct(g.net,g.tg)}:null};
 }
 const sum_=(l,k)=>l.reduce((s,x)=>s+x[k],0);
 // Tujuan ketukan widget. Semua memakai halaman dan form yang sudah ada.
 const toCard=t=>[...document.querySelectorAll('#view h2')].find(h=>h.textContent==t)?.scrollIntoView({block:'start'});
 function go(a){
  if(document.querySelector('dialog[open]'))return;   // jangan mengganggu form yang sedang diisi
  const page=(v,t)=>{view=v;render();t?toCard(t):scrollTo(0,0)},now=()=>{Period.preset('m0')};
  if(a=='add'||a=='expense')open_(null,'expense');
  else if(a=='income')open_(null,'income');
  else if(a=='transfer'){page('wal');if(wallets().length>1)openTransfer(null);else toast('Buat minimal 2 dompet dulu untuk transfer')}
  else if(a=='scan')openScan();
  else if(a=='home')page('home');
  else if(a=='budget'){now();page('bud')}
  else if(a=='limit'){now();page('bud','Batas harian')}
  else if(a=='cash'){now();page('stat','Cash flow')}
  else if(a=='goal'){now();page('save')}
  else if(a=='bills')page('bill');
  else if(a=='payday')page('pref','Hari gajian');
  else if(a=='settings')page('pref','Catat otomatis dari notifikasi');
  else if(a=='show'){set({amt:true});push();toast('Nominal sekarang tampil di widget',null,'ok')}
 }
 // Kamera/galeri hanya bisa dibuka lewat ketukan di dalam aplikasi (batasan WebView), jadi widget membuka pilihan ini.
 function openScan(){let d=$('#scandlg');if(!d){d=document.createElement('dialog');d.id='scandlg';document.body.append(d);
   d.innerHTML=`<div class="h"><h2>Scan struk</h2><button type="button" class="x" data-close aria-label="Tutup">✕</button></div>${menuRow('cam','Foto struk','data-act="scancam"')}${menuRow('gal','Pilih dari galeri','data-act="scangal"')}`}
  d.showModal()}
 for(const[k,f]of[['scancam','cam'],['scangal','gal']])ACTS[k]=()=>{$('#scandlg').close();ACTS[f]()};
 let timer=null,last='',st={known:false,notifications:true,canPin:false};
 async function push(){
  clearTimeout(timer);timer=null;if(!native()||!ready)return;
  const s=state(),j=JSON.stringify(s);if(j==last)return;last=j;
  try{await W('update',{state:s})}catch{last=''}
 }
 let ready=false; // jangan kirim angka nol sebelum database selesai dimuat
 function sync(){if(native()&&ready&&!timer)timer=setTimeout(push,150)}
 async function refreshStatus(){if(!native())return;try{const r=await W('status');const ch=st.notifications!=r.notifications||!st.known;st={known:true,...r};if(ch&&['home','pref'].includes(view)&&!document.querySelector('dialog[open]'))render()}catch{}}
 function start(){ready=true;push();refreshStatus()}
 document.addEventListener('mizan-changed',sync);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)push();else{sync();refreshStatus()}});

 ACTS.autoremind=()=>{const on=!cfg().remind;set({remind:on});render();if(on)askNotif()};
 ACTS.autosuggest=()=>{const on=!cfg().suggest;set({suggest:on});render();if(on)askNotif()};
 ACTS.autoamt=()=>{set({amt:!showAmt()});render()};
 ACTS.autoperm=()=>askNotif();
 ACTS.autolater=()=>{set({snooze:true});render()};
 async function askNotif(){if(!native())return;try{await allowNotif()}catch{}await refreshStatus();render()}
 ACTS.widgetpin=async b=>{try{AppLock.holdOff(60);await W('pin',{kind:b.dataset.v})}catch{alert('Tekan lama layar utama HP, pilih Widget, lalu cari Mizan.')}};
 document.addEventListener('change',e=>{if(e.target.id=='autotime'&&/^\d\d:\d\d/.test(e.target.value)){set({time:e.target.value.slice(0,5)});toast('Jam pengingat disimpan',null,'ok')}});

 // Android 13+ butuh izin notifikasi. Diminta lewat kartu, bukan dialog mendadak saat aplikasi dibuka.
 function banner(){
  const c=cfg();if(!native()||!st.known||st.notifications||!c.remind||c.snooze||!db.tx.length)return'';
  return card('Pengingat otomatis',`<p class="muted" style="margin:0 0 10px">Mizan bisa mengingatkan jam ${esc(c.time)} kalau seharian kamu belum mencatat. Izinkan notifikasi dulu.</p><div class="acts"><button class="soft" data-act="autolater">Nanti</button><button class="add" data-act="autoperm">Izinkan</button></div>`,'','wide');
 }
 function settingsHtml(){
  if(!native())return card('Widget dan pengingat otomatis','<p class="muted">Fitur ini hanya tersedia di aplikasi Android.</p>');
  const c=cfg();
  return card('Pengingat otomatis',`${st.known&&!st.notifications&&(c.remind||c.suggest)?'<p class="err" role="alert">Izin notifikasi belum aktif, jadi pengingat belum bisa muncul.</p><button class="primary" style="margin:0 0 12px" data-act="autoperm">Izinkan notifikasi</button>':''}
   <label class="chk"><input type="checkbox" ${c.remind?'checked':''} data-act="autoremind" aria-label="Ingatkan kalau seharian belum mencatat"><span>Ingatkan kalau seharian belum mencatat<small>Tidak muncul kalau hari itu kamu sudah mencatat. Waktunya bisa bergeser beberapa menit.</small></span></label>
   ${c.remind?`<label style="margin-top:10px">Jam pengingat<input type="time" id="autotime" value="${esc(c.time)}" required></label>`:''}
   <label class="chk" style="margin-top:12px"><input type="checkbox" ${c.suggest?'checked':''} data-act="autosuggest" aria-label="Tawarkan catat saat ada uang masuk atau keluar"><span>Tawarkan catat saat ada uang masuk atau keluar<small>${Inbox.on()?'Dari notifikasi aplikasi yang kamu centang. Di layar kunci hanya tertulis “Ada saran catatan baru”.':'Perlu “Catat otomatis dari notifikasi” aktif lebih dulu.'}</small></span></label>`)
  +card('Widget layar utama',`<p class="muted" style="margin:0 0 10px">Setelah ditempel, tekan lama widget lalu tarik tepinya untuk mengubah ukuran, dan widget akan menyesuaikan isinya. Warnanya mengikuti pilihan Tampilan di atas.</p>
   ${st.canPin?`<div class="acts" style="flex-wrap:wrap">${KINDS.map(([k,l])=>`<button class="soft" data-act="widgetpin" data-v="${k}">+ ${l}</button>`).join('')}</div>`:'<p class="muted">Tekan lama layar utama HP, pilih Widget, lalu cari Mizan.</p>'}
   <label class="chk" style="margin-top:14px"><input type="checkbox" ${showAmt()?'checked':''} data-act="autoamt" aria-label="Tampilkan nominal di widget dan notifikasi"><span>Tampilkan nominal di widget dan notifikasi<small>Widget terlihat oleh siapa pun yang memegang HP saat tidak terkunci, tanpa PIN Mizan. Kalau dimatikan, angkanya diganti titik. Ikon mata di widget Total saldo menyembunyikannya sementara.</small></span></label>`);
 }
 return{openScan,sync,start,banner,settingsHtml,state,go};
})();
