// Mizan - Keamanan: kunci PIN (+ sidik jari) dan backup otomatis ke folder pilihan user.
// Catatan jujur: ini kunci SAAT MEMBUKA aplikasi, bukan enkripsi database. Pengaturan kunci disimpan di localStorage
// (bukan di db), jadi tidak ikut backup dan tidak terhapus oleh "Hapus semua data".
const AppLock=(()=>{
 const LK='mizan-lock';
 const sec=(m,o)=>window.Capacitor.nativePromise('MizanSecurity',m,o||{});
 const raw=()=>{try{return JSON.parse(localStorage.getItem(LK))||{}}catch{return{}}};
 const cfg=()=>{const c=raw();return c.on&&c.hash?c:null};
 const put=o=>{try{localStorage.setItem(LK,JSON.stringify({...raw(),...o}))}catch{}};
 const b64e=u=>btoa(String.fromCharCode(...u)),b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const canHash=()=>!!(window.crypto&&crypto.subtle);
 const el=id=>document.getElementById(id);
 const S={locked:false,len:6,buf:'',res:null,cancelable:false,bioBtn:false,dis:false,hiddenAt:0,hold:0,skip:false,cd:null,err:''};
 let bio='unknown';
 async function hashPin(pin,salt,iter){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return b64e(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:b64d(salt),iterations:iter},key,256)));
 }
 const holdOff=s=>{S.hold=Date.now()+s*1000};
 /* ---- tampilan papan angka ---- */
 function build(){
  el('lpad').innerHTML=['1','2','3','4','5','6','7','8','9','bio','0','del'].map(k=>k=='bio'?(S.bioBtn?`<button type="button" class="pk fp" data-act="lockbio" aria-label="Pakai sidik jari">${svg(ICON.finger)}</button>`:'<span></span>'):k=='del'?'<button type="button" class="pk" data-act="lockdel" aria-label="Hapus angka terakhir">⌫</button>':`<button type="button" class="pk" data-act="lockkey" data-k="${k}">${k}</button>`).join('');
 }
 const dots=()=>{el('ld').innerHTML=Array.from({length:S.len},(_,i)=>`<i class="${i<S.buf.length?'on':''}"></i>`).join('');el('ld').setAttribute('aria-label',`${S.buf.length} dari ${S.len} digit`)};
 function open(mode){const d=el('lock');d.className=mode;if(!d.open)d.showModal()}
 function close(){const d=el('lock');if(d.open)d.close();S.res=null;S.cancelable=false;clearInterval(S.cd)}
 function countdown(until){
  clearInterval(S.cd);const tick=()=>{const left=Math.ceil((until-Date.now())/1000);if(left<=0){clearInterval(S.cd);S.dis=false;el('le').textContent='';return}S.dis=true;el('le').textContent=`Terlalu banyak percobaan. Coba lagi dalam ${left} detik.`};
  tick();S.cd=setInterval(tick,500)}
 function ask({title,sub='',len,mode,cancelable=false,showLen=false,bioBtn=false,err=''}){
  return new Promise(res=>{
   S.res=res;S.buf='';S.dis=false;S.cancelable=cancelable;S.bioBtn=bioBtn;if(len)S.len=len;
   el('lt').textContent=title;el('ls').textContent=sub;el('le').textContent=err;el('lx').hidden=!cancelable;el('lforgot').hidden=mode!='unlock';
   el('llen').hidden=!showLen;el('llen').querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.v==S.len));
   build();dots();open(mode);
   const u=cfg()?.until||0;if(mode=='unlock'&&u>Date.now())countdown(u);
  });
 }
 const shake=()=>{const d=el('ld');d.classList.remove('shake');void d.offsetWidth;d.classList.add('shake');try{navigator.vibrate?.(40)}catch{}};
 function key(k){
  if(S.dis||!S.res)return;if(S.buf.length>=S.len)return;S.buf+=k;dots();
  if(S.buf.length==S.len){const r=S.res,v=S.buf;S.res=null;setTimeout(()=>r(v),90)}
 }
 ACTS.lockkey=b=>key(b.dataset.k);
 ACTS.lockdel=()=>{if(S.dis)return;S.buf=S.buf.slice(0,-1);dots()};
 ACTS.locklen=b=>{S.len=+b.dataset.v;S.buf='';el('llen').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x==b));dots()};
 ACTS.lockclose=()=>{if(!S.cancelable)return;const r=S.res;S.res=null;if(r)r(null)};
 document.addEventListener('keydown',e=>{if(!el('lock').open)return;if(/^\d$/.test(e.key))key(e.key);else if(e.key=='Backspace')ACTS.lockdel()});
 el('lock').addEventListener('cancel',e=>{e.preventDefault();if(S.cancelable)ACTS.lockclose()});
 /* ---- verifikasi + pembatasan percobaan ---- */
 async function check(pin){
  const c=cfg(),now=Date.now();
  if((c.until||0)>now)return{ok:false,msg:'',locked:true};
  if(await hashPin(pin,c.salt,c.iter)===c.hash){put({fails:0,until:0});return{ok:true}}
  const f=(c.fails||0)+1;let until=0,msg;
  if(f%5==0){until=now+Math.min(15*60e3,30e3*2**(Math.floor(f/5)-1));msg='Terlalu banyak percobaan.'}
  else msg=`PIN salah. ${5-f%5} percobaan lagi.`;
  put({fails:f,until});return{ok:false,msg,locked:!!until};
 }
 async function verifyCurrent(title='Masukkan PIN saat ini'){
  let err='';
  for(;;){
   const c=cfg();if(!c)return false;
   const p=await ask({title,sub:'Untuk melanjutkan',len:c.len,mode:'verify',cancelable:true,err});
   if(p==null)return false;
   const r=await check(p);if(r.ok)return true;shake();err=r.msg;
  }
 }
 async function setupPin(){
  let err='';
  for(;;){
   const a=await ask({title:'Buat PIN',sub:'Pilih 4 atau 6 digit angka. Jangan tanggal lahir.',mode:'new',cancelable:true,showLen:true,len:S.len,err});
   if(a==null)return null;
   const b=await ask({title:'Ulangi PIN',sub:'Masukkan PIN yang sama',len:a.length,mode:'new',cancelable:true});
   if(b==null)return null;
   if(a===b){const salt=b64e(crypto.getRandomValues(new Uint8Array(16))),iter=120000;return{salt,iter,len:a.length,hash:await hashPin(a,salt,iter)}}
   err='PIN tidak sama, coba lagi.';
  }
 }
 /* ---- sidik jari ---- */
 async function bioCheck(){if(!native())return bio='unavailable';try{bio=(await sec('biometricStatus')).status||'unavailable'}catch{bio='unavailable'}return bio}
 // jeda kunci otomatis hanya selama prompt sidik jari tampil (+1,5 dtk untuk event lifecycle yang terlambat)
 async function bioAuth(title){holdOff(30);try{await sec('authenticate',{title,subtitle:'Gunakan sidik jari',negative:'Pakai PIN'});return true}catch(e){return false}finally{S.hold=Date.now()+1500}}
 async function bioUnlock(){const c=cfg();if(!S.locked||!c?.bio||bio!='available')return;if(await bioAuth('Buka Mizan')&&S.locked&&S.res){const r=S.res;S.res=null;r('BIO')}}
 ACTS.lockbio=bioUnlock;
 /* ---- kunci / buka ---- */
 function closeOthers(){document.querySelectorAll('dialog[open]').forEach(d=>{if(d.id!='lock')d.close()});$('#toast').classList.remove('on');try{Voice.cancel()}catch{}}
 async function unlockLoop(){
  S.locked=true;let err='';
  for(;;){
   const c=cfg();if(!c){S.locked=false;close();return}
   const p=await ask({title:'Masukkan PIN',sub:'Mizan terkunci',len:c.len,mode:'unlock',bioBtn:bio=='available'&&!!c.bio,err});
   if(p==null)continue;
   if(p==='BIO'){break}
   const r=await check(p);if(r.ok)break;shake();err=r.msg;
  }
  S.locked=false;close();if(window.render)render();
  window.dispatchEvent(new Event('mizan-unlocked'));
 }
 function lockNow(){
  if(!cfg()||S.locked&&el('lock').open&&el('lock').className=='unlock')return;
  closeOthers();unlockLoop();
  // status sidik jari bisa belum siap saat cold start: tunggu dulu, lalu tampilkan tombolnya dan minta sidik jari
  (bio=='unknown'?bioCheck():Promise.resolve()).then(()=>{
   if(!S.locked||!cfg()?.bio||bio!='available')return;
   S.bioBtn=true;build();setTimeout(bioUnlock,250);
  });
 }
 function showCover(){const d=el('lock');d.className='cover';if(!d.open)d.showModal()}
 document.addEventListener('visibilitychange',()=>{
  if(!cfg())return;
  if(document.hidden){
   if(S.locked)return;
   S.hiddenAt=Date.now();S.skip=Date.now()<S.hold;
   if(!S.skip){if((cfg().grace??30)==0)lockNow();else showCover()}
  }else{
   if(S.locked){return}
   const away=Date.now()-S.hiddenAt;
   if(S.skip&&Date.now()<S.hold){return}
   if(away>=(cfg().grace??30)*1000)lockNow();
   else if(el('lock').className=='cover')close();
  }
 });
 function applySecure(){if(native())sec('setSecure',{secure:!!cfg()?.secure}).catch(()=>{})}
 /* ---- aksi dari Setelan ---- */
 ACTS.lockon=async()=>{
  if(!canHash())return alert('Kunci PIN butuh koneksi aman (HTTPS). Di aplikasi Android ini otomatis tersedia.');
  const s=await setupPin();close();if(!s)return;
  put({on:true,...s,bio:false,grace:30,fails:0,until:0});await bioCheck();render();toast('Kunci PIN aktif',null,'ok');
  if(bio=='available'&&confirm('Aktifkan buka kunci dengan sidik jari juga?')&&await bioAuth('Aktifkan sidik jari')){put({bio:true});render();toast('Sidik jari aktif',null,'ok')}
 };
 ACTS.lockchange=async()=>{if(!await verifyCurrent()){close();return}const s=await setupPin();close();if(s){put({...s,fails:0,until:0});toast('PIN diganti',null,'ok')}};
 ACTS.lockoff=async()=>{if(!await verifyCurrent('PIN untuk mematikan kunci')){close();return}close();put({on:false,hash:'',bio:false,secure:false});applySecure();render();toast('Kunci dimatikan')};
 ACTS.lockbiotoggle=async()=>{const c=cfg();if(!c)return;if(c.bio){put({bio:false})}else if(await bioAuth('Aktifkan sidik jari'))put({bio:true});render()};
 ACTS.locksecure=()=>{put({secure:!cfg()?.secure});applySecure();render()};
 ACTS.lockforgot=()=>{
  const t=prompt('Lupa PIN tidak bisa dipulihkan karena data hanya ada di HP ini.\n\nKalau lanjut, SEMUA data transaksi dihapus dari HP ini dan kunci dimatikan. Kamu bisa memulihkan dari file backup setelahnya.\n\nKetik HAPUS untuk melanjutkan:');
  if((t||'').trim().toUpperCase()!='HAPUS')return;
  Backup.newSeries();db=fresh();Inbox.wipe();persist();try{localStorage.removeItem(LK)}catch{}S.locked=false;close();applySecure();render();syncReminders();toast('Data dihapus. Pulihkan dari backup lewat Setelan.')};
 document.addEventListener('change',e=>{if(e.target.id=='lgrace')put({grace:+e.target.value})});
 /* ---- kartu Setelan ---- */
 function settingsHtml(){
  const c=cfg();
  if(!c)return card('Keamanan',`<p class="muted" style="margin:0 0 12px">Kunci Mizan dengan PIN, dan sidik jari kalau HP mendukung. Data keuanganmu tidak terbuka kalau HP dipinjam orang lain.</p><button class="primary" style="margin:0" data-act="lockon">Aktifkan kunci PIN</button>`);
  const g=c.grace??30;
  return card('Keamanan',`<div class="mrow" style="cursor:default"><i class="ic">${svg(ICON.lock)}</i><span>Kunci PIN aktif (${c.len} digit)</span></div>
  <div class="acts" style="margin:10px 0"><button class="soft" data-act="lockchange">Ubah PIN</button><button class="soft neg" data-act="lockoff">Matikan kunci</button></div>
  ${bio=='available'?`<label class="chk"><input type="checkbox" ${c.bio?'checked':''} data-act="lockbiotoggle" aria-label="Buka dengan sidik jari"><span>Buka dengan sidik jari<small>PIN tetap dipakai sebagai cadangan.</small></span></label>`:bio=='not_enrolled'?'<p class="muted">Sidik jari belum didaftarkan di HP. Daftarkan di Pengaturan HP > Keamanan untuk memakainya di sini.</p>':''}
  <label style="margin-top:12px">Kunci otomatis setelah keluar dari app<select id="lgrace">${[[0,'Langsung'],[30,'30 detik'],[60,'1 menit'],[300,'5 menit']].map(([v,l])=>`<option value="${v}" ${g==v?'selected':''}>${l}</option>`).join('')}</select></label>
  ${native()?`<label class="chk" style="margin-top:12px"><input type="checkbox" ${c.secure?'checked':''} data-act="locksecure" aria-label="Sembunyikan isi di aplikasi terbaru"><span>Sembunyikan isi di daftar aplikasi terbaru<small>Juga memblokir screenshot di dalam Mizan.</small></span></label>`:''}
  <p class="muted" style="margin:12px 0 0">Ini kunci saat membuka aplikasi, bukan enkripsi data. Lupa PIN tidak bisa dipulihkan; satu-satunya jalan adalah menghapus data lalu memulihkan dari backup.</p>`)}
 function init(){
  applySecure();
  if(cfg())lockNow();   // tampilkan kunci dulu (isi tidak sempat terlihat), sidik jari menyusul
  else bioCheck().then(()=>{if(view=='pref')render()});
 }
 return{init,applySecure,isLocked:()=>S.locked||el('lock').open&&el('lock').className!='cover',holdOff,settingsHtml,isOpen:()=>el('lock').open,back:()=>{if(S.cancelable){ACTS.lockclose();return true}return false},cfgOn:()=>!!cfg()};
})();

