import * as T from './vendor/three.module.min.js';
import {createBrain} from './brain.js';
import {createNeurons,letterAtlas} from './neurons.js';
import {makeRoom,destination} from './rotunda.js';
import {walk,eyeHeight,turnTarget} from './navigation.js';
import {createEnsembles,entranceView} from './ensembles.js';
import {createNarrative} from './narrative.js';
import {createReader} from './reader.js';

const $=id=>document.getElementById(id);
const status=$('status'), canvas=$('world'), guide=$('guide');
const json=async path=>{
  const r=await fetch(path);
  if(!r.ok)throw new Error('Unable to load '+path);
  return r.json();
};
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const touch=matchMedia('(pointer:coarse)').matches;
const clamp=T.MathUtils.clamp;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
let reader,travel=()=>{},suspend=()=>{};

$('help').onclick=()=>{suspend(true);guide.showModal()};
guide.addEventListener('close',()=>suspend(false));
guide.onclick=e=>{if(e.target===guide) {
  const b=guide.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) guide.close();
}};
function error(message){
  status.classList.remove('loaded');
  status.replaceChildren(document.createTextNode(message));
  const retry=document.createElement('button');
  retry.className='glass';retry.style.padding='0 20px';
  retry.textContent='Reload';retry.onclick=()=>location.reload();
  status.append(retry);
}
async function main(){
  const [figures,bays]=await Promise.all([json('./art/figures.json'),json('./art/bays.json')]);
  reader=createReader(figures,n=>travel(n),v=>suspend(v));
  $('figures').onclick=()=>reader.openIndex();

  const scene=new T.Scene(), camera=new T.PerspectiveCamera(62,1,.05,94);
  const context=canvas.getContext('webgl2',{alpha:false,antialias:!touch,powerPreference:'default'});
  if(!context){
    $('opacityControl').hidden=$('pause').hidden=$('home').hidden=$('controls').hidden=true;
    document.querySelector('.reader-travel').hidden=true;
    error('The 3D gallery needs WebGL 2. You can still browse Figures.');
    return;
  }
  const renderer=new T.WebGLRenderer({canvas,context,antialias:!touch,alpha:false});
  // On machines without an accelerated driver, avoid the cost of the large mesh.
  const info=context.getExtension('WEBGL_debug_renderer_info');
  const software=!!info && /SwiftShader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const compact=touch||software;
  renderer.setClearColor(0xe8e8e8);
  const backdrop=new T.WebGLRenderTarget(1,1,{
    samples:compact?0:2,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  });
  const [room,brain,atlas]=await Promise.all([
    makeRoom(scene,bays),createBrain(compact,backdrop.texture),letterAtlas()
  ]);
  const neurons=createNeurons(atlas);
  const moving=new T.Scene();
  moving.add(brain,neurons.group);
  // Once the viewer stops walking, keep the opaque architecture in a
  // texture. Only the sculpture needs to animate.

  const copy=new T.Scene(), flat=new T.Camera();
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{room:{value:backdrop.texture}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 v;uniform sampler2D room;void main(){gl_FragColor=texture2D(room,v);}'
  }));
  quad.frustumCulled=false;copy.add(quad);
  let sync, ready=false;
  renderer.autoClear=false;
  const initialY=brain.rotation.y;
  const showLine=createNarrative({
    jump:i=>{pause(true);ensembles.seek(i)},
    suspend:v=>suspend(v)
  });
  let activityChanged=false;
  const panel=$('ensembles'), ensembles=createEnsembles(panel,state=>{
    neurons.setState(state);
    activityChanged=true;
  },showLine);
  const initial={x:0,z:14.82,yaw:0,pitch:.211};
  const view={...initial};
  let simulationTime=performance.now();
  const keys=new Set(), stick={x:0,y:0,id:null},pointer=new T.Vector2(),ray=new T.Raycaster();
  const keyLabels=[...document.querySelectorAll('#tips kbd')];
  let drag=null, target=null, paused=false, suspended=false, dirty=true, mirrorDirty=true;
  let hover=null, last=0, lastReflection=-Infinity, ratioCap=software?.95:touch?1.45:1.65;
  let frameTotal=0, frameCount=0, showUntil=0;
  const size=new T.Vector2();
  const opacityPanel=$('opacityPanel'), eye=$('opacityToggle'), slider=$('opacity');
  function revealPanel(open){
    opacityPanel.hidden=!open;
    eye.setAttribute('aria-expanded',String(open));
    if(open) slider.focus({preventScroll:true});
  }
  eye.onclick=()=>revealPanel(opacityPanel.hidden);
  eye.disabled=false;
  slider.value=Math.round(100*brain.userData.opacity.value);
  let opacityChanged=false;
  function setOpacity(){
    brain.userData.opacity.value=Number(slider.value)/100;
    brain.visible=Number(slider.value)>0;
    $('amount').value=slider.value+'%';
    opacityChanged=true;
  }
  slider.oninput=setOpacity;setOpacity();
  document.addEventListener('pointerdown',e=>{
    if(!opacityPanel.hidden&&!e.target.closest('#opacityControl'))revealPanel(false);
  });
  document.addEventListener('focusin',e=>{
    if(!opacityPanel.hidden&&!e.target.closest('#opacityControl'))revealPanel(false);
  });
  function layout(){
    const w=innerWidth, h=innerHeight;
    camera.aspect=w/h;
    const opening=entranceView(w,h,ensembles.resize());
    if(view.pitch===initial.pitch)view.pitch=opening.pitch;
    initial.pitch=opening.pitch;
    camera.fov=opening.fov;
    camera.updateProjectionMatrix();
    // Cap fill rate independently of hardware pixel density on high-DPI screens.
    const pixelLimit=touch?1400000:2350000;
    renderer.setPixelRatio(Math.min(devicePixelRatio,ratioCap,Math.sqrt(pixelLimit/(w*h))));
    renderer.setSize(w,h,false);
    renderer.getDrawingBufferSize(size);
    backdrop.setSize(size.x,size.y);
    room.resize(size.x,size.y);
    dirty=mirrorDirty=true;
  }
  layout();window.addEventListener('resize',layout);
  function aim(){
    const {x,z,yaw,pitch}=view;
    camera.position.set(x,eyeHeight(x,z),z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    ensembles.place(camera);
    $('arrow').setAttribute('transform','translate('+(40+1.8*x)+' '+(40+1.8*z)+') rotate('+(-yaw*180/Math.PI)+')');
  }
  function hideHover(){
    if(hover) hover.material.uniforms.highlight.value=0;
    if(hover) dirty=true;
    hover=null; $('hover').hidden=true;canvas.classList.remove('pointing');
  }
  function stopMoving(){
    simulationTime=performance.now();
    keys.clear();keyLabels.forEach(k=>k.classList.remove('down'));
    drag=null;canvas.classList.remove('grabbing');
    stick.x=stick.y=0;stick.id=null;$('knob').style.transform='';
    hideHover();
  }
  suspend=state=>{
    suspended=state;stopMoving();ensembles.suspend();
    if(!state){last=0;dirty=mirrorDirty=true}
  };
  window.addEventListener('blur',stopMoving);
  document.addEventListener('visibilitychange',()=>{stopMoving();ensembles.suspend();last=0;dirty=true});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();sync=null;suspend(true);error('Graphics paused. Restoring the gallery…')});
  canvas.addEventListener('webglcontextrestored',()=>{status.classList.add('loaded');suspend(false)});
  function animateTo(next){
    hideHover(); const from={...view}, to={...view,...next};
    to.yaw=from.yaw+wrap(to.yaw-from.yaw);
    if(reduced){Object.assign(view,to);target=null}
    else target={from,to,elapsed:0};
    dirty=mirrorDirty=true;
  }
  function turn(){
    integrate(performance.now());
    const goal=turnTarget(view);
    if(view.x*Math.sin(goal.yaw)+view.z*Math.cos(goal.yaw)>6)
      goal.pitch+=initial.pitch-.211;
    animateTo(goal);
  }
  $('turn').onclick=$('turnMobile').onclick=turn;
  $('home').onclick=()=>{
    target=null;Object.assign(view,initial);brain.rotation.y=initialY;ensembles.reset();
    guide.close();dirty=mirrorDirty=true;
  };
  travel=n=>{
    const dest=destination(bays,n);
    if(!dest)return;
    const {i}=dest;
    Object.assign(view,dest.view);
    target=null;dirty=mirrorDirty=true;
    hover=room.plates[i];hover.material.uniforms.highlight.value=1;
    showUntil=performance.now()+1500;
    canvas.focus({preventScroll:true});
  };
  function pause(v){
    paused=v;
    $('pause').classList.toggle('stopped',v);
    if(v)ensembles.freeze();
    panel.disabled=!v;
    panel.title=v?'Next memory state (N)':'';
    const text=(v?'Resume':'Pause')+' story and rotation';
    $('pause').title=text+' (P)';$('pause').setAttribute('aria-label',text);
    dirty=true;
  }
  $('pause').onclick=()=>pause(!paused);
  panel.onclick=()=>ensembles.advance();
  pause(reduced);
  const full=$('fullscreen');
  full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen()}
    catch{full.hidden=true}
  };
  document.addEventListener('fullscreenchange',()=>{
    const on=!!document.fullscreenElement;
    full.title=on?'Exit fullscreen':'Fullscreen';full.setAttribute('aria-label',full.title);
    full.querySelector('path').setAttribute('d',on?'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5':'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5');
    layout();
  });
  function pick(x,y){
    pointer.set(x/innerWidth*2-1,1-y/innerHeight*2);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(room.plates,false)[0];
    if(!hit)return;
    // Only test the anatomical mesh on rays that pass through its bounds.
    for (const part of brain.visible ? brain.children : []){
      if(!part.material.colorWrite)continue;
      const contact=ray.intersectObject(part,false)[0];
      if(contact && contact.distance<hit.distance)return;
    }
    const list=hit.object.userData.figures;
    const n=hit.uv.y>.345 ? list[0] : (list.length===2||hit.uv.x<.5 ? list[1]:list[2]);
    return {plate:hit.object,figure:figures[n-1]};
  }
  function onRow(x,y){
    const box=panel.getBoundingClientRect();
    return x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
  }
  function indicate(x,y){
    if(onRow(x,y)){hideHover();return}
    const hit=pick(x,y);
    if(!hit){hideHover();return}
    if(hover!==hit.plate)hideHover();
    if(hover!==hit.plate)dirty=true;
    hover=hit.plate; hover.material.uniforms.highlight.value=1;
    showUntil=0;
    const h=$('hover');
    h.textContent='Fig. '+hit.figure.number+' · '+hit.figure.title;
    h.hidden=false;h.style.left=clamp(x+16,8,innerWidth-h.offsetWidth-10)+'px';
    h.style.top=Math.min(y+20,innerHeight-48)+'px';
    canvas.classList.add('pointing');
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId); hideHover();target=null;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,yaw:view.yaw,pitch:view.pitch,moved:false};
    canvas.classList.add('grabbing');
  };
  canvas.onpointermove=e=>{
    if(!drag){if(e.pointerType==='mouse')indicate(e.clientX,e.clientY);return}
    if(drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<5&&!drag.moved)return;
    drag.moved=true;
    const sens=2.8/Math.max(530,Math.min(innerWidth,innerHeight));
    view.yaw=drag.yaw+dx*sens;view.pitch=clamp(drag.pitch+dy*sens,-1.19,1.46);
    dirty=mirrorDirty=true;
  };
  canvas.onpointerleave=hideHover;
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const tap=!drag.moved;drag=null;canvas.classList.remove('grabbing');
    if(tap&&!onRow(e.clientX,e.clientY)){const hit=pick(e.clientX,e.clientY); if(hit)reader.openFigure(hit.figure.number)}
  };
  canvas.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){drag=null;canvas.classList.remove('grabbing')}
  };
  const joystick=$('joystick');
  function push(e){
    if(e.pointerId!==stick.id)return;
    integrate(e.timeStamp);
    const box=joystick.getBoundingClientRect();
    let x=(e.clientX-box.x-box.width/2), y=(e.clientY-box.y-box.height/2);
    const len=Math.max(1,Math.hypot(x,y)/(box.width*.3));
    x/=len;y/=len;
    $('knob').style.transform='translate('+x+'px,'+y+'px)';
    stick.x=x/(box.width*.3);stick.y=-y/(box.width*.3);
  }
  joystick.onpointerdown=e=>{
    if(stick.id!==null)return;
    stick.id=e.pointerId;joystick.setPointerCapture(e.pointerId);push(e);
  };
  joystick.onpointermove=push;
  joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=e=>{
    if(e.pointerId!==stick.id)return;
    integrate(e.timeStamp);
    stick.x=stick.y=0;stick.id=null;$('knob').style.transform='';
  };
  const movement=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyI','KeyJ','KeyK','KeyL','ShiftLeft','ShiftRight'];
  function keylights(){
    keyLabels.forEach(k=>k.classList.toggle('down',keys.has('Key'+k.textContent)));
  }
  window.addEventListener('keydown',e=>{
    if(suspended||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Escape'&&!opacityPanel.hidden){revealPanel(false);eye.focus();return}
    if(e.target===slider && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.code))return;
    if(e.code==='Space' && e.target.matches('button:focus-visible'))return;
    if(movement.includes(e.code)){
      integrate(e.timeStamp);keys.add(e.code);keylights();e.preventDefault();return;
    }
    if(e.repeat)return;
    if(e.code==='Space'){turn();e.preventDefault()}
    if(e.code==='KeyP')pause(!paused);
    if(e.code==='KeyN'){pause(true);ensembles.advance()}
    if(e.code==='KeyR')ensembles.reset();
    if(e.code==='KeyF')reader.openIndex();
    if(e.code==='KeyH')$('help').click();
  });
  window.addEventListener('keyup',e=>{
    if(!keys.has(e.code))return;
    integrate(e.timeStamp);keys.delete(e.code);keylights();
  });
  const held=(...codes)=>Number(codes.some(k=>keys.has(k)));
  function step(dt){
    const dx=stick.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const dz=stick.y+held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
    const look=held('KeyJ')-held('KeyL'), tilt=held('KeyI')-held('KeyK');
    if(dx||dz||look||tilt){
      target=null;hideHover();
      walk(view,dx,dz,(held('ShiftLeft','ShiftRight')?8.2:4.55)*dt);
      view.yaw+=dt*look*1.82;
      view.pitch=clamp(view.pitch+dt*tilt*1.52,-1.19,1.46);
      dirty=mirrorDirty=true;
    }else if(target){
      target.elapsed+=dt;
      const t=Math.min(1,target.elapsed/.68), s=t*t*(3-2*t);
      for(const k in view) view[k]=T.MathUtils.lerp(target.from[k],target.to[k],s);
      if(t>=1)target=null;
      dirty=mirrorDirty=true;
    }
  }
  // Capture the full duration of a key or stick movement, even when a
  // graphics fence blocks rendering between press and release. Small
  // substeps keep diagonal turns smooth and preserve wall sliding.
  function integrate(now){
    if(now<=simulationTime)return;
    let dt=Math.min(5,(now-simulationTime)/1000);
    simulationTime=now;
    if(!keys.size&&!stick.x&&!stick.y&&!target)return;
    while(dt>0){
      const slice=Math.min(.04,dt);
      step(slice);dt-=slice;
    }
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(suspended||document.hidden)return;
    integrate(now);
    if(sync) {
      const result=context.clientWaitSync(sync,0,0);
      if(result===context.TIMEOUT_EXPIRED)return;
      context.deleteSync(sync);sync=null;ready=true;
    }
    const delta=last?now-last:16.67;
    if(last && delta<(touch?30:15.3))return;
    last=now;
    // Commit the row and all five cells of the incoming and outgoing
    // ensembles on the same rendered frame, even after a slow frame.
    if(ready&&!paused)ensembles.tick(now);
    if(showUntil && now>=showUntil){hideHover();showUntil=0}
    if(!paused){
      brain.rotation.y=wrap(brain.rotation.y+Math.min(delta,500)*.001*Math.PI/62);
    } else if(!dirty&&!mirrorDirty&&!opacityChanged&&!activityChanged) return;
    opacityChanged=false;
    if(dirty)aim();
    neurons.update(brain,camera,innerWidth,innerHeight,activityChanged?0:delta*.001,paused);
    activityChanged=false;
    // The floor reflects only the room. Never draw a second brain.
    if(mirrorDirty && (now-lastReflection>(software?420:62)||!dirty)){
      renderer.autoClear=true;
      room.reflect(renderer,camera);lastReflection=now;mirrorDirty=false;
      renderer.autoClear=false;
      dirty=true;
    }
    if(dirty){
      renderer.setRenderTarget(backdrop);
      renderer.clear();renderer.render(scene,camera);
      renderer.setRenderTarget(null);dirty=false;
    }
    renderer.clear();renderer.render(copy,flat);renderer.render(moving,camera);
    // Don't queue stale camera views if a mobile or software GPU is busy.
    sync=context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!sync)ready=true;
    context.flush();
    if(!paused){
      frameTotal+=Math.min(160,delta);frameCount++;
      if(frameCount===30){
        const avg=frameTotal/frameCount;
        if(avg>(touch?46:30) && renderer.getPixelRatio()>.88) {
          ratioCap=Math.max(.85,renderer.getPixelRatio()*.84);layout();
        }
        frameCount=frameTotal=0;
      }
    }
  }
  frame(performance.now());
  status.classList.add('loaded');
}
main().catch(e=>{
  console.error(e);
  error('The gallery could not finish loading.');
});
