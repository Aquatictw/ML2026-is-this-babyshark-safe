(()=>{
 'use strict';
 let pending=null;
 function warm(){
   if(!pending){
     ort.env.wasm.numThreads=1;
     ort.env.wasm.simd=true;
     ort.env.wasm.wasmPaths=chrome.runtime.getURL('');
     pending=ort.InferenceSession.create(chrome.runtime.getURL('vision.onnx'),{executionProviders:['wasm']});
     pending.catch(()=>{pending=null});
   }
   return pending;
 }
 function classify(x,model=globalThis.__filterModel){
   if(!x||x.length!==512||!x.every(Number.isFinite))return null;
   let v=model.b;
   for(let i=0;i<512;i++)v+=model.w[i]*x[i];
   return 1/(1+Math.exp(-v));
 }
 function createBlockGate(model=globalThis.__filterModel){
   let first=-1,second=-1,count=0;
   const sum=new Float64Array(3);
   let latest=null;
   return {get latest(){return latest},reset(){
     first=second=-1; count=0;sum.fill(0);latest=null;
   },update(score,x){
     if(!Number.isFinite(score)||score<0||score>1||!x||x.length!==512||!x.every(Number.isFinite))return false;
     if(score>first){second=first;first=score}
     else if(score>second)second=score;
     count++;
     // Accumulate the three D warning logits on the observed prefix only.
     // Ridge projection and D coefficients are composed at export time.
     const logits=model.dWeights.map((w,k)=>{
       for(let j=0;j<512;j++)sum[k]+=w[j]*x[j];
       return model.dBias[k]+sum[k]/count;
     });
     const max=Math.max(...logits), exp=logits.map(a=>Math.exp(a-max));
     const d=exp[2]/(exp[0]+exp[1]+exp[2]);
     const combined=count<2?-1:(1-model.dRatio)*(first+second)/2+model.dRatio*d;
     latest={count,d,combined};
     return count>=2 && combined>=model.threshold;
   }};
 }
 function createPlaybackWindow(){
   let elapsed=0,last=null;
   return {interrupt(){last=null},advance(t){
     if(last!==null&&t>last&&t-last<=.55)elapsed+=t-last;
     last=t;
     return elapsed>=35;
   },get seconds(){return elapsed},get passed(){return elapsed>=35}};
 }
 function monitor(video,valid,onBlock,report=()=>{},playback=createPlaybackWindow()){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=224;
   const gate=createBlockGate();
   let stopped=false,retry=false,busy=false,generation=0,session=null;
   let next=playback.seconds+1.5,interval;
   function reset(){
     generation++;gate.reset();playback.interrupt();next=playback.seconds+1.5;
   }
   const events=['seeking','emptied','ended','pause'];
   function stop(){
     if(stopped)return;
     stopped=true;clearInterval(interval);
     for(const e of events)video.removeEventListener(e,reset);
     reset();canvas.width=canvas.height=0;
   }
   function fail(e){
     if(stopped)return;
     report('無法分析 '+String(e?.message||e).slice(0,150));stop();
   }
   function tick(){
     if(stopped)return;
     if(!valid()){retry=true;stop();return}
     if(video.paused||video.ended||video.seeking||video.readyState<2||!video.videoWidth)return;
     if(playback.advance(video.currentTime)){stop();report('已播放 35 秒，放行');return}
     if(busy||!session||playback.seconds<next)return;
     const gen=generation;
     try{
       if(!filterPixels.crop(video,canvas))return;
       const pixels=canvas.getContext('2d').getImageData(0,0,224,224).data;
       const time=playback.seconds;
       do{next+=3}while(next<time+1.5);
       busy=true;
       filterPixels.encode(session,pixels).then(x=>{
         if(stopped || gen!==generation || !valid() || video.paused || video.ended || video.seeking)return;
         if(playback.advance(video.currentTime)){stop();report('已播放 35 秒，放行');return}
         const s=classify(x);
         if(s===null)return;
         const hit=gate.update(s,x);
         report('畫面分析 '+time.toFixed(1)+' 秒 ｜ D '+gate.latest.d.toFixed(3)+' ｜ '+(gate.latest.count<2?'等待第二張':gate.latest.combined.toFixed(3)));
         if(hit){stop();onBlock()}
       }).catch(fail).finally(()=>{busy=false});
     }catch(e){fail(e)}
   }
   events.forEach(e=>video.addEventListener(e,reset));
   interval=setInterval(tick,60);
   warm().then(s=>{session=s}).catch(fail);
   return {stop,get retry(){return retry},get stopped(){return stopped}};
 }
 globalThis.__screenAnalysis={monitor,classify,createBlockGate,createPlaybackWindow};
})();
