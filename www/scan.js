// Membaca bukti bayar: OCR di perangkat (tanpa internet), lalu parsing nominal, tanggal, kategori.
const KW={c0:'ayam,gepuk,geprek,nasi,bakso,mie,sate,soto,warung,resto,cafe,kafe,kopi,coffee,teh,food,gofood,grabfood,shopeefood,kfc,mcd,bakery,roti,martabak,seblak,padang,makan,minum,sarapan,jajan,snack,cemilan,boba,ngopi,es teh,galon',
c1:'gojek,goride,gocar,grab,maxim,pertamina,pertalite,pertamax,spbu,bensin,bbm,parkir,tol,etoll,krl,mrt,transjakarta,kai,tiket kereta,ojek,ojol,taksi,taxi,angkot,bus,kereta,ongkos',
c2:'pln,listrik,token,pdam,air,indihome,telkomsel,pulsa,paket data,internet,wifi,bpjs,xl axiata,indosat,cicilan,tagihan,kos,kontrakan,sewa,asuransi',
c3:'indomaret,alfamart,alfamidi,superindo,hypermart,tokopedia,shopee,lazada,supermarket,minimarket,toko,belanja,sembako,kebutuhan,sabun,sampo,deterjen,pasar,baju,sepatu,celana',
c4:'bioskop,cinema,xxi,cgv,netflix,spotify,steam,game,karaoke,youtube premium,nonton,film,konser,wisata,liburan,hiburan'};
const BLN={jan:1,feb:2,peb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,agt:8,ags:8,aug:8,sep:9,okt:10,oct:10,nov:11,nop:11,des:12,dec:12};
function moneyIn(line){
  const out=[];
  for(const m of line.matchAll(/(rp|idr)?\.?\s*(\d{1,3}(?:\s?[.,]\s?\d{3})+|\d{3,9})(?:[.,]\d{2}(?!\d))?/gi)){
    const grouped=/[.,]/.test(m[2]);
    if(!m[1]&&!grouped)continue;
    const n=+m[2].replace(/\D/g,''); if(n>=100&&n<1e10)out.push(n);
  }
  return out;
}
function findAmount(lines){
  const bad=/kembali|change|tunai|cash|saldo|sub\s*total|diskon|discount|hemat|poin|admin|biaya|ppn|pajak|tax/i;
  const tiers=[/grand\s*total|total\s*(bayar|pembayaran|belanja|transaksi|tagihan)/i,/\btotal\b/i,/nominal|jumlah|amount/i];
  for(const re of tiers){
    const found=[];
    lines.forEach((l,i)=>{if(re.test(l)&&!/sub\s*total/i.test(l)){let v=moneyIn(l);if(!v.length&&lines[i+1]&&!bad.test(lines[i+1]))v=moneyIn(lines[i+1]);found.push(...v)}});
    const u=[...new Set(found)];
    if(u.length==1)return u[0];
    if(u.length>1)return null; // bertentangan: biar user yang isi
  }
  const u=[...new Set(lines.filter(l=>!bad.test(l)&&/\b(rp|idr)/i.test(l)).flatMap(moneyIn))];
  return u.length==1?u[0]:null;
}
function findDate(text,today){
  const out=new Set();
  const add=(y,m,d)=>{y=+y;m=+m;d=+d;if(y<100)y+=2000;const t=new Date(y,m-1,d);
    const s=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    if(t.getMonth()==m-1&&t.getDate()==d&&y>=2015&&s<=today)out.add(s)};
  for(const m of text.matchAll(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g))add(m[1],m[2],m[3]);
  for(const m of text.matchAll(/(?<![\d/.-])(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})(?!\d)/g))add(m[3],m[2],m[1]);
  for(const m of text.matchAll(/\b(\d{1,2})[\s-]+([a-z]{3,9})\.?[\s,-]+(20\d{2}|\d{2})\b/gi)){const b=BLN[m[2].slice(0,3).toLowerCase()];if(b)add(m[3],b,m[1])}
  return out.size==1?[...out][0]:null;
}
function findCategory(text,cats){
  const norm=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const t=' '+norm(text)+' ',toks=norm(text).split(' ');
  // kata kunci satu kata juga cocok dengan imbuhan ringan (makan -> makanan, parkir -> parkiran); frasa harus persis
  const hit=k=>k.includes(' ')?t.includes(' '+k+' '):toks.some(w=>w==k||(k.length>=4&&w.startsWith(k)&&w.length-k.length<=3));
  const score=cats.map(c=>({id:c.id,n:(c.kw??KW[c.id]??'').split(',').map(norm).filter(k=>k&&hit(k)).length})).sort((a,b)=>b.n-a.n);
  return score[0]?.n&&score[0].n>(score[1]?.n||0)?score[0].id:null;
}
function parseReceipt(text,cats,today){
  const lines=text.split('\n').map(l=>l.trim()).filter(Boolean);
  return{amt:findAmount(lines),date:findDate(text,today),cat:findCategory(text,cats),
    note:(lines.find(l=>(l.match(/[a-z]/gi)||[]).length>=5)||'').replace(/[^\p{L}\p{N} &.'-]/gu,'').trim().slice(0,60)};
}
let ocrWorker=null;
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)})}
async function prepare(file){
  const bmp=await createImageBitmap(file);
  const k=Math.min(2,Math.max(1,1400/bmp.width),2400/Math.max(bmp.width,bmp.height),Math.sqrt(4.5e6/(bmp.width*bmp.height))); // foto kamera 12MP+ diperkecil supaya OCR tidak lambat
  const c=document.createElement('canvas');c.width=bmp.width*k;c.height=bmp.height*k;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.filter='grayscale(1)';x.drawImage(bmp,0,0,c.width,c.height);bmp.close();return c;
}
async function readReceipt(file){
  if(!window.Tesseract)await loadScript('vendor/tesseract.min.js');
  if(!ocrWorker){
    const base=new URL('vendor/',location.href).href;
    ocrWorker=Tesseract.createWorker('ind',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base.slice(0,-1),gzip:false,errorHandler:()=>{}})
      .catch(e=>{ocrWorker=null;throw e});
  }
  const w=await ocrWorker;
  const{data}=await w.recognize(await prepare(file));
  return data.text;
}
