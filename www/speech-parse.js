// Mizan - parser ucapan bahasa Indonesia -> data transaksi. Murni fungsi (tanpa DOM), bisa diuji di Node.
// parseSpeech(teks, kategori, hariIni) => {type, amt, amts, note, cat, date, dateExplicit, flags, heard}
// Prinsip: kalau ragu, kosongkan (type '' / amt 0 / cat null) dan beri flag; jangan mengarang.
(function(root){
const UNIT={nol:0,satu:1,dua:2,tiga:3,empat:4,lima:5,enam:6,tujuh:7,delapan:8,lapan:8,sembilan:9};
const SCALE={ribu:1e3,rebu:1e3,rb:1e3,juta:1e6,jt:1e6,miliar:1e9,milyar:1e9};
const SLANG={goceng:5000,ceban:1e4,noban:2e4,gocap:5e4,cepe:1e5};
const SE={seratus:'h',sepuluh:'t',sebelas:'e',seribu:'k',sejuta:'m',semiliar:'b'};
const MONTHS={januari:1,jan:1,februari:2,feb:2,maret:3,mar:3,april:4,apr:4,mei:5,juni:6,jun:6,juli:7,jul:7,agustus:8,agu:8,agt:8,september:9,sep:9,sept:9,oktober:10,okt:10,november:11,nov:11,desember:12,des:12};
const pad=n=>String(n).padStart(2,'0');

function classify(w){
  if(/^\d+([.,]\d+)*$/.test(w)){
    let v=null;
    if(/^\d{1,3}([.,]\d{3})+$/.test(w))v=+w.replace(/[.,]/g,'');       // 25.000 / 1.500.000
    else if(/^\d+[.,]\d{1,2}$/.test(w))v=+w.replace(',','.');          // 2,5 (desimal)
    else if(/^\d+$/.test(w)&&w.length<=13)v=+w;
    return v===null?null:{k:'num',v,digits:true};
  }
  if(w in UNIT)return{k:'unit',v:UNIT[w]};
  if(w=='belas')return{k:'belas'};
  if(w=='puluh')return{k:'puluh'};
  if(w=='ratus')return{k:'ratus'};
  if(w in SE)return{k:'se',v:SE[w]};
  if(w in SCALE)return{k:'scale',v:SCALE[w]};
  if(w in SLANG)return{k:'slang',v:SLANG[w]};
  if(w=='setengah')return{k:'half'};
  if(w=='koma')return{k:'koma'};
  if(w=='k')return{k:'k'};
  return null;
}
// Membaca satu frasa bilangan mulai dari indeks i. Mengembalikan null kalau di i bukan bilangan.
function consume(low,i,skip){
  let total=0,cur=0,lastUnit=0,hasScale=false,rp=false,last='',lastScale=0,trail=false,k=i,n=0;
  if(low[k]=='rp'&&!skip.has(k)){rp=true;k++}
  for(;k<low.length;k++){
    if(skip.has(k))break;
    const w=low[k],t=classify(w);
    if(!t){if((w=='rupiah')&&n>0){rp=true;k++}break}
    let ok=true;
    switch(t.k){
      case'num':if(last=='num'||last=='unit'||last=='belas'||last=='half')ok=false;else{cur+=t.v;lastUnit=0;last='num';trail=true}break;
      case'unit':if(last=='num'||last=='unit'||last=='belas')ok=false;else{cur+=t.v;lastUnit=t.v;last='unit';trail=true}break;
      case'belas':if(last=='unit'&&lastUnit>0){cur+=10;lastUnit=0;last='belas'}else ok=false;break;
      case'puluh':if(last=='unit'&&lastUnit>0){cur+=lastUnit*9;lastUnit=0;last='puluh'}else ok=false;break;
      case'ratus':if(last=='unit'&&lastUnit>0){cur+=lastUnit*99;lastUnit=0;last='ratus'}else if(!last||last=='scale'){cur+=100;last='ratus'}else ok=false;break;
      case'se':if(last=='num'||last=='unit'||last=='belas'){ok=false;break}
        if(t.v=='h'){cur+=100;last='ratus'}else if(t.v=='t'){cur+=10;last='belas'}else if(t.v=='e'){cur+=11;last='belas'}
        else if(cur>0){ok=false}else{const m={k:1e3,m:1e6,b:1e9}[t.v];total+=m;hasScale=true;lastScale=m;trail=false;last='scale'}
        if(t.v=='h'||t.v=='t'||t.v=='e')trail=true;break;
      case'half':if(last=='num'||last=='unit'||last==''||last=='scale'){cur+=0.5;last='half'}else ok=false;break;
      case'koma':{const nx=classify(low[k+1]||'');if((cur>0||total>0)&&nx&&((nx.k=='unit')||(nx.k=='num'&&Number.isInteger(nx.v)&&nx.v<10))&&!skip.has(k+1)){cur+=nx.v/10;k++;last='half'}else ok=false}break;
      case'scale':if(cur>0){total+=cur*t.v;cur=0;hasScale=true;lastScale=t.v;trail=false;last='scale'}else ok=false;break;
      case'k':if(cur>0&&!hasScale){total+=cur*1e3;cur=0;hasScale=true;lastScale=1e3;trail=false;last='scale'}else ok=false;break;
      case'slang':if(cur>0){total+=cur*t.v;cur=0}else total+=t.v;hasScale=true;lastScale=t.v;trail=false;last='scale';break;
    }
    if(!ok)break;n++;
  }
  if(!n)return null;
  let value=total+cur;
  // "satu juta lima ratus" biasanya berarti 1,5 juta, bukan 1.000.500
  if(lastScale>=1e6&&trail&&cur>0&&cur<1000)value=total+cur*1e3;
  return{start:i,end:k-1,value:Math.round(value),hasScale,rp,digits:false};
}
function normalize(text){
  return String(text||'')
    .replace(/\brp\.?\s*(?=\d)/gi,'rp ')
    .replace(/(\d)(?=[a-zA-Z])/g,'$1 ').replace(/([a-zA-Z])(?=\d)/g,'$1 ')
    .replace(/[,;:!?()"“”]+(?=\s|$)/g,' ').replace(/\.+(?=\s|$)/g,' ')
    .replace(/\s+/g,' ').trim();
}
// ---- tanggal ----
function findDate(low,today,skip){
  const[ty,tm,td]=today.split('-').map(Number),T=new Date(ty,tm-1,td);
  const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const mk=(y,m,d)=>{const x=new Date(y,m-1,d);return x.getMonth()==m-1&&x.getDate()==d?x:null};
  const mark=(a,b)=>{for(let i=a;i<=b;i++)skip.add(i)};
  const ago=n=>{const x=new Date(T);x.setDate(x.getDate()-n);return iso(x)};
  let res=null;
  for(let i=0;i<low.length&&!res;i++){
    const w=low[i];
    if(w=='kemarin'){if(low[i+1]=='lusa'){mark(i,i+1);res=ago(2)}else{mark(i,i);res=ago(1)}}
    else if(w=='semalam'){mark(i,i);res=ago(1)}
    else if(w=='hari'&&low[i+1]=='ini'){mark(i,i+1);res=ago(0)}
    else if(w=='tanggal'||w=='tgl'){
      const p=consume(low,i+1,skip);if(!p||p.hasScale||p.value<1||p.value>31)continue;
      let e=p.end,m=null,y=null;
      if(MONTHS[low[e+1]]){m=MONTHS[low[e+1]];e++;if(/^20\d\d$/.test(low[e+1]||'')){y=+low[e+1];e++}}
      mark(i,e);res=resolve(p.value,m,y);
    }else if(/^\d{1,2}$/.test(w)&&MONTHS[low[i+1]]&&!skip.has(i)){
      let e=i+1,y=null;if(/^20\d\d$/.test(low[e+1]||'')){y=+low[e+1];e++}
      const r=resolve(+w,MONTHS[low[i+1]],y);if(r){mark(i,e);res=r}
    }
  }
  if(!res){ // "tiga hari lalu" / "2 hari yang lalu"
    for(let i=0;i<low.length&&!res;i++){const p=consume(low,i,skip);
      if(p&&!p.hasScale&&low[p.end+1]=='hari'){let e=p.end+2;if(low[e]=='yang')e++;if(low[e]=='lalu'&&p.value>=1&&p.value<=60){mark(i,e);res=ago(p.value)}}}
  }
  if(!res){for(let i=0;i<low.length;i++)if(['tadi','barusan','sekarang'].includes(low[i])){skip.add(i);}}
  return res;
  function resolve(d,m,y){
    let c;
    if(m){c=mk(y||ty,m,d);if(c&&!y&&c>T)c=mk(ty-1,m,d)}                 // tanpa tahun & jatuh di masa depan -> tahun lalu
    else{c=mk(ty,tm,d);if(c&&c>T)c=mk(tm==1?ty-1:ty,tm==1?12:tm-1,d)}    // "tanggal 25" padahal hari ini tgl 17 -> bulan lalu
    return c?iso(c):null;
  }
}
// ---- jenis transaksi ----
const RULES={
 income:[[3,/\b(terima|menerima|diterima|nerima|gaji|gajian|pemasukan|pendapatan|penghasilan|income|bonus|thr|komisi|cashback|honor|royalti|dividen)\b/],[3,/\b(transfer|uang|dana) masuk\b/],[2,/\b(dapat|dapet|mendapat|mendapatkan|dikasih|diberi|dikirimi|ditransfer|dibayar|jual|menjual|terjual|jualan|refund)\b/],[1,/\bdari (klien|pelanggan|customer|bos|kantor|client)\b/]],
 expense:[[3,/\b(beli|membeli|bli|beliin|bayar|membayar|byr|bayarin|pengeluaran|belanja|berbelanja|jajan|traktir|donasi|sedekah|infak|cicil|bayarkan)\b/],[3,/\b(transfer|uang|dana) keluar\b/],[2,/\b(makan|minum|sarapan|ngopi|isi|topup|top up|sewa|langganan|parkir|servis|service|ongkos|biaya)\b/]],
};
function detectType(h){
  if(/\b(tarik|ambil|pakai|pake)\b.*\btabungan\b|\btabungan\b.*\b(ditarik|diambil)\b/.test(h))return{type:'withdraw',score:3};
  if(/\b(nabung|menabung|tabung|menyimpan|setor|setoran)\b|\bke tabungan\b/.test(h))return{type:'save',score:3};
  const sc={income:0,expense:0};
  for(const t in RULES)for(const[w,re]of RULES[t])if(re.test(h))sc[t]+=w;
  if(sc.income>sc.expense)return{type:'income',score:sc.income};
  if(sc.expense>sc.income)return{type:'expense',score:sc.expense};
  return{type:'',score:0,tie:sc.income>0};
}
const FILLER=new Set(['saya','aku','gue','gw','tadi','barusan','sekarang','hari','ini','untuk','sebesar','senilai','seharga','sekitar','sejumlah','yang','pengeluaran','pemasukan','catat','tolong','mencatat','transaksi','rp','rupiah','kira-kira','sebanyak','dengan','seharga','kemarin','semalam','lalu']);
const EDGE=new Set(['untuk','dengan','sebesar','senilai','seharga','sekitar','sejumlah','dan','dari','ke','di','buat','sebanyak','yang']);

// ---- dompet: cocokkan nama/alias dompet dengan kata di ucapan ----
const WALLET_SYN={cash:['cash','tunai','kas'],gopay:['gopay','go pay'],ovo:['ovo'],dana:['dana'],shopeepay:['shopeepay','shopee pay','spay'],linkaja:['linkaja','link aja'],bca:['bca'],bri:['bri','brimo'],bni:['bni'],mandiri:['mandiri','livin'],jago:['jago'],seabank:['seabank','sea bank'],bsi:['bsi'],cimb:['cimb','octo'],permata:['permata'],blu:['blu']};
const AMBIG_W=new Set(['dana','kas','blu']);          // kata biasa juga: wajib didahului "pakai/dari/ke/..."
const NOT_WALLET_NEXT=new Set(['darurat','cadangan','pensiun','pendidikan','kuliah','liburan','nikah','haji','umrah','bersama','sosial','taktis','kecil']); // "dana darurat" dst bukan dompet
const CONN=new Set(['pakai','pake','menggunakan','dengan','via','lewat','dari','ke','di','pakainya','dompet','rekening','saldo']);
const nrm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function walletWords(w){
  const base=nrm(w.name),set=new Set([base,...String(w.kw||'').split(',').map(nrm)].filter(Boolean));
  for(const k in WALLET_SYN){const syn=WALLET_SYN[k];if(base.split(' ').includes(k)||syn.includes(base))syn.forEach(x=>set.add(x))}
  return[...set];
}
function findWallet(low,wallets){
  const hit=new Map();
  for(const w of wallets||[]){
    for(const kw of walletWords(w)){
      const parts=kw.split(' ');
      for(let i=0;i+parts.length<=low.length;i++){
        if(!parts.every((p,j)=>low[i+j]==p))continue;
        const conn=CONN.has(low[i-1]);
        if(parts.length==1&&AMBIG_W.has(kw)&&(!conn||NOT_WALLET_NEXT.has(low[i+1])))continue;
        const idx=[];for(let j=0;j<parts.length;j++)idx.push(i+j);if(conn&&['pakai','pake','menggunakan','dengan','via','lewat'].includes(low[i-1]))idx.push(i-1);
        hit.set(w.id,[...(hit.get(w.id)||[]),...idx]);
      }
    }
  }
  const ids=[...hit.keys()];
  return{id:ids.length==1?ids[0]:null,many:ids.length>1,idx:ids.length==1?hit.get(ids[0]):[]};
}

// ---- nominal dari teks notifikasi bank/e-wallet ----
// Angka berawalan Rp/IDR dianggap uang. Nomor rekening, nomor referensi, dan angka polos lain TIDAK pernah jadi nominal.
// Pengecualian: beberapa bank (SeaBank) menulis "sebesar 40.940" tanpa Rp. Itu hanya dipakai kalau tidak ada Rp sama sekali,
// angkanya berpemisah ribuan, dan tepat setelah kata penunjuk nominal. Aturan yang sama ada di MizanText.java.
function moneyNum(str){
  let s=String(str).replace(/[.,]+$/,'');
  const d=s.lastIndexOf('.'),c=s.lastIndexOf(','),cnt=(s.match(/[.,]/g)||[]).length;
  let dec=-1;
  if(d>=0&&c>=0)dec=Math.max(d,c);                       // 600.000,00 / 600,000.00 -> pemisah terakhir = desimal
  else if(cnt==1){const i=Math.max(d,c);if(s.length-i-1<=2)dec=i}   // 1 pemisah + 1-2 digit = desimal; 3 digit = ribuan
  return Math.round(+((dec>=0?s.slice(0,dec):s).replace(/[.,]/g,''))||0);
}
const BAL_BEFORE=/(?:sisa\s+)?(?:saldo|balance)(?!\s+(?:senilai|sebesar|sejumlah|nominal))(?:\s+[\w'’\/]+){0,3}(?:\s+saat\s+ini)?\s*[:\-=]?\s*$|\bmenjadi\s*$/i;   // "saldo senilai Rp.." = nominal transfer, BUKAN saldo akhir
const BAL_USED=/\b(?:dengan|pakai|menggunakan|via|dari|lewat|ke)\s+saldo[^:=]{0,30}$|\bsaldo(?:\s+[\w'’]+){0,2}\s+(?:bertambah|berkurang|ditambah|dipotong|terpotong)(?:\s+(?:sebesar|senilai|sejumlah))?\s*$/i;   // "dengan saldo DANA Rp.." dan "saldo kamu bertambah Rp.." = nominal transaksi
const FEE_BEFORE=/\b(?:biaya|admin|fee\b|denda|pajak|potongan|hemat|diskon|poin\b|kuota|limit|plafon|maksimal|maks)[\w\s]{0,18}[:\-=]?\s*$/i;
// Biaya hanya jadi nominal kalau memang itu transaksinya: "Biaya admin Rp15.000 telah didebit", "Pembayaran pajak Rp500.000".
const FEE_REAL=/\b(?:biaya|admin|denda|pajak)[\w\s]{0,18}[:\-=]?\s*$/i;
const FEE_PAID=/\b(?:didebit|didebet|dipotong|terpotong|dikenakan)\w*|\b(?:pembayaran|bayar|membayar)\s+(?:\w+\s+)?(?:pajak|denda|biaya)\b/i;
const isBal=b=>BAL_BEFORE.test(b)&&!BAL_USED.test(b);
// "Rp1,5 jt" / "Rp50rb"
function moneyUnit(s,u){
  if(!u)return moneyNum(s);
  s=s.replace(/[.,]+$/,'');const n=/^\d{1,3}([.,]\d{3})+$/.test(s)?+s.replace(/[.,]/g,''):+s.replace(',','.');
  return Math.round(n*(/^j/i.test(u)?1e6:1e3))||0;
}
const STRONG_BEFORE=/(?:senilai|sebesar|sejumlah|nominal|jumlah|total|menerima|diterima|dikirim|transfer|pembayaran|pembelian|top\s?up|tarik|setor|dana)\W{0,14}$/i;
const BARE_AMT=/\b(sebesar|senilai|sejumlah|nominal|menerima)(\s*:?\s*)(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?)(?![\d.,]*\d)(?!\s*(?:%|(?:poin|point|koin|coin|xp|usd|sgd|myr|eur|jpy|dolar|transaksi|orang|pengguna|item|pcs|kali|gb|mb|kg)\b))/gi;
function notifAmounts(text){
  const t=String(text||'').replace(/\s+/g,' '),re=/(?:\brp(?![a-z])\.?|\bidr(?![a-z]))\s*(\d[\d.,]*)(?:\s*(rb|ribu|jt|juta)\b)?/gi,keep=[],fees=[];let m;
  while((m=re.exec(t))){
    const v=moneyUnit(m[1],m[2]);if(!(v>0))continue;
    const before=t.slice(Math.max(0,m.index-36),m.index);
    if(isBal(before))continue;
    if(FEE_BEFORE.test(before)){if(FEE_REAL.test(before))fees.push({v,strong:true});continue}
    keep.push({v,strong:STRONG_BEFORE.test(before)});
  }
  if(!/(?:\brp(?![a-z])\.?|\bidr(?![a-z]))\s*\d/i.test(t))for(const b of t.matchAll(BARE_AMT)){
    const before=t.slice(Math.max(0,b.index-36),b.index)+b[1]+' ',v=moneyNum(b[3]);
    if(v>0&&!isBal(before)&&!FEE_BEFORE.test(before)&&!/\bsisa\s+saldo\b/i.test(before))keep.push({v,strong:true});
  }
  if(!keep.length&&FEE_PAID.test(t))keep.push(...fees);
  const vals=[...new Set(keep.map(x=>x.v))];
  if(vals.length==1)return{amt:vals[0],amts:vals,many:false};
  if(!vals.length)return{amt:0,amts:[],many:false};
  const st=[...new Set(keep.filter(x=>x.strong).map(x=>x.v))];
  return st.length==1?{amt:st[0],amts:[st[0]],many:false}:{amt:0,amts:vals,many:true};
}
function parseSpeech(text,cats,today,findCat,wallets){
  const heard=String(text||'').trim();
  const raw=normalize(heard).split(' ').filter(Boolean),low=raw.map(w=>w.toLowerCase());
  const out={heard,type:'',amt:0,amts:[],note:'',cat:null,date:today,dateExplicit:false,flags:{}};
  if(!low.length)return out;
  const skip=new Set(),used=new Set();
  const d=findDate(low,today,skip);if(d){out.date=d;out.dateExplicit=true}
  // kumpulkan semua frasa bilangan
  const cands=[],bare=[];
  for(let i=0;i<low.length;i++){
    if(skip.has(i))continue;
    const p=consume(low,i,skip);if(!p){continue}
    if(p.hasScale||p.rp||p.value>=1000){if(p.value>0&&p.value<1e12){cands.push(p);for(let j=p.start;j<=p.end;j++)used.add(j)}}else bare.push(p); // angka kecil tanpa satuan = jumlah barang, tetap di keterangan
    i=p.end;
  }
  const vals=[...new Set(cands.map(c=>c.value))];
  out.amts=vals;
  if(vals.length==1)out.amt=vals[0];
  else if(vals.length>1)out.flags.amtMany=true;
  else if(bare.length)out.flags.amtBare=bare.map(b=>b.value);
  if(!vals.length&&!bare.length)out.flags.amtNone=true;
  // dompet (kata dompet & penghubungnya ikut dibuang dari keterangan)
  if(wallets&&wallets.length){const f=findWallet(low,wallets);if(f.id){out.wallet=f.id;f.idx.forEach(i=>used.add(i))}else if(f.many)out.flags.walletMany=true}
  // jenis
  const h=' '+low.join(' ')+' ';
  const ty=detectType(h);out.type=ty.type;if(ty.tie)out.flags.typeTie=true;
  // kategori (hanya untuk pengeluaran, sesuai struktur data Mizan)
  const catText=raw.filter((w,i)=>!used.has(i)).join(' ');
  const fc=findCat||root.findCategory;const cid=fc?fc(catText,cats):null;
  if(!out.type&&cid&&!/\b(terima|gaji|masuk)\b/.test(h)){out.type='expense';out.flags.typeFromCat=true}
  if(out.type=='expense'){if(cid&&cats.some(c=>c.id==cid))out.cat=cid;else out.flags.catUnsure=true}
  if(!out.type&&!out.flags.typeTie)out.flags.typeNone=true;
  // keterangan: buang nominal, tanggal, dan kata pengisi
  let ws=raw.filter((w,i)=>!used.has(i)&&!skip.has(i)&&!FILLER.has(low[i]));
  const lw=a=>a.map(x=>x.toLowerCase());
  while(ws.length&&EDGE.has(lw(ws)[0]))ws.shift();
  while(ws.length&&EDGE.has(lw(ws)[ws.length-1]))ws.pop();
  let note=ws.join(' ').replace(/\s+/g,' ').trim();
  if(note)note=note[0].toUpperCase()+note.slice(1);
  out.note=note.slice(0,100);
  return out;
}
const api={parseSpeech,findWallet,notifAmounts,BARE_AMT,moneyNum,parseNumber:(t)=>{const l=normalize(t).toLowerCase().split(' ');const p=consume(l,0,new Set());return p?p.value:null}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof window!=='undefined'?window:globalThis);
