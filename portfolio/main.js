import {bindShared} from './shared.js?v=7';
import Lenis from './assets/lenis.js?v=1';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover:hover) and (pointer:fine)');
let lenis, frame, pointer={x:innerWidth/2,y:innerHeight/2,active:false}, previewActive=false, previewX=0,previewY=0;
const header=$('.header'),cursor=$('.cursor'),preview=$('.project-preview'), opening=$('.opening'),hero=$('.hero'),mainGirl=$('.main-girl'),footer=$('.footer'),footerGirl=$('.footer-girl');
let motion=!reduced.matches, layout={}, words=[], paragraphs=[], collisionLines=[], scrollDirty=true,lastScroll=-1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const stages=$$('.girl-stage').map(el=>({el,body:el.querySelector('.girl-body'),rx:0,ry:0,x:0,y:0}));
// Use the real image alpha for illumination; transparent padding must never light up.
let alphaData,alphaSize=128;
const alphaImage=new Image();alphaImage.src='/portfolio/assets/girl.webp';alphaImage.onload=()=>{const c=document.createElement('canvas');c.width=c.height=alphaSize;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(alphaImage,0,0,alphaSize,alphaSize);alphaData=ctx.getImageData(0,0,alphaSize,alphaSize).data;};

const originalParagraphs=new Map($$('.collision').map(el=>[el,el.textContent]));
const textCanvas=document.createElement('canvas'),textContext=textCanvas.getContext('2d');
function mobileLines(p,cy,r,paint=true){
 const right=p.el.classList.contains('intro-right'),lines=[],tokens=[...p.tokens];p.widths??=new Map();const width=t=>{if(!p.widths.has(t))p.widths.set(t,textContext.measureText(t).width);return p.widths.get(t)};let index=0,row=0;
 while(index<tokens.length){
  const dy=Math.abs(row*p.lh+p.lh/2-cy);
  const reach=dy<r?Math.sqrt(r*r-dy*dy):0;
  const indent=Math.min(Math.max(0,reach-4),p.width-78);
  const available=p.width-indent;let line=tokens[index++];
  if(width(line)>available){
   let split=line.indexOf('-')+1;
   if(split<2||width(line.slice(0,split))>available){split=line.length-2;while(split>2&&width(line.slice(0,split)+'-')>available)split--;}
   const rest=line.slice(split);line=line.slice(0,split);if(!line.endsWith('-'))line+='-';tokens.splice(index,0,rest);
  }
  while(index<tokens.length&&width(line+' '+tokens[index])<=available)line+=' '+tokens[index++];
  lines.push({text:line,indent});row++;
 }
 if(paint){
  while(p.el.children.length<lines.length)p.el.append(document.createElement('span'));
  [...p.el.children].forEach((el,i)=>{const l=lines[i];el.hidden=!l;if(!l)return;el.className='mobile-flow-line';if(el.textContent!==l.text)el.textContent=l.text;el.style.paddingLeft=right?'0px':l.indent+'px';el.style.paddingRight=right?l.indent+'px':'0px';});
 }
 return lines.length*p.lh;
}
const processGrid=$('.process-grid'), processHeading=$('.sticky-heading h2'),processButton=$('.process-left>.pill');
function prepareCollisionLines(){
 collisionLines=[];
 originalParagraphs.forEach((text,el)=>{
  el.textContent=text;el.style.height='';
  if(innerWidth<=600){
   const cs=getComputedStyle(el);textContext.font=cs.font;
   const tokens=text.trim().split(/\s+/);const p={el,tokens,width:el.clientWidth,lh:parseFloat(cs.lineHeight),font:cs.font,longest:Math.max(...tokens.map(t=>textContext.measureText(t).width))};
   let reserve=mobileLines(p,-200,0,false);const limit=reserve+180;
   for(let cy=-90;cy<=limit;cy+=8)reserve=Math.max(reserve,mobileLines(p,cy,90,false));
   el.textContent='';el.style.height=reserve+'px';el._flow=p;mobileLines(p,-200,0);return;
  }
  delete el._flow;
  const tokens=text.split(/(\s+)/);const spans=[];
  tokens.forEach(token=>{if(/^\s+$/.test(token)){el.append(document.createTextNode(token));return;}const span=document.createElement('span');span.textContent=token;el.append(span);spans.push(span);});
  // Remove the original text node only after preserving its source above.
  el.firstChild.remove();
  const groups=[];for(const span of spans){const top=span.offsetTop;let group=groups.at(-1);if(!group||Math.abs(group.top-top)>2){group={top,text:''};groups.push(group);}group.text+=span.textContent+(span.nextSibling?.nodeType===3?span.nextSibling.textContent:'');}
  el.textContent='';groups.forEach(group=>{const line=document.createElement('span');line.className='collision-line';line.textContent=group.text;el.append(line);const r=line.getBoundingClientRect();collisionLines.push({el:line,x:r.left,y:r.top+scrollY,w:r.width,h:r.height});});
 });
}

