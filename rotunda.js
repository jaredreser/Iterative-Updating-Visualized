import * as T from './vendor/three.module.min.js';
import {makeStone} from './marble.js';

const tau=Math.PI*2;
export const bayAngle=i=>(i-5)*tau/18;
export const wallDistance=17.68;
export const plateSize=4.72, plateHeight=3.28;
export const walkway={inside:6.63,outside:15.5};

// Unit of construction is a metre. The same layout feeds the ray tests,
// positions for the reader's wall visits and the panels themselves.
export function destination(bays,number){
  const i=bays.findIndex(bay=>bay.includes(number));
  if(i<0)return null;
  const slot=bays[i].indexOf(number), dist=slot===0?5.65:3.55;
  const offset=slot===0||bays[i].length===2?0:(slot===1?-1:1)*plateSize*.25;
  const height=plateHeight+plateSize*(slot===0?.172:-.327);
  const depth=wallDistance-dist;
  const angle=Math.PI-bayAngle(i)-Math.atan2(offset,depth);
  return {i,view:{angle,radius:Math.hypot(depth,offset),
    yaw:Math.PI+Math.atan2(offset,depth),pitch:Math.atan2(height-1.64,dist)}};
}

// Batch shaded reliefs in local space, then instance the complete bay.
// The shades encode light arriving from the oculus and contact shadows
// inside the carvings. Nothing is dynamically lit by the brain.
class Stonework {
  xyz=[]; shade=[]; ix=[];
  point(x,y,z,val){
    this.xyz.push(x,y,z);this.shade.push(val);
    return this.shade.length-1;
  }
  face(a,b,c,d){this.ix.push(a,b,d,b,c,d)}
  quad(a,b,c,d,value){
    this.face(...[a,b,c,d].map(pt=>this.point(...pt,value)));
  }
  box(x,y,z,w,h,d,v){
    const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2,f=z+d/2,k=z-d/2;
    this.quad([a,l,f],[b,l,f],[b,u,f],[a,u,f],v);
    this.quad([a,l,k],[b,l,k],[b,u,k],[a,u,k],v*.52);
    this.quad([a,l,f],[a,u,f],[a,u,k],[a,l,k],v*.76);
    this.quad([b,l,f],[b,u,f],[b,u,k],[b,l,k],v*.6);
    this.quad([a,l,k],[b,l,k],[b,l,f],[a,l,f],v*.49);
    this.quad([a,u,k],[b,u,k],[b,u,f],[a,u,f],v*1.09);
  }
  // Each line specifies a radius, height, and tone of the edge above it.
  lathe(profile,n=48,column=false){
    for(let m=0;m<profile.length-1;m++){
      const [r,y,v]=profile[m], [r2,y2]=profile[m+1];
      const first=this.shade.length;
      for(let j=0;j<=n;j++){
        const t=tau*j/n, x=Math.sin(t), z=Math.cos(t);
        const shade=column?(.62+.48*Math.max(0,.85*z-.5*x)):1;
        this.point(r*x,y,r*z,v*shade);
        this.point(r2*x,y2,r2*z,v*shade);
        if(j>0){const k=first+2*j;this.face(k-2,k-1,k+1,k)}
      }
    }
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('shade',new T.Float32BufferAttribute(this.shade,1));
    g.setIndex(this.ix);
    return g;
  }
}

function add(scene,geo,mat){
  const mesh=new T.Mesh(geo,mat);
  scene.add(mesh);return mesh;
}
function repeat(scene,batch,material,n,radius,offset){
  const mesh=new T.InstancedMesh(batch.geometry(),material,n);
  for(let i=0;i<n;i++){
    const a=tau*i/n+offset;
    const matrix=new T.Matrix4().makeRotationY(-a);
    matrix.setPosition(radius*Math.sin(a),0,-radius*Math.cos(a));
    mesh.setMatrixAt(i,matrix);
  }
  scene.add(mesh);
}

