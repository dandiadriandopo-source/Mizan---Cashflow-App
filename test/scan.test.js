const test=require('node:test'),assert=require('node:assert'),app=require('./_app');
const {run}=app({tx:[]});
const baca=t=>run(`parseReceipt(${JSON.stringify(t)},db.cats,'2026-12-29')`);
const barang='INDOMIE GORENG\n2 x 3.500 7.000\nBERAS 5KG\n1 x 78.500 78.500\nGULA\n1 x 17.000 17.000\n';
test('total diskon dan total item tidak bertabrakan dengan total bayar',()=>{
 assert.equal(baca(barang+'TOTAL ITEM 4\nTOTAL DISKON 2.500\nTOTAL 100.000').amt,100000);
});
test('dua total berbeda diputuskan oleh tunai dikurangi kembali',()=>{
 assert.equal(baca(barang+'TOTAL BELANJA 102.500\nTOTAL BAYAR 100.000\nTUNAI 150.000\nKEMBALI 50.000').amt,100000);
});
test('dua total berbeda tanpa petunjuk jadi pilihan, bukan tebakan',()=>{
 const r=baca(barang+'TOTAL BELANJA 102.500\nTOTAL BAYAR 100.000');
 assert.equal(r.amt,null);assert.deepEqual(r.opts,[102500,100000]);
});
test('total yang tidak terbaca tidak diganti harga satu barang',()=>{
 assert.equal(baca('SAUS ABC\n3 x 78.500 rp\nBERAS\n2 x 26.100 ad\nGULA Rp 17.000\nTOTAL Aa\nTUNAI r').amt,null);
});
test('bukti transfer dengan satu nominal Rp tetap terbaca',()=>{
 assert.equal(baca('Transfer berhasil\nRp 50.000\n12 Nov 2026').amt,50000);
 assert.equal(baca('Pembayaran QRIS\nTotal\nRp 25.500').amt,25500);
});
test('foto nota panjang tidak dikecilkan sampai angkanya hilang',()=>{
 assert.ok(run('ocrScale(1080,6500)')>=1);
 const k=run('ocrScale(3000,4000)');assert.ok(4000*k>3000&&12e6*k*k<=8.1e6);
});
test('screenshot berlatar polos tidak diubah',()=>{
 assert.deepEqual(run(`(()=>{const p=new Uint8ClampedArray(128*128*4).fill(255);for(let i=0;i<40;i++)p[i*4]=p[i*4+1]=p[i*4+2]=20;flatten(p,128,128);return[p[0],p[4*60]]})()`),[20,255]);
});
test('bayangan diratakan, dan latar gelap dibalik jadi terang',()=>{
 const r=run(`(()=>{const w=192,h=64,mk=f=>{const p=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=f(x,y),i=(y*w+x)*4;p[i]=p[i+1]=p[i+2]=v;p[i+3]=255}flatten(p,w,h);return(x,y)=>p[(y*w+x)*4]};
  const ink=(x,y)=>y%16<3&&x%8<4;
  const a=mk((x,y)=>(230-x*.7)*(ink(x,y)?.35:1)),b=mk((x,y)=>ink(x,y)?235:25);
  return[a(5,33),a(1,33),a(181,40),a(177,33),b(101,40),b(97,33)]})()`);
 r.forEach((v,i)=>i==1||i==3||i==5?assert.ok(v<90,i+':'+v):assert.ok(v>180,i+':'+v));
});