function measure(){
 processHeading.style.transform="";
 prepareCollisionLines();
 words.forEach(w=>w.el.style.transform='');
 const sy=scrollY,or=opening.getBoundingClientRect(),mr=mainGirl.getBoundingClientRect();
 layout={openingH:opening.offsetHeight,heroH:hero.offsetHeight,mainTop:parseFloat(getComputedStyle(mainGirl).top),mainSize:mainGirl.offsetWidth,mainLeft:mr.left,footerTop:footer.getBoundingClientRect().top+sy,processTop:processGrid.getBoundingClientRect().top+sy,processTravel:Math.max(0,processButton.getBoundingClientRect().top-processHeading.getBoundingClientRect().top-processHeading.offsetHeight-48)};
 paragraphs=$$('.collision').map(el=>{el.style.setProperty('--shape-h','0px');const r=el.getBoundingClientRect();return{el,baseHeight:r.height,top:r.top+sy};});scrollDirty=true;if(!motion)updateScroll();
}
function updateScroll(){
 const sy=scrollY;const g=layout;const desktop=true;if(!desktop)g.footerTop=footer.getBoundingClientRect().top+sy;
 const mobile=innerWidth<=600;
 const y=motion?clamp(mobile?sy*.8+Math.max(0,sy-g.heroH*.95)*.65:sy*1.3,0,Math.max(0,g.openingH-g.mainTop)):0;
 const shrink=mobile?1-.58*clamp(sy/(g.heroH*.7),0,1):1;
 mainGirl.style.transform=`translate3d(0,${y}px,0) scale(${shrink})`;
 if(mobile){paragraphs.forEach(p=>{textContext.font=p.el._flow.font;mobileLines(p.el._flow,g.mainTop+y+g.mainSize*.5-p.top,motion?Math.min(90,g.mainSize*shrink*.45):0);});}
 
 const footerShift=motion&&innerWidth>600?clamp((sy+innerHeight-g.footerTop)*.065,0,65):0;footerGirl.style.transform=`translate3d(0,${footerShift}px,0)`;
 // Collision is measured from actual positions, never from a predetermined timeline.
 const cx=g.mainLeft+g.mainSize*.5,cy=g.mainTop+y+g.mainSize*.50, radius=g.mainSize*.40;
 if(desktop){
  const radius=g.mainSize*.29;
  collisionLines.forEach(line=>{const dy=Math.abs(line.y+line.h/2-cy);let dx=0;
   if(motion&&dy<radius){const half=Math.sqrt(radius*radius-dy*dy),left=cx-half-8,right=cx+half+8;
    if(line.x+line.w>left&&line.x<right){dx=line.x+line.w/2<cx?left-line.x-line.w:right-line.x;dx=clamp(dx,Math.max(-72,12-line.x),Math.min(72,document.documentElement.clientWidth-12-line.x-line.w));}}
   line.el.style.transform=`translate3d(${dx}px,0,0)`;
  });
  const travel=motion&&innerWidth>1100?clamp((sy-(g.processTop-innerHeight*.55))*.65,0,g.processTravel):0;
  processHeading.style.transform=`translate3d(0,${travel}px,0)`;
 }else{
 const paragraphRects=paragraphs.map(p=>({...p,r:p.el.getBoundingClientRect()}));
 paragraphRects.forEach(({el,baseHeight,r})=>{
  const localX=cx-r.left,localY=cy-(r.top+sy);
  const intersects=motion&&localX+radius>0&&localX-radius<r.width&&localY+radius>0&&localY-radius<baseHeight;
  el.style.setProperty('--shape-h',intersects?`${Math.max(0,localY+radius+8)}px`:'0px');
  el.style.setProperty('--shape-x',`${localX}px`);el.style.setProperty('--shape-y',`${localY}px`);el.style.setProperty('--shape-r',`${radius}px`);
  const rightSide=localX>r.width/2;el.style.setProperty('--shape-side',rightSide?'right':'left');
  if(intersects){
   const height=Math.max(0,localY+radius+8),edge=rightSide?r.width:0,points=[`${edge}px 0px`];let previous=edge;
   for(let y=0;y<=height+4;y+=4){const distance=Math.abs(y-localY);let boundary=edge;
    if(distance<radius){const reach=Math.sqrt(radius*radius-distance*distance)+8;boundary=clamp(rightSide?localX-reach:localX+reach,0,r.width);const available=rightSide?boundary:r.width-boundary;if(available<88)boundary=rightSide?0:r.width;}
    const yy=Math.min(y,height).toFixed(1);points.push(`${previous.toFixed(1)}px ${yy}px`,`${boundary.toFixed(1)}px ${yy}px`);previous=boundary;
   }
   points.push(`${edge}px ${height.toFixed(1)}px`);el.style.setProperty('--shape-outline',`polygon(${points.join(',')})`);
  }
 });
 }
 const dark=(sy+32<g.heroH)||(sy+32>=g.footerTop)||document.body.classList.contains('menu-open');
 header.classList.toggle('light',!dark);scrollDirty=false;
}
function animate(time){
 // Lenis owns its own RAF so decorative work cannot interrupt scrolling.
 if(scrollY!==lastScroll||scrollDirty){lastScroll=scrollY;updateScroll();}
 if(fine.matches&&pointer.active&&motion){
  cursor.style.transform=`translate3d(${pointer.x-20}px,${pointer.y-20}px,0)`;
  const hit=document.elementFromPoint(pointer.x,pointer.y);let onDark=!!hit?.closest('.dark,.mobile-menu');if(hit?.closest('.project.preview-hover'))onDark=true;if(hit?.closest('.pill:hover'))onDark=!onDark;cursor.classList.toggle('on-dark',onDark);
  if(previewActive){let tx=pointer.x+28,ty=pointer.y+24;if(tx+320>innerWidth-16)tx=pointer.x-348;if(ty+208>innerHeight-16)ty=pointer.y-232;tx=clamp(tx,16,Math.max(16,innerWidth-336));ty=clamp(ty,16,Math.max(16,innerHeight-224));previewX+=(tx-previewX)*.12;previewY+=(ty-previewY)*.12;preview.style.transform=`translate3d(${previewX}px,${previewY}px,0)`;}
 }
 stages.forEach(s=>{
  const r=s.el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
  let nx=0,ny=0;if(fine.matches&&pointer.active&&motion){nx=clamp((pointer.x-(r.left+r.width/2))/(innerWidth*.5),-1,1);ny=clamp((pointer.y-(r.top+r.height/2))/(innerHeight*.5),-1,1);}
  const strength=innerWidth>600?1.3:1;s.rx+=(-ny*9*strength-s.rx)*.085;s.ry+=(nx*14*strength-s.ry)*.085;s.x+=(nx*14*strength-s.x)*.085;s.y+=(ny*14*strength-s.y)*.085;
  s.body.style.transform=motion?`translate3d(${s.x}px,${s.y}px,0) rotateX(${s.rx}deg) rotateY(${s.ry}deg)`:'';
  const px=(pointer.x-r.left)/r.width,py=(pointer.y-r.top)/r.height;
  const ix=Math.floor(px*alphaSize),iy=Math.floor(py*alphaSize);
  const over=motion&&fine.matches&&pointer.active&&px>=0&&px<1&&py>=0&&py<1&&alphaData?.[(iy*alphaSize+ix)*4+3]>40;
  s.body.classList.toggle('glowing',!!over);if(over){s.body.style.setProperty('--gx',`${px*100}%`);s.body.style.setProperty('--gy',`${py*100}%`);}
 });
 frame=requestAnimationFrame(animate);
}
function setMotion(){
 motion=!reduced.matches;lenis?.destroy();lenis=motion?new Lenis({...(innerWidth>600?{lerp:.065}:{duration:.9}),autoRaf:true,smoothWheel:true,syncTouch:false,anchors:false}):null;
 document.documentElement.classList.toggle('js-motion',motion);
 document.body.classList.toggle('custom-cursor',motion&&fine.matches);
 if(!motion){$$('.reveal').forEach(el=>el.classList.add('in-view'));$$('.skill-track').forEach(finishSkill);words.forEach(w=>w.el.style.transform='');}
 scrollDirty=true;if(!motion&&frame){cancelAnimationFrame(frame);frame=null;updateScroll();}else if(motion&&frame===null){frame=requestAnimationFrame(animate);}
}
function finishSkill(track){track.dataset.played='true';track.querySelector('.skill-fill').style.width=`${track.dataset.value}%`;track.querySelector('.skill-value').textContent=`${track.dataset.value}%`;}
const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(!entry.isIntersecting)return;const el=entry.target;if(el.classList.contains('skill-track')){if(!motion){finishSkill(el);return;}if(el.dataset.played)return;el.dataset.played='true';const start=performance.now(),value=Number(el.dataset.value),fill=el.querySelector('.skill-fill'),number=el.querySelector('.skill-value');function tick(now){if(!motion){finishSkill(el);return;}const p=clamp((now-start)/1100,0,1),v=value*(1-Math.pow(1-p,3));fill.style.width=`${v}%`;number.textContent=`${Math.round(v)}%`;if(p<1)requestAnimationFrame(tick);}requestAnimationFrame(tick);}else el.classList.add('in-view');observer.unobserve(el);}),{threshold:.15});
$$('.reveal:not(.step),.skill-track').forEach(el=>observer.observe(el));
const stepObserver=new IntersectionObserver(entries=>{entries.filter(e=>e.isIntersecting).forEach((entry,i)=>{setTimeout(()=>entry.target.classList.add('in-view'),motion?i*130:0);stepObserver.unobserve(entry.target);});},{threshold:.35,rootMargin:'0px 0px -20% 0px'});
$$('.step').forEach(el=>(innerWidth>600?stepObserver:observer).observe(el));
const toggle=$('.menu-toggle'),menu=$('.mobile-menu');let menuOpen=false;
function setMenu(open,focus=true){menuOpen=open;document.body.classList.toggle('menu-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');menu.inert=!open;$('main').inert=open;footer.inert=open;if(open){lenis?.stop();if(focus)menu.querySelector('a').focus();}else{lenis?.start();if(focus)toggle.focus();}scrollDirty=true;}
toggle.addEventListener('click',()=>setMenu(!menuOpen));
document.addEventListener('keydown',e=>{if(!menuOpen)return;if(e.key==='Escape'){e.preventDefault();setMenu(false);}if(e.key==='Tab'){const items=[toggle,...menu.querySelectorAll('a')],i=items.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&i===items.length-1){e.preventDefault();toggle.focus();}}});
let toastTimer;
$$('[data-demo]').forEach(el=>el.addEventListener('click',()=>{const toast=$('.toast');toast.textContent=el.dataset.demo;toast.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),3800);}));
addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.active=e.pointerType!=='touch';cursor.classList.toggle('active',pointer.active&&motion&&fine.matches);},{passive:true});
document.addEventListener('pointerleave',()=>{pointer.active=false;cursor.classList.remove('active');preview.classList.remove('visible');previewActive=false;});
addEventListener('scroll',()=>{scrollDirty=true;if(!motion)updateScroll();},{passive:true});
let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(innerWidth>600&&menuOpen)setMenu(false,false);measure();},120);},{passive:true});
reduced.addEventListener('change',setMotion);fine.addEventListener('change',setMotion);
setMotion();measure();document.fonts.ready.then(measure);addEventListener('load',measure,{once:true});if(motion)frame=requestAnimationFrame(animate);else frame=null;
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=null;}else{measure();if(frame===null&&motion)frame=requestAnimationFrame(animate);}});
bindShared({getScroller:()=>lenis,closeMenu:()=>{if(menuOpen)setMenu(false,false);}});
