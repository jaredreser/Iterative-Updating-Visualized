import {Vector3,MathUtils} from './vendor/three.module.min.js';
import {story,states,itemFor,cues,duration} from './story.js';

export function ensembleAt(step){
  const i=step%states.length,active=[...states[i]];
  const prior=i?[...states[i-1]]:[];
  const following=i+1<states.length?[...states[i+1]]:[];
  return {
    previous:prior.find(letter=>!active.includes(letter))??'',
    active,
    next:following.find(letter=>!active.includes(letter))??''
  };
}

export function phaseAt(ms){
  const at=ms%duration;
  return cues.find(cue=>at<cue.end);
}

// At the entrance the lowest cell centers are 0.157 radians above eye
// level. Fit the rotating group into the space that remains on short screens.
export function entranceView(w,h,{top,bottom,height}){
  const limit=bottom-height-17;
  const focal=Math.min(w/.936,h*Math.sqrt(3)/2,Math.max(.34*h,(limit-top-16)/.58));
  return {
    fov:2*Math.atan(h/(2*focal))*180/Math.PI,
    pitch:Math.min(.211,.157+Math.atan2(limit-h/2,focal))
  };
}

// Project the location of the plinth, keeping the letters readable from
// either side and clear of both the narration and the movement controls.
const anchor=new Vector3();
export function ensemblePlacement(camera,{w,h,top,bottom,width,height}){
  const {x,z}=camera.position;
  anchor.set(0,.22,0).applyMatrix4(camera.matrixWorldInverse);
  let weight=0, px=w/2, py=bottom;
  if(-anchor.z>1){
    anchor.applyMatrix4(camera.projectionMatrix);
    weight=MathUtils.smoothstep(Math.hypot(x,z),2,6)*
      (1-MathUtils.smoothstep(Math.max(Math.abs(anchor.x),Math.abs(anchor.y)),.91,1.55));
    px=(1+anchor.x)*w/2;
    py=(1-anchor.y)*h/2;
  }
  const half=width/2, low=bottom-height;
  const center=MathUtils.clamp(px,half+8,w-half-8);
  const left=MathUtils.lerp(w/2,center,weight)-half;
  const y=MathUtils.lerp(low,MathUtils.clamp(py-height/2,Math.min(top,low),low),weight);
  return {width,left,y};
}

export function createEnsembles(panel,onChange,showLine){
  const row=panel.querySelector('.sequence');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const slots=Array.from({length:6},()=>{
    const el=document.createElement('span');
    el.className='token';
    el.innerHTML='<span class="disc"></span><span class="word"></span>';
    row.append(el);
    return el;
  });
  let elapsed=0,last=null,current=-1,line=-1,letters=[];
  function paint({step,cue},animate=false){
    if(cue===line)return;
    if(step!==current){
      const state=ensembleAt(step);
      const {previous,active,next}=state;
      const old=letters;
      letters=[previous,...active,next];
      slots.forEach((el,i)=>{
        const letter=letters[i];
        el.firstElementChild.textContent=letter;
        el.lastElementChild.textContent=letter?itemFor(letter).word:'';
        el.getAnimations().forEach(a=>a.cancel());
        // The outgoing cell can be anywhere. Move only the words that
        // actually shifted. Persistent items in the same slot stay still.
        if(!animate||reduced||step!==current+1||old[i]===letter)return;
        if(i>0&&i<5){
          const entering=letter===active[3];
          const shift=entering?62:100*(old.indexOf(letter)-i);
          el.animate([
            {transform:'translateX('+shift+'%)',opacity:entering?0:1},
            {transform:'translateX(0)',opacity:1}
          ],{duration:490,easing:'cubic-bezier(.23,.7,.22,1)'});
        }else{
          for(const child of el.children)child.animate([{opacity:.28},{opacity:1}],{duration:340});
        }
      });
      const describe=l=>l+' for '+itemFor(l).word;
      panel.setAttribute('aria-label',(previous?'Inactive '+describe(previous)+'. ':'')+
        'Active ensembles '+active.map(describe).join(', ')+'.'+(next?' Next '+describe(next)+'.':''));
      current=step;
      onChange(state);
    }
    line=cue;
    slots.forEach((el,i)=>el.classList.toggle('current',letters[i]===story[cue].letter));
    showLine(cue);
  }
  function seek(i){
    const cue=cues[(i+cues.length)%cues.length];
    elapsed=cue.start;
    last=null;
    paint(cue);
  }
  seek(0);
  panel.hidden=false;

  const narrative=document.getElementById('narrative');
  let layout,camera;
  function resize(){
    const box=panel.getBoundingClientRect(),caption=narrative.getBoundingClientRect();
    const top=document.getElementById('hud').getBoundingClientRect().bottom+8;
    const gap=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--story-gap'));
    const side=matchMedia('(max-height:535px) and (min-width:541px)').matches;
    const bottom=side?innerHeight-12:caption.top-gap;
    layout={w:innerWidth,h:innerHeight,width:box.width,height:box.height,top,bottom,side};
    if(camera)place(camera);
    return layout;
  }
  function place(view){
    camera=view;
    const {left,y}=ensemblePlacement(view,layout);
    // Leave the two lower corners free for thumb controls in landscape.
    const x=layout.side?(layout.w-layout.width)/2:left;
    const top=layout.side?layout.bottom-layout.height:y;
    panel.style.transform='translate3d('+x.toFixed(2)+'px,'+top.toFixed(2)+'px,0)';
  }
  const observer=new ResizeObserver(resize);
  observer.observe(narrative);
  observer.observe(panel);
  return {
    place,resize,seek,
    reset:()=>seek(0),
    advance:()=>seek(current===states.length-1?0:current+4),
    freeze(){
      last=null;
      row.getAnimations({subtree:true}).forEach(a=>a.finish());
    },
    suspend:()=>{last=null},
    tick(now){
      if(last!==null)elapsed=(elapsed+Math.max(0,now-last))%duration;
      last=now;
      paint(phaseAt(elapsed),true);
    }
  };
}