function colonnade(scene,m){
  const b=new Stonework();
  b.box(0,.103,0,1.47,.206,1.47,.68);
  b.box(0,.235,0,1.408,.062,1.408,.87);
  b.lathe([[.68,.265,.58],[.68,.32,.93],[.59,.32,.41],[.642,.366,.65],
    [.655,.416,.86],[.62,.47,.95],[.556,.49,.52],[.556,.52,.81],[.522,.54,.69],
    [.49,.59,.39],[.539,.63,.66],[.561,.67,.93],[.53,.713,.69],[.48,.73,.95],
    [.472,.776,.6],[.447,.823,0]],48,true);
  // Tapered shafts with twenty-four real concave flutes and fine fillets.
  const heights=[.812,.88,.985,1.07,1.65,3.3,5.5,6.14,6.26,6.33,6.39];
  const n=24*7;
  for(let k=0;k<heights.length;k++){
    const y=heights[k],u=(y-.81)/5.58;
    const cut=Math.min(1,k/2,(heights.length-1-k)/2);
    const r=.453-.078*u+.02*Math.sin(u*Math.PI);
    const fall=.73+.26*Math.sin(Math.PI*Math.pow(u,.85));
    for(let j=0;j<=n;j++){
      const t=tau*j/n, x=Math.sin(t), z=Math.cos(t);
      const idx=j%7;
      const flute=[0,0,.71,.939,1,.939,.71][idx]*cut;
      const nx=t+[.03,-.04,.63,.27,0,-.27,-.63][idx]*cut;
      const L=.44+.59*Math.max(.02,Math.cos(nx+.52));
      const v=(L*.86+.14*(1.-flute))*fall;
      const p=b.point((r-.029*flute)*x,y,(r-.029*flute)*z,v);
      if(j&&k)b.face(p-1,p,p-n-1,p-n-2);
    }
  }
  b.lathe([[.373,6.36,.42],[.393,6.435,.89],[.424,6.447,.58],[.428,6.49,.88],
    [.407,6.516,.52],[.445,6.546,.93],[.445,6.578,.48],[.432,6.59,.55],
    [.488,6.654,.68],[.515,6.731,.85],[.522,6.81,.46],[.52,6.85,0]],48,true);
  b.box(0,6.873,0,1.136,.28,1.015,.61);
  b.box(0,7.045,0,1.506,.072,1.203,.88);
  b.box(0,7.121,0,1.61,.083,1.315,.75);
  b.box(0,7.182,0,1.625,.041,1.34,.95);
  b.box(0,6.96,.533,1.115,.048,.076,.95);
  b.box(0,6.865,.525,1.009,.038,.071,.88);
  // Paired scrolls at the front and back of every Ionic capital.
  for(const side of [-1,1]){
    const x=side*.539, y=6.80;
    for(let i=0;i<30;i++){
      const t=tau*i/30,t2=tau*(i+1)/30;
      const a=x+.232*Math.cos(t), h=y+.232*Math.sin(t);
      const c=x+.232*Math.cos(t2), d=y+.232*Math.sin(t2);
      b.quad([a,h,-.575],[a,h,.575],[c,d,.575],[c,d,-.575],.55+.21*Math.sin(t)+.045*(i%2));
      b.quad([a,h,.575],[c,d,.575],[x,y,.575],[x,y,.575],.48+.12*Math.sin(t));
      b.quad([a,h,-.575],[c,d,-.575],[x,y,-.575],[x,y,-.575],.49);
    }
    for(const face of [1,-1]){
      for(let j=0;j<=56;j++){
        const t=j/56*Math.PI*4.25;
        const rad=.22-.198*j/56;
        const w=.025*(1-j/122);
        const u=side*Math.sin(t),v=Math.cos(t);
        const k=b.point(x+(rad+w)*u,y+(rad+w)*v,face*.58,.58);
        b.point(x+rad*u,y+rad*v,face*(.585+w),.885);
        b.point(x+(rad-w)*u,y+(rad-w)*v,face*.58,.61);
        if(j){b.face(k-3,k-2,k+1,k);b.face(k-2,k-1,k+2,k+1)}
      }
    }
  }
  repeat(scene,b,m.carved,18,16.8,tau/36);
}