const Backup=(()=>{
 const BK='mizan-backup';
 const get=()=>{try{return JSON.parse(localStorage.getItem(BK))||{}}catch{return{}}};
 const set=o=>{try{localStorage.setItem(BK,JSON.stringify({...get(),...o}))}catch{}};
 const P=(m,o)=>window.Capacitor.nativePromise('MizanBackup',m,o||{});
 const EVERY=[[1,'Setiap hari'],[3,'Setiap 3 hari'],[7,'Setiap minggu']];
 let busy=false;
 // Data dihapus (Lupa PIN, Hapus semua) atau diganti (pulihkan backup): mulai seri file baru.
 // Backup hanya menimpa dan merotasi file seri yang sama, jadi file dari sebelum data hilang tidak pernah tersentuh.
 const newSeries=()=>set({series:Date.now().toString(36)});
 const isEmpty=()=>!['tx','wallets','rec','bills','budgets','goals'].some(k=>db[k]?.length);
 const ageDays=()=>{const a=get().at;return a?(Date.now()-a)/864e5:Infinity};
 const fmt=ms=>{const d=new Date(ms);return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${p2(d.getHours())}.${p2(d.getMinutes())}`};
 async function run(manual){
  const c=get();if(busy)return false;
  if(!native()||!c.uri)return false;
  if(!manual&&isEmpty())return false;
  busy=true;
  try{
   await P('writeBackup',{uri:c.uri,name:`mizan-auto-${todayStr()}${c.series?'-'+c.series:''}.json`,data:JSON.stringify(db),keep:7});
   set({at:Date.now(),how:'folder',err:''});
   if(manual)toast(`Backup tersimpan di folder “${c.name||'backup'}”`,null,'ok');
   if(view=='pref')render();
   return true;
  }catch(e){
   const msg=e?.code=='permission'?'Izin folder hilang. Pilih folder lagi.':(e?.message||'Backup gagal');
   set({err:msg});if(manual)toast('Backup gagal: '+msg);if(view=='pref')render();
   return false;
  }finally{busy=false}
 }
 const due=()=>{const c=get();return native()&&c.auto&&c.uri&&ageDays()>=(c.every||1)};
 const maybe=()=>{if(due())return run(false)};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)maybe()});
 ACTS.bkpick=async()=>{
  AppLock.holdOff(180);
  try{const r=await P('pickFolder');if(!get().uri)newSeries();set({uri:r.uri,name:r.name,auto:true,every:get().every||1,err:''});render();await run(true)}
  catch(e){if(e?.code!='cancelled')alert('Folder tidak bisa dipilih: '+(e?.message||e))}
 };
 ACTS.bknow=()=>{if(native()&&get().uri)run(true);else{view='pref';render();scrollTo(0,0)}};
 ACTS.bkauto=()=>{set({auto:!get().auto});render()};
 ACTS.bksnooze=()=>{set({snooze:Date.now()+3*864e5});render()};
 document.addEventListener('change',e=>{if(e.target.id=='bkevery')set({every:+e.target.value})});
 function settingsHtml(){
  const c=get(),has=native()&&c.uri;
  const status=c.at?`Terakhir: ${fmt(c.at)} (${c.how=='folder'?'otomatis ke folder':c.how||'manual'})`:'Belum pernah dibackup';
  return card('Backup otomatis',`<p class="muted" style="margin:0 0 8px">${esc(status)}</p>
  ${c.err?`<p class="err" role="alert">${esc(c.err)}</p>`:''}
  ${native()?`<div class="mrow" style="cursor:default"><i class="ic">${svg(ICON.cloud)}</i><span>${c.uri?'Folder: '+esc(c.name||'dipilih'):'Belum memilih folder'}</span></div>
   <div class="acts" style="margin:10px 0"><button class="${c.uri?'soft':'primary'}" ${c.uri?'':'style="margin:0"'} data-act="bkpick">${c.uri?'Ganti folder':'Pilih folder backup'}</button>${has?'<button class="soft" data-act="bknow">Backup sekarang</button>':''}</div>
   ${has?`<label class="chk"><input type="checkbox" ${c.auto?'checked':''} data-act="bkauto" aria-label="Backup otomatis"><span>Backup otomatis<small>Berjalan saat Mizan dibuka atau ditutup, bila sudah waktunya. Hanya 7 file terakhir disimpan. File dari sebelum data dihapus atau dipulihkan tidak ditimpa.</small></span></label>
   <label style="margin-top:10px">Seberapa sering<select id="bkevery">${EVERY.map(([v,l])=>`<option value="${v}" ${(c.every||1)==v?'selected':''}>${l}</option>`).join('')}</select></label>`:''}`:'<p class="muted">Backup otomatis ke folder hanya tersedia di aplikasi Android. Di browser, pakai Unduh backup di bawah.</p>'}
  <p class="muted" style="margin:12px 0 0">Pilih folder yang bisa kamu akses dari komputer atau Google Drive, supaya backup tetap ada kalau HP rusak atau hilang. File berisi seluruh datamu sebagai teks biasa: tidak dienkripsi dan tidak terkunci PIN.</p>`)}
 function banner(){
  const c=get();if(!db.tx.length||ageDays()<7||(c.snooze||0)>Date.now())return'';
  const txt=c.at?`Terakhir backup ${Math.floor(ageDays())} hari lalu.`:'Datamu belum pernah dibackup.';
  return card('Backup data',`<p class="muted" style="margin:0 0 10px">${txt} Kalau HP hilang atau rusak, catatan keuanganmu ikut hilang.</p><div class="acts"><button class="soft" data-act="bksnooze">Nanti</button><button class="add" ${native()&&c.uri?'data-act="bknow"':'data-view="pref"'}>${native()&&c.uri?'Backup sekarang':'Atur backup'}</button></div>`,'','wide')}
 return{run,maybe,newSeries,banner,settingsHtml,mark:how=>set({at:Date.now(),how,err:''})};
})();
function backupBanner(){return Backup.banner()}
