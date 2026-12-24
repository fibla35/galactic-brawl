// Perfiles exclusivamente visuales: no alteran velocidad, daño, colisiones ni enfriamientos.
// zancada (casillas/ciclo), inclinación, balanceo, rebote, retroceso, tipo de gesto y acento.
const make=(stride,lean,sway,bob,recoil,cast,color,dash='lunge')=>Object.freeze({stride,lean,sway,bob,recoil,cast,color,dash});
export const HERO_MOTION=Object.freeze({
  vega:make(1.48,.10,.95,.8,1,'throw',0x66e9ff),
  bastion:make(1.72,.13,.48,.62,1.1,'brace',0x61bfff,'ram'),
  zyrr:make(1.55,.09,.75,.9,.80,'energy',0xd391ff),
  muralla:make(1.60,.08,.53,.6,1.1,'guard',0x98caff),
  sombra:make(1.43,.17,1.08,.85,.66,'quick',0xc38cff,'lunge'),
  medica:make(1.48,.07,.82,.8,.55,'support',0x7dffb0),
  cerrojo:make(1.58,.11,.73,.68,1.12,'brace',0xffb965),
  riel:make(1.72,.065,.50,.53,1.25,'brace',0x82eaff),
  cuchilla:make(1.40,.17,1.12,.95,.6,'quick',0xff5d9d,'spin'),
  chispa:make(1.34,.075,.42,.9,.45,'support',0xffdf64),
  iman:make(1.60,.075,.5,.65,.76,'energy',0xda91ff),
  coloso:make(1.72,.14,.45,.60,1.3,'brace',0xffac55,'ram'),
  colmena:make(1.48,.07,.63,.8,.65,'support',0xffcf54),
  aguijon:make(1.54,.11,.72,.76,.9,'throw',0xc2fa60),
  garra:make(1.55,.17,.7,.8,.9,'quick',0xffa05a,'slash'),
  brasa:make(1.63,.13,.66,.64,1.12,'brace',0xff7a37),
  vigia:make(1.51,.075,.76,.7,.83,'brace',0x67efff),
  voltio:make(1.57,.105,.72,.75,.72,'energy',0x83dcff),
  ancla:make(1.68,.105,.60,.60,1.18,'brace',0xffd18a),
  espora:make(1.52,.085,.77,.86,.54,'throw',0x9fe770),
  acida:make(1.49,.12,.87,.85,.58,'throw',0xb9ff55),
  trueno:make(1.67,.11,.60,.60,1.18,'energy',0xffdf66),
  optica:make(1.64,.075,.59,.60,1.04,'brace',0x8be4ff),
  tejedora:make(1.51,.09,.80,.85,.55,'energy',0xe8a0ff),
});
export const DEFAULT_MOTION=make(1.55,.08,.8,.8,1,'energy',0x7ff3ff);
export const clamp01=v=>Math.max(0,Math.min(1,v));
export const smooth=(a,b,dt,rate)=>a+(b-a)*(-Math.expm1(-dt*rate));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
// Dirección de desplazamiento real, no dirección del arma: paso lateral y hacia atrás.
export function advanceMotion(v,{dx,dy,dt,speed,yaw,moving,fastTurn},p=DEFAULT_MOTION){
  const vel=Math.hypot(dx,dy), valid=moving&&vel>.035&&vel<Math.max(12,speed*3);
  if(!Number.isFinite(v.heading))v.heading=yaw;
  v.heading+=angleDelta(v.heading,yaw)*(-Math.expm1(-dt*(fastTurn?23:15)));
  const target=valid?clamp01(vel/Math.max(1,speed*.65)):0;
  v.motion=smooth(v.motion||0,target,dt,13);
  const c=Math.cos(v.heading),s=Math.sin(v.heading);
  v.forward=smooth(v.forward??1,valid?(dx*s+dy*c)/vel:0,dt,14);
  v.side=smooth(v.side||0,valid?(dx*c-dy*s)/vel:0,dt,14);
  v.phase=(v.phase||0)+(valid?Math.PI*2*vel*dt/p.stride:0);
  return valid;
}
export function shotStyle(kind,p=DEFAULT_MOTION){
  if(kind==='lob')return {gesture:'throw',time:.34,kick:.44,flash:0};
  if(kind==='burst')return {gesture:'brace',time:.46,kick:.55*p.recoil,flash:0};
  const rail=kind==='rail'||kind==='railburst', spread=kind==='spread';
  return {gesture:p.cast,time:rail?.46:.28,kick:p.recoil*(rail?1.12:spread?1.05:.75),flash:rail?.95:spread?.95:kind==='medbolt'?.55:.68};
}
