import * as T from './vendor/three.module.min.js';

// All masonry is drawn in grayscale. Reuse a tiny noise texture for the
// broad calcite clouds, fine veins and small irregularities in the stone.
function mineralNoise(){
  const n=256, data=new Uint8Array(n*n);
  let seed=21491;
  for(let i=0;i<data.length;i++){
    seed=(seed*16807)%2147483647;
    data[i]=seed%256;
  }
  const map=new T.DataTexture(data,n,n,T.RedFormat);
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export const vertex=`
varying vec3 p;
varying vec2 st;
varying float light;
attribute float shade;
void main(){
  vec4 local=vec4(position,1.);
  #ifdef USE_INSTANCING
    local=instanceMatrix*local;
  #endif
  vec4 world=modelMatrix*local;
  p=world.xyz;
  st=uv;
  light=shade;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

// The meander runs around both the frieze and a border on the floor.
// Using a repeated line drawing keeps its corners crisp at grazing angles.
function makeKey(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,256,256);
  ctx.scale(32,32);
  ctx.strokeStyle='#fff';ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(-.5,7.5);ctx.lineTo(7.5,7.5);ctx.lineTo(7.5,.5);ctx.lineTo(1.5,.5);
  ctx.lineTo(1.5,5.5);ctx.lineTo(5.5,5.5);ctx.lineTo(5.5,2.5);ctx.lineTo(3.5,2.5);
  ctx.lineTo(3.5,4.1);
  ctx.stroke();
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=T.RepeatWrapping;tex.anisotropy=2;
  return tex;
}

const stoneGLSL=`
varying vec3 p;
varying vec2 st;
varying float light;
uniform sampler2D noiseMap;
uniform sampler2D keyMap;
float stripe(float d,float halfW) {
  float aa=max(.000001,fwidth(d)*.58);
  return 1.-smoothstep(halfW-aa,halfW+aa,abs(d));
}
float cycle(float x){return abs(fract(x+.5)-.5);}
float angleOf(vec2 v){return atan(v.x,-v.y)*.159154943;}
float ao(float x, float range) {return exp(-abs(x)*range);}
float noiseAt(vec2 u){return texture2D(noiseMap,u/256.).r-.5;}
float marble(vec2 v) {
  vec2 q=mat2(.77,-.63,.63,.77)*v;
  float cloud=noiseAt(q*1.48);
  float cut=noiseAt(q*4.2)+.5*noiseAt(q*11.)+.19*noiseAt(q*39.);
  float veins=abs(noiseAt(q*vec2(.46,1.03))+.105*cloud+cut*.15);
  float crack=1.-smoothstep(.0,.043,veins);
  return cloud*.060+cut*.039-crack*(.05+cloud*.078)-ao(veins,11.)*.043;
}
float key(float count,float y){
  return texture2D(keyMap,vec2(angleOf(p.xz)*count,clamp(y,0.,1.))).r;
}
float grain(){
  return (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.015;
}
void stone(float value){
  gl_FragColor=vec4(vec3(clamp(value+grain(),0.,1.)),1.);
}
`;

export function makeStone(){
  const textures={noiseMap:{value:mineralNoise()},keyMap:{value:makeKey()}};
  const shader=(fragment,uniforms={})=>new T.ShaderMaterial({
    vertexShader:vertex, fragmentShader:stoneGLSL+fragment,side:T.DoubleSide,
    uniforms:{...textures,...uniforms}
  });
  const masonry=shader(`
    void main(){
      float h=p.y;
      float r=length(p.xz);
      float course=floor(h/1.02);
      float joint=cycle(angleOf(p.xz)*36.+mod(course,2.)*.5);
      float seam=max(stripe(joint,.0016),stripe(cycle(h/1.02),.004));
      float corner=cycle(angleOf(p.xz)*18.+.5);
      float shadeLoss=ao(corner,8.)*.27+.24*ao(7.31-h,1.3)+.20*ao(h,2.5);
      shadeLoss+=.08*ao(6.03-h,4.);
      float grey=.78+.055*sin(3.18*angleOf(p.xz)*2.)+.025*cos(13.*h);
      grey+=marble(vec2(p.x+.3*p.z+h*.4,h-.6*p.z));
      stone(grey*(1.-shadeLoss)-.09*seam);
    }`);
  const carved=shader(`
    void main(){
      float relief=marble(vec2(p.x+.37*p.z+p.y*.5,p.y-p.z*.92));
      float wash=1.-.061*sin(angleOf(p.xz)*6.283+1.7);
      stone(light*wash+relief*.83);
    }`);
  const frieze=shader(`
    void main(){
      float y=st.y;
      float edge=min(y,1.-y);
      float inset=.2*ao(1.-y,7.)+.11*ao(y,12.);
      float border=stripe(edge-.121,.013);
      float motif=key(144.,(y-.196)/.608)*step(.195,edge);
      float value=.8-inset-.52*border-.55*motif;
      stone(value+.64*marble(vec2(p.x+p.y,p.z-p.y)));
    }`);
  const dome=shader(`
    void main(){
      float h=clamp((p.y-8.96)/8.65,0.,1.);
      float day=.79+.17*h+.072*sin(6.283*angleOf(p.xz)-.2);
      vec2 uv=vec2(p.x-.41*p.y,p.z+.4*p.y);
      float value=light*day+.048*h+.52*marble(uv);
      value+=.18*ao(length(p.xz)-5.23,1.46);
      stone(value);
    }`);
  const floor=shader(`
    uniform vec2 resolution;
    uniform sampler2D reflection;
    void main(){
      float r=length(p.xz);
      float a=angleOf(p.xz);
      float walk=r-6.;
      float v=.82;
      float slab=cycle(a*36.);
      float joint=max(stripe(slab*r*.174533,.008),stripe(cycle((r-6.26)/1.55)*1.55,.009));
      float along=cycle(a*18.+.5);
      float col=length(vec2(along*5.9,16.76-r));
      float inlay=stripe(r-7.81,.33);
      float line=max(stripe(r-7.30,.058),stripe(r-8.32,.058));
      float inset=max(stripe(r-14.18,.12),stripe(r-14.47,.026));
      float rim=max(stripe(r-6.33,.055),stripe(r-15.86,.18));
      float black=max(max(inset,rim),max(line,key(72.,(r-7.48)/.66)*inlay));
      v=mix(v-.15*joint,.126,black);
      v+=marble(p.xz+floor(a*36.)*21.4);
      // Filtered reflection of architecture, kept subtle on honed marble.
      vec2 at=gl_FragCoord.xy/resolution;
      at.y=1.-at.y;
      at.y+=.004*noiseAt(p.xz*24.);
      float polished=texture2D(reflection,at,1.85).r;
      float day=.86+.1*smoothstep(-9.,7.,p.x)+.055*cos(a*6.283);
      float shadow=.41*ao(walk,2.5)+.23*ao(walk,.46)+.49*ao(col,1.14)+.31*ao(17.7-r,.93);
      shadow+=.18*ao(length(vec2((along-.034)*5.9,(16.-r)*.43)),1.57);
      v=mix(v,polished,.23+.13*black);
      stone(v*day*(1.-min(.82,shadow)));
    }`,{resolution:{value:new T.Vector2()},reflection:{value:null}});
  const marbleDais=shader(`
    void main(){
      float r=length(p.xz),a=angleOf(p.xz);
      float sun=1.+.068*sin(6.283*a-1.1);
      float v=light*sun;
      vec2 uv=p.xz+vec2(p.y*1.29,-p.y*2.12);
      if(p.y>.823){
        // A small sunburst in black stone at the centre of the pavement.
        float point=cycle(a*16.);
        float stars=step(point,clamp((3.55-r)*.216,0.,.5));
        float medallion=max(stripe(r-3.66,.067),stripe(r-3.95,.023));
        v=mix(.89,.43,max(medallion,stars));
        v-=.048*stripe(cycle(a*36.)*r*.174533,.007);
        v-=.15*exp(-.26*r*r);
      }else{
        v-=.13*stripe(cycle(a*30.),.006);
      }
      stone(v+marble(uv)*1.25);
    }`);
  const panel=(page,index)=>shader(`
    uniform sampler2D page;
    uniform vec2 tile;
    uniform float highlight;
    void main(){
      vec2 uv=(tile+vec2(st.x,1.-st.y))/3.;
      float ink=texture2D(page,vec2(uv.x,1.-uv.y)).r;
      float w=min(st.x,1.-st.x),h=min(st.y,1.-st.y);
      float ambient=.87+.043*st.y+.032*cos(6.283*angleOf(p.xz));
      ambient-=.055*ao(w,22.)+.062*ao(h,32.);
      ambient+=.11*highlight;
      float value=mix(.067,ambient,ink);
      stone(value-.18*highlight*stripe(min(w,h)-.009,.004));
    }`,{page:{value:page},tile:{value:new T.Vector2(index%3,Math.floor(index%9/3))},highlight:{value:0}});
  return {masonry,carved,dome,frieze,floor,marbleDais,panel};
}
