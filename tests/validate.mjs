// Run with Node 20 or later. The static gallery itself needs no build tools.
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import * as T from '../vendor/three.module.min.js';
import {createBrain,startingOpacity} from '../brain.js';
import {bayAngle,wallDistance,walkRadius,plateSize,plateHeight,destination} from '../rotunda.js';
import {walk,eyeHeight,turnTarget} from '../navigation.js';
import {ensembleAt,phaseAt,ensemblePlacement,entranceView} from '../ensembles.js';
import {story,states,ending,cues,duration,lineFor} from '../story.js';
import {corticalSites} from '../cortical-sites.js';
import {createNeurons} from '../neurons.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`Expected ${expected}, got ${actual}`);
assert.equal(walkRadius,15.5);
const view={x:0,z:10,yaw:0,pitch:.4};
for(let i=0;i<20;i++){
  walk(view,0,1,1);
  near(view.x,0);
  near(view.z,9-i);
  near(view.yaw,0);
  near(view.pitch,.4);
  if(i===9){
    const target=turnTarget(view);
    assert.ok(Number.isFinite(target.yaw)&&Number.isFinite(target.pitch));
  }
}
walk(view,1,0,3);
near(view.x,3);
near(view.z,-10);
view.yaw=Math.PI/2;
walk(view,0,1,2);
near(view.x,1);
near(view.z,-10);
walk(view,1,1,Math.SQRT2);
near(view.x,0);
near(view.z,-11);
walk(view,0,0,1);
near(view.x,0);
near(view.z,-11);
walk(view,-1,-1,30);
near(Math.hypot(view.x,view.z),walkRadius);
walk(view,1,1,1);
assert.ok(Math.hypot(view.x,view.z)<walkRadius);

near(eyeHeight(0,0),1.64+.837);
near(eyeHeight(-3,4),1.64+.837);
near(eyeHeight(0,-10),1.64);
near(eyeHeight(walkRadius,0),1.64);
for(const yaw of [0,Math.PI]){
  const target=turnTarget({x:0,z:10,yaw,pitch:0});
  near(Math.cos(target.yaw),-Math.cos(yaw));
  assert.ok(Number.isFinite(target.pitch));
}
console.log('Free walking, diagonal speed, turning, dais height and the outer boundary verified.');

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const words=[
  'Alarm','Bed','Chair','Door','Early','Five minutes','Getting ready','Hair','Iron',
  'Jacket','Keys','Leave','Meeting','Nine','Office','Parking','Quarter to nine',
  'Rush hour','Shortcut','Traffic','Usual route','Vibration','Wake up','X button',
  'Yesterday','Zzz · Snooze'
];
assert.deepEqual(story.map(item=>item.letter),[...alphabet]);
assert.deepEqual(story.map(item=>item.word),words);
for(const {letter,thought} of story)
  assert.ok(typeof thought==='string'&&thought.trim().length>0,'Missing thought for '+letter);
assert.equal(new Set(story.map(item=>item.thought)).size,26);
assert.equal(story[0].thought,'There’s my alarm.');
assert.equal(story.at(-1).thought,'Better hit snooze again. Just in case.');
assert.equal(ending,'I’ll get up before it goes off.');

