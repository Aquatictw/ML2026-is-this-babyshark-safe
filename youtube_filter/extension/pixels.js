'use strict';
globalThis.filterPixels={
 crop(v,canvas){
  const side=Math.min(v.videoWidth,v.videoHeight);
  if(!side || v.mediaKeys || v.readyState<2)return false;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(v,(v.videoWidth-side)/2,(v.videoHeight-side)/2,side,side,0,0,224,224);
  return true;
 },
 normalize(rgba){
  const n=224*224,x=new Float32Array(n*3);
  const mean=[.48145466,.4578275,.40821073],sd=[.26862954,.26130258,.27577711];
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)x[c*n+i]=(rgba[4*i+c]/255-mean[c])/sd[c];
  return x;
 },
 async encode(session,rgba){
  const feed=new ort.Tensor('float32',this.normalize(rgba),[1,3,224,224]);
  const out=(await session.run({pixel_values:feed},['image_embeds'])).image_embeds.data;
  const norm=Math.hypot(...out);
  if(!Number.isFinite(norm)||norm<1e-6)throw Error('invalid embedding');
  return Array.from(out,n=>n/norm);
 }
};