function galleryWalls(scene,m){
  const drum=add(scene,new T.CylinderGeometry(18.13,18.13,7.44,216,1,true),m.masonry);
  drum.position.y=3.7;
  const ledge=new Stonework();
  ledge.lathe([[17.49,0,.43],[17.49,.14,.74],[17.59,.2,.84],[17.69,.219,.11],
    [17.69,.314,.89],[17.82,.35,.59],[17.82,.58,.36],[17.72,.61,.63],
    [17.72,.695,.84],[17.66,.77,.93],[18.17,.77,0]],180);
  ledge.lathe([[18.25,7.17,.37],[16.06,7.17,.68],[16.06,7.28,.46],[16.02,7.31,.82],
    [16.02,7.49,.41],[15.945,7.515,.76],[15.945,7.646,.32],[15.886,7.68,.83],
    [15.886,7.755,.91],[16.017,7.79,.25],[16.017,7.815,0]],216);
  ledge.lathe([[16.04,8.521,.39],[15.84,8.54,.81],[15.84,8.63,.46],[15.89,8.69,.64],
    [15.89,8.83,.41],[15.495,8.83,.86],[15.495,8.924,.68],[15.46,8.981,.53],
    [15.35,9.017,.83],[15.35,9.094,.89],[15.65,9.17,0]],216);
  add(scene,ledge.geometry(),m.carved);
  const frieze=add(scene,new T.CylinderGeometry(15.993,15.993,.77,216,1,true),m.frieze);
  frieze.position.y=8.155;
  const tooth=new Stonework();
  tooth.box(0,8.745,0,.295,.19,.324,.79);
  repeat(scene,tooth,m.carved,216,15.75,0);
  // A deep limestone surround and ebonized inner fillet frame each print.
  const border=new Stonework();
  const h=plateHeight;
  border.box(0,h,-.174,5.10,5.10,.29,.40);
  border.box(0,h,-.091,4.972,4.972,.142,.78);
  border.box(0,h,-.044,4.832,4.832,.08,.14);
  border.box(0,h+2.58,.026,5.14,.104,.28,.79);
  border.box(0,h+2.674,.092,5.25,.084,.39,.89);
  border.box(0,h-2.545,.05,5.185,.078,.285,.89);
  border.box(0,h+2.52,.079,4.94,.042,.153,.48);
  for(let i=-1;i<=1;i++){
    border.box(i*1.38,h+3.2,-.236,1.33,.034,.083,.45);
    border.box(i*1.38,h+3.16,-.239,1.33,.025,.081,.85);
  }
  repeat(scene,border,m.carved,18,wallDistance,0);
}

