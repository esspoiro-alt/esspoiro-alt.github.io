import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
// Rig and camera keyframes ported from esspoiro-alt/macbook-3d m5-test v11,
// commit 598173fc3b966e1d36a634251828be60b8dde4e6. Do not retune the hinge.
export async function createMacbook(stage){
 const viewport=stage.querySelector('.macbook-viewport');
 const canvas=document.createElement('canvas');canvas.className='macbook-canvas';canvas.setAttribute('aria-hidden','true');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});
 renderer.setClearColor(0x000000,0);
 renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<=600?2.5:1.75));
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight(0xffffff,0x151515,2.4));
 const key=new THREE.DirectionalLight(0xffffff,4);key.position.set(-5,10,10);scene.add(key);
 const fill=new THREE.DirectionalLight(0xb9c7ff,1.7);fill.position.set(8,6,4);scene.add(fill);
 const rim=new THREE.DirectionalLight(0xffffff,2.2);rim.position.set(0,9,-10);scene.add(rim);
 const camera=new THREE.PerspectiveCamera(28,1,.01,1000);
 let model,pivot,lidMeshes=[],baseMeshes=[],rootBox,lidBox,baseBox,closedAngle,height=1,width=1,progress=0,screenImage,screenTexture,screenCanvas,screenCtx;
 let lastScreenY=-1;
 function size(){width=viewport.clientWidth;height=viewport.clientHeight;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}
 size();
function worldBox(o){ return new THREE.Box3().setFromObject(o); }

function detectLid(root){
  root.updateMatrixWorld(true);
  const all=[];
  root.traverse(o=>{
    if(!o.isMesh) return;
    const b=worldBox(o);
    const s=b.getSize(new THREE.Vector3());
    const c=b.getCenter(new THREE.Vector3());
    all.push({o,b,s,c,vol:Math.max(s.x*s.y*s.z,1e-9)});
  });
  const rb=worldBox(root);
  const rs=rb.getSize(new THREE.Vector3());
  const rc=rb.getCenter(new THREE.Vector3());

  // Lid meshes in an already-open laptop are vertically oriented:
  // high center, meaningful X/Y footprint, comparatively thin depth.
  const lid=all.filter(m=>{
    const high=m.c.y > rb.min.y + rs.y*0.47;
    const wide=m.s.x > rs.x*0.18;
    const tall=m.s.y > rs.y*0.12;
    const thinDepth=m.s.z < rs.z*0.42;
    return high && wide && tall && thinDepth;
  });

  // Expand by spatial neighborhood so bezel/camera/logo pieces join the lid group.
  const lb=new THREE.Box3();
  lid.forEach(m=>lb.union(m.b));
  const expanded=lb.clone().expandByVector(new THREE.Vector3(rs.x*.03,rs.y*.06,rs.z*.06));
  const final=all.filter(m=>{
    if(lid.includes(m)) return true;
    return expanded.intersectsBox(m.b) && m.c.y > rb.min.y + rs.y*0.40;
  });

  return {all,final,rb,rs,rc};
}

function reparentPreserveWorld(obj,newParent){
  obj.updateMatrixWorld(true);
  const world=obj.matrixWorld.clone();
  newParent.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(newParent.matrixWorld).invert();
  const local=new THREE.Matrix4().multiplyMatrices(inv,world);
  obj.matrix.copy(local);
  obj.matrix.decompose(obj.position,obj.quaternion,obj.scale);
  newParent.add(obj);
}

