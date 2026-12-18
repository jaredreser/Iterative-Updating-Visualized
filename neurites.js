import * as T from './vendor/three.module.min.js';
import {arborFit} from './cortical-sites.js';

// A stylized branching tree in the local coordinate system of the brain.
// The same cell keeps its arbor when an ensemble drops out and returns.
export function growArbor(soma,id,segment){
  const [variant,reach]=arborFit[id];
  let seed=(variant+1)*7207;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const range=(lo,hi)=>lo+(hi-lo)*random();
  const normal=soma.clone().sub(new T.Vector3(0,1,0)).multiply(new T.Vector3(1,1,.62)).normalize();
  const u=new T.Vector3().crossVectors(normal,Math.abs(normal.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize();
  const v=new T.Vector3().crossVectors(normal,u);
  const heading=(a,slope)=>u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
    .addScaledVector(normal,slope).normalize();
  function twig(start,a,slope,length,n,r1,r2){
    let from=start;
    for(let j=1;j<=n;j++){
      const dir=heading(a+range(-.36,.36),slope+range(-.21,.21));
      const to=from.clone().addScaledVector(dir,length*.01*reach/n);
      segment(from,to,T.MathUtils.lerp(r1,r2,(j-1)/n),T.MathUtils.lerp(r1,r2,j/n));
      from=to;
    }
    return from;
  }
  const n=6+(id%3), phase=range(0,6.28);
  for(let i=0;i<n;i++){
    const a=phase+(i+range(-.28,.28))*2*Math.PI/n;
    const tilt=range(-.63,.14), span=range(.39,.56);
    const joint=twig(soma,a,tilt,span,3,1,.42);
    for(const sign of [1,-1]){
      const fork=a+sign*range(.25,.87);
      const tip=twig(joint,fork,tilt-.14,range(.17,.37),3,.37,.16);
      if(random()<.57){
        twig(tip,fork-.4,tilt-.2,range(.09,.21),2,.16,.04);
        twig(tip,fork+.5,tilt-.2,range(.11,.22),2,.16,.04);
      }
    }
  }
  // One longer axon runs inward from the cell body.
  let p=soma, a=range(0,6.28);
  for(let j=0;j<4;j++){
    a+=range(-.82,.82);
    p=twig(p,a,-1.6,range(.29,.41),3,j===0?.72:.23,.23);
  }
  for(let i=-1;i<=1;i++)twig(p,a+i*.72,-.82,range(.18,.32),3,.21,.04);
}

// One instanced strip per tapered segment. Width is projected in the
// shader so thin branches remain antialiased on high-density displays.
export function createBranches(cells,uniforms){
  const starts=[],ends=[],details=[];
  cells.forEach(({point,letter},i)=>{
    growArbor(point,i,(a,b,r,s)=>{
      starts.push(a.x,a.y,a.z);
      ends.push(b.x,b.y,b.z);
      details.push(r,s,letter);
    });
  });
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  for(const [key,array] of Object.entries({startPoint:starts,endPoint:ends,detail:details}))
    geometry.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(array),3));
  geometry.instanceCount=starts.length/3;
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,forceSinglePass:true,uniforms,
    vertexShader:`
      attribute vec3 startPoint,endPoint,detail;
      uniform float roles[26];
      uniform vec2 viewport;
      varying vec2 ribbon;
      varying float intensity;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(startPoint,1.);
        vec4 q=projectionMatrix*modelViewMatrix*vec4(endPoint,1.);
        if(min(p.w,q.w)<.32){gl_Position=vec4(2.,2.,2.,1.);return;}
        float role=roles[int(detail.z)];
        float activeCell=step(1.5,role);
        float zoom=clamp(.5*viewport.y*projectionMatrix[1][1]/p.w,18.,149.);
        float weight=mix(detail.x,detail.y,position.x);
        float width=weight*zoom*mix(.026,.048,activeCell)+.26;
        vec2 dir=(q.xy/q.w-p.xy/p.w)*viewport;
        dir/=max(length(dir),.0001);
        vec2 normal=vec2(-dir.y,dir.x);
        vec4 center=mix(p,q,position.x);
        float edge=position.y*(width+1.);
        vec2 shift=normal*edge+dir*(position.x-.5)*min(width,1.5);
        center.xy+=shift*(2./viewport)*center.w;
        gl_Position=center;
        ribbon=vec2(edge,width);
        intensity=mix(.105+.085*role,.95,activeCell)*smoothstep(.5,1.8,p.w);
      }
    `,
    fragmentShader:`
      varying vec2 ribbon;
      varying float intensity;
      void main(){
        float alpha=1.-smoothstep(-.55,.55,abs(ribbon.x)-ribbon.y);
        gl_FragColor=vec4(.027,.027,.027,alpha*intensity);
      }
    `
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='Dendrites and axons';
  mesh.frustumCulled=false;
  return mesh;
}
