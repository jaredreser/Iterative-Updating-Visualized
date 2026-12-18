// Run with Node 20 or later. The static gallery itself needs no build tools.
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import * as T from '../vendor/three.module.min.js';
import {createBrain,startingOpacity} from '../brain.js';
import {bayAngle,wallDistance,walkway,plateSize,plateHeight,destination} from '../rotunda.js';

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
  const box=new T.Box3().setFromObject(brain);
  assert.ok(box.min.y>.63 && box.max.y>11);
  console.log(compact?'Compact':'Full', faces, 'triangles, bounds and surface attributes verified');
}
globalThis.fetch=nativeFetch;
const camera=new T.PerspectiveCamera(60,1.5,.05,94);
for(let i=0;i<bays.length;i++){
  const a=bayAngle(i);
  for(const [slot,number] of bays[i].entries()){
    const dest=destination(bays,number);
    assert.equal(dest.i,i);
    const {angle,radius,yaw,pitch}=dest.view;
    assert.ok(radius>=walkway.inside && radius<=walkway.outside);
    camera.position.set(radius*Math.sin(angle),1.64,radius*Math.cos(angle));
    camera.rotation.set(pitch,angle+yaw,0,'YXZ');
    camera.updateMatrixWorld();
    const uvX=slot===0||bays[i].length===2?.5:slot===1?.25:.75;
    const uvY=slot===0?.672:.173;
    const x=plateSize*(uvX-.5), y=plateHeight+plateSize*(uvY-.5);
    const panel=new T.Vector3(wallDistance*Math.sin(a)+x*Math.cos(a),y,-wallDistance*Math.cos(a)+x*Math.sin(a));
    const pt=panel.project(camera);
    assert.ok(Math.abs(pt.x)<.01&&Math.abs(pt.y)<.02&&pt.z<1&&pt.z>0);
  }
}
console.log('All 53 destinations are on the circular path and face the requested diagram.');
for(const file of ['index.html','style.css','reader.css','mark.svg']){
  const source=(await read(file)).toString();
  for(const [,r,g,b] of source.matchAll(/#([\da-f]{2})([\da-f]{2})([\da-f]{2})(?:[\da-f]{2})?\b/ig))
    assert.ok(r===g&&g===b,'Unexpected color in '+file);
  for(const [,r,g,b] of source.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g))
    assert.ok(r===g&&g===b,'Unexpected color in '+file);
}
console.log('Reader and gallery controls use only grayscale colors.');