function rigModel(root){
  const d=detectLid(root);
  rootBox=d.rb;
  lidMeshes=d.final.map(x=>x.o);
  baseMeshes=d.all.filter(x=>!lidMeshes.includes(x.o)).map(x=>x.o);

  baseBox=new THREE.Box3();
  baseMeshes.forEach(o=>baseBox.union(worldBox(o)));

  lidBox=new THREE.Box3();
  lidMeshes.forEach(o=>lidBox.union(worldBox(o)));

  const lidCenter=lidBox.getCenter(new THREE.Vector3());
  const baseCenter=baseBox.getCenter(new THREE.Vector3());
  const baseSize=baseBox.getSize(new THREE.Vector3());

  // Determine which Z edge of the base is actually the hinge edge.
  // We choose the edge physically closest to the bottom/center plane of the open lid,
  // instead of assuming min.z or max.z.
  const distToMinZ=Math.abs(lidCenter.z-baseBox.min.z);
  const distToMaxZ=Math.abs(lidCenter.z-baseBox.max.z);
  const hingeZ=distToMinZ<distToMaxZ ? baseBox.min.z : baseBox.max.z;

  // The real hinge height is where the lower edge of the lid meets the top of the base.
  const hingeY=(lidBox.min.y+baseBox.max.y)*0.5;

  pivot=new THREE.Group();
  pivot.name='AUTO_HINGE_PIVOT';
  pivot.position.set(baseCenter.x,hingeY,hingeZ);
  scene.add(pivot);

  lidMeshes.forEach(o=>reparentPreserveWorld(o,pivot));

  // After reparenting, test BOTH possible closing directions.
  // One direction puts the lid over the keyboard; the other sends it under the laptop.
  // We score both and keep the physically correct one.
  const scoreAngle=(angle)=>{
    pivot.rotation.x=angle;
    pivot.updateMatrixWorld(true);
    const b=new THREE.Box3();
    lidMeshes.forEach(o=>b.union(worldBox(o)));
    const center=b.getCenter(new THREE.Vector3());
    const size=b.getSize(new THREE.Vector3());

    // Strongly reward lid being ABOVE the base, never underneath it.
    const above = center.y >= baseCenter.y ? 1 : -1;
    const minAbovePenalty=Math.abs(Math.min(0,b.min.y-(baseBox.max.y-baseSize.y*0.18)))*100;

    // Reward footprint overlap with the base in Z when closed.
    const overlapZ=Math.max(0,Math.min(b.max.z,baseBox.max.z)-Math.max(b.min.z,baseBox.min.z));
    const zScore=overlapZ/Math.max(size.z,1e-6);

    // Closed lid should be thin vertically.
    const flatScore=1/(1+size.y*20);

    return above*100 + zScore*25 + flatScore*10 - minAbovePenalty;
  };

  const plus=THREE.MathUtils.degToRad(90);
  const minus=THREE.MathUtils.degToRad(-90);
  const plusScore=scoreAngle(plus);
  const minusScore=scoreAngle(minus);
  closedAngle = plusScore>=minusScore ? plus : minus;

  // Restore open pose after solving.
  pivot.rotation.x=0;
  pivot.updateMatrixWorld(true);

}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
function clamp(v){return Math.max(0,Math.min(1,v))}

let closedCamPos=new THREE.Vector3();
let closedTarget=new THREE.Vector3();
let openingCamPos=new THREE.Vector3();
let openingTarget=new THREE.Vector3();
let heroCamPos=new THREE.Vector3();
let heroTarget=new THREE.Vector3();

