import {bindShared} from './shared.js?v=7';
import Lenis from './assets/lenis.js?v=1';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
let lenis,raf,motion=!reduce.matches,dirty=true,sy=-1,pointer={x:innerWidth/2,y:innerHeight/2,active:false};
const header=$('.header'),footer=$('.footer'),cursor=$('.cursor'),preview=$('.project-preview');
const stages=$$('.girl-stage').map(el=>({el,body:el.querySelector('.girl-body'),x:0,y:0,rx:0,ry:0}));
let bounds=[],problem,fragments,previewActive=false,px=0,py=0;
function measure(){
 bounds=$$('.dark').map(el=>({top:el.getBoundingClientRect().top+scrollY,bottom:el.getBoundingClientRect().bottom+scrollY}));
 const p=$('.case-problem');if(p){const g=p.querySelector('.problem-girl'),lap=p.querySelector('.laptop-stage');problem={el:p,girl:g,top:p.getBoundingClientRect().top+scrollY,base:g.offsetTop,limit:lap.offsetTop+g.offsetHeight*.7};}
 const f=$('.fragments-scene');if(f){const g=f.querySelector('.fragment-girl');g.style.transform='';const board=[...f.querySelectorAll('.fragments-art')].find(el=>el.offsetWidth);fragments={el:f,girl:g,top:f.getBoundingClientRect().top+scrollY,base:g.offsetTop,width:f.clientWidth,boardX:board.offsetLeft,boardY:board.offsetTop,items:[...board.querySelectorAll('.art-item')].map(el=>({el,x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight})),height:board.offsetHeight};}
 dirty=true;
}
function updateScroll(){
 const y=scrollY;
 header.classList.toggle('light',!bounds.some(b=>y+28>=b.top&&y+28<b.bottom)&&!document.body.classList.contains('menu-open'));
 if(problem){const delta=motion?clamp((y-problem.top+innerHeight*.20)*.75,0,Math.max(0,problem.limit-problem.base)):0;problem.girl.style.transform=`translate3d(0,${delta}px,0)`;problem.el.querySelector('[data-laptop-scene]').style.setProperty('--scene-progress',clamp((y-problem.top)/problem.el.offsetHeight,0,1));}
 if(fragments){const f=fragments,mobile=innerWidth<=600;
 const limit=Math.max(0,f.height-f.girl.offsetHeight*.75-f.base);
 const delta=motion?clamp(y-f.top+innerHeight*.45-f.base-(mobile?f.girl.offsetHeight*.5:0),0,limit):0;
 f.girl.style.transform=`translate3d(0,${delta}px,0)`;
 const cx=f.width/2,cy=f.base+delta+f.girl.offsetHeight*.5,r=f.girl.offsetWidth*.32+20;
 f.items.forEach((i,index)=>{let dx=0,dy=0,scale=1;const distance=Math.abs(cy-clamp(cy,i.y,i.y+i.h));
 if(mobile){
 // Use scene coordinates and clear the whole character, keeping screenshots full-size.
 const x=i.x+f.boardX,top=i.y+f.boardY;
 const gap=f.girl.offsetWidth*.5+12;
 const separation=Math.abs(cy-clamp(cy,top,top+i.h));
 const t=motion?clamp((gap+120-separation)/120,0,1):0;
 const influence=t*t*(3-2*t);
 const side=x+i.w/2<cx?-1:1;
 dx=(side<0?Math.min(0,cx-gap-x-i.w):Math.max(0,cx+gap-x))*influence;
 }else if(motion&&distance<r){const half=Math.sqrt(r*r-distance*distance),left=cx-half,right=cx+half;
 if(i.x+i.w>left&&i.x<right){const side=i.x+i.w/2===cx?(index%2?-1:1):(i.x+i.w/2<cx?-1:1);
 const available=side<0?left:f.width-right;
 scale=Math.min(1,Math.max(.25,available/i.w));
 dx=side<0?Math.min(0,left-i.x-i.w*scale):Math.max(0,right-i.x);
 dy=(i.h-i.h*scale)*.5;
 }}i.el.style.setProperty('--avoid-x',dx+'px');i.el.style.setProperty('--avoid-y',dy+'px');i.el.style.setProperty('--avoid-scale',scale);
 });}

 dirty=false;
}
let alpha;const ai=new Image();ai.src='/portfolio/assets/girl.webp';ai.onload=()=>{const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(ai,0,0,128,128);alpha=ctx.getImageData(0,0,128,128).data;};
function tick(){
 if(dirty||sy!==scrollY){sy=scrollY;updateScroll();}
 if(pointer.active&&fine.matches&&motion){cursor.style.transform=`translate3d(${pointer.x-20}px,${pointer.y-20}px,0)`;cursor.classList.toggle('on-dark',!!document.elementFromPoint(pointer.x,pointer.y)?.closest('.dark,.project.preview-hover,.mobile-menu'));if(previewActive){let x=pointer.x+28,y=pointer.y+24;if(x+320>innerWidth-16)x=pointer.x-348;if(y+160>innerHeight-16)y=pointer.y-184;px+=(clamp(x,16,innerWidth-336)-px)*.12;py+=(clamp(y,16,innerHeight-176)-py)*.12;preview.style.transform=`translate3d(${px}px,${py}px,0)`;}}
 stages.forEach(s=>{const r=s.el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const nx=motion&&pointer.active&&fine.matches?clamp((pointer.x-r.left-r.width/2)/(innerWidth*.5),-1,1):0,ny=motion&&pointer.active&&fine.matches?clamp((pointer.y-r.top-r.height/2)/(innerHeight*.5),-1,1):0;s.x+=(nx*18.2-s.x)*.085;s.y+=(ny*18.2-s.y)*.085;s.rx+=(-ny*11.7-s.rx)*.085;s.ry+=(nx*18.2-s.ry)*.085;s.body.style.transform=motion?`translate3d(${s.x}px,${s.y}px,0) rotateX(${s.rx}deg) rotateY(${s.ry}deg)`:'';const x=(pointer.x-r.left)/r.width,y=(pointer.y-r.top)/r.height;const over=motion&&pointer.active&&fine.matches&&x>=0&&x<1&&y>=0&&y<1&&alpha?.[(Math.floor(y*128)*128+Math.floor(x*128))*4+3]>40;s.body.classList.toggle('glowing',!!over);if(over){s.body.style.setProperty('--gx',x*100+'%');s.body.style.setProperty('--gy',y*100+'%');}});
 raf=requestAnimationFrame(tick);
}
function setMotion(){motion=!reduce.matches;lenis?.destroy();lenis=motion?new Lenis({autoRaf:true,lerp:.065,smoothWheel:true,syncTouch:false}):null;document.documentElement.classList.toggle('js-motion',motion);document.body.classList.toggle('custom-cursor',motion&&fine.matches);dirty=true;if(!motion){$$('.reveal').forEach(el=>el.classList.add('in-view'));updateScroll();}if(raf)cancelAnimationFrame(raf);raf=motion?requestAnimationFrame(tick):null;}
const toggle=$('.menu-toggle'),menu=$('.mobile-menu');let opened=false;
function setMenu(open,focus=true){opened=open;document.body.classList.toggle('menu-open',open);toggle.setAttribute('aria-expanded',open);toggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');menu.inert=!open;$('main').inert=open;if(footer)footer.inert=open;if(open){lenis?.stop();if(focus)menu.querySelector('a').focus();}else{lenis?.start();if(focus)toggle.focus();}dirty=true;}
toggle?.addEventListener('click',()=>setMenu(!opened));document.addEventListener('keydown',e=>{if(!opened)return;if(e.key==='Escape')setMenu(false);if(e.key==='Tab'){const items=[toggle,...menu.querySelectorAll('a')],i=items.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&i===items.length-1){e.preventDefault();toggle.focus();}}});
addEventListener('pointermove',e=>{pointer={x:e.clientX,y:e.clientY,active:e.pointerType!=='touch'};cursor.classList.toggle('active',motion&&fine.matches&&pointer.active);},{passive:true});document.addEventListener('pointerleave',()=>{pointer.active=false;cursor.classList.remove('active');preview.classList.remove('visible');previewActive=false;});
addEventListener('scroll',()=>{dirty=true;if(!motion)updateScroll();},{passive:true});let timer;addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(measure,120);},{passive:true});reduce.addEventListener('change',setMotion);fine.addEventListener('change',setMotion);
const observer=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-view');observer.unobserve(e.target);}});},{threshold:.15});$$('.reveal').forEach(el=>observer.observe(el));
measure();setMotion();document.fonts.ready.then(measure);addEventListener('load',measure,{once:true});
const artwork=$('.hero-artwork');if(artwork){const images=[...artwork.querySelectorAll('img')].filter(im=>im.getBoundingClientRect().width>0);Promise.all(images.map(im=>im.decode().catch(()=>{}))).then(()=>requestAnimationFrame(()=>artwork.classList.add('entered')));}
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=null;}else{measure();if(motion&&!raf)raf=requestAnimationFrame(tick);}});
bindShared({getScroller:()=>lenis,closeMenu:()=>{if(opened)setMenu(false,false);}});