// These rows follow the supplied sequence. The outgoing item can occupy
// any active position, so a rolling alphabetical window would be wrong.
const expectedStates=[
  'ABCD','ABDE','ABEF','BEFG','BFGH','FGHI','FGIJ','FGJK',
  'GJKL','GKLM','GLMN','LMNO','LMOP','LMPQ','LPQR','LQRS',
  'QRST','QSTU','QTUV','QUVW','QVWX','VWXY','WXYZ'
];
assert.deepEqual(states,expectedStates);
assert.equal(phaseAt(0).step,0);
assert.equal(cues.length,story.length);
assert.ok(lineFor(25).endsWith(ending));
for(let i=0;i<story.length;i++){
  const {start,end}=cues[i];
  assert.equal(start,i?cues[i-1].end:0);
  assert.ok(end-start>=3000);
  for(const t of [start,end-1,start+duration]){
    const phase=phaseAt(t);
    assert.equal(phase.step,Math.max(0,i-3));
    assert.equal(phase.cue,i);
    assert.ok(ensembleAt(phase.step).active.includes(story[i].letter));
  }
}
assert.equal(phaseAt(duration).cue,0);
for(const [step,row] of expectedStates.entries()){
  const current=ensembleAt(step);
  const before=expectedStates[step-1]??'';
  assert.deepEqual(current.active,[...row]);
  assert.equal(current.previous,[...before].find(letter=>!row.includes(letter))??'');
  assert.equal(current.next,alphabet[step+4]??'');
  if(step){
    assert.equal(current.active.filter(letter=>before.includes(letter)).length,3);
    assert.deepEqual(current.active.filter(letter=>!before.includes(letter)),[ensembleAt(step-1).next]);
  }
}
for(const letter of 'GLQ')assert.equal(states.filter(row=>row.includes(letter)).length,8);
assert.deepEqual(ensembleAt(23),{previous:'',active:['A','B','C','D'],next:'E'});
console.log('Five More Minutes has 26 thoughts, 23 exact working-memory states and a clean restart.');

assert.equal(corticalSites.length,alphabet.length);
const uniqueSites=new Set();
for(const [i,sites] of corticalSites.entries()){
  assert.equal(sites.length,5,alphabet[i]);
  for(const site of sites){
    assert.equal(site.length,3);
    assert.ok(site.every(Number.isFinite));
    uniqueSites.add(site.join(','));
  }
  assert.ok(sites.some(([x])=>x<0)&&sites.some(([x])=>x>0),alphabet[i]+' must span both hemispheres');
}
assert.equal(uniqueSites.size,130);

// Drive the same renderer used by the gallery without a GL context.
const layer=createNeurons(null);
const [arbor,bodies]=layer.group.children;
const uniforms=bodies.material.uniforms;
assert.equal(arbor.material.uniforms.roles,uniforms.roles);
assert.equal(bodies.geometry.instanceCount,130);
assert.ok(arbor.geometry.instanceCount>130*50);
for(const name of ['startPoint','endPoint','detail']){
  assert.ok(arbor.geometry.getAttribute(name).array.every(Number.isFinite));
}
const soma=bodies.geometry.getAttribute('disc');
const codes=bodies.geometry.getAttribute('code');
const eye=new T.PerspectiveCamera(60,1364/936,.05,94);
eye.position.set(0,1.64,14.82);
eye.rotation.x=.211;
eye.updateMatrixWorld();
const pivot=new T.Group();
pivot.position.y=6.32;
let previousCells=new Set();
for(let step=0;step<=expectedStates.length;step++){
  const state=ensembleAt(step);
  layer.setState(state);
  const roles=uniforms.roles.value;
  const currentCells=new Set();
  for(let i=0;i<130;i++){
    const code=Math.floor(i/5),letter=alphabet[code];
    const expected=expectedStates[step%expectedStates.length].includes(letter);
    assert.equal(roles[code]>=2,expected);
    assert.equal(roles[code]===1,letter===state.previous||letter===state.next);
    assert.equal(roles[code]===3,step>0&&step<expectedStates.length&&letter===alphabet[step+3]);
    if(expected)currentCells.add(i);
  }
  assert.equal(currentCells.size,20);
  // WXYZ to ABCD is a replay boundary. Only the 22 narrative updates
  // preserve three ensembles, while replay replaces all four.
  const retained=[...currentCells].filter(i=>previousCells.has(i)).length;
  assert.equal(retained,step>0&&step<expectedStates.length?15:0);
  previousCells=currentCells;
  // Keep all twenty active labels visible under rotation. The same
  // camera and starting yaw are used at the entrance to the gallery.
  pivot.rotation.y=-1.27+step*2*Math.PI/expectedStates.length;
  layer.update(pivot,eye,1364,936,0,true);
  assert.ok(layer.group.quaternion.equals(pivot.quaternion));
  for(const i of currentCells){
    assert.equal(codes.getX(i),Math.floor(i/5));
    assert.ok(Math.abs(soma.getX(i))+soma.getZ(i)<682);
    assert.ok(Math.abs(soma.getY(i))+soma.getZ(i)<468);
    assert.ok(soma.getZ(i)>=12&&soma.getW(i)===1);
  }
}
layer.setState(ensembleAt(0));
layer.update(pivot,eye,1364,936,0,true);
assert.equal(uniforms.roles.value[0],2);
assert.equal(uniforms.roles.value[25],0);
console.log('All 130 cell assignments verified with 20 active cells per state and 15 retained at each story update.');