function setupCameras(){
  // Recalculate boxes in the imported OPEN pose.
  baseBox=new THREE.Box3();
  baseMeshes.forEach(o=>baseBox.union(worldBox(o)));
  lidBox=new THREE.Box3();
  lidMeshes.forEach(o=>lidBox.union(worldBox(o)));
  rootBox=baseBox.clone().union(lidBox);

  const fullSize=rootBox.getSize(new THREE.Vector3());
  const baseSize=baseBox.getSize(new THREE.Vector3());
  const baseCenter=baseBox.getCenter(new THREE.Vector3());
  const lidSize=lidBox.getSize(new THREE.Vector3());
  const lidCenter=lidBox.getCenter(new THREE.Vector3());
  const maxDim=Math.max(fullSize.x,fullSize.y,fullSize.z);
  const vFov=THREE.MathUtils.degToRad(camera.fov);
  const dist=(maxDim/2)/Math.tan(vFov/2);

  // 1) CLOSED: low front view of a thin shut laptop.
  closedCamPos.set(
    baseCenter.x,
    baseBox.min.y + baseSize.y*0.46,
    baseBox.max.z + dist*0.82
  );
  closedTarget.set(
    baseCenter.x,
    baseBox.min.y + baseSize.y*0.42,
    baseCenter.z
  );

  // 2) OPENING: lift camera so keyboard is clearly visible while lid opens.
  openingCamPos.set(
    baseCenter.x,
    baseBox.max.y + fullSize.y*0.38,
    baseBox.max.z + dist*0.88
  );
  openingTarget.set(
    baseCenter.x,
    baseBox.max.y + fullSize.y*0.02,
    baseCenter.z
  );

  // 3) HERO: финальный ракурс как в референсе пользователя.
  // Камера опускается почти к уровню базы и смотрит чуть вверх на экран.
  // Так верх клавиатуры скрывается за передней серебристой кромкой,
  // а в кадре остаются весь экран + тонкая нижняя часть корпуса.
  const hFov=2*Math.atan(Math.tan(vFov/2)*camera.aspect);
  const distForWidth=(lidSize.x*0.5)/Math.tan(hFov/2);

  // Чуть дальше, чем предыдущий tight crop: оставляем заметные чёрные поля вокруг ноутбука.
  const heroDist=distForWidth*(width<=600?1.18:1.52);

  heroCamPos.set(
    lidCenter.x,
    baseBox.max.y + lidSize.y*0.16,
    baseBox.max.z + heroDist
  );
  heroTarget.set(
    lidCenter.x,
    lidCenter.y + lidSize.y*0.03,
    lidCenter.z
  );

  camera.position.copy(closedCamPos);
  camera.lookAt(closedTarget);
}

