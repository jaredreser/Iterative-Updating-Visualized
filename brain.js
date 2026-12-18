import * as T from './vendor/three.module.min.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.mjs';

// Packed mesh format described in README. Each part keeps the same local origin.
async function loadPart(name) {
  const response = await fetch('./brain/' + name + '.bin');
  if (!response.ok) throw new Error('Missing anatomy mesh: ' + name);
  const data = await response.arrayBuffer();
  const [count, size, split] = new Uint32Array(data, 0, 3);
  const verts = new Int16Array(count * 4), indices = new Uint16Array(size);
  await MeshoptDecoder.ready;
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(verts.buffer), count, 8, new Uint8Array(data,12,split));
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer), size, 2, new Uint8Array(data,12+split));
  const xyz = new Float32Array(count * 3), light = new Float32Array(count);
  for (let v=0;v<count;v++) {
    for(let c=0;c<3;c++) xyz[3*v+c]=verts[4*v+c]/2048;
    light[v] = verts[4*v+3]/255;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(xyz,3));
  geometry.setAttribute('access', new T.BufferAttribute(light,1));
  geometry.setIndex(new T.BufferAttribute(indices,1));
  geometry.computeVertexNormals();
  // Soften triangulation on the broad gyri, leaving the deep sulci intact.
  const norm = geometry.attributes.normal.array;
  for(let pass=0;pass<2;pass++) {
    const sum = new Float32Array(norm.length), degree = new Uint16Array(count);
    for(let i=0;i<size;i++) {
      const a=indices[i], b=indices[i%3===2 ? i-2:i+1];
      for(let k=0;k<3;k++) sum[a*3+k]+=norm[b*3+k];
      degree[a]++;
    }
    for(let i=0;i<norm.length;i++) norm[i]=.6*norm[i]+.4*sum[i]/Math.max(1,degree[Math.floor(i/3)]);
    geometry.normalizeNormals();
  }
  return geometry;
}

const vertexShader = `
attribute float access;
varying vec3 n,v,p;
varying float exposure;
void main(){
  vec4 pos = modelViewMatrix * vec4(position,1.);
  n=normalMatrix*normal;
  v=-pos.xyz;
  p=position;
  exposure=access;
  gl_Position=projectionMatrix*pos;
}`;

// A thin, tinted glass surface. Intensity depends on curvature, grazing angle
// and a few large light sources. There is no environment map or ray tracing.
const fragmentShader = `
varying vec3 n,v,p;
varying float exposure;
uniform mat4 modelViewMatrix;
uniform float part;

void main(){
  vec3 V=normalize(v), N=normalize(n);

  float front=clamp(dot(N,V),0.,1.);
  float edge=pow(1.-front,2.0);
  float oc=pow(clamp(exposure,0.,1.),.65);
  float key=max(0.,dot(N,normalize(vec3(-.65,.92,.45))));
  float fill=max(0.,dot(N,normalize(vec3(.92,.22,.16))));
  float lower=max(0.,dot(N,normalize(vec3(-.04,-.91,.3))));
  float top=smoothstep(-4.,4.9,p.y);
  float lateral=smoothstep(-3.7,3.3,(modelViewMatrix*vec4(p,0.)).x);
  vec3 ice=vec3(.29,.87,1.);
  vec3 violet=vec3(.77,.68,1.);
  vec3 light=mix(ice,violet,lateral);
  vec3 base=mix(vec3(.048,.17,.32),vec3(.19,.46,.68),top);
  vec3 color=base*.53+light*(.16+.23*key+.085*fill+.09*lower);
  color+=vec3(.28,.45,.46)*key+vec3(.39,.16,.29)*fill;
  color+=vec3(.1,.33,.41)*lower;
  color*=.19+.96*oc;
  color+=mix(light,vec3(.91,1.,1.),edge)*edge*(.54+1.25*oc);
  float soft=pow(max(0.,dot(N,normalize(V+normalize(vec3(-.65,.94,.04))))),22.);
  float fine=pow(max(0.,dot(N,normalize(V+normalize(vec3(.94,.58,-.38))))),62.);
  color+=vec3(.92,1.,1.)*(soft*.47+fine*.76)*(.2+.8*oc);
  float opacity=.49+.090*oc+.38*edge+.045*key+.086*soft+.072*fine;
  if(part>.5){
    // Deep structures are faint inside the shell. Keep the lower
    // brainstem and the cerebellum clearly defined below it.
    float exposed=part>1.5 ? .92 : 1.-smoothstep(-3.55,-1.8,p.y);
    color=mix(color,vec3(.20,.68,.85),.13)*mix(.77,1.02,exposed);
    opacity=mix(.20+.18*edge,opacity+.04,exposed);
  }
  gl_FragColor=vec4(color,min(.96,opacity));
}`;

export async function createBrain(compact=false){
  const brain = new T.Group();
  brain.name='Anatomy';
  brain.position.y=6.32;
  brain.rotation.y=-1.27;
  const parts=await Promise.all(['cortex','stem','cerebellum'].map(
    name=>loadPart(name+(compact?'-compact':''))
  ));
  function surface(index, order){
    const g=parts[index], side=T.FrontSide;
    // Depth first, then color only the nearest surface. This avoids per-triangle
    // alpha sorting and over-bright overlapping folds when viewed from below.
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,side,
      uniforms:{part:{value:index}},
      transparent:true,depthWrite:false,depthFunc:T.EqualDepth});
    const mask=new T.ShaderMaterial({vertexShader,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
      side,transparent:true,colorWrite:false,depthWrite:true});
    const depth=new T.Mesh(g,mask), glass=new T.Mesh(g,mat);
    depth.renderOrder=order; glass.renderOrder=order+1;
    brain.add(depth,glass);
  }
  surface(1,5);
  surface(2,7);
  surface(0,9);
  return brain;
}