// v10 — shared interface-fragment lightbox for every project page.
const fragmentBoards = () => [...document.querySelectorAll('.case-fragments .fragments-art')];
const fragmentBoardVisible = board => board && getComputedStyle(board).display !== 'none' && board.getBoundingClientRect().width > 0;
const activeFragmentBoard = () => fragmentBoards().find(fragmentBoardVisible) || null;
const activeFragmentItems = () => activeFragmentBoard() ? [...activeFragmentBoard().querySelectorAll('.art-item')] : [];

let fragmentLightbox = null;
let fragmentLightboxImage = null;
let fragmentPagination = null;
let fragmentCount = null;
let fragmentIndex = 0;
let fragmentTouchX = null;
let fragmentTouchY = null;

function ensureFragmentLightbox(){
 if(fragmentLightbox) return;
 fragmentLightbox=document.createElement('div');
 fragmentLightbox.className='fragment-lightbox';
 fragmentLightbox.setAttribute('aria-hidden','true');
 fragmentLightbox.innerHTML=`<button class="fragment-lightbox__close" type="button" aria-label="Закрыть просмотр">×</button><button class="fragment-lightbox__arrow fragment-lightbox__arrow--prev" type="button" aria-label="Предыдущий скриншот">←</button><div class="fragment-lightbox__stage"><img class="fragment-lightbox__image" alt="Увеличенный фрагмент интерфейса" draggable="false"></div><button class="fragment-lightbox__arrow fragment-lightbox__arrow--next" type="button" aria-label="Следующий скриншот">→</button><div class="fragment-lightbox__pagination" aria-label="Навигация по изображениям"><div class="fragment-lightbox__dots"></div><span class="fragment-lightbox__count"></span></div>`;
 document.body.appendChild(fragmentLightbox);
 fragmentLightboxImage=fragmentLightbox.querySelector('.fragment-lightbox__image');
 fragmentPagination=fragmentLightbox.querySelector('.fragment-lightbox__dots');
 fragmentCount=fragmentLightbox.querySelector('.fragment-lightbox__count');
 fragmentLightbox.querySelector('.fragment-lightbox__close').addEventListener('click',closeFragmentLightbox);
 fragmentLightbox.querySelector('.fragment-lightbox__arrow--prev').addEventListener('click',e=>{e.stopPropagation();showFragment(fragmentIndex-1);});
 fragmentLightbox.querySelector('.fragment-lightbox__arrow--next').addEventListener('click',e=>{e.stopPropagation();showFragment(fragmentIndex+1);});
 fragmentLightbox.addEventListener('click',e=>{if(e.target===fragmentLightbox||e.target.classList.contains('fragment-lightbox__stage'))closeFragmentLightbox();});
 fragmentLightbox.addEventListener('touchstart',e=>{
   if(e.touches.length!==1)return;
   fragmentTouchX=e.touches[0].clientX; fragmentTouchY=e.touches[0].clientY;
 },{passive:true});
 fragmentLightbox.addEventListener('touchend',e=>{
   if(fragmentTouchX==null||!e.changedTouches.length)return;
   const dx=e.changedTouches[0].clientX-fragmentTouchX,dy=e.changedTouches[0].clientY-fragmentTouchY;
   fragmentTouchX=fragmentTouchY=null;
   if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.25)showFragment(fragmentIndex+(dx<0?1:-1));
 },{passive:true});
}
function fragmentSources(){return activeFragmentItems().map(item=>item.querySelector('img')?.currentSrc||item.querySelector('img')?.src).filter(Boolean);}
function renderFragmentPagination(total){
 fragmentPagination.replaceChildren();
 for(let i=0;i<total;i++){
   const b=document.createElement('button');b.type='button';b.className='fragment-lightbox__dot'+(i===fragmentIndex?' is-active':'');b.setAttribute('aria-label',`Открыть изображение ${i+1} из ${total}`);b.addEventListener('click',e=>{e.stopPropagation();showFragment(i);});fragmentPagination.appendChild(b);
 }
 fragmentCount.textContent=`${fragmentIndex+1} / ${total}`;
}
function showFragment(nextIndex){
 const sources=fragmentSources(); if(!sources.length)return;
 fragmentIndex=(nextIndex+sources.length)%sources.length;
 fragmentLightboxImage.src=sources[fragmentIndex];
 renderFragmentPagination(sources.length);
}
function openFragmentLightbox(index){
 ensureFragmentLightbox();
 fragmentIndex=index;
 showFragment(fragmentIndex);
 fragmentLightbox.classList.add('is-open');
 fragmentLightbox.setAttribute('aria-hidden','false');
 document.body.classList.add('fragment-lightbox-open');
 lenis?.stop();
 requestAnimationFrame(()=>fragmentLightbox.querySelector('.fragment-lightbox__close').focus({preventScroll:true}));
}
function closeFragmentLightbox(){
 if(!fragmentLightbox?.classList.contains('is-open'))return;
 fragmentLightbox.classList.remove('is-open');fragmentLightbox.setAttribute('aria-hidden','true');document.body.classList.remove('fragment-lightbox-open');lenis?.start();
}

document.addEventListener('click',e=>{
 const item=e.target.closest('.case-fragments .fragments-art .art-item');
 if(!item||!fragmentBoardVisible(item.closest('.fragments-art')))return;
 const items=activeFragmentItems(),index=items.indexOf(item);if(index>=0)openFragmentLightbox(index);
});
document.addEventListener('keydown',e=>{
 if(!fragmentLightbox?.classList.contains('is-open'))return;
 if(e.key==='Escape')closeFragmentLightbox();
 if(e.key==='ArrowRight')showFragment(fragmentIndex+1);
 if(e.key==='ArrowLeft')showFragment(fragmentIndex-1);
});