function setProgress(v){
  if(!pivot) return;
  const p=clamp(Number(v)||0);

  // 0–34%: exact existing MacBook opening/camera animation, compressed into the first phase.
  const q=clamp(p/.34);
  const OPEN_END=.72;
  const openPhase=clamp(q/OPEN_END);
  const a=ease(openPhase);
  const CLOSED=(closedAngle ?? THREE.MathUtils.degToRad(-90))*0.992;
  pivot.rotation.x=THREE.MathUtils.lerp(CLOSED,0,a);
  pivot.updateMatrixWorld(true);

  const camRise=ease(clamp(q/.30));
  const hero=ease(clamp((q-.76)/.24));
  const phase12Pos=new THREE.Vector3().lerpVectors(closedCamPos,openingCamPos,camRise);
  const phase12Target=new THREE.Vector3().lerpVectors(closedTarget,openingTarget,camRise);
  camera.position.lerpVectors(phase12Pos,heroCamPos,hero);
  const target=new THREE.Vector3().lerpVectors(phase12Target,heroTarget,hero);
  camera.lookAt(target);

  let zoom=1.12*THREE.MathUtils.lerp(Math.min(1,camera.aspect/1.45),Math.min(1,1.9/camera.aspect),hero);
  if(width<=600){
   camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld();
   const box=baseBox.clone().union(worldBox(pivot));let left=Infinity,right=-Infinity;
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const point=new THREE.Vector3(x,y,z).project(camera);left=Math.min(left,point.x);right=Math.max(right,point.x);}
   zoom=2.08/Math.max(.001,right-left);
  }
  if(width>600){
   camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld();
   const box=baseBox.clone().union(worldBox(pivot));let extent=0;
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const point=new THREE.Vector3(x,y,z).project(camera);extent=Math.max(extent,Math.abs(point.y));}
   zoom=Math.min(zoom,.90/Math.max(.001,extent));
  }

  // 34–48%: move closer. 48–82%: stay close while the supplied site video is scrubbed.
  // 82–96%: return to the existing final composition before normal page scroll continues.
  const focusIn=ease(clamp((p-.34)/.14));
  const focusOut=ease(clamp((p-.82)/.14));
  const focus=focusIn*(1-focusOut);
  const focusMultiplier=width<=600?1.38:1.62;
  zoom*=THREE.MathUtils.lerp(1,focusMultiplier,focus);
  if(width>600) zoom*=0.945;
  camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();

  const bottom=new THREE.Vector3(baseBox.getCenter(new THREE.Vector3()).x,baseBox.min.y,baseBox.max.z).project(camera);
  const bottomPx=(1-bottom.y)*height/2;
  const startShift=width<=600?0:height*.12;
  const endShift=height-bottomPx+(width<=600?12:34);
  canvas.style.transform=`translateY(${THREE.MathUtils.lerp(startShift,endShift,hero)}px)`;

  if(screenImage&&screenCtx){
   const scrub=clamp((p-.48)/.34);
   drawScreen(scrub);
  }
}

 function drawScreen(scrub){
  if(!screenImage||!screenCtx||!screenCanvas)return;
  const srcW=screenImage.naturalWidth||screenImage.width;
  const srcH=screenImage.naturalHeight||screenImage.height;
  const canvasAspect=screenCanvas.width/screenCanvas.height;
  const cropH=Math.min(srcH,srcW/canvasAspect);
  const maxY=Math.max(0,srcH-cropH);
  const y=Math.round(maxY*clamp(scrub));
  if(y===lastScreenY)return;
  lastScreenY=y;
  screenCtx.clearRect(0,0,screenCanvas.width,screenCanvas.height);
  screenCtx.drawImage(screenImage,0,y,srcW,cropH,0,0,screenCanvas.width,screenCanvas.height);
  if(screenTexture)screenTexture.needsUpdate=true;
 }

 try{
  screenImage=new Image();
  screenImage.decoding='async';
  screenImage.src=stage.dataset.screenImage;
  await screenImage.decode();
  // MacBook M5 display is 16:10. Render only the visible slice into a small canvas,
  // then pan through the long page image as scroll progress changes.
  screenCanvas=document.createElement('canvas');
  screenCanvas.width=1920;screenCanvas.height=1200;
  screenCtx=screenCanvas.getContext('2d',{alpha:false,desynchronized:true});
  screenCtx.imageSmoothingEnabled=true;screenCtx.imageSmoothingQuality='high';
  drawScreen(0);
  screenTexture=new THREE.CanvasTexture(screenCanvas);
  screenTexture.flipY=false;screenTexture.colorSpace=THREE.SRGBColorSpace;screenTexture.minFilter=THREE.LinearFilter;screenTexture.magFilter=THREE.LinearFilter;screenTexture.generateMipmaps=false;
  const gltf=await new GLTFLoader().loadAsync('/portfolio/assets/3d/macbook-m5.glb');
  model=gltf.scene;scene.add(model);model.updateMatrixWorld(true);
  let screens=0;
  model.traverse(o=>{if(o.isMesh&&o.material.name==='HlQwFCAPWzetDQy'){
   const old=o.material;screenTexture.channel=old.emissiveMap?.channel||0;
   o.material=new THREE.MeshBasicMaterial({map:screenTexture,side:old.side,toneMapped:false});screens++;
  }});
  if(screens!==1)throw new Error('Expected one M5 display material');
  rigModel(model);setupCameras();setProgress(0);
  await renderer.compileAsync(scene,camera);screenTexture.needsUpdate=true;
  renderer.render(scene,camera);viewport.append(canvas);
  stage.dataset.renderer='webgl';stage.classList.add('macbook-ready');
 }catch(error){renderer.dispose();throw error;}
 return {
  render(p){progress=p;setProgress(p);renderer.render(scene,camera);},
  resize(){const angle=pivot.rotation.x;pivot.rotation.x=0;pivot.updateMatrixWorld(true);size();setupCameras();pivot.rotation.x=angle;setProgress(progress);renderer.render(scene,camera);},
  canvas,
  dispose(){renderer.dispose();scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{Object.values(m).forEach(v=>{if(v?.isTexture)v.dispose();});m.dispose();});}});canvas.remove();}
 };
}
