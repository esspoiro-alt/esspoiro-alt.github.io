const hero=document.querySelector('.fish-hero');
const frame=document.getElementById('fish-hero-video');
function loadAPI(){
 if(window.Vimeo?.Player)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const existing=document.querySelector('script[data-vimeo-api]');
  if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return;}
  const s=document.createElement('script');s.src='https://player.vimeo.com/api/player.js';s.async=true;s.dataset.vimeoApi='1';s.onload=resolve;s.onerror=reject;document.head.append(s);
 });
}
export const heroReady=new Promise(resolve=>{
 let settled=false;const done=()=>{if(settled)return;settled=true;hero?.classList.add('video-ready');resolve();};
 const fallback=setTimeout(()=>{resolve();},12000);
 if(!frame){clearTimeout(fallback);resolve();return;}
 loadAPI().then(async()=>{
  const player=new Vimeo.Player(frame);
  await player.ready();
  await player.setVolume(0).catch(()=>{});
  player.on('playing',()=>{clearTimeout(fallback);done();});
  await player.play().catch(()=>{});
 }).catch(()=>{clearTimeout(fallback);resolve();});
});
