(() => {
 'use strict';
 const $=(s,root=document)=>root.querySelector(s), all=(s,root=document)=>[...root.querySelectorAll(s)];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),small=matchMedia('(max-width:760px)');
 const economical=navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||'');
 const mod=(n,k=4)=>((n%k)+k)%k,clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
 const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
 const select=(items,id)=>items.forEach((el,i)=>press(el,i===id));
 const src=name=>'optics/'+name+'.webp';
 function load(img){
   if(img.hasAttribute('src'))return;
   img.decoding='async';
   img.src=img.hasAttribute('data-trio-image')?'../media10/mobile-000.webp':src(img.dataset.img);
 }
 function near(el,fn,margin='200px'){
   if(!('IntersectionObserver' in window)){fn();return}
   const observer=new IntersectionObserver(entries=>{
     if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();fn()}
   },{rootMargin:margin});
   observer.observe(el);
 }
 const jobs=new Map();
 function stop(key){cancelAnimationFrame(jobs.get(key));jobs.delete(key)}
 function animate(key,a,b,ms,draw){
   stop(key);
   if(reduced.matches||a===b||document.hidden){draw(b);return}
   const start=performance.now();
   function frame(now){
     const t=clamp((now-start)/ms,0,1);
     draw(a+(b-a)*t*t*(3-2*t));
     if(t<1)jobs.set(key,requestAnimationFrame(frame));else jobs.delete(key)
   }
   jobs.set(key,requestAnimationFrame(frame));
 }
 function keys(el,fn){
   el.addEventListener('keydown',e=>{
     if(e.altKey||e.metaKey||e.ctrlKey)return;
     const d={ArrowRight:1,ArrowLeft:-1,ArrowUp:1,ArrowDown:-1}[e.key];
     if(d){e.preventDefault();fn(d)}
   });
 }
 // Read the geometry once on press. Coalesce pointer movements to the next paint.
 function gesture(el,{start,move,end,cancel,tap}){
   let p=null,raf=0;
   function paint(){raf=0;if(p)move?.(p.dx,p.dy,p.e)}
   function finish(e,aborted){
     if(!p||p.id!==e.pointerId)return;
     if(raf){cancelAnimationFrame(raf);raf=0;if(!aborted)paint()}
     const last=p;p=null;
     if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
     if(aborted)cancel?.();
     else if(last.moved)end?.(last.dx,last.dy);
     else tap?.();
   }
   el.addEventListener('pointerdown',e=>{
     if(!e.isPrimary||e.button!==0||p||e.target.closest('a,button,input')&&!el.matches('button'))return;
     p={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,dx:0,dy:0,e};
     el.setPointerCapture(e.pointerId);start?.(e);
   });
   el.addEventListener('pointermove',e=>{
     if(!p||p.id!==e.pointerId)return;
     p.dx=e.clientX-p.x;p.dy=e.clientY-p.y;p.e=e;
     if(Math.hypot(p.dx,p.dy)>5)p.moved=true;
     if(p.moved&&move&&!raf)raf=requestAnimationFrame(paint);
   });
   el.addEventListener('pointerup',e=>finish(e,false));
   el.addEventListener('pointercancel',e=>finish(e,true));
   el.addEventListener('lostpointercapture',e=>finish(e,true));
   if(tap&&el.matches('button'))el.addEventListener('click',e=>{if(e.detail===0)tap()});
 }
 function swipe(el,fn,tap){gesture(el,{end(dx,dy){if(Math.abs(dx)>Math.max(30,Math.abs(dy)))fn(dx<0?1:-1)},tap})}
 if(location.protocol==='file:')all('[data-trio]').forEach(a=>a.href='../index.html'+a.hash);
 else if(isSecureContext&&'serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('../sw.js').catch(()=>{}),{once:true});
 const header=$('header'),menu=$('#menu'),links=all('nav a,.tools .small');
 function expand(open){
   header.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));
   menu.setAttribute('aria-label',open?'收起导航':'展开导航');
 }
 menu.onclick=()=>expand(!header.classList.contains('open'));
 document.addEventListener('click',e=>{if(header.classList.contains('open')&&!e.target.closest('#menu'))expand(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&header.classList.contains('open')){expand(false);menu.focus()}});
 header.addEventListener('focusout',e=>{if(e.relatedTarget&&!header.contains(e.relatedTarget))expand(false)});
 const sections=links.map(a=>$(a.hash));
 let tops=[],current=-1,scrolled=false,scrollFrame=0;
 function track(){
   scrollFrame=0;
   const y=scrollY,at=y+innerHeight*.34;
   if((y>22)!==scrolled){scrolled=y>22;header.classList.toggle('scrolled',scrolled)}
   let i=0;while(tops[i+1]<=at)i++;
   if(i!==current){
     links[current]?.removeAttribute('aria-current');
     links[i].setAttribute('aria-current','location');current=i;
   }
 }
 function measure(){tops=sections.map(s=>s.getBoundingClientRect().top+scrollY);track()}
 window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(track)},{passive:true});
 window.addEventListener('resize',measure,{passive:true});
 if('ResizeObserver' in window)new ResizeObserver(measure).observe(document.body);
 measure();
 // Only the pixels which change are drawn. Each sheet is decoded once on demand.
 const sheets=new Map();
 function sheet(name){
   if(sheets.has(name))return sheets.get(name);
   const img=new Image();img.decoding='async';
   const entry={img,done:false,waiting:new Set()};sheets.set(name,entry);
   img.onload=async()=>{
     try{await img.decode()}catch{}
     entry.done=true;entry.waiting.forEach(paint=>paint());entry.waiting.clear()
   };
   img.onerror=()=>{entry.waiting.clear();sheets.delete(name)};
   img.src=src(name);return entry;
 }
 function patch(host,name,cols,w,h,x,y,width,height,defaultFrame,baseW=1200,baseH=1200){
   const el=document.createElement('canvas');el.width=w;el.height=h;el.hidden=true;el.setAttribute('aria-hidden','true');
   Object.assign(el.style,{left:x/baseW*100+'%',top:y/baseH*100+'%',width:width/baseW*100+'%',height:height/baseH*100+'%'});
   host.append(el);
   const ctx=el.getContext('2d');
   let requested=defaultFrame,painted=defaultFrame;
   function paint(){
     if(!ctx||painted===requested)return;
     if(requested===defaultFrame){el.hidden=true;painted=defaultFrame;return}
     const entry=sheet(name);
     if(!entry.done){entry.waiting.add(paint);return}
     const sx=requested%cols*w,sy=Math.floor(requested/cols)*h;
     ctx.clearRect(0,0,w,h);ctx.drawImage(entry.img,sx,sy,w,h,0,0,w,h);
     painted=requested;el.hidden=false;
   }
   return frame=>{requested=frame;paint()};
 }
 const hero=$('.three'),teeth=patch(hero,'drive',5,340,130,266,805,392,150,0);
 const eye=patch(hero,'eye',4,200,182,449,344,302,275,0);
 const lever=patch(hero,'cap',3,154,117,292,310,175,133,8);
 const faces=all('.kit.front').map(el=>({
   lens:patch(el,'iris',4,225,225,417,417,366,366,0),
   gate:patch(el,'slide',3,169,187,224,430,195,216,8),
   mark:patch(el,'stamp',4,102,104,425,821,138,141,0)
 }));
 const views=[
  ['街拍','street','QuickSnap · 32 mm','下坡就是海。','把一次性相机的镜片，带回街头。','等一等。等骑车人离开树荫，红色外套刚好落在阳光里，再按快门。'],
  ['近摄','macro','N-BK7 · 20 mm','水滴里，藏着天光。','再靠近一点，看一场雨留下了什么。','试试逆光。从距前盖约 5 cm 的位置开始，前后微移相机，再转动调焦环，找清水珠的边缘。距离为设计估算。'],
  ['光谱','bars','FunSaver · 500 线/mm','一盏灯，两道虹。','让光栅把一点白光，铺成两道彩带。','找一盏独自亮着的白灯。把它放在画面中间，在两侧留出一片夜色，给彩带留点空间。'],
  ['针孔','dot','金属针孔片 · Ø 0.20 mm','把海，拍慢一点。','不用镜片。给一束光，多一点时间。','把相机固定好，让礁石留在画面里。试着延长曝光，看看海浪从什么时候开始，变成一片雾。']
 ];
 const poses=all('.pose'),angles=all('.angles button'),badge=$('.badge');
 const dial=$('.dial'),drum=$('.drum'),marks=all('.drum span'),modes=all('.modes button'),thumbs=all('.strip button');
 const stills=all('.stills img[data-scene]'),caption=$('.caption'),lightbox=$('#lightbox'),big=$('.frame img');
 const picker=$('.picker'),gateButtons=all('.picker button'),handles=all('.toggle');
 let pose=0,wanted=0,gate=1,opened=true,mode=0,spin=0,destination=0,heroVisible=true,coverVisible=false,storyVisible=false;
 const preload=names=>names.forEach(sheet);
 function render(){
   const slot=mod(spin),step=Math.round(gate*8);
   if(heroVisible&&pose===0){
     teeth(mod(Math.round(spin*140),10));
     eye(step<8?24+step:Math.round(slot*6)%24);
     lever(step);
   }
   for(let i=0;i<2;i++){
     if(i===0?(!heroVisible||pose!==1):!coverVisible)continue;
     const p=faces[i];p.lens(step<8?16+step:Math.round(slot*4)%16);
     p.mark(Math.round(slot*4)%16);p.gate(step);
   }
   if(storyVisible&&!small.matches)drum.style.transform='rotate('+(-spin*90)+'deg)';
 }
 function visibility(el,assign){
   if(!('IntersectionObserver' in window)){assign(true);return}
   new IntersectionObserver(([e])=>{assign(e.isIntersecting);if(e.isIntersecting)render()},{rootMargin:'80px 0px'}).observe(el)
 }
 visibility($('#top'),v=>heroVisible=v);
 visibility($('#cover'),v=>coverVisible=v);
 visibility($('#experience'),v=>storyVisible=v);
 small.addEventListener?.('change',render);
 let badgeTime;
 function notify(text){
   clearTimeout(badgeTime);badge.textContent=text;badge.classList.add('on');
   badgeTime=setTimeout(()=>badge.classList.remove('on'),1400)
 }
 function showPose(index){
   const i=wanted=mod(index,3),img=$('img',poses[i]);
   if(i)load(img);
   function reveal(){
     if(i!==wanted)return;
     pose=i;select(angles,i);
     poses.forEach((p,j)=>{p.inert=i!==j;p.classList.toggle('on',i===j);p.setAttribute('aria-hidden',String(i!==j))});
     badge.classList.remove('on');render();
   }
   if(img.complete&&img.naturalWidth)reveal();else img.addEventListener('load',reveal,{once:true});
 }
 angles.forEach((b,j)=>{
   b.onclick=()=>showPose(j);
   if(j)b.onpointerenter=b.onfocus=()=>load($('img',poses[j]));
 });
 keys($('.angles'),d=>{showPose(wanted+d);angles[wanted].focus()});
 swipe($('.product'),d=>showPose(wanted+d),()=>showPose(wanted+1));
 function describe(el,v){$('.optical',el).replaceChildren(v[0],document.createElement('i'),v[2]);$('h3',el).textContent=v[3]}
 function updateLightbox(){
   big.src=src('still-'+mode);big.alt=stills[mode].alt;describe($('.info'),views[mode]);$('.tip').textContent=views[mode][5];
 }
 function scene(img,id,low=false){
   const file=src((small.matches||economical?'scene-':'still-')+id);
   if(img.getAttribute('src')===file)return;
   img.decoding='async';img.fetchPriority=low?'low':'auto';img.src=file
 }
 let photoReady=false;
 function showPhoto(){
   if(!photoReady)return;
   const i=mode,img=stills[i];scene(img,i);
   function swap(){
     if(i!==mode)return;
     stills.forEach((s,j)=>{s.classList.toggle('on',j===i);s.setAttribute('aria-hidden',String(i!==j))});
     describe(caption,views[i]);$('.poem').textContent=views[i][4];$('.plate span').textContent='0'+(i+1);
     if(storyVisible&&!reduced.matches&&caption.animate){
       caption.getAnimations().forEach(a=>a.cancel());
       caption.animate([{opacity:.18,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:315,easing:'ease-out'});
     }
   }
   if(img.complete&&img.naturalWidth)swap();else img.onload=swap;
 }
 function warmStory(){
   if(photoReady)return;
   photoReady=true;all('.strip img').forEach(load);showPhoto()
 }
 near($('.story'),warmStory,'12px');
 all('a[href="#experience"]').forEach(a=>{a.onpointerenter=a.onfocus=a.onclick=warmStory});
 near($('.story'),()=>{if(!economical)stills.forEach((img,j)=>{if(j!==mode)scene(img,j,true)})},'0px');
 near($('#cover'),()=>load($('.portrait img')));
 near($('#focus'),()=>all('.edge img').forEach(load));
 near($('#compare'),()=>all('.pair img').forEach(load));
 function display(n){
   mode=mod(n);const v=views[mode];
   select(modes,mode);select(thumbs,mode);marks.forEach((s,j)=>s.classList.toggle('chosen',j===mode));
   $('.hub em').textContent='0'+(mode+1);$('.hub b').textContent=v[0];
   dial.setAttribute('aria-valuenow',mode+1);dial.setAttribute('aria-valuetext',v[0]);
   $('.readout i').className='symbol '+v[1];$('.readout span').textContent=v[0];
   showPhoto();if(lightbox.open)updateLightbox();
 }
 function moveTo(n){spin=n;render()}
 function choose(n,origin='photo',exact=false){
   destination=exact?n:n+4*Math.round((spin-n)/4);
   if(mod(n)!==mode)display(n);
   if(origin==='hero')notify(views[mode][0]+'  ·  '+(opened?views[mode][2]:'已合上'));
   animate('drum',spin,destination,Math.abs(spin-destination)<.7?185:385,moveTo)
 }
 const next=d=>choose(destination+d,'photo',true);
 [modes,thumbs].forEach(list=>list.forEach((b,j)=>b.onclick=()=>choose(j)));
 keys(dial,next);
 dial.addEventListener('keydown',e=>{
   if(!['Home','End',' ','Enter'].includes(e.key))return;
   e.preventDefault();if(e.key==='Home')choose(0);else if(e.key==='End')choose(3);else next(1)
 });
 function follow(n){moveTo(n);if(mod(Math.round(n))!==mode)display(Math.round(n))}
 const snap=()=>choose(Math.round(spin),'photo',true);
 let startSpin,radius,previous,circle;
 const theta=e=>Math.atan2(e.clientY-radius.y,e.clientX-radius.x)/Math.PI;
 gesture(dial,{
   start(e){
     stop('drum');startSpin=spin;
     const r=dial.getBoundingClientRect();radius={x:r.left+r.width/2,y:r.top+r.height/2,w:r.width};
     previous=theta(e);circle=Math.hypot(e.clientX-radius.x,e.clientY-radius.y)>r.width*.28;
   },
   move(dx,dy,e){
     if(!circle)follow(startSpin+dx/radius.w*2.5);
     else{
       const a=theta(e);if(Math.hypot(e.clientX-radius.x,e.clientY-radius.y)>radius.w*.16)follow(spin-(mod(a-previous+1,2)-1)*2);
       previous=a;
     }
   },end:snap,cancel:snap,tap:()=>next(1)
 });
 function enlarge(){updateLightbox();lightbox.showModal()}
 $('.zoom').onclick=enlarge;swipe($('.story'),next,enlarge);swipe(big,next);keys(lightbox,next);
 all('.lightTools button').forEach((b,j)=>b.onclick=()=>next(j?1:-1));
 function prepareButton(el,kind){
   const oblique=!!el.closest('.three');
   const warm=()=>preload(oblique?(kind==='gate'?['cap','eye']:['drive','eye']):(kind==='gate'?['slide','iris']:['stamp','iris']));
   el.addEventListener('pointerenter',e=>{
     warm();if(!el.closest('.product')||e.pointerType!=='mouse')return;
     notify(kind==='gate'?(opened?'拨动合盖':'打开拨盖'):oblique?'左右拨动换挡':'点按小窗换挡');
   });
   el.addEventListener('focus',warm);return warm;
 }
 function moveGate(n){gate=clamp(n,0,1);render()}
 function setGate(open,fromHero=false){
   opened=open;
   select(gateButtons,open?0:1);handles.forEach(b=>press(b,open));picker.classList.toggle('shut',!open);
   const text=open?'已打开':'已合上';$('.readout span:last-child').textContent=text;
   if(fromHero)notify(text+'  ·  '+views[mode][0]);
   animate('gate',gate,+open,330,moveGate)
 }
 gateButtons.forEach((b,i)=>{prepareButton(b,'gate');b.onclick=()=>setGate(i===0)});
 handles.forEach(el=>{
   let start,width;const inHero=!!el.closest('.product'),warm=prepareButton(el,'gate');
   gesture(el,{
     start(){warm();stop('gate');start=gate;width=el.parentElement.clientWidth},
     move(dx,dy){moveGate(start+(dy-dx)*6.2/width)},
     end(){setGate(gate>=.5,inHero)},cancel(){setGate(opened)},tap:()=>setGate(!opened,inHero)
   })
 });
 all('.wheel').forEach(el=>{
   const origin=el.closest('.product')?'hero':'cover',warm=prepareButton(el,'wheel');
   const step=d=>choose(destination+d,origin,true);let start,width;
   gesture(el,{
     start(){warm();stop('drum');start=spin;width=el.parentElement.clientWidth},
     move(dx){follow(start+dx*6/width)},
     end(){choose(Math.round(spin),origin,true)},cancel:snap,tap:()=>step(1)
   });
   keys(el,step);
 });
 const finder=$('#finder'),finderSlider=$('.finderLine input'),targets=all('.target');
 const petal=$('.petal'),bead=$('.bead'),hint=$('.viewer .hint');
 function simulate(a){
   if(!finder.open)return;
   finderSlider.value=a;
   const distance=Math.min(Math.abs(a-16),Math.abs(a-56));
   const focused=distance<=4?(a<36?0:1):-1;
   const intensity=x=>Math.exp(-Math.pow((a-x)/15,2));
   petal.style.opacity=intensity(16);bead.style.opacity=intensity(56);
   if(simulate.last!==focused){
     simulate.last=focused;select(targets,focused);
     hint.textContent=focused<0?'拖动滑块，或点按画面中的对焦框':focused===0?'花瓣合焦':'水珠合焦';
     finderSlider.setAttribute('aria-valuetext',focused<0?'微调中':hint.textContent)
   }
 }
 const edge=$('.edge'),slider=$('#focusInput'),moves=$('.moves'),ticks=$('.ticks'),scale=all('.scale button');
 const travel=patch(moves,'travel',1,860,70,0,236,960,78,12,960,384);
 const angleLabel=$('.digits output'),distance=$('.digits strong');
 for(let j=0;j<73;j++)ticks.append(document.createElement('i'));
 function focusAt(value){
   const a=Math.round(clamp(value,0,72)),mm=(a/36).toFixed(2);
   if(a===focusAt.last)return;
   focusAt.last=a;slider.value=a;angleLabel.textContent=a+'°';distance.textContent=mm;
   slider.setAttribute('aria-valuetext',a+' 度，前移 '+mm+' 毫米');
   moves.style.transform='translateY('+((36-a)/36*100/32)+'%)';
   if(!finder.open)travel(Math.round(a/3));simulate(a);
   scale.forEach((b,j)=>b.classList.toggle('current',j*36===a));
 }
 slider.oninput=()=>{stop('focus');focusAt(+slider.value)};
 scale.forEach((b,i)=>b.onclick=()=>animate('focus',+slider.value,i*36,440,focusAt));
 let startFocus,span;
 gesture(edge,{
   start(){sheet('travel');stop('focus');startFocus=+slider.value;span=edge.clientWidth},
   move(dx){focusAt(startFocus-dx/span*128)}
 });
 focusAt(36);
 $('.previewFocus').onclick=()=>{
   stop('focus');all('.negative img').forEach(load);finder.showModal();simulate(+slider.value)
 };
 finder.onclose=()=>{stop('focus');travel(Math.round(+slider.value/3))};
 finderSlider.oninput=()=>{stop('focus');focusAt(+finderSlider.value)};
 [targets,all('.finderLine button')].forEach(list=>list.forEach((el,j)=>{
   el.onclick=()=>animate('focus',+slider.value,j?56:16,400,focusAt)
 }));
 let from,spanFinder;
 gesture($('.finderPhoto'),{
   start(){stop('focus');from=+slider.value;spanFinder=$('.finderPhoto').clientWidth},
   move(dx){focusAt(from+dx/spanFinder*112)}
 });
 [edge,slider].forEach(el=>el.onpointerenter=()=>sheet('travel'));
 // Load small interaction sheets when a control is in reach, after critical images.
 if(!economical){
   near($('.portrait'),()=>preload(['slide','stamp','iris']),'0px');
   near(edge,()=>sheet('travel'),'0px');
   window.addEventListener('load',()=>{
     const warm=()=>{if(!document.hidden&&heroVisible&&pose===0&&!small.matches)preload(['drive','cap','eye'])};
     if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:2200});else setTimeout(warm,850);
   },{once:true});
 }
 // A single compositor animation for each shot. The clock updates only the scrubber.
 const movie=$('#movie'),run=$('.run'),shots=all('.shot'),seek=$('.filmTools input'),time=$('.filmTools output');
 const cue=[0,2.65,4.85,6.75,8.65,10.55,12.45,15.45,18];
 let animations=[],playing=false,at=0,timer,opening=0;
 function createFilm(){
   animations.forEach(a=>a.cancel());animations=[];
   shots.forEach((s,i)=>{
     const begin=cue[i],end=cue[i+1],out=i===shots.length-1;
     const p=Math.max(0,begin-.22)/18,q=Math.min(18,end+.22)/18;
     const enter=reduced.matches?'none':i===0?'scale(1.32) rotate(-8deg)':i===1?'scale(1.65)':out?'scale(.93) rotate(-22deg)':'scale(1)';
     const leave=reduced.matches?'none':i===0?'scale(1)':i===1?'scale(1.05)':out?'scale(.80) rotate(-18deg)':'scale(1.09)';
     const a=s.animate([
       {offset:0,opacity:i===0?1:0},
       {offset:p,opacity:i===0?1:0},
       {offset:(begin+.22)/18,opacity:1},
       {offset:(end-.22)/18,opacity:1},
       {offset:q,opacity:out?1:0},
       {offset:1,opacity:out?1:0}
     ],{duration:18000,fill:'both'});
     a.pause();a.currentTime=0;animations.push(a);
     if(!reduced.matches){
       const move=$('img',s).animate([{offset:p,transform:enter},{offset:q,transform:leave}],{duration:18000,fill:'both'});
       move.pause();move.currentTime=0;animations.push(move)
     }
   });
 }
 function clock(t){
   at=clamp(t,0,18);seek.value=at;
   const str='0:'+String(Math.floor(at)).padStart(2,'0')+' / 0:18';
   if(time.textContent!==str)time.textContent=str;
 }
 function seekTo(t){clock(t);animations.forEach(a=>a.currentTime=at*1000)}
 function play(on){
   clearInterval(timer);playing=on;
   if(on&&at>=17.995)seekTo(0);
   for(const a of animations)on?a.play():a.pause();
   run.setAttribute('aria-label',on?'暂停短片':at>=17.995?'重新播放':'播放短片');
   run.querySelector('use').setAttribute('href',on?'#pause':'#play');
   if(on)timer=setInterval(()=>{
     clock(animations[0].currentTime/1000);
     if(at>=17.995){seekTo(18);play(false)}
   },100);
 }
 function closeFilm(){
   opening++;play(false);animations.forEach(a=>a.cancel());animations=[];
 }
 movie.onclose=closeFilm;
 run.onclick=()=>{opening++;play(!playing)};
 seek.oninput=()=>{opening++;seekTo(+seek.value);if(!playing)play(false)};
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){
     if(movie.open){opening++;play(false)}
     stop('gate');stop('drum');stop('focus');moveGate(+opened);moveTo(destination);
   }
 });
 $('.watch').onclick=()=>{
   const ticket=++opening;
   shots.forEach(s=>{const img=$('img',s);if(img.dataset.scene!=null)scene(img,+img.dataset.scene);else load(img)});
   createFilm();seekTo(0);movie.showModal();play(false);
   const start=()=>{if(ticket===opening&&movie.open&&!document.hidden)play(true)};
   const first=$('img',shots[0]);
   if(first.complete)start();else first.onload=first.onerror=start;
 };
 all('dialog').forEach(d=>{
   $('.quit',d).onclick=()=>d.close();
   d.addEventListener('click',e=>{if(e.target===d)d.close()});
 });
})();
