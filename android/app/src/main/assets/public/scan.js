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
// Semua calon nominal, dari yang paling kuat. Dipakai findAmount, dan jadi pilihan ketuk di form kalau isinya bertentangan.
function amountOptions(lines){
  const bad=/kembali|change|tunai|cash|saldo|sub\s*total|diskon|discount|hemat|poin|admin|biaya|ppn|pajak|tax/i;
  const notTotal=/sub\s*total|total\s*(item|qty|barang|pcs|jumlah barang|diskon|disc|hemat|potongan|poin|point|ppn|pajak|tax|kembali|voucher|promo)/i; // "TOTAL DISKON" bukan yang dibayar
  const tiers=[/grand\s*total|total\s*(bayar|pembayaran|belanja|transaksi|tagihan)/i,/\btotal\b/i,/nominal|jumlah|amount/i];
  let blank=false; // ada baris total, tapi angkanya tidak terbaca
  for(const re of tiers){
    const found=[];
    lines.forEach((l,i)=>{if(re.test(l)&&!notTotal.test(l)){let v=moneyIn(l);if(!v.length&&lines[i+1]&&!bad.test(lines[i+1]))v=moneyIn(lines[i+1]);if(!v.length)blank=true;found.push(...v)}});
    const u=[...new Set(found)];
    if(u.length>1){ // uang tunai dikurangi kembalian = yang benar-benar dibayar
      const one=r=>{const v=[...new Set(lines.filter(l=>r.test(l)).flatMap(moneyIn))];return v.length==1?v[0]:null};
      const cash=one(/^\W*(tunai|cash|bayar)\b/i),back=one(/^\W*(kembali|change)/i);
      if(cash&&back&&u.includes(cash-back))return[cash-back];
    }
    if(u.length)return u;
  }
  if(blank&&new Set(lines.flatMap(moneyIn)).size>2)return[]; // nota berisi banyak barang: jangan menebak dari harga barang
  return[...new Set(lines.filter(l=>!bad.test(l)&&/\b(rp|idr)\.?\s*\d/i.test(l)).flatMap(moneyIn))];
}
function findAmount(lines){const u=amountOptions(lines);return u.length==1?u[0]:null} // bertentangan: biar user yang pilih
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
  const opts=amountOptions(lines);
  return{amt:opts.length==1?opts[0]:null,opts:opts.slice(0,4),date:findDate(text,today),cat:findCategory(text,cats),
    note:(lines.find(l=>(l.match(/[a-z]/gi)||[]).length>=5)||'').replace(/[^\p{L}\p{N} &.'-]/gu,'').trim().slice(0,60)};
}
// Buang tulisan semu dari meja atau bayangan di sekitar nota: baris yang sangat tidak yakin, dan potongan pendek di tepi baris.
function cleanLines(lines){
  const junk=w=>w.confidence<50&&w.text.length<4&&!/\d/.test(w.text);
  return lines.filter(l=>l.confidence>=(/\d/.test(l.text)?20:35)||/total/i.test(l.text)).map(l=>{
    const w=[...l.words];while(w.length&&junk(w[0]))w.shift();while(w.length&&junk(w[w.length-1]))w.pop();
    return w.map(v=>v.text).join(' ')}).filter(Boolean).join('\n');
}
let ocrWorker=null;
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)})}
// Skala foto untuk OCR. Struk panjang butuh sisi panjang yang besar: kalau dikecilkan ke 2400px angkanya tinggal belasan piksel.
function ocrScale(w,h){
  const up=Math.min(2,Math.max(1,1400/w)),long=h>w*2.2; // gambar kecil diperbesar, foto kamera dibatasi supaya tidak lambat
  return Math.min(up,(long?9000:3600)/Math.max(w,h),Math.sqrt(8e6/(w*h)));
}
// Ratakan cahaya: tiap piksel dibandingkan dengan warna kertas di sekitarnya, jadi bagian yang kena bayangan tetap terbaca.
// Memakai selisih mutlak, sehingga tulisan terang di latar gelap (mode gelap) ikut jadi hitam di atas putih.
function flatten(px,w,h){
  const B=32,gw=Math.ceil(w/B),gh=Math.ceil(h/B),g=new Uint8Array(w*h),raw=new Float32Array(gw*gh),bg=new Float32Array(gw*gh);
  for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=(px[j]*77+px[j+1]*150+px[j+2]*29)>>8;
  const H=new Uint16Array(256);let even=0;
  for(let by=0;by<gh;by++)for(let bx=0;bx<gw;bx++){
    H.fill(0);let n=0;
    for(let y=by*B;y<Math.min(h,by*B+B);y+=2)for(let x=bx*B;x<Math.min(w,bx*B+B);x+=2){H[g[y*w+x]]++;n++}
    let c=0,v=0;while(v<255&&(c+=H[v])*2<n)v++;raw[by*gw+bx]=v;
    if((H[v]+(H[v-1]||0)+(H[v+1]||0))>=n*.98)even++;
  }
  if(even>gw*gh*.35){ // screenshot: latarnya sudah rata, dan angka besar justru rusak kalau diratakan
    for(let i=0;i<g.length;i++)px[i*4]=px[i*4+1]=px[i*4+2]=g[i];return;
  }
  const near=[];
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){ // median 3x3 supaya blok yang penuh huruf tebal tidak dikira kertas
    near.length=0;for(let j=Math.max(0,y-1);j<=Math.min(gh-1,y+1);j++)for(let i=Math.max(0,x-1);i<=Math.min(gw-1,x+1);i++)near.push(raw[j*gw+i]);
    near.sort((a,b)=>a-b);bg[y*gw+x]=near[near.length>>1];
  }
  for(let y=0;y<h;y++){
    const fy=Math.min(gh-1,Math.max(0,(y+.5)/B-.5)),y0=fy|0,y1=Math.min(gh-1,y0+1),ty=fy-y0;
    for(let x=0;x<w;x++){
      const fx=Math.min(gw-1,Math.max(0,(x+.5)/B-.5)),x0=fx|0,x1=Math.min(gw-1,x0+1),tx=fx-x0;
      const b=(bg[y0*gw+x0]*(1-tx)+bg[y0*gw+x1]*tx)*(1-ty)+(bg[y1*gw+x0]*(1-tx)+bg[y1*gw+x1]*tx)*ty;
      const i=y*w+x,d=Math.abs(g[i]-b)/Math.max(b,70),v=255*(1-Math.min(1,Math.max(0,(d-.08)*1.9)));
      px[i*4]=px[i*4+1]=px[i*4+2]=v;px[i*4+3]=255;
    }
  }
}
async function prepare(file){
  const bmp=await createImageBitmap(file),k=ocrScale(bmp.width,bmp.height);
  const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);
  const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(bmp,0,0,c.width,c.height);bmp.close();
  const d=x.getImageData(0,0,c.width,c.height);flatten(d.data,c.width,c.height);x.putImageData(d,0,0);return c;
}
async function readReceipt(file){
  if(!window.Tesseract)await loadScript('vendor/tesseract.min.js');
  if(!ocrWorker){
    const base=new URL('vendor/',location.href).href;
    ocrWorker=Tesseract.createWorker('ind',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base.slice(0,-1),gzip:false,errorHandler:()=>{}})
      .catch(e=>{ocrWorker=null;throw e});
  }
  const w=await ocrWorker;
  const{data}=await w.recognize(await prepare(file),{},{text:true,blocks:true});
  return cleanLines((data.blocks||[]).flatMap(b=>b.paragraphs).flatMap(p=>p.lines))||data.text;
}
