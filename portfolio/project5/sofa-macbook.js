export let ready=Promise.resolve();
const stage=document.querySelector('[data-laptop-scene]');
if(stage){
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let scene,loading=false,visible=false,frame=0,top=0,travel=1,lastWidth=0,lastHeight=0,targetProgress=0,smoothProgress=0;
 const viewport=stage.querySelector('.macbook-viewport');
 const measure=()=>{const pin=parseFloat(getComputedStyle(viewport).top)||0;top=stage.getBoundingClientRect().top+scrollY-pin;travel=Math.max(1,stage.offsetHeight-viewport.offsetHeight);const w=viewport.clientWidth,h=viewport.clientHeight;if(w!==lastWidth||h!==lastHeight){lastWidth=w;lastHeight=h;scene?.resize();}schedule();};
 function draw(){frame=0;if(!scene||document.hidden||!visible)return;targetProgress=reduce.matches?1:Math.max(0,Math.min(1,(scrollY-top)/travel));smoothProgress=reduce.matches?targetProgress:smoothProgress+(targetProgress-smoothProgress)*.18;stage.style.setProperty('--macbook-progress',smoothProgress);scene.render(smoothProgress);if(Math.abs(targetProgress-smoothProgress)>.0005)schedule();}
 function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
 async function loadScene(){
  if(loading)return;loading=true;
  try{const module=await import('./sofa-macbook-scene.js?v=7');scene=await module.createMacbook(stage);scene.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stage.classList.remove('macbook-ready');stage.dataset.renderer='fallback';});scene.canvas.addEventListener('webglcontextrestored',()=>{stage.classList.add('macbook-ready');schedule();});measure();}
  catch(error){stage.dataset.renderer='fallback';await Promise.all([...stage.querySelectorAll('.laptop-poster img')].map(im=>{im.loading='eager';return im.decode().catch(()=>{});}));console.warn('MacBook: static fallback',error.message);}
 }
 const active=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();},{rootMargin:'100px'});active.observe(stage);
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',measure,{passive:true});
 document.addEventListener('visibilitychange',schedule);reduce.addEventListener('change',measure);
 new ResizeObserver(measure).observe(viewport);document.fonts.ready.then(measure);addEventListener('load',measure,{once:true});measure();
 // The page loader awaits the model, texture and first rendered frame.
 ready=loadScene();
}
