import {walkRadius,wallDistance,plateHeight} from './rotunda.js';

// Slide along the colonnade. The steps, including the center of the
// plinth, are walkable. Heading is independent of the position in the room.
export function walk(view,right,forward,distance){
  const step=distance/Math.max(1,Math.hypot(right,forward));
  const c=Math.cos(view.yaw), s=Math.sin(view.yaw);
  const x=view.x+step*(right*c-forward*s);
  const z=view.z-step*(forward*c+right*s);
  const scale=walkRadius/Math.max(walkRadius,Math.hypot(x,z));
  view.x=x*scale;
  view.z=z*scale;
}

// Ease eye height over the short run of marble stairs.
export function eyeHeight(x,z){
  const t=Math.max(0,Math.min(1,(6.15-Math.hypot(x,z))/1.15));
  return 1.64+.837*t*t*(3-2*t);
}

export function turnTarget({x,z,yaw,pitch}){
  const r=Math.hypot(x,z);
  // At the center the brain is directly above us. Keep the current
  // compass direction and alternate between looking up and looking out.
  if(r<.25)return {yaw,pitch:pitch<.8?1.46:0};
  const inward=Math.atan2(x,z);
  const eye=eyeHeight(x,z);
  const facingIn=Math.cos(yaw-inward)>0;
  return facingIn
    ? {yaw:inward+Math.PI,pitch:Math.atan2(plateHeight-eye,wallDistance-r)}
    : {yaw:inward,pitch:Math.min(1.46,Math.atan2(4.64-eye,r))};
}
