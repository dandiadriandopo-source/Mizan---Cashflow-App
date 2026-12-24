// Mizan - Input suara. Tahan tombol logo di tengah untuk bicara (press-and-hold); ketuk sebentar tetap membuka menu.
// Backend: plugin native MizanSpeech (Android SpeechRecognizer, id-ID) -> cadangan Web Speech API (browser/iOS) -> tidak tersedia.
// Alur: tahan -> mic aktif -> lepas -> proses -> parseSpeech() -> form preview yang sudah ada -> user menekan Simpan.
// Form catat yang terisi dari hasil parser (suara atau notifikasi). TIDAK menyimpan apa pun: user harus menekan Simpan.
function openParsed(r,o={}){
 open_(null,'expense');
 $('#ftitle').textContent=o.title||'Cek hasil';type=r.type;drawTypes();
 $('#amt').value=r.amt?r.amt.toLocaleString('id-ID'):'';
 $('#note').value=r.note;$('#date').value=r.date;
 catPh=true;fillCats(r.cat||'');
 if(r.wallet)fillWal('#wal','#walwrap',r.wallet);
 const f=r.flags,msg=[];
 if(f.amtMany)msg.push('Terbaca beberapa nominal. Ketuk salah satu atau isi sendiri.');
 else if(f.amtBare)msg.push(`Nominal “${f.amtBare.join(', ')}” tanpa satuan (ribu/juta), jadi belum diisi.`);
 else if(f.amtNone)msg.push('Nominal belum terbaca. Isi sendiri ya.');
 if(f.typeNone||f.typeTie)msg.push('Jenis transaksi belum jelas. Pilih dulu.');
 if(f.typeFromCat)msg.push('Jenis dipilih Pengeluaran dari kata di ucapanmu. Cek lagi ya.');
 if(r.type=='expense'&&f.catUnsure)msg.push('Kategori belum yakin. Pilih sendiri.');
 if(f.walletMany)msg.push('Terdengar lebih dari satu dompet. Pilih dompetnya.');
 else if(r.wallet&&wal(r.wallet))msg.push(`Dompet: ${wal(r.wallet).name}.`);
 if(o.extra)msg.push(o.extra);
 if(r.dateExplicit)msg.push('Tanggal diambil dari ucapanmu.');
 document.getElementById('vlbl').textContent=o.heardLabel||'Terdengar';
 document.getElementById('vheard').textContent='“'+r.heard+'”';
 document.getElementById('vmsg').textContent=msg.length?msg.join(' '):'Semua terbaca. Cek dulu sebelum disimpan.';
 const vi=document.getElementById('voiceinfo');vi.hidden=false;vi.classList.toggle('warn',msg.some(m=>!/^(Tanggal|Dompet:)/.test(m)));
 document.getElementById('amtchips').innerHTML=r.amts.length>1?r.amts.map(v=>`<button type="button" class="chip pick" data-act="pickamt" data-v="${v}">${rp(v)}</button>`).join(''):'';
 $('#err').textContent='';
}
const Voice=(()=>{
 const HOLD_MS=380, MAX_MS=30000, MIN_LISTEN_MS=900, CANCEL_DY=-90, MAX_SEG=4, PROC_MS=7000;
 const V={state:'idle',down:false,mode:'hold',kind:'',parts:[],partial:'',restarts:0,t0:0,segId:0,seg:null,cancelZone:false,canceled:false,swallow:false,timer:null,proc:null,y0:0,busy:false,lvT:0,auto:false,tries:0};
 const webSR=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
 const call=(m,o)=>window.Capacitor.nativePromise('MizanSpeech',m,o||{});
 const offlinePref=()=>{try{return localStorage.getItem('mizan-voice-offline')!=='0'}catch{return true}};
 const codeOf=e=>e?.code||e?.errorCode||(/permission|izin/i.test(e?.message||'')?'permission_denied':'error');
 let iconOn=false,nativeOK=null,evBound=false,cb={};

 /* ---------- backend ---------- */
 async function backendKind(){
  if(native()){
   if(nativeOK===null){try{nativeOK=!!(await call('isAvailable')).available}catch{nativeOK=false}}
   return nativeOK?'native':'none';
  }
  return webSR()?'web':'none';
 }
 function bindNativeEvents(){
  if(evBound)return;evBound=true;
  const on=(ev,fn)=>{try{const P=window.Capacitor.Plugins?.MizanSpeech;if(P?.addListener){P.addListener(ev,fn);return}
   window.Capacitor.nativeCallback?.('MizanSpeech','addListener',{eventName:ev},d=>fn(d?.data??d))}catch{}};
  on('partial',d=>cb.partial?.(d?.text||''));on('level',d=>cb.level?.(+d?.value||0));
 }
 const hasPerm=async k=>k=='native'?!!(await call('hasPermission')).granted:true;
 const askPerm=async k=>{if(k!='native')return true;AppLock.holdOff(60);return !!(await call('askPermission')).granted};
 function nativeSeg(){
  bindNativeEvents();
  return{promise:call('start',{lang:'id-ID',offline:offlinePref()}).then(r=>({text:(r?.text||'').trim()})),stop:()=>call('stop').catch(()=>{}),cancel:()=>call('cancel').catch(()=>{})};
 }
 function webSeg(){
  const r=new (webSR())();r.lang='id-ID';r.interimResults=true;r.continuous=true;r.maxAlternatives=1;
  let fin='',tmp='',err=null;
  const MAP={'not-allowed':'permission_denied','service-not-allowed':'permission_denied','no-speech':'no_speech','audio-capture':'audio','network':'network','aborted':'cancelled','language-not-supported':'language_unsupported'};
  const promise=new Promise((ok,no)=>{
   r.onresult=e=>{tmp='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)fin+=t+' ';else tmp+=t}cb.partial?.((fin+tmp).trim())};
   r.onerror=e=>{err={code:MAP[e.error]||'error',message:e.error}};
   r.onend=()=>err&&!(fin+tmp).trim()?no(err):ok({text:(fin+tmp).trim()});
   try{r.start()}catch(e){no({code:'error',message:String(e)})}
  });
  return{promise,stop:()=>{try{r.stop()}catch{}},cancel:()=>{try{r.abort()}catch{}}};
 }

 /* ---------- UI ---------- */
 const el=id=>document.getElementById(id);
 const haptic=ms=>{try{navigator.vibrate?.(ms)}catch{}};
 const ERR={
  permission_denied:'Izin mikrofon ditolak. Aktifkan di Pengaturan HP > Aplikasi > Mizan > Izin > Mikrofon.',
  unavailable:'Layanan pengenalan suara tidak tersedia di HP ini. Pastikan aplikasi Google atau Layanan Ucapan Google aktif.',
  unsupported:'Browser ini belum mendukung pengenalan suara. Coba Chrome, atau pakai aplikasi Android Mizan.',
  no_speech:'Tidak ada suara yang terdengar. Coba lagi dengan lebih dekat ke mikrofon.',
  no_match:'Suaramu belum bisa dikenali. Coba ulangi dengan kalimat yang lebih jelas.',
  network:'Pengenalan suara butuh internet di HP ini karena paket bahasa Indonesia offline belum terpasang. Nyalakan internet, atau unduh bahasa Indonesia offline di pengaturan Google.',
  audio:'Mikrofon tidak bisa dipakai. Tutup aplikasi lain yang sedang memakai mikrofon.',
  busy:'Pengenalan suara masih sibuk. Tunggu sebentar lalu coba lagi.',
  language_unsupported:'Bahasa Indonesia belum tersedia untuk pengenalan suara di HP ini. Unduh paket bahasanya di pengaturan Google.',
  language_unavailable:'Paket bahasa Indonesia offline belum terunduh di HP ini. Unduh di Pengaturan HP > Google > Layanan Ucapan > Bahasa offline.'
 };
 function fabClass(){const f=el('fab');if(!f)return;f.classList.toggle('pressing',V.state=='pressing');f.classList.toggle('listening',V.state=='listening');
  f.setAttribute('aria-label',V.state=='listening'?'Mizan sedang mendengarkan':'Catat baru. Tekan lama untuk bicara')}
 function show(state,title,hint,{int=false,acts=''}={}){
  const o=el('voice');o.hidden=false;void o.offsetWidth;o.classList.add('on');o.classList.toggle('int',int);o.dataset.state=state;
  el('vscrim').classList.add('on');el('vscrim').classList.toggle('int',int);
  el('vstate').textContent=title;el('vhint').textContent=hint||'';el('vacts').innerHTML=acts;
  o.classList.toggle('cancel',V.cancelZone);
 }
 function hide(){const o=el('voice');o.classList.remove('on','int','cancel');el('vscrim').classList.remove('on','int');setTimeout(()=>{if(!o.classList.contains('on'))o.hidden=true},300)}
 function setText(t){el('vtext').textContent=t||'';el('vtext').classList.toggle('ph',!t)}
 function setLevel(v){const n=Math.max(0,Math.min(1,(v+2)/12));V.lvT=Date.now();const w=el('vwave');if(w){w.classList.add('live');w.style.setProperty('--lv',n.toFixed(2))}}
 function setState(s){
  V.state=s;fabClass();
  const hold=V.mode=='hold';
  if(s=='starting')show(s,'Menyiapkan mikrofon…','');
  else if(s=='perm')show(s,'Meminta izin mikrofon…','Setujui izin, lalu coba lagi.');
  else if(s=='listening'){show(s,'Mendengarkan…',hold?'Lepas untuk selesai · geser ke atas untuk batal':V.auto?'Sebutkan catatannya, misal “makan dua puluh ribu”':'Bicara, lalu tekan Selesai',{int:!hold,acts:hold?'':'<button class="soft" data-act="voiceCancel">Batal</button><button class="add" data-act="voiceDone">Selesai</button>'});setText(V.partial||'')}
  else if(s=='processing'){show(s,'Memproses suara…','',{});}
 }
 function reset(){
  clearTimeout(V.timer);clearTimeout(V.proc);V.timer=V.proc=null;V.down=false;V.busy=false;V.state='idle';V.cancelZone=false;V.seg=null;V.segId++;
  fabClass();hide();const w=el('vwave');if(w){w.classList.remove('live');w.style.removeProperty('--lv')}
 }
 function fail(code){
  clearTimeout(V.timer);clearTimeout(V.proc);V.segId++;try{V.seg?.cancel()}catch{}V.seg=null;V.down=false;V.busy=false;V.state='error';fabClass();
  const msg=ERR[code]||'Pengenalan suara gagal. Coba lagi atau catat manual.';
  const langErr=code=='language_unavailable'||code=='language_unsupported'||code=='network';
  // Paket offline belum ada: tawarkan layanan online Google, hanya dengan persetujuan user (audio dikirim ke Google)
  const acts=langErr&&offlinePref()
   ?'<button class="soft" data-act="voiceManual">Catat manual</button><button class="add" data-act="voiceOnline">Pakai internet</button>'
   :'<button class="soft" data-act="voiceManual">Catat manual</button><button class="add" data-act="voiceRetry">Coba lagi</button>';
  show('error','Suara tidak tertangkap',msg+(langErr&&offlinePref()?' Atau pakai layanan Google lewat internet (suara dikirim ke Google, bisa dimatikan lagi di Setelan).':''),{int:true,acts});
  setText('');haptic(30);
 }
 function cancel(){clearTimeout(V.timer);V.segId++;try{V.seg?.cancel()}catch{}reset()}

 /* ---------- sesi merekam ---------- */
 async function begin(mode,auto=false){
  if(V.busy||(V.state!='idle'&&V.state!='pressing'))return;
  V.busy=true;V.mode=mode;V.auto=auto;V.tries=0;V.parts=[];V.partial='';V.restarts=0;V.cancelZone=false;V.canceled=false;
  if(mode=='tap')V.down=true;
  closeFab();setText('');setState('starting');
  const kind=await backendKind();V.kind=kind;
  if(V.canceled)return reset();
  if(kind=='none')return fail(native()?'unavailable':'unsupported');
  try{
   if(!(await hasPerm(kind))){
    setState('perm');
    const ok=await askPerm(kind);
    if(!ok)return fail('permission_denied');
    // Dialog izin Android memutus sentuhan, jadi untuk mode tahan user perlu menekan ulang.
    if(mode=='hold'){reset();toast('Izin mikrofon aktif. Tahan tombol lagi untuk bicara.');return}
   }
  }catch(e){return fail('permission_denied')}
  if(V.canceled||(mode=='hold'&&!V.down))return reset();
  V.t0=Date.now();setState('listening');haptic(14);runSeg();
 }
 function runSeg(){
  cb={partial:t=>{V.partial=t;if(V.state=='listening')setText(t)},level:setLevel};
  const seg=(V.kind=='native'?nativeSeg:webSeg)();V.seg=seg;const id=++V.segId;
  seg.promise.then(r=>{if(id==V.segId)onSeg(r.text)}).catch(e=>{if(id==V.segId)onSegErr(e)});
 }
 function onSeg(text){
  if(text)V.parts.push(text);V.partial='';
  // Dibuka dari widget, pintasan, atau asisten suara: selesai sendiri begitu nominalnya terdengar, tanpa menekan Selesai.
  if(V.auto&&text&&(V.restarts>0||parseSpeech(V.parts.join(' '),db.cats,today,findCategory,db.wallets||[]).amts.length))return finalize();
  if(V.state=='listening'&&V.down&&V.restarts<MAX_SEG&&Date.now()-V.t0<MAX_MS){V.restarts++;runSeg();return}
  finalize();
 }
 function onSegErr(e){
  const c=codeOf(e);
  // Asisten suara (Bixby/Google) masih menutup layarnya atau melepas mikrofon saat Mizan terbuka: tunggu sebentar, coba lagi.
  if(V.auto&&V.state=='listening'&&V.tries<3&&Date.now()-V.t0<8000&&['cancelled','busy','audio','client'].includes(c)){V.tries++;const id=++V.segId;setTimeout(()=>{if(id==V.segId&&V.state=='listening')runSeg()},800);return}
  if(c=='cancelled'){if(V.state!='idle')cancel();return}
  if((c=='no_speech'||c=='no_match')&&V.state=='listening'&&V.down&&V.restarts<MAX_SEG){V.restarts++;runSeg();return}
  if(V.parts.length||V.partial)return finalize();
  fail(c);
 }
 function release(){
  if(V.state!='listening')return;
  if(V.cancelZone){cancel();return}
  if(V.mode=='hold'&&Date.now()-V.t0<MIN_LISTEN_MS&&!V.partial&&!V.parts.length){cancel();toast('Tahan tombol sambil bicara, lepas kalau sudah selesai.');return}
  V.down=false;setState('processing');V.seg?.stop();
  V.proc=setTimeout(()=>{if(V.state=='processing')finalize()},PROC_MS);
 }
 function finalize(){
  clearTimeout(V.proc);V.segId++;try{V.seg?.cancel()}catch{}V.seg=null;
  const text=[...V.parts,V.partial].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
  if(!text)return fail('no_speech');
  reset();preview(parseSpeech(text,db.cats,today,findCategory,db.wallets||[]));
 }

 const preview=r=>openParsed(r,{title:'Cek hasil suara',heardLabel:'Terdengar'});

 /* ---------- gestur tombol tengah ---------- */
 document.addEventListener('pointerdown',e=>{
  const f=e.target.closest?.('#fab');if(!f||e.button>0)return;
  if(V.state=='error')reset();
  if(V.state!='idle')return;
  V.down=true;V.y0=e.clientY;V.state='pressing';fabClass();
  try{f.setPointerCapture(e.pointerId)}catch{}
  clearTimeout(V.timer);V.timer=setTimeout(()=>{if(V.down&&V.state=='pressing'){V.swallow=true;begin('hold')}},HOLD_MS);
 });
 document.addEventListener('pointermove',e=>{
  if(!V.down)return;const dy=e.clientY-V.y0;
  if(V.state=='pressing'&&Math.hypot(dy,0)>24){clearTimeout(V.timer);V.down=false;V.state='idle';fabClass();return}   // geser sebelum waktunya = bukan long press
  if(V.state=='listening'&&V.mode=='hold'){const z=dy<CANCEL_DY;if(z!=V.cancelZone){V.cancelZone=z;el('voice').classList.toggle('cancel',z);el('vhint').textContent=z?'Lepas untuk membatalkan':'Lepas untuk selesai · geser ke atas untuk batal';if(z)haptic(8)}}
 });
 const up=e=>{
  if(V.mode=='hold'||V.state=='pressing'){
   const was=V.state;V.down=false;
   if(was=='pressing'){clearTimeout(V.timer);V.state='idle';fabClass();return}      // tekan sebentar: biarkan 'click' membuka menu
   if(was=='starting'||was=='perm'){V.canceled=true;return}
   if(was=='listening')release();
  }
  setTimeout(()=>{V.swallow=false},450);
 };
 document.addEventListener('pointerup',e=>{if(e.target.closest?.('#fab')||V.state!='idle')up(e)});
 document.addEventListener('pointercancel',()=>{if(V.state=='pressing'){clearTimeout(V.timer);V.down=false;V.state='idle';fabClass()}else if(V.mode=='hold'&&V.state!='idle'&&V.state!='error')cancel()});
 document.addEventListener('click',e=>{if(V.swallow&&e.target.closest?.('#fab')){e.stopImmediatePropagation();e.preventDefault();V.swallow=false}},true);
 document.addEventListener('contextmenu',e=>{if(e.target.closest?.('#fab'))e.preventDefault()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&V.state!='idle')cancel()});

 /* ---------- aksi tombol ---------- */
 ACTS.voice=()=>{if(V.state=='idle')begin('tap')};
 ACTS.voiceDone=()=>release();
 ACTS.voiceicon=async t=>{try{iconOn=!!(await call('voiceIcon',{on:t.checked})).on;toast(iconOn?'Ikon “Catat Suara” muncul di daftar aplikasi':'Ikon “Catat Suara” disembunyikan',null,'ok')}catch{toast('Ikon belum bisa diubah di HP ini',null,'warn')}render()};
 ACTS.voiceCancel=()=>cancel();
 ACTS.voiceRetry=()=>{reset();begin('tap')};
 ACTS.voiceOnline=()=>{try{localStorage.setItem('mizan-voice-offline','0')}catch{}reset();begin('tap')};
 ACTS.voiceManual=()=>{reset();open_(null,'expense')};
 ACTS.pickamt=b=>{$('#amt').value=(+b.dataset.v).toLocaleString('id-ID')};
 ACTS.voiceoffline=()=>{try{localStorage.setItem('mizan-voice-offline',offlinePref()?'0':'1')}catch{}render()};
 el('vscrim').addEventListener('click',()=>{if(V.state=='error'||(V.state=='listening'&&V.mode=='tap'))cancel()});

 return{
  active:()=>V.state!='idle'&&V.state!='pressing',
  cancel,auto:()=>{if(V.state=='error')reset();if(V.state=='idle')begin('tap',true)},icon:()=>iconOn,
  async loadIcon(){if(native())try{iconOn=!!(await call('voiceIcon')).on}catch{}},
  sync:fabClass,offlinePref,
  async status(){const k=await backendKind();return k=='native'?'Tersedia (mesin suara Android)':k=='web'?'Tersedia (mesin suara browser, perlu internet)':native()?'Tidak tersedia di HP ini':'Tidak didukung browser ini'}
 };
})();