function coffers(scene,m){
  // The ceiling is built as stepped recesses in a curved vault. Each cell
  // narrows both along its arc and in depth as it approaches the oculus.
  const vault=new Stonework();
  const count=36, start=.005, end=1.215;
  const rows=[0,.227,.42,.595,.752,.886,1];
  for(let row=0;row<rows.length-1;row++){
    const a=start+rows[row]*(end-start),b=start+rows[row+1]*(end-start);
    const cell=(u,v,d)=>{
      const phi=a+(b-a)*v,theta=(u-.5)*tau/count;
      const r=(15.64+d)*Math.cos(phi),y=9.025+(9.1+d)*Math.sin(phi);
      return [r*Math.sin(theta),y,-r*Math.cos(theta)];
    };
    const height=1.-.089*row;
    const levels=[
      [0,.0,.81],[.065,.0,.47],[.072,.09,.695],[.095,.09,.47],
      [.108,.205,.69],[.133,.205,.43],[.153,.314,.63],[.187,.314,.45],
      [.204,.406,.57],[.254,.422,.68],[.493,.422,.69],[.5,.422,.69]];
    for(let ring=0;ring<levels.length-1;ring++){
      const [f,d,v]=levels[ring], [g,e,inside]=levels[ring+1];
      for(let side=0;side<4;side++){
        const steps=side%2===0?4:2;
        const point=(uv,t,depth,tone)=>{
          const q=uv+(1.-2*uv)*t;
          const xy=[[q,uv],[1-uv,q],[1-q,1-uv],[uv,1-q]][side];
          return vault.point(...cell(...xy,depth*height),tone);
        };
        const edge=side===0?1.28:side===2?.72:side===1?.94:1.07;
        const slope=Math.abs(d-e)>.046;
        for(let j=0;j<=steps;j++){
          const u=j/steps;
          const k=point(f,u,d,slope?v*edge:v);
          point(g,u,e,slope?v*edge*.74:inside*.4+v*.6);
          if(j)vault.face(k-2,k-1,k+1,k);
        }
      }
    }
  }
  repeat(scene,vault,m.dome,count,0,0);
  const crown=new Stonework();
  crown.lathe([[5.59,17.54,.5],[5.28,17.43,.56],[5.26,17.35,.77],
    [5.12,17.35,.48],[5.08,17.45,.84],[4.94,17.45,.38],[4.94,17.57,.61],
    [4.83,17.61,.76],[4.83,17.78,.51],[4.98,17.82,.97],[4.98,18.42,0]],180);
  add(scene,crown.geometry(),m.dome);
  // Daylight seen through the open crown.
  const sky=add(scene,new T.CircleGeometry(32,80),new T.MeshBasicMaterial({color:0xfafafa,side:T.DoubleSide}));
  sky.rotation.x=Math.PI/2;sky.position.y=18.55;
}

function dais(scene,m){
  const plinth=new Stonework();
  plinth.lathe([[6.015,.0,.37],[6.015,.139,.78],[5.974,.18,.89],[5.72,.18,.54],
    [5.72,.294,.73],[5.688,.33,.95],[5.385,.33,.16],[5.385,.42,.24],
    [5.338,.45,.81],[5.226,.45,.66],[5.226,.50,.36],[5.133,.527,.56],
    [5.133,.659,.23],[5.184,.69,.46],[5.21,.728,.92],[5.29,.738,.74],
    [5.29,.806,.87],[5.26,.837,.9],[0,.837,0]],180);
  add(scene,plinth.geometry(),m.marbleDais);
}

export async function makeRoom(scene,bays){
  const loader=new T.TextureLoader();
  const atlases=await Promise.all([0,1].map(i=>loader.loadAsync('./art/wall-'+i+'.webp')));
  atlases.forEach(t=>t.anisotropy=2);
  const marble=makeStone();
  const plates=bays.map((numbers,i)=>{
    const a=bayAngle(i);
    const panel=add(scene,new T.PlaneGeometry(plateSize,plateSize),marble.panel(atlases[Math.floor(i/9)],i));
    panel.position.set(wallDistance*Math.sin(a),plateHeight,-wallDistance*Math.cos(a));
    panel.rotation.y=-a;
    panel.userData.figures=numbers;
    return panel;
  });
  galleryWalls(scene,marble);
  colonnade(scene,marble);
  coffers(scene,marble);
  dais(scene,marble);
  const target=new T.WebGLRenderTarget(480,270,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  marble.floor.uniforms.reflection.value=target.texture;
  const mirrored=new T.PerspectiveCamera();
  const floor=add(scene,new T.CircleGeometry(18.23,180),marble.floor);
  floor.rotation.x=-Math.PI/2;
  return {
    plates,
    resize(w,h){
      marble.floor.uniforms.resolution.value.set(w,h);
      const s=Math.min(.5,480/Math.max(w,h));
      target.setSize(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)));
    },
    reflect(renderer,camera){
      mirrored.copy(camera);
      mirrored.position.y*=-1;
      mirrored.rotation.x*=-1;
      floor.visible=false;
      renderer.setRenderTarget(target);renderer.render(scene,mirrored);
      renderer.setRenderTarget(null);floor.visible=true;
    }
  };
}
