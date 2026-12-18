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

// Neutral smoky glass. The anatomical silhouette and the sulci take most
// of the ink. Broad faces transmit the gallery and cortical neuron layer.
// No environment map, specular highlights or internal reflections.
export const startingOpacity=.15;
const fragmentShader = `
varying vec3 n,v,p;
varying float exposure;
uniform float part;
uniform float opacity;
void main(){
  vec3 V=normalize(v), N=normalize(n);
  float facing=clamp(dot(N,V),0.,1.);
  float rim=pow(1.-facing,2.);
  float fold=1.-smoothstep(.10,.91,exposure);
  float key=dot(N,normalize(vec3(-.53,.81,.34)));
  float silver=smoothstep(.35,1.,key);
  float value=.315+.40*key+.14*silver-.275*fold;
  value=mix(value,.065,rim*.96);
  float density=.82+.36*fold+1.36*rim+.19*max(0.,-key);
  if(part>.5){
    float exposed=part>1.5?.72:1.-smoothstep(-3.62,-1.8,p.y);
    density*=mix(.27,.89,exposed);
  }
  float alpha=clamp(opacity*density,0.,1.);
  gl_FragColor=vec4(vec3(clamp(value,.025,.81)),alpha);
}`;

// Soften distant architecture only inside the silhouette. No internal
// structures are in this texture, so the filter never blurs them.
// With blending disabled, overlapping polygons always write the same
// background sample, regardless of how many folds cover a pixel.
function diffusion(parts,opacity,texture){
  const material=new T.ShaderMaterial({
    uniforms:{opacity,architecture:{value:texture}},
    transparent:true,blending:T.NoBlending,depthWrite:false,
    vertexShader:`
      void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform sampler2D architecture;
      uniform float opacity;
      void main(){
        vec2 size=vec2(textureSize(architecture,0));
        vec2 uv=gl_FragCoord.xy/size;
        float lod=clamp(log2(size.y*.023),2.,5.);
        vec3 clearStone=textureLod(architecture,uv,0.).rgb;
        vec3 softStone=textureLod(architecture,uv,lod).rgb;
        float scatter=.78*(1.-exp(-15.*opacity));
        gl_FragColor=vec4(mix(clearStone,softStone,scatter),1.);
      }
    `
  });
  return parts.map(g=>{
    const surface=new T.Mesh(g,material);
    surface.renderOrder=-1;
    surface.raycast=()=>{};
    return surface;
  });
}

export async function createBrain(compact=false,architecture=null){
  const brain = new T.Group();
  brain.name='Anatomy';
  brain.position.y=6.32;
  brain.rotation.y=-1.27;
  const parts=await Promise.all(['cortex','stem','cerebellum'].map(
    name=>loadPart(name+(compact?'-compact':''))
  ));
  const opacity={value:startingOpacity};
  brain.userData.opacity=opacity;
  if(architecture)brain.add(...diffusion(parts,opacity,architecture));
  function surface(index, order){
    const g=parts[index], side=T.FrontSide;
    // Depth first, then color only the nearest surface. This avoids per-triangle
    // alpha sorting and over-bright overlapping folds when viewed from below.
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,side,
      uniforms:{part:{value:index},opacity},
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
