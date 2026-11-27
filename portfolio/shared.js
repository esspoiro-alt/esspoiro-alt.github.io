// One implementation for navigation, previews and project feedback on every page.
export function bindShared({getScroller,closeMenu}) {
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const u=new URL(a.href,location.href);if(u.origin!==location.origin||u.pathname!==location.pathname||!u.hash)return;
  const target=document.getElementById(decodeURIComponent(u.hash.slice(1)));if(!target)return;
  e.preventDefault();closeMenu();const scroller=getScroller();
  if(scroller)scroller.scrollTo(target,{offset:target.id==='top'?0:-64});else target.scrollIntoView({behavior:reduce.matches?'instant':'smooth'});
  history.replaceState(null,'',u.hash);target.tabIndex=-1;target.focus({preventScroll:true});
 });
 const preview=document.querySelector('.project-preview'),toast=document.querySelector('.project-toast');let active=null,generation=0,timer,pointer=null,scrollFrame=0;
 const cache=new Map();
 function loaded(src){if(!cache.has(src)){const im=new Image();im.src=src;cache.set(src,im.decode().then(()=>im));}return cache.get(src);}
 function hide(){active?.classList.remove('preview-hover');active=null;generation++;preview?.classList.remove('visible');}
 function position(){if(!preview||!pointer)return;const w=preview.offsetWidth,h=preview.offsetHeight;let x=pointer.x+24,y=pointer.y+20;if(x+w>innerWidth-12)x=pointer.x-w-24;if(y+h>innerHeight-12)y=pointer.y-h-20;preview.style.transform=`translate3d(${Math.max(12,x)}px,${Math.max(12,y)}px,0)`;}
 function show(row){
  if(row===active){position();return;}hide();if(!row||!fine.matches)return;
  active=row;row.classList.add('preview-hover');const token=++generation,src=row.dataset.preview;
  loaded(src).then(im=>{if(active!==row||token!==generation)return;const rendered=im.cloneNode();rendered.alt='Превью проекта';preview.replaceChildren(rendered);preview.classList.toggle('pending-preview',row.classList.contains('pending'));position();preview.classList.add('visible');}).catch(()=>{if(token===generation)hide();});
 }
 document.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||!fine.matches)return;pointer={x:e.clientX,y:e.clientY};show(e.target.closest('.project'));},{passive:true});
 // Inertial scroll can move another row under a stationary cursor; resolve it again.
 addEventListener('scroll',()=>{if(scrollFrame||!pointer)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;show(document.elementFromPoint(pointer.x,pointer.y)?.closest('.project'));});},{passive:true});
 addEventListener('blur',()=>{pointer=null;hide();});document.addEventListener('pointerleave',()=>{pointer=null;hide();});
 document.querySelectorAll('.project').forEach(row=>{
  row.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||!fine.matches)return;pointer={x:e.clientX,y:e.clientY};show(row);});
  row.addEventListener('click',()=>{if(!fine.matches){row.classList.add('tapped');setTimeout(()=>row.classList.remove('tapped'),600);}if(row.classList.contains('pending')){clearTimeout(timer);toast.textContent='Проект в разработке, скоро появится на сайте';toast.classList.add('visible');timer=setTimeout(()=>toast.classList.remove('visible'),3000);}});
 });
 // Fetch previews only as their list approaches the viewport.
 const lists=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.querySelectorAll('.project').forEach(row=>loaded(row.dataset.preview).catch(()=>{}));lists.unobserve(e.target);}},{rootMargin:'300px'});document.querySelectorAll('.project-list').forEach(e=>lists.observe(e));
 const footer=document.querySelector('.footer');if(footer&&innerWidth<=600){const girl=footer.querySelector('.footer-girl');girl.style.transform='translate3d(0,65px,0)';}
 document.documentElement.dataset.interactive='true';document.dispatchEvent(new Event('site:interactive'));
}
