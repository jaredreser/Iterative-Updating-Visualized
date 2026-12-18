import {Vector3,MathUtils} from './vendor/three.module.min.js';

const interval=3000, slide=620;
const letter=i=>String.fromCharCode(65+i%26);
export function ensembleAt(step){
  return {
    previous:step?letter(step-1):'',
    active:[0,1,2,3].map(i=>letter(step+i)),
    next:letter(step+4)
  };
}

// Hand off both roles together halfway through the slide. Recycling the
// invisible end slot here keeps four black letters even during movement.
export function phaseAt(ms){
  const step=Math.floor(ms/interval);
  const t=MathUtils.smoothstep(ms%interval,interval-slide,interval);
  const advance=t>=.5?1:0;
  return {step:step+advance,offset:advance-t};
}

// A world-space anchor with screen-facing type. Only the anchor is
// projected, so even from behind the sculpture the order stays intact.
const anchor=new Vector3();
export function ensemblePlacement(camera,{w,h,top,bottom,clearMiddle}){
  const {x,z}=camera.position;
  const r=Math.hypot(x,z);
  anchor.set(0,.22,0).applyMatrix4(camera.matrixWorldInverse);
  const distance=-anchor.z;
  const maxWidth=Math.min(w*.934,Math.max(350,h*.69),650);
  const dockWidth=Math.min(maxWidth,Math.max(330,h*.39),390);
  let weight=0, px=w/2, py=bottom;
  if(distance>1){
    anchor.applyMatrix4(camera.projectionMatrix);
    weight=MathUtils.smoothstep(r,2,6)*
      (1-MathUtils.smoothstep(Math.max(Math.abs(anchor.x),Math.abs(anchor.y)),.91,1.55));
    px=(1+anchor.x)*w/2;
    py=(1-anchor.y)*h/2;
  }
  const size=Math.min(maxWidth,Math.max(334,h*.56*14.82/Math.max(r,6)));
  const width=MathUtils.lerp(dockWidth,size,weight), halfH=width*.111;
  const left=MathUtils.lerp(w/2,MathUtils.clamp(px,width/2+8,w-width/2-8),weight)-width/2;
  // On a phone in landscape, the row fits between the thumb controls.
  const clearance=clearMiddle?Math.min(left-clearMiddle[0],clearMiddle[1]-left-width):0;
  const low=MathUtils.lerp(bottom,h-38,MathUtils.smoothstep(clearance,0,48))-halfH;
  const y=MathUtils.lerp(low,MathUtils.clamp(py,Math.min(top+halfH,low),low),weight);
  return {width,left,y:y-halfH};
}

export function createEnsembles(panel,onChange=()=>{}){
  const slots=[];
  const row=panel.querySelector('.sequence');
  for(let i=0;i<6;i++){
    const slot=panel.querySelector('.token').cloneNode(true);
    slot.setAttribute('class','token '+(i===0?'inactive':i===5?'next':'active'));
    row.append(slot);
    slots.push(slot);
  }
  let elapsed=0,last=null,current=-1,priorOffset=null;
  function paint(step,offset){
    if(step===current&&offset===priorOffset)return;
    if(step!==current){
      const state=ensembleAt(step);
      const {previous,active,next}=state;
      onChange(state,step);
      const letters=[previous,...active,next];
      slots.forEach((el,i)=>el.querySelector('text').textContent=letters[i]);
      panel.setAttribute('aria-label',(previous?'Inactive '+previous+'. ':'')+
        'Active ensembles '+active.join(', ')+'. Next '+next+'.');
      current=step;
    }
    row.setAttribute('transform','translate('+(100*offset)+' 0)');
    slots[0].style.opacity=String(1+2*Math.min(0,offset));
    slots[5].style.opacity=String(1-2*Math.max(0,offset));
    priorOffset=offset;
  }
  slots.forEach((el,i)=>el.setAttribute('transform','translate('+(50+i*100)+' 49)'));
  function seek(step){
    elapsed=step*interval;
    last=null;
    paint(step,0);
  }
  seek(0);

  let bottom,top,clearMiddle;
  function resize(){
    bottom=document.getElementById('controls').getBoundingClientRect().top-16;
    top=document.getElementById('hud').getBoundingClientRect().bottom+12;
    const left=document.getElementById('joystick').getBoundingClientRect();
    const right=document.getElementById('turnMobile').getBoundingClientRect();
    clearMiddle=left.width?[left.right+12,right.left-12]:null;
  }
  function place(camera){
    const {left,width,y}=ensemblePlacement(camera,{w:innerWidth,h:innerHeight,top,bottom,clearMiddle});
    panel.style.width=width.toFixed(2)+'px';
    panel.style.transform='translate3d('+left.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
    panel.hidden=false;
  }
  return {
    place,resize,
    reset:()=>seek(0),
    advance:()=>seek(current+1),
    freeze:()=>seek(current),
    suspend:()=>{last=null},
    tick(now){
      if(last!==null)elapsed+=now-last;
      last=now;
      const {step,offset}=phaseAt(elapsed);
      paint(step,offset);
    }
  };
}
