import * as T from './vendor/three.module.min.js';
import {corticalSites} from './cortical-sites.js';
import {createBranches} from './neurites.js';

const {clamp,smoothstep}=T.MathUtils;
const REST=0, FLANK=1, ACTIVE=2, ENTERING=3;
const index=letter=>letter.charCodeAt(0)-65;

// One source of truth for all five cells of each letter, including the
// two black circles flanking the active set. No independent firing timer.
export function assignRoles(roles,{previous,active,next}){
  roles.fill(REST);
  if(previous)roles[index(previous)]=FLANK;
  if(next)roles[index(next)]=FLANK;
  for(const letter of active)roles[index(letter)]=ACTIVE;
  if(previous)roles[index(active.at(-1))]=ENTERING;
}

// Rasterize only the lettering once. Each glyph stays upright while its
// cell body and arbor follow the rotating brain in three dimensions.
export async function letterAtlas(){
  const font='700 96px "Cormorant Garamond", Georgia, serif';
  await document.fonts.load(font,'ABCDEFGHIJKLMNOPQRSTUVWXYZ').catch(()=>{});
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.font=font;
  for(let i=0;i<26;i++){
    const glyph=String.fromCharCode(65+i);
    const m=ctx.measureText(glyph);
    const width=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
    const height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    const k=Math.min(68/height,93/width);
    ctx.setTransform(k,0,0,k,(i%8+.5)*128,(Math.floor(i/8)+.5)*128);
    ctx.fillText(glyph,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,
      (m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  }
  return new T.CanvasTexture(canvas);
}

function makeSomata(uniforms,buffer){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('disc',new T.InterleavedBufferAttribute(buffer,4,0));
  g.setAttribute('code',new T.InterleavedBufferAttribute(buffer,1,4));
  g.instanceCount=buffer.count;
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      attribute vec4 disc;
      attribute float code;
      uniform vec2 viewport;
      uniform float roles[26];
      varying vec2 local, tile;
      varying float role,opacity;
      void main(){
        local=position.xy*1.44;
        tile=vec2(mod(code,8.),3.-floor(code/8.));
        role=roles[int(code)];
        opacity=disc.w;
        gl_Position=vec4((disc.xy+disc.z*local)*2./viewport,0.,1.);
      }
    `,
    fragmentShader:`
      varying vec2 local,tile;
      varying float role,opacity;
      uniform sampler2D letters;
      uniform float wave;
      void main(){
        float d=length(local);
        float aa=max(.012,fwidth(d)*.66);
        float activeCell=step(1.5,role);
        float edge=1.-smoothstep(.98-aa,.98+aa,d);
        float paper=1.-smoothstep(.86-aa,.86+aa,d);
        float halo=1.-smoothstep(1.02-aa,1.02+aa,d);
        vec2 uv=(tile+clamp(.5+.5*local,.01,.99))/vec2(8.,4.);
        float glyph=texture2D(letters,uv).a*paper;
        float ink=mix(.04+.96*glyph,.02+.98*paper*(1.-glyph),activeCell);
        float value=mix(1.,ink,edge);
        float alpha=halo;
        // The five cells entering together get a single brief expanding rim.
        if(role>2.5){
          float ring=1.-smoothstep(.022,.022+aa,abs(d-1.03-.34*wave));
          alpha=max(alpha,ring*(1.-wave));
        }
        gl_FragColor=vec4(vec3(value),alpha*opacity);
      }
    `
  });
  const mesh=new T.Mesh(g,material);
  mesh.name='Lettered cell bodies';
  mesh.renderOrder=1;mesh.frustumCulled=false;
  return mesh;
}

// Resolve occasional overlaps in projection only, without moving a neuron
// in brain space. Resting labels recede behind the active ones.
function separate(focus){
  for(let pass=0;pass<3;pass++){
    for(let i=0;i<focus.length;i++)for(let j=0;j<i;j++){
      const a=focus[i],b=focus[j];
      const dx=a.x-b.x,dy=a.y-b.y;
      const spacing=a.radius+b.radius+1;
      const d2=dx*dx+dy*dy;
      if(d2>=spacing*spacing)continue;
      const d=Math.sqrt(d2),push=(spacing-d)*.5;
      const x=d>.001?push*dx/d:push,y=d>.001?push*dy/d:0;
      a.x+=x;a.y+=y;b.x-=x;b.y-=y;
    }
  }
}

export function createNeurons(atlas){
  const group=new T.Group();
  group.name='Cortical ensembles';
  const cells=corticalSites.flatMap((sites,letter)=>sites.map(xyz=>({
    point:new T.Vector3(...xyz),letter,x:0,y:0,radius:0,alpha:0
  })));
  const roles=new Float32Array(26);
  const viewport=new T.Vector2();
  const uniforms={
    roles:{value:roles},viewport:{value:viewport},letters:{value:atlas},wave:{value:1}
  };
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(cells.length*5),5);
  buffer.setUsage(T.DynamicDrawUsage);
  group.add(createBranches(cells,uniforms),makeSomata(uniforms,buffer));
  const localToView=new T.Matrix4(),p=new T.Vector3(),focus=[];
  function setState(state){
    assignRoles(roles,state);
    uniforms.wave.value=state.previous?0:1;
  }
  function update(brain,camera,w,h,dt,paused){
    group.position.copy(brain.position);
    group.quaternion.copy(brain.quaternion);
    group.updateMatrixWorld();
    localToView.multiplyMatrices(camera.matrixWorldInverse,group.matrixWorld);
    viewport.set(w,h);
    const wave=uniforms.wave;
    wave.value=paused?1:Math.min(1,wave.value+dt/.72);
    const focal=h*camera.projectionMatrix.elements[5]/2;
    const small=w<600||h<500;
    focus.length=0;
    for(const cell of cells){
      p.copy(cell.point).applyMatrix4(localToView);
      const depth=-p.z;
      cell.alpha=0;
      if(depth<.5)continue;
      const scale=focal/depth;
      cell.x=p.x*scale;cell.y=p.y*scale;
      if(Math.abs(cell.x)>w*.5+50||Math.abs(cell.y)>h*.5+50)continue;
      const role=roles[cell.letter];
      const near=smoothstep(scale,35,119);
      const r=clamp(.26*scale,small?10.5:12,small?19:25);
      const fade=smoothstep(depth,.5,1.65);
      if(role>=ACTIVE){
        cell.radius=r;cell.alpha=fade;
        focus.push(cell);
      }else if(role===FLANK){
        cell.radius=r*.83;cell.alpha=.79*fade;
      }else{
        cell.radius=r*(.47+.28*near);cell.alpha=(.26+.36*near)*fade;
      }
    }
    separate(focus);
    for(let i=0;i<cells.length;i++){
      const c=cells[i];
      if(c.alpha>0&&roles[c.letter]<ACTIVE){
        for(const other of focus){
          const dx=c.x-other.x,dy=c.y-other.y,r=c.radius+other.radius;
          if(dx*dx+dy*dy<r*r*1.35)c.alpha*=smoothstep(Math.hypot(dx,dy),r*.67,r*1.16);
        }
      }
      const data=buffer.array,offset=i*5;
      data[offset]=c.x;data[offset+1]=c.y;
      data[offset+2]=c.alpha>.01?c.radius:0;data[offset+3]=c.alpha;
      data[offset+4]=c.letter;
    }
    buffer.needsUpdate=true;
  }
  return {group,setState,update};
}
