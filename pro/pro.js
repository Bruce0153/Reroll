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
   img.src=src(img.dataset.img);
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
 const header=$('header'),menu=$('#menu'),links=all('nav a');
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
 const dial=$('.dial'),drum=$('.drum'),marks=all('.drum span'),modes=all('.modes button');
 const stills=all('.stills img[data-scene]'),caption=$('.caption'),lightbox=$('#lightbox'),big=$('.frame img');
 const picker=$('.picker'),gateButtons=all('.picker button'),handles=all('.toggle');
 let linked=false;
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
     const index=i&&!linked?1:slot;
     const p=faces[i];p.lens(step<8?16+step:Math.round(index*4)%16);
     p.mark(Math.round(index*4)%16);p.gate(step);
   }
   if(storyVisible)drum.style.transform='rotate('+(-spin*90)+'deg)';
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
 // The index on the wheel and the index within a roll are independent.
 const street=[["media10/r2-087.webp", "泳池扶梯边，比出剪刀手的人影", "一次性，也有下一次。", "水面晃了晃，夏天又多了一张。", "The Darkroom", "https://thedarkroom.com/disposable-cameras-top-cameras-reviewed-compared/fujifilm-quick-snap-disposable-camera/", "52% 55%"], ["media10/r2-089.webp", "蓝天与树梢下的摩天轮", "再坐一圈，就到夏天了。", "树梢在下面晃，吊厢慢慢没入蓝天。", "Travis Pettipiece", "https://thedarkroom.com/film/fujifilm-quicksnap-single-use-disposable-camera/photo-gallery/", "50% 43%"], ["media10/r2-094.webp", "旧货店", "旧货店里，时间有颜色。", "一块掉了漆的招牌，把整条街的蓝都借走了。", "Elizabeth White", "https://thedarkroom.com/film/fujifilm-quicksnap-single-use-disposable-camera/photo-gallery/", "50% 50%"], ["media10/r2-091.webp", "飞机舷窗外的一扇机翼", "云层之上，窗边有座。", "机翼划过天边，地面上的事就先放一放。", "The Darkroom", "https://thedarkroom.com/film/fujifilm-quicksnap-single-use-disposable-camera/photo-gallery/", "51% 43%"]];
 const additions=[
 ['叶缘的瓢虫和露水','沿着叶脉走。','清晨的露珠还挂在路边。','从叶片背光的一面取景，试着把焦点留在瓢虫靠近你的那只脚上。'],
 ['浅粉贝壳落在沙粒上','退潮的礼物。','贝壳上的纹路，比浪花细。','让阳光从侧面擦过贝壳。转动调焦环，找出纹路最清楚的那一小段。'],
 ['暮色中的蒲公英种子','起飞之前。','风停了一秒，绒毛托住了夕阳。','选一块暗背景，等风小一些，让细小的绒毛从背景里亮出来。'],
 ['蓝色玻璃窗上的霜花','冬天写在窗上。','太阳升起来，枝叶就会消失。','尽量平行于玻璃拍摄，再微调焦点，留住冰晶的轮廓。'],
 ['蓝调时分的铁路道口与远处灯光','末班车还在远处。','山色暗下来，灯光把夜分成两半。','在安全的公共观景区取景。让远处的点光源落到画面中间，观察两侧的彩带。'],
 ['夜里咖啡馆的暖光吊灯','留一盏灯。','暖黄的灯丝边，悄悄多了几种颜色。','避开周围的杂光。试试稍微降低曝光，保留灯泡的轮廓。'],
 ['雨夜骑车人的车灯和倒影','雨刚停。','车灯亮起来，地上也有一条光带。','在路边等车灯经过，构图时把路上的反光一起留下。'],
 ['蓝色夜空中亮灯的摩天轮','把夜色转一圈。','每一颗小灯，都拖着一点彩色的尾巴。','在天还没全黑时试试，比较多颗小灯与一盏孤灯的光谱。'],
 ['一座木栈桥伸向雾中的湖面','雾的尽头。','栈桥走到一半，就没有了岸。','固定相机，沿着桥的中线构图。用延时快门减小按下快门时的振动。'],
 ['山谷里柔白的溪流','一匹白绸。','石头留在原地，水流过好几秒。','让岩石成为画面里静止的部分，试拍几种不同的曝光时间。'],
 ['俯拍斑马线上模糊的行人','借过一秒。','白线没有动，脚步只剩影子。','在高处固定相机，等人走进画面。换一个曝光时长，看看还能留下多少轮廓。'],
 ['山丘上独立的树和流动的云层','树等云过。','风从天空经过，山坡很安静。','让天空占去大半画面，选一棵轮廓清楚的树作参照。']
 ];
 const two=n=>String(n).padStart(2,'0');
 const frames=Array.from({length:20},(_,id)=>{
  const m=Math.floor(id/5),k=id%5,v=views[m];
  const img=k?new Image():stills[m];
  let full=src('still-'+m),alt=img.alt,title=v[3],poem=v[4],tip=v[5],author,url,position;
  if(k){
   if(!m){
    let path;[path,alt,title,poem,author,url,position]=street[k-1];full='../'+path;
    tip=['把影子也放进构图，等动作最清楚的那一刻。','靠近树梢仰拍，让摩天轮从枝叶间升上来。','先找一块醒目的颜色，再等街上的光落上去。','让镜头靠近舷窗，减少机舱的倒影。'][k-1]
   }else{
    full=src('roll-'+id);[alt,title,poem,tip]=additions[(m-1)*4+k-1]
   }
   img.alt=alt;img.style.objectPosition=position||'center';img.setAttribute('aria-hidden','true');
  }
  return {m,k,id,img,full,preview:!k&&(small.matches||economical)?src('scene-'+m):full,mini:src(k?'mini-'+id:'thumb-'+m),alt,title,poem,tip,author,url,description:[v[0],v[1],v[2],title]}
 });
 const position=[0,0,0,0],currentFrame=()=>frames[mode*5+position[mode]];
 function updateLightbox(){
   const f=currentFrame();big.src=f.full;big.alt=f.alt;describe($('.info'),f.description);$('.tip').textContent=f.tip;
   $('.lightTools span').textContent=two(f.k+1)+' / 05';
   const c=$('.credit');c.hidden=!f.author;
   if(f.author){c.href=f.url;c.textContent='摄影 · '+f.author+' ↗'}
 }
 function scene(img,id,low=false){
   const file=src((small.matches||economical?'scene-':'still-')+id);
   if(img.getAttribute('src')===file)return;
   img.decoding='async';img.fetchPriority=low?'low':'auto';img.src=file
 }
 let photoReady=false,shown=null,exiting=null,cleanup;
 function showPhoto(){
   if(!photoReady)return;
   const f=currentFrame(),img=f.img;
   function swap(){
     if(f!==currentFrame()||shown===f)return;
     const old=shown?.img||stills[0];shown=f;
     if(!img.isConnected)$('.stills').append(img);
     if(exiting&&exiting!==img)exiting.remove();
     clearTimeout(cleanup);exiting=old;
     if(old!==img){
       old.classList.remove('on');old.setAttribute('aria-hidden','true');
       cleanup=setTimeout(()=>{if(!old.classList.contains('on'))old.remove()},410);
     }
     img.classList.add('on');img.setAttribute('aria-hidden','false');
     describe(caption,f.description);$('.poem').textContent=f.poem;$('.plate span').textContent=two(f.k+1);
     if(storyVisible&&!reduced.matches&&caption.animate){
       caption.getAnimations().forEach(a=>a.cancel());
       caption.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:250,easing:'ease-out'});
       if(old!==img)img.animate([{opacity:.38},{opacity:1}],{duration:260})
     }
   }
   if(img.getAttribute('src')!==f.preview){img.decoding='async';img.src=f.preview}
   if(img.complete&&img.naturalWidth)swap();else img.onload=swap
 }
 function selectFrame(k){
   position[mode]=mod(k,5);
   syncFilm();showPhoto();if(lightbox.open)updateLightbox()
 }
 const advance=d=>selectFrame(position[mode]+d);
 function warmStory(){
   if(photoReady)return;
   photoReady=true;showPhoto()
 }
 near($('.story'),warmStory,'12px');
 all('a[href="#experience"]').forEach(a=>{a.onpointerenter=a.onfocus=a.onclick=warmStory});
 near($('.story'),()=>{if(!economical)stills.forEach((img,j)=>{if(j!==mode)scene(img,j,true)})},'0px');
 function display(n){
   mode=mod(n);const v=views[mode];
   select(modes,mode);marks.forEach((s,j)=>s.classList.toggle('chosen',j===mode));
   $('.hub em').textContent='0'+(mode+1);$('.hub b').textContent=v[0];
   dial.setAttribute('aria-valuenow',mode+1);dial.setAttribute('aria-valuetext',v[0]);
   setScene(mode);
   syncFilm();showPhoto();if(lightbox.open)updateLightbox();
 }
 function moveTo(n){spin=n;render()}
 function choose(n,origin='photo',exact=false){
   if(!linked){linked=true;setScene(mod(n))}
   destination=exact?n:n+4*Math.round((spin-n)/4);
   if(mod(n)!==mode)display(n);
   if(origin==='hero')notify(views[mode][0]+'  ·  '+(opened?views[mode][2]:'已合上'));
   animate('drum',spin,destination,Math.abs(spin-destination)<.7?185:385,moveTo)
 }
 const next=d=>choose(destination+d,'photo',true);
 modes.forEach((b,j)=>b.onclick=()=>choose(j));
 keys(dial,next);
 dial.addEventListener('keydown',e=>{
   if(!['Home','End',' ','Enter'].includes(e.key))return;
   e.preventDefault();if(e.key==='Home')choose(0);else if(e.key==='End')choose(3);else next(1)
 });
 function follow(n){if(!linked){linked=true;setScene(mode)}moveTo(n);if(mod(Math.round(n))!==mode)display(Math.round(n))}
 const snap=()=>choose(Math.round(spin),'photo',true);
 let startSpin,radius,previous,circle,lockAxis,atSide;
 const theta=e=>Math.atan2(e.clientY-radius.y,e.clientX-radius.x)/Math.PI;
 gesture(dial,{
   start(e){
     stop('drum');startSpin=spin;
     const r=dial.getBoundingClientRect();radius={x:r.left+r.width/2,y:r.top+r.height/2,w:r.width};
     previous=theta(e);lockAxis=false;atSide=Math.abs(e.clientY-radius.y)<r.width*.24;circle=Math.hypot(e.clientX-radius.x,e.clientY-radius.y)>r.width*.28;
   },
   move(dx,dy,e){
     if(!lockAxis){
       if(atSide&&Math.abs(dx)>Math.abs(dy)*1.25)circle=false;
       lockAxis=true
     }
     if(!circle)follow(startSpin-dx/radius.w*2.65);
     else{
       const a=theta(e);if(Math.hypot(e.clientX-radius.x,e.clientY-radius.y)>radius.w*.16)follow(spin-(mod(a-previous+1,2)-1)*2);
       previous=a;
     }
   },end:snap,cancel:snap,tap:()=>{
     if(!circle){next(1);return}
     const n=spin+2*previous+1;
     choose(Math.round(n))
   }
 });
 function enlarge(){updateLightbox();lightbox.showModal()}
 $('.zoom').onclick=enlarge;swipe($('.story'),advance,enlarge);swipe(big,advance);keys(lightbox,advance);
 all('.lightTools button').forEach((b,j)=>b.onclick=()=>advance(j?1:-1));
 function prepareButton(el,kind){
   const oblique=!!el.closest('.three');
   const warm=()=>preload(oblique?(kind==='gate'?['cap','eye']:['drive','eye']):(kind==='gate'?['slide','iris']:['stamp','iris']));
   el.addEventListener('pointerenter',e=>{
     warm();if(!el.closest('.product')||e.pointerType!=='mouse')return;
     notify(kind==='gate'?(opened?'拨动合盖':'打开拨盖'):oblique?'左右拨动换挡':'点按小窗换挡');
   });
   el.addEventListener('focus',warm);return warm;
 }
 function moveGate(n){gate=clamp(n,0,1);shade();render()}
 function setGate(open,fromHero=false){
   opened=open;
   select(gateButtons,open?0:1);handles.forEach(b=>press(b,open));picker.classList.toggle('shut',!open);
   const text=open?'已打开':'已合上';gateStatus();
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
   const step=d=>{if(origin==='cover')linkBench();choose(destination+d,origin,true)};let start,width;
   gesture(el,{
     start(){warm();stop('drum');if(origin==='cover')linkBench();start=spin;width=el.parentElement.clientWidth},
     move(dx){follow(start+dx*6/width)},
     end(){choose(Math.round(spin),origin,true)},cancel:snap,tap:()=>step(1)
   });
   keys(el,step);
 });
 // The same optical controls are used in the inline finder and the large view.
 const finder=$('#finder'),photo=$('.finderPhoto'),negative=$('.negative'),blade=$('.blade');
 const targets=all('.target'),points=all('.aim button'),aim=$('.aim'),benchStatus=$('.benchStatus');
 const fine=$('.fine'),edge=$('.edge'),slider=$('#focusInput'),moves=$('.moves'),ticks=$('.ticks'),scale=all('.scale button');
 const lensBody=$('.portrait'),knurl=$('.knurl'),needle=$('.witness'),sceneKey=$('.sceneSelect');
 const layers=all('.negative img'),hud=$('.filmHUD b'),dock=$('.focusDock');
 const travel=patch(moves,'travel',1,860,70,0,236,960,78,12,960,384);
 const angleLabel=$('.digits output'),distance=$('.digits strong');
 const stops=[
   [['海面',63,36,49,21],['骑车人',48,55,26,35],'穿过树荫，骑向海边'],
   [['花瓣',34,40,32,27],['水珠',57.3,48.9,26,22],'橙色花瓣与水珠'],
   [['路灯',57.3,31,42,23],['栈桥',45,58,46,31],'海边栈桥与夜灯'],
   [null,null,'长曝光下的海与礁石']
 ];
 let sceneId=-1,ready=false,loadId=0;
 const pin=()=>sceneId===3;
 const label=()=>views[sceneId][0]+'挡，'+(opened?hud.textContent:'已合盖');
 for(let j=0;j<73;j++)ticks.append(document.createElement('i'));
 const arc=$('.arc svg'),ns='http://www.w3.org/2000/svg';
 for(let k=-36;k<=36;k++){
   const el=document.createElementNS(ns,'path');
   el.setAttribute('d','M250 2v'+(k%9===0?14:k%3===0?8:4));
   el.setAttribute('transform','rotate('+(k*2.2)+' 250 250)');
   el.setAttribute('stroke',k%9===0?'#f4f4f4':'#828286');
   el.setAttribute('stroke-width',k%9===0?'1.6':'1.1');
   arc.append(el);
 }
 function loadScene(){
   if(!ready)return;
   const ticket=++loadId, image=new Image(), file=src((small.matches||economical?'scene-':'still-')+sceneId);
   image.decoding='async';
   image.onload=()=>{
     if(ticket!==loadId)return;
     for(const el of layers)el.src=file;
     layers[0].alt=stops[sceneId][2];negative.classList.remove('pending')
   };
   image.onerror=()=>{if(ticket===loadId)hud.textContent='画面载入失败'};
   image.src=file
 }
 function setScene(n){
   if(sceneId===n)return;
   sceneId=n;
   const fixed=pin(),v=views[n];
   sceneKey.querySelector('b').textContent=v[0];
   sceneKey.querySelector('i').className='symbol '+v[1];
   sceneKey.setAttribute('aria-label',v[0]+'，点击切换至'+views[mod(n+1)][0]);
   photo.dataset.film=n;
   negative.classList.add('pending');
   targets.forEach((el,j)=>{
     el.hidden=fixed;
     if(fixed)return;
     const [name,x,y,w,h]=stops[n][j];
     el.style.left=x+'%';el.style.top=y+'%';el.setAttribute('aria-label','对焦到'+name);
     points[j].textContent=name;
     const mask='radial-gradient(ellipse '+w+'% '+h+'% at '+x+'% '+y+'%, black 39%, transparent 94%)';
     layers[j+1].style.maskImage=mask;layers[j+1].style.webkitMaskImage=mask
   });
   aim.hidden=fixed;fine.classList.toggle('fixed',fixed);
   slider.disabled=fixed;scale.forEach(b=>b.disabled=fixed);
   $('.filmHUD span').textContent=fixed?'PH':'MF';
   $('.fine .hint').textContent=fixed?'针孔无需调焦。轻点取景框左上角切换挡位。':'左右拖动镜头外圈，或轻点画中的对焦框。';
   lensBody.classList.toggle('fixed',fixed);
   if(fixed)stop('focus');
   loadScene();simulate(+slider.value);gateStatus()
 }
 function shade(){
   const shift=gate*101;
   blade.style.transform='translate3d('+(-Math.max(0,shift))+'%,0,0)';
 }
 function gateStatus(){
   photo.classList.toggle('closed',!opened);
   $('.filmHUD').setAttribute('aria-hidden',String(!opened));
   $('.reopen').hidden=opened;negative.inert=!opened;
   $('.previewFocus').disabled=!opened;
   benchStatus.textContent=label()
 }
 function simulate(a){
   const fixed=pin(),selected=fixed?-1:Math.abs(a-16)<=4?0:Math.abs(a-56)<=4?1:-1;
   const intensity=x=>Math.exp(-Math.pow((a-x)/15,2));
   layers[1].style.opacity=fixed?0:intensity(16);layers[2].style.opacity=fixed?0:intensity(56);
   const key=sceneId+'/'+selected;
   if(simulate.last===key)return;
   simulate.last=key;select(targets,selected);select(points,selected);
   hud.textContent=fixed?'针孔 · 无需调焦':selected<0?'调焦中':stops[sceneId][selected][0]+'合焦';
   $('.lensControls>.hint').textContent=fixed?'针孔无需调焦。':selected<0?'左右拖动调焦环，或轻点对焦框。':hud.textContent;
   if(opened)benchStatus.textContent=label()
 }
 function focusAt(value){
   const a=Math.round(clamp(value,0,72)),mm=(a/36).toFixed(2);
   if(a===focusAt.last)return;
   focusAt.last=a;slider.value=a;angleLabel.textContent=a+'°';distance.textContent=mm;
   slider.setAttribute('aria-valuetext',a+' 度，前移 '+mm+' 毫米');
   knurl.style.transform='rotate('+(a-36)+'deg)';
   needle.style.transform='rotate('+(a-36)+'deg)';
   if(finder.open){
     moves.style.transform='translateY('+((36-a)/36*100/32)+'%)';
     travel(Math.round(a/3))
   }
   simulate(a);
   scale.forEach((b,j)=>b.classList.toggle('current',j*36===a));
 }
 function seekFocus(v){
   if(pin())return;
   animate('focus',+slider.value,v,440,focusAt)
 }
 slider.oninput=()=>{stop('focus');focusAt(+slider.value)};
 scale.forEach((b,i)=>b.onclick=()=>seekFocus(i*36));
 [targets,points].forEach(list=>list.forEach((el,j)=>el.onclick=()=>seekFocus(j?56:16)));
 function dragFocus(el){
   let start,span,cx,cy,last,angle,rotary,side;
   gesture(el,{
     start(e){
       stop('focus');start=+slider.value;
       const r=el.getBoundingClientRect();span=r.width;
       cx=r.left+span/2;cy=r.top+r.height/2;
       rotary=el===lensBody&&Math.hypot(e.clientX-cx,e.clientY-cy)>span*.37;
       side=Math.abs(e.clientY-cy)<span*.26;last=Math.atan2(e.clientY-cy,e.clientX-cx);angle=start
     },
     move(dx,dy,e){
       if(pin()||(!opened&&el===photo))return;
       if(side&&Math.abs(dx)>Math.abs(dy)*1.25)rotary=false;
       side=false;
       if(rotary){
         const now=Math.atan2(e.clientY-cy,e.clientX-cx);
         angle=clamp(angle+Math.atan2(Math.sin(now-last),Math.cos(now-last))*180/Math.PI,0,72);
         last=now;focusAt(angle)
       }else focusAt(start+dx/span*119)
     }
   })
 }
 [lensBody,edge,photo].forEach(dragFocus);
 function linkBench(){
   if(linked)return;
   linked=true;destination=sceneId;
   moveTo(sceneId);display(sceneId)
 }
 sceneKey.onclick=()=>{linkBench();choose(destination+1,'cover',true)};
 $('.reopen').onclick=()=>setGate(true);
 setScene(1);focusAt(56);shade();
 near($('#cover'),()=>{
   ready=true;
   const faces=all('.portrait img');
   faces.forEach(load);
   const readyFace=img=>img.decode?img.decode().catch(()=>{}):new Promise(resolve=>{
     if(img.complete)resolve();else img.onload=img.onerror=resolve
   });
   Promise.all(faces.map(readyFace)).then(()=>lensBody.classList.add('ready'));
   loadScene()
 },'400px');
 const photoSlot=$('.photoSlot'),fineSlot=$('.fineSlot');
 $('.previewFocus').onclick=()=>{
   stop('focus');sheet('travel');all('.edge img').forEach(load);
   for(const node of [photoSlot,fineSlot])node.style.height=node.offsetHeight+'px';
   $('.viewer').prepend(photo);dock.append(fine);finder.showModal();
   focusAt.last=-1;focusAt(+slider.value);
 };
 finder.onclose=()=>{
   stop('focus');photoSlot.append(photo);fineSlot.append(fine);
   photoSlot.style.height=fineSlot.style.height='';measure();
   $('.previewFocus').focus({preventScroll:true})
 };
 // Load small interaction sheets when a control is in reach, after critical images.
 if(!economical){
   near($('.portrait'),()=>preload(['slide','stamp','iris']),'0px');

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
 // One mode, five frames. Keep the moving track intact when the dial turns.
 const cinema=$('.reelBox'),stock=$('.stock'),projector=$('.projector'),rollPlay=$('.rollPlay');
 const reelSize=5;
 let running=!reduced.matches,visible=false,transport,period=0,pitch=0,hold=false,grab=null,blocked=false;
 let reelReady=false,filmMode=-1;
 function runFilm(){
   const on=running&&visible&&!hold&&!document.hidden&&!$('dialog[open]');
   if(transport){
     if(on&&transport.playState!=='running')transport.play();
     if(!on&&transport.playState!=='paused')transport.pause()
   }
   $('use',rollPlay).setAttribute('href',running?'#pause':'#play');
   rollPlay.setAttribute('aria-label',running?'暂停胶片':'播放胶片')
 }
 const cells=Array.from({length:reelSize*2},(_,i)=>{
   const b=document.createElement('button'),img=new Image(),label=document.createElement('span'),holes=document.createElement('i');
   img.alt='';img.decoding='async';img.fetchPriority='low';
   holes.setAttribute('aria-hidden','true');b.append(img,label,holes);
   if(i>=reelSize){b.tabIndex=-1;b.setAttribute('aria-hidden','true')}
   b.onclick=()=>{if(!blocked)selectFrame(i%reelSize)};
   b.onfocus=()=>{
     if(!hold&&i<reelSize&&b.matches(':focus-visible')&&transport){
       running=false;runFilm();seekFilm(i)
     }
   };
   stock.append(b);return {b,img,label,k:i%reelSize}
 });
 function syncFilm(){
   const change=filmMode!==mode;
   if(change)cinema.setAttribute('aria-label',views[mode][0]+'胶片，共五张');
   for(const {b,img,label,k} of cells){
     const f=frames[mode*reelSize+k];
     press(b,k===position[mode]);
     if(!change)continue;
     b.dataset.number=two(f.k+1);label.textContent='R2 PRO　/　'+views[mode][0];
     b.setAttribute('aria-label','切换到'+views[mode][0]+'第'+(k+1)+'张，'+f.alt);
     img.dataset.frame=f.id;
     if(reelReady)img.src=economical||small.matches?f.mini:f.k?f.full:src('scene-'+mode);
   }
   filmMode=mode
 }
 function filmIndex(){return transport?(transport.currentTime||0)/period*reelSize:0}
 function seekFilm(i){if(transport)transport.currentTime=mod(i,reelSize)*period/reelSize}
 function makeFilm(){
   const width=cells[0].b.getBoundingClientRect().width;
   if(!width||width===pitch)return;
   const start=filmIndex();
   stop('reel');transport?.cancel();hold=false;grab=null;pitch=width;
   stock.style.setProperty('--holes',Math.max(8,Math.round(pitch/17)));
   const distance=pitch*reelSize;
   period=distance/(small.matches?25:36)*1000;
   transport=stock.animate([{transform:'translateX(0)'},{transform:'translateX(-'+distance+'px)'}],{duration:period,iterations:Infinity,easing:'linear'});
   transport.pause();seekFilm(start);runFilm()
 }
 function nudge(d){
   if(!transport)return;
   const n=filmIndex();running=false;runFilm();
   animate('reel',n,d>0?Math.floor(n+.04)+1:Math.ceil(n-.04)-1,340,seekFilm)
 }
 rollPlay.onclick=()=>{stop('reel');running=!running;runFilm()};
 keys(projector,nudge);
 projector.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||!transport)return;
   stop('reel');hold=true;runFilm();blocked=false;
   grab={x:e.clientX,id:e.pointerId,at:filmIndex()}
 });
 projector.addEventListener('pointermove',e=>{
   if(!grab||e.pointerId!==grab.id)return;
   const dx=e.clientX-grab.x;
   if(!blocked&&Math.abs(dx)>5){blocked=true;projector.setPointerCapture(e.pointerId)}
   if(blocked)seekFilm(grab.at-dx/pitch)
 });
 function releaseRoll(e){
   if(grab?.id!==e.pointerId)return;
   grab=null;hold=false;runFilm();setTimeout(()=>blocked=false,0)
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,releaseRoll);
 projector.addEventListener('wheel',e=>{
   if(e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
   e.preventDefault();stop('reel');running=false;runFilm();seekFilm(filmIndex()+e.deltaX/pitch)
 },{passive:false});
 if('IntersectionObserver' in window){
   new IntersectionObserver(([e])=>{visible=e.isIntersecting;runFilm()}).observe(cinema)
 }else visible=true;
 let measureFilm=0;
 window.addEventListener('resize',()=>{
   cancelAnimationFrame(measureFilm);
   measureFilm=requestAnimationFrame(makeFilm)
 },{passive:true});
 document.addEventListener('visibilitychange',runFilm);
 reduced.addEventListener?.('change',()=>{running=!reduced.matches;runFilm()});
 new MutationObserver(runFilm).observe(document.body,{attributes:true,subtree:true,attributeFilter:['open']});
 syncFilm();makeFilm();
 near(cinema,()=>{reelReady=true;filmMode=-1;syncFilm()},'320px');
 // A deep link identifies a preference, never a purchase or compatibility claim.
 const buy=$('#buy'),receipt=$('#receipt'),shellButtons=all('#buy .shells button'),mounts=all('#buy .mounts button');
 const finishes=['original','sol','galette'],bodies=['NikonZ','FujiX','SonyE','CanonRF','MFT'];
 const posesBuy=all('#buy .poses button'),qty=all('.qty button'),caseBox=$('#buy .displayCase');
 const storageKey='reroll.pro.shells.1',status=$('[role="status"]',receipt);
 let styleId=0,mount=0,count=1,view=0,returnTo='',fromPage=false;
 let saved=[],stored=true;
 try{
   const data=JSON.parse(localStorage.getItem(storageKey)||'[]');
   if(Array.isArray(data))saved=data.filter(r=>r&&Number.isInteger(r.c)&&r.c>=0&&r.c<3&&Number.isInteger(r.m)&&r.m>=0&&r.m<5&&Number.isInteger(r.q)&&r.q>0&&r.q<=99).slice(0,15)
 }catch{stored=false}
 function persist(){
   try{localStorage.setItem(storageKey,JSON.stringify(saved));stored=true}catch{stored=false}
   $('.bag i').hidden=!saved.length
 }
 $('.bag i').hidden=!saved.length;
 const names=['素面','日晷','花轮'];
 const notes=['两道同心细线，勾勒素净的圆面。','长短相间的刻纹，沿镜片向外舒展。','九朵八瓣花，环绕镜片与细齿滚边。'];
 const studio=$('#editions'),stage=$('.visual .displayCase'),designs=all('.tailor .shells button');
 const families=all('.tailor .mounts button'),directions=all('.visual .poses button');
 const pending=new WeakMap();
 let studioReady=false;
 function renderLens(box,i){
   const asset=styleId?finishes[styleId]+(small.matches&&i===0?'-sm':i):[small.matches?'pro-sm':'pro','face','curve'][i];
   if(pending.get(box)?.dataset.img===asset)return;
   const img=new Image();img.dataset.img=asset;img.alt=names[styleId]+' R2 Pro · '+posesBuy[i].textContent;
   img.decoding='async';pending.set(box,img);
   img.onload=async()=>{
     try{await img.decode()}catch{}
     if(pending.get(box)!==img)return;
     box.replaceChildren(img);
     if(!reduced.matches)img.animate([{opacity:.67,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:200})
   };
   img.onerror=()=>{if(pending.get(box)===img){pending.delete(box);box.textContent='点按图片重试'}};
   img.src=src(asset)
 }
 function studioUpdate(){
   select(designs,styleId);select(families,mount);select(directions,view);
   $('.shellNote').textContent=notes[styleId];
   $('.studioGo strong').textContent=names[styleId]+' · '+mounts[mount].textContent;
   $('.studioGo small').textContent=mount?'适配意向，尚未确认兼容':'原型设计，兼容性待验证';
   if(studioReady&&!buy.open)renderLens(stage,view)
 }
 function showCase(n){
   view=mod(n,3);select(posesBuy,view);renderLens(caseBox,view)
 }
 function turn(n){view=mod(n,3);studioUpdate()}
 designs.forEach((b,i)=>b.onclick=()=>{styleId=i;studioUpdate()});
 families.forEach((b,i)=>b.onclick=()=>{mount=i;studioUpdate()});
 directions.forEach((b,i)=>b.onclick=()=>turn(i));
 keys($('.visual .poses'),d=>{turn(view+d);directions[view].focus()});
 swipe(stage,d=>turn(view+d),()=>turn(view+1));
 near(studio,()=>{studioReady=true;all('.tailor .shells img').forEach(load);studioUpdate()},'380px');
 buy.addEventListener('close',studioUpdate);
 studioUpdate();
 function describeConfig(c,m,q){return names[c]+' · '+mounts[m].textContent+'　× '+q}
 function config(){
   select(shellButtons,styleId);select(mounts,mount);showCase(view);studioUpdate();
   $('.qty output').textContent=count;qty[0].disabled=count<=1;qty[1].disabled=count>=99;
   $('#compat').textContent=mount===0?'原型以尼康 Z 为设计基准，机身兼容性待验证。':mounts[mount].textContent+' 仅记录适配意向，尚未确认兼容。';
   $('.summary').textContent=describeConfig(styleId,mount,count);
   const path='#buy/'+finishes[styleId]+'/'+bodies[mount]+'/'+count;
   if(location.hash!==path)history.replaceState(history.state,'',path)
 }
 function route(){
   const [base,c,m,q]=location.hash.split('/');
   if(base!=='#buy'){
     if(receipt.open)receipt.close();if(buy.open)buy.close();
     fromPage=false;returnTo=location.hash;return
   }
   all('#buy .shells img').forEach(load);
   if(!buy.open){
     buy.showModal();buy.scrollTop=0;
     $('.exitBuy').focus({preventScroll:true});view=0
   }
   styleId=Math.max(0,finishes.indexOf(c));mount=Math.max(0,bodies.indexOf(m));
   count=clamp(parseInt(q,10)||1,1,99);config()
 }
 function leave(){
   if(fromPage){history.back();return}
   history.replaceState(null,'',returnTo||'#top');route()
 }
 all('a[href="#buy"]').forEach(a=>a.onclick=e=>{
   if(e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return;
   e.preventDefault();returnTo=location.hash;fromPage=true;history.pushState(null,'','#buy');
   all('#buy .shells img').forEach(load);
   buy.showModal();buy.scrollTop=0;$('.exitBuy').focus({preventScroll:true});config()
 });
 window.addEventListener('hashchange',route);
 buy.oncancel=e=>{e.preventDefault();leave()};
 $('.exitBuy').onclick=$('.quit',buy).onclick=leave;
 posesBuy.forEach((b,i)=>b.onclick=()=>showCase(i));
 swipe(caseBox,d=>showCase(view+d),()=>showCase(view+1));
 keys($('#buy .poses'),d=>{showCase(view+d);posesBuy[view].focus()});
 shellButtons.forEach((b,i)=>b.onclick=()=>{styleId=i;config()});
 mounts.forEach((b,i)=>b.onclick=()=>{mount=i;config()});
 qty.forEach((b,i)=>b.onclick=()=>{count=clamp(count+(i?1:-1),1,99);config()});
 all('.help').forEach(b=>b.onclick=()=>{const p=document.getElementById(b.getAttribute('aria-controls'));p.hidden=!p.hidden;b.setAttribute('aria-expanded',String(!p.hidden))});
 function showList(message=''){
   const rows=$('.saved');rows.replaceChildren();$('.copyList').hidden=!saved.length;
   if(!saved.length)rows.textContent='还没有保存的搭配。';
   saved.forEach(({c,m,q},i)=>{
     const row=document.createElement('div'),edit=document.createElement('button'),remove=document.createElement('button');
     edit.textContent=describeConfig(c,m,q);edit.setAttribute('aria-label','编辑 '+edit.textContent);
     edit.onclick=()=>{styleId=c;mount=m;count=q;config();receipt.close();shellButtons[c].focus()};
     remove.textContent='移除';remove.setAttribute('aria-label','移除 '+edit.textContent);
     remove.onclick=()=>{saved.splice(i,1);persist();showList('已移除');$('.quit',receipt).focus()};
     row.append(edit,remove);rows.append(row)
   });
   status.textContent=stored?message:'本机存储不可用，清单仅在本次浏览期间有效。';
   if(!receipt.open)receipt.showModal()
 }
 $('.save').onclick=()=>{
   const i=saved.findIndex(r=>r.c===styleId&&r.m===mount);
   if(i!==-1)saved.splice(i,1);saved.unshift({c:styleId,m:mount,q:count});
   persist();showList(i===-1?'已保存至本机。':'已更新这款搭配的数量。')
 };
 $('.bag').onclick=()=>showList();
 $('.editList').onclick=()=>receipt.close();
 $('.copyList').onclick=async()=>{
   const text=['RE:ROLL R2 Pro · 选配意向',...saved.map(r=>describeConfig(r.c,r.m,r.q)),'原型预览，卡口兼容性待确认。'].join('\n');
   try{await navigator.clipboard.writeText(text);status.textContent='已复制到剪贴板。'}
   catch{const box=document.createElement('textarea');box.readOnly=true;box.value=text;box.setAttribute('aria-label','可复制的清单');status.replaceChildren(box);box.select()}
 };
 if(location.hash==='#compare')location.replace('#editions');
 route();

 all('dialog:not(#buy)').forEach(d=>{
   $('.quit',d).onclick=()=>d.close();
   d.addEventListener('click',e=>{if(e.target===d)d.close()});
 });
})();
