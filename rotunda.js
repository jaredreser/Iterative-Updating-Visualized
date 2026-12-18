import * as T from './vendor/three.module.min.js';

const tau = Math.PI*2;
export const bayAngle = i => (i-5)*tau/18;
export const wallDistance=17.68;
const vertexShader=`
varying vec3 point;
varying vec2 st;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  point=p.xyz;
  st=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const common=`
varying vec3 point;
varying vec2 st;
float angular(vec2 p){ return atan(p.x,-p.y)*.159154943; }
float sq(float a){return a*a;}
float lobe(float a,float scale){return exp(-abs(a)*scale);}
float glow(float a,float scale){return 1./(1.+sq(a*scale));}
float band(float d,float halfW) {
 float pixel=max(.00001,fwidth(d)*.6);
 return 1.-smoothstep(halfW-pixel,halfW+pixel,abs(d));
}
float periodic(float a){return abs(fract(a+.5)-.5);}
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float textureNoise(vec2 p){
 vec2 f=fract(p), i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
const vec3 sky=vec3(.34,.86,1.);
const vec3 pearl=vec3(.85,.97,1.);
const vec3 amber=vec3(1.,.705,.39);
const vec3 gold=vec3(1.,.855,.68);
`;
const material=(shader,uniforms={},extra={})=>new T.ShaderMaterial({
  vertexShader,fragmentShader:common+shader,uniforms,...extra
});

const wallShader=`
void main(){
 float y=point.y, a=angular(point.xz), sector=periodic(18.*a);
 float rib=periodic(18.*52.*a);
 float post=(.5-sector)*6.28;
 float z=abs(6.63-y);
 vec3 hue=vec3(.064,.10,.151);
 float t=textureNoise(vec2(700.*a,y*.72));
 hue+=.015*(t-.5);
 hue+=vec3(.034,.065,.09)*smoothstep(0.,4.,y);
 hue+=vec3(.015,.045,.06)*cos(a*18.849);
 hue*=.68+.32*smoothstep(.03,.36,rib);
 hue+=vec3(.05,.099,.116)*glow(post,2.7);
 hue+=amber*(.18*glow(y-.38,6.)+.17*glow(y-6.36,3.));
 hue+=amber*.36*lobe(post,2.)*smoothstep(0.,1.,y)*smoothstep(-6.8,-5.9,-y);
 if (y>6.6){
   float top=12.15-y;
   float fan=glow(sector*5.15,3.5/(abs(top)+.15));
   float shade=glow(post,2.5);
   hue=vec3(.039,.069,.126)+vec3(.058,.119,.17)*glow(y-6.56,.42);
   hue+=vec3(.14,.23,.32)*fan*lobe(top,.3);
   hue+=amber*.17*glow(y-6.6,1.75);
   hue*=.91-.33*shade+.15*fwidth(rib)+.08*t;
   hue*=.76+.26*smoothstep(.02,.38,rib);
   hue+=amber*.24*glow(y-11.8,3.4);
   hue+=sky*.14*lobe(y-12.14,8.);
 }
 hue+=gold*(.82*band(y-.28,.021)+.78*band(y-6.59,.022));
 hue+=.012*(hash(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(hue,1.);
}`;
const roofShader=`
void main(){
 float r=length(point.xz), a=angular(point.xz);
 float spoke=periodic(a*72.);
 float t=(18.-r)*.115;
 vec3 col=mix(vec3(.037,.054,.10),vec3(.10,.18,.27),t);
 col+=vec3(.011,.021,.03)*cos(a*113.097);
 col*=1.-.36*band(spoke,.028);
 col+=sky*.35*glow(r-9.35,1.34);
 col+=amber*.15*glow(r-17.65,2.2);
 col+=sky*.24*band(r-10.35,.014);
 col+=gold*.42*band(r-17.18,.025);
 col+=.014*(hash(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(col,1.);
}`;

const floorShader=`
uniform sampler2D mirror;
uniform vec2 resolution;
void main(){
 vec2 p=point.xz;
 float a=angular(p),r=length(p),d=distance(cameraPosition,point);
 float detail=1.-smoothstep(6.,27.,d);
 float dust=textureNoise(p*62.);
 float brushed=textureNoise(p*vec2(15.,.9));
 vec2 uv=gl_FragCoord.xy/resolution; uv.y=1.-uv.y;
 uv+=vec2(.00085,.0025)*(dust-.5);
 vec3 ref=texture2D(mirror,uv,1.55).rgb*.4;
 ref+=texture2D(mirror,uv+vec2(.0,.013),2.05).rgb*.3;
 ref+=texture2D(mirror,uv-vec2(.0,.013),2.05).rgb*.3;
 float light=glow(r-6.,.67);
 vec3 mat=vec3(.046,.069,.102)+vec3(.015,.029,.062)*textureNoise(p*.28);
 mat+=.022*(.78*dust+.22*brushed-.5);
 mat+=ref*(.37+.2*smoothstep(0.,9.,d));
 mat+=sky*.23*light;
 mat+=amber*.25*glow(r-17.9,1.3);
 mat-=vec3(.047)*band(periodic((r-6.85)/2.43)*2.43,.013);
 mat-=vec3(.047)*band(periodic(36.*a)*r*.17453,.012);
 mat+=vec3(.022)*band(periodic(36.*a+.012)*r*.17453,.01);
 mat+=gold*.38*(band(r-7.2,.018)+band(r-7.28,.009)+band(r-16.04,.015));
 mat+=sky*(.47*band(r-6.3,.018)+.16*band(r-15.96,.01));
 mat+=sky*.075*glow(r-6.3,13.);
 float tick=periodic(180.*a);
 float size=mix(.042,.124,band(periodic(36.*a),.05));
 mat+=gold*.48*band(tick,.034)*band(r-7.32-size,size);
 mat*=.90+.10*detail;
 gl_FragColor=vec4(mat,1.);
}`;

const pedestalShader=`
void main(){
 float r=length(point.xz);
 float h=point.y;
 float a=angular(point.xz);
 vec3 col=vec3(.07,.14,.21);
 float facing=dot(normalize(point.xz),normalize(cameraPosition.xz));
 if(h<.61){
   float seam=periodic(36.*a);
   col=vec3(.061,.093,.135)+vec3(.046,.069,.103)*facing;
   col*=1.-.42*band(seam,.01);
   col+=.04*pow(abs(sin(18.85*a)),3.);
   col+=sky*(.65*glow(h-.088,34.)+.22*glow(h-.54,19.));
   col+=gold*(.34*glow(h-.413,44.)+.52*band(h-.41,.009));
   col+=pearl*.71*band(h-.082,.018);
   col+=pearl*.52*band(h-.55,.012);
   if(h>.17 && h<.215)col*=.44;
 }else{
   float t=r/5.7;
   col=vec3(.078,.14,.23)+sky*(.12+.48*exp(-sq(r*.45)));
   col+=sky*.19*glow(r-4.91,1.7);
   col+=pearl*.61*(band(r-5.52,.037)+band(r-4.96,.018)+band(r-3.82,.024));
   col+=sky*.43*(glow(r-5.52,11.)+glow(r-4.96,17.)+glow(r-3.82,12.));
   col+=gold*.38*band(r-5.26,.012);
   col+=sky*.49*band(periodic(a*144.),.035)*band(r-4.79,.071);
   col+=.011*(hash(point.xz*100.)-.5);
 }
 gl_FragColor=vec4(col,1.);
}`;

const plateShader=`
uniform sampler2D page;
uniform vec2 tile;
uniform float highlight;
void main(){
 vec2 uv=vec2(st.x,1.-st.y);
 vec2 at=(tile+uv)*.3333333;
 float val=texture2D(page,vec2(at.x,1.-at.y)).r;
 float d=distance(point,cameraPosition);
 float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
 float wash=glow(.5-st.x,2.1)*smoothstep(.07,1.,st.y);
 vec3 bg=vec3(.029,.062,.107)+vec3(.07,.111,.145)*wash;
 vec3 color=bg+val*vec3(.82,.93,.96)*mix(1.15,.85,smoothstep(4.,36.,d));
 color+=sky*(.045+highlight*.14)*glow(edge,25.);
 color+=amber*(.37+.46*highlight)*band(edge-.0045,.0022);
 if(edge<.002)color=vec3(.034,.06,.082);
 gl_FragColor=vec4(color,1.);
}`;

function shell(scene,geo,mat){
  const mesh=new T.Mesh(geo,mat);
  scene.add(mesh);
  return mesh;
}
// Revolve a section through the room to form an uninterrupted circular molding.
function turn(scene,path,mat){
  return shell(scene,new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),224),mat);
}
function rail(scene,radius,y,width,hex){
  const mat=material('uniform vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}',
    {tint:{value:new T.Color(hex).convertLinearToSRGB()}});
  const ring=shell(scene,new T.TorusGeometry(radius,width,8,224),mat);
  ring.rotation.x=Math.PI/2;
  ring.position.y=y;
}
function columns(scene){
  const cuboid=new T.BoxGeometry(1,1,1);
  function repeat(x,y,z,w,h,d,col,shift=0){
    const mat=material('uniform vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}',
      {tint:{value:new T.Color(col).convertLinearToSRGB()}});
    // Custom vertex transformation for the repeated steel ribs and slim lights.
    mat.vertexShader=vertexShader.replace('modelMatrix*vec4','modelMatrix*instanceMatrix*vec4');
    const row=new T.InstancedMesh(cuboid,mat,18);
    const obj=new T.Object3D();
    for(let i=0;i<18;i++){
      const theta=bayAngle(i)+shift;
      obj.position.set(z*Math.sin(theta)+x*Math.cos(theta),y,-z*Math.cos(theta)+x*Math.sin(theta));
      obj.rotation.y=-theta;
      obj.scale.set(w,h,d);
      obj.updateMatrix(); row.setMatrixAt(i,obj.matrix);
    }
    scene.add(row);
  }
  const a=tau/36;
  repeat(0,3.37,17.91,.31,6.62,.45,0x151b24,a);
  repeat(0,3.37,17.65,.205,6.28,.108,0x504436,a);
  repeat(0,3.37,17.58,.142,6.21,.05,0x241f20,a);
  repeat(0,3.37,17.53,.058,5.69,.055,0xffcf91,a);
  repeat(0,8.98,17.98,.1,4.5,.15,0x101822,a);
  repeat(0,6.34,17.29,1.36,.045,.14,0xffedc3);
  repeat(0,6.32,17.28,1.23,.051,.15,0xffffed);
}
function dust(scene){
  let seed=91823;
  const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const points=[],sizes=[];
  for(let i=0;i<1400;i++){
    const a=random()*tau,r=Math.sqrt(random())*9;
    points.push(r*Math.cos(a),random()*15+.67,r*Math.sin(a));
    sizes.push(random()**3*1.55+.13);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('weight',new T.Float32BufferAttribute(sizes,1));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0},density:{value:1}},
    vertexShader:`
    attribute float weight; varying float intensity;
    uniform float time,density;
    void main(){
      vec3 p=position;
      p.y+=.27*sin(time*.46+position.z*10.);
      p.x+=.12*sin(time*.61+position.y);
      vec4 v=modelViewMatrix*vec4(p,1.);
      intensity=weight*.43*(.56+.44*sin(p.x+time*.6));
      gl_PointSize=density*clamp(25.*weight/max(1.,-v.z),1.2,4.);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`varying float intensity;
    void main(){gl_FragColor=vec4(.64,.93,1.,intensity*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
  });
  const motes=new T.Points(geo,mat);
  motes.renderOrder=14;scene.add(motes);return {...mat.uniforms, object:motes};
}

export async function makeRoom(scene, bays){
  const loader=new T.TextureLoader();
  const atlases=await Promise.all([0,1].map(i=>loader.loadAsync('./art/wall-'+i+'.webp')));
  atlases.forEach(t=>t.anisotropy=2);
  const plates=[];
  for(let i=0;i<18;i++){
    const a=bayAngle(i);
    const plate=shell(scene,new T.PlaneGeometry(5.43,5.43),material(plateShader,{
      page:{value:atlases[Math.floor(i/9)]},
      tile:{value:new T.Vector2(i%3,Math.floor(i%9/3))},highlight:{value:0}
    }));
    plate.position.set(wallDistance*Math.sin(a),3.45,-wallDistance*Math.cos(a));
    plate.rotation.y=-a;
    plate.userData.figures=bays[i];
    plates.push(plate);
  }
  const barrel=shell(scene,new T.CylinderGeometry(18.09,18.09,12.24,216,1,true),
    material(wallShader,{}, {side:T.BackSide}));
  barrel.position.y=6.1;
  turn(scene,[[18.24,12.09],[9.43,19.65],[9.34,19.6],[9.34,19.3],[9.55,19.3]],
       material(roofShader,{}, {side:T.DoubleSide}));
  const dome=shell(scene,new T.SphereGeometry(67,48,24),
    material(`void main(){
      float rad=length(point.xz)/67.;
      vec3 col=mix(vec3(.016,.045,.11),vec3(.14,.32,.53),rad);
      col+=.022*(hash(gl_FragCoord.xy)-.5);
      float s=hash(floor(point.xz*3.));
      col+=vec3(.4,.74,.94)*smoothstep(.9985,1.,s)*glow(length(fract(point.xz*3.)-.5),6.);
      gl_FragColor=vec4(col,1.);
    }`,{}, {side:T.BackSide}));
  dome.name='Skylight';
  const dark=material('void main(){gl_FragColor=vec4(.04,.062,.091,1.);}',{},{side:T.DoubleSide});
  turn(scene,[[18.16,6.37],[17.06,6.37],[17.06,6.68],[18.16,6.68]],dark);
  turn(scene,[[18.21,11.81],[17.64,11.81],[17.64,12.22],[18.21,12.22]],dark);
  turn(scene,[[18.18,0],[17.33,0],[17.33,.225],[17.44,.36],[18.18,.36]],dark);
  columns(scene);
  for(const args of [
    [17.32,.214,.028,0xf8c58b],[17.07,6.4,.035,0xffd7a6],
    [17.077,6.63,.014,0x937157],[17.61,11.87,.027,0x83a2b5],
    [9.33,19.3,.067,0xd5f6ff],[9.59,19.24,.023,0x82c2e4]
  ])rail(scene,...args);
  turn(scene,[[6.04,0],[6.04,.16],[5.96,.21],[5.84,.21],[5.84,.42],[5.76,.51],
    [5.76,.56],[5.7,.61],[5.63,.63],[0,.63]],material(pedestalShader,{}, {side:T.DoubleSide}));
  const target=new T.WebGLRenderTarget(512,288,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const resolution=new T.Vector2(), mirrorCamera=new T.PerspectiveCamera();
  const floor=shell(scene,new T.CircleGeometry(18.16,192),
    material(floorShader,{mirror:{value:target.texture},resolution:{value:resolution}}));
  floor.rotation.x=-Math.PI/2;
  const specks=dust(scene);
  return {
    plates, specks,
    resize(w,h,ratio){
      resolution.set(w,h);specks.density.value=ratio;
      const s=Math.min(.5,640/Math.max(w,h));
      target.setSize(Math.round(w*s),Math.round(h*s));
    },
    reflect(renderer,camera) {
      mirrorCamera.copy(camera);
      mirrorCamera.position.y*=-1;
      mirrorCamera.rotation.x*=-1;
      floor.visible=false;
      renderer.setRenderTarget(target);renderer.render(scene,mirrorCamera);
      renderer.setRenderTarget(null);
      floor.visible=true;
    }
  };
}
