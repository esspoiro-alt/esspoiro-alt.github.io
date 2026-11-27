// Project-4 loader: same loader UX, but does not reveal until the hero video and custom MacBook are ready.
(async()=>{
 const root=document.documentElement,overlay=document.querySelector('.site-loader');if(!overlay)return;
 const bar=overlay.querySelector('i'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const images=[...document.images].filter(im=>im.getAttribute('src')||im.getAttribute('srcset'));images.forEach(im=>{im.loading='eager';});
 const previews=[...new Set([...document.querySelectorAll('[data-preview]')].map(el=>el.dataset.preview).filter(Boolean))].map(src=>{const im=new Image();im.src=src;return im;});
 const [{heroReady},{ready:sceneReady}]=await Promise.all([import('./hero-video.js?v=6'),import('./fish-macbook.js?v=6')]);
 const interactive=document.documentElement.dataset.interactive==='true'?Promise.resolve():new Promise(resolve=>document.addEventListener('site:interactive',resolve,{once:true}));
 const tasks=[interactive,document.fonts.ready,heroReady,sceneReady,...images.concat(previews).map(im=>im.decode().catch(()=>{}))];let done=0,finished=false;
 const targets=[...document.querySelectorAll('body>main,body>header,body>footer')];targets.forEach(e=>e.inert=true);
 function progress(){const value=++done===tasks.length?100:Math.min(99,Math.round(done/tasks.length*100));bar.style.transform=`scaleX(${value/100})`;overlay.setAttribute('aria-valuenow',value);}
 function finish(){if(finished)return;finished=true;root.classList.add('site-revealing');targets.forEach(e=>e.inert=false);root.classList.remove('site-loading');document.dispatchEvent(new Event('site:ready'));setTimeout(()=>{overlay.remove();root.classList.remove('site-revealing');},reduce?0:900);}
 Promise.all(tasks.map(task=>Promise.resolve(task).catch(()=>{}).then(progress))).then(()=>setTimeout(finish,reduce?0:320));
 addEventListener('pageshow',e=>{if(e.persisted)finish();});
})();