function checkCorticalSites(geometry,model){
  // Keep the surface in brain-local coordinates. An oblique ray avoids
  // shared vertices on the quantized mesh. Inside points cross it an odd number of times.
  const cortex=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const ray=new T.Raycaster();
  ray.ray.direction.set(1,Math.SQRT2,Math.sqrt(3)).normalize();
  for(const [i,sites] of corticalSites.entries()){
    for(const site of sites){
      ray.ray.origin.fromArray(site);
      const hits=ray.intersectObject(cortex,false);
      assert.equal(hits.length%2,1,`${model} cortex excludes ${alphabet[i]} site [${site}]`);
    }
  }
  cortex.material.dispose();
  console.log(model,'cortex contains all 130 distinct sites across 26 bilateral ensembles.');
}

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root));
const json=async path=>JSON.parse(await read(path));
const figures=await json('art/figures.json');
const bays=await json('art/bays.json');
assert.equal(figures.length,53);
assert.equal(bays.length,18);
assert.deepEqual(bays.flat().sort((a,b)=>a-b),Array.from({length:53},(_,i)=>i+1));

for(const [i,figure] of figures.entries()){
  assert.equal(figure.number,i+1);
  assert.ok(figure.title&&figure.caption&&figure.url);
  const image=await read('art/'+figure.file);
  assert.equal(image.toString('ascii',8,12),'WEBP');
}
for(const i of [0,1]){
  const data=await read('art/wall-'+i+'.webp');
  assert.equal(data.toString('ascii',8,12),'WEBP');
}
console.log('All 53 figures and both wall textures are present. Each figure has a unique wall position.');
const nativeFetch=globalThis.fetch;
globalThis.fetch=async path=>new Response(await read(path));
for(const compact of [false,true]){
  const brain=await createBrain(compact);
  assert.equal(brain.userData.opacity.value,startingOpacity);
  assert.ok(startingOpacity>0 && startingOpacity<=.25);
  const parts=brain.children.filter(p=>p.material.colorWrite);
  assert.equal(parts.length,3);
  for(const part of parts)assert.equal(part.material.uniforms.opacity,brain.userData.opacity);
  brain.userData.opacity.value=0;
  for(const part of parts)assert.equal(part.material.uniforms.opacity.value,0);
  let faces=0;
  for(const part of parts){
    const g=part.geometry;
    const v=g.attributes.position.count;
    faces+=g.index.count/3;
    assert.ok(g.index.array.every(x=>x<v));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    assert.ok(g.attributes.access.array.every(x=>x>=0 && x<=1));
    assert.equal(g.index.count%3,0);
  }
  assert.equal(faces,compact?48400:153300);
  checkCorticalSites(parts.at(-1).geometry,compact?'Compact':'Full');
  const box=new T.Box3().setFromObject(brain);
  assert.ok(box.min.y>.63 && box.max.y>11);
  console.log(compact?'Compact':'Full', faces, 'triangles, bounds and surface attributes verified');
}
globalThis.fetch=nativeFetch;
const camera=new T.PerspectiveCamera(60,1.5,.05,94);
// Walk a full circle on each screen, looking toward and away from the brain.
for(const [w,h,panelWidth,height,bottom] of [
  [1364,936,655,145,730],[390,844,374,114,583],[844,390,397,104,378],
  [320,568,304,96,344],[1024,768,560,132,513]
]){
  const layout={w,h,top:80,bottom,width:panelWidth,height};
  camera.aspect=w/h;
  const opening=entranceView(w,h,layout);
  camera.fov=opening.fov;
  camera.updateProjectionMatrix();
  camera.position.set(0,1.64,14.82);
  camera.rotation.set(opening.pitch,0,0,'YXZ');
  camera.updateMatrixWorld();
  const rowTop=ensemblePlacement(camera,layout).y;
  for(const [i,cue] of cues.entries()){
    layer.setState(ensembleAt(cue.step));
    pivot.rotation.y=-1.27+cue.start*.001*Math.PI/62;
    layer.update(pivot,camera,w,h,0,true);
    for(let c=0;c<130;c++){
      if(uniforms.roles.value[codes.getX(c)]<2)continue;
      const pixel=h/2-soma.getY(c);
      assert.ok(pixel+soma.getZ(c)<rowTop,'Covered label at '+w+' for '+story[i].letter);
    }
  }
  for(const radius of [0,3.4,5.4,8,14.82,walkRadius]){
    for(let i=0;i<36;i++){
      const a=i*Math.PI/18;
      camera.position.set(radius*Math.sin(a),eyeHeight(radius,0),radius*Math.cos(a));
      for(const yaw of [0,.57,1.2,Math.PI]){
        camera.rotation.set(opening.pitch,a+yaw,0,'YXZ');
        camera.updateMatrixWorld();
        const {left,width,y}=ensemblePlacement(camera,layout);
        if(yaw===0||yaw===Math.PI)near(left+width/2,w/2);
        assert.ok(left>=0&&left+width<=w&&width>280);
        assert.ok(y>=layout.top&&y+height<=layout.bottom+.01);
      }
    }
  }
}
console.log('Projected ensemble row stays in view at every angle on five desktop and mobile layouts.');
for(let i=0;i<bays.length;i++){
  const a=bayAngle(i);
  for(const [slot,number] of bays[i].entries()){
    const dest=destination(bays,number);
    assert.equal(dest.i,i);
    const {x:cameraX,z:cameraZ,yaw,pitch}=dest.view;
    assert.ok(Math.hypot(cameraX,cameraZ)<=walkRadius);
    camera.position.set(cameraX,eyeHeight(cameraX,cameraZ),cameraZ);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    const uvX=slot===0||bays[i].length===2?.5:slot===1?.25:.75;
    const uvY=slot===0?.672:.173;
    const x=plateSize*(uvX-.5), y=plateHeight+plateSize*(uvY-.5);
    const panel=new T.Vector3(wallDistance*Math.sin(a)+x*Math.cos(a),y,-wallDistance*Math.cos(a)+x*Math.sin(a));
    const pt=panel.project(camera);
    assert.ok(Math.abs(pt.x)<.01&&Math.abs(pt.y)<.02&&pt.z<1&&pt.z>0);
  }
}
console.log('All 53 destinations are inside the rotunda and face the requested diagram.');
for(const file of ['index.html','style.css','story.css','reader.css','mark.svg']){
  const source=(await read(file)).toString();
  for(const [,r,g,b] of source.matchAll(/#([\da-f]{2})([\da-f]{2})([\da-f]{2})(?:[\da-f]{2})?\b/ig))
    assert.ok(r===g&&g===b,'Unexpected color in '+file);
  for(const [,r,g,b] of source.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g))
    assert.ok(r===g&&g===b,'Unexpected color in '+file);
}
console.log('Reader and gallery controls use only grayscale colors.');
