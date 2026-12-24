// Cache de buffers GLB decodificados. Los Base64 originales se mantienen disponibles;
// al expulsar una entrada puede reconstruirse sin volver a descargarla.
export class ByteLRU {
 constructor(limit){this.limit=limit;this.bytes=0;this.items=new Map();}
 get(k){const v=this.items.get(k);if(v){this.items.delete(k);this.items.set(k,v);}return v;}
 set(k,v){const prev=this.items.get(k);if(prev){this.items.delete(k);this.bytes-=prev.byteLength;}
  if(v.byteLength>this.limit)return v;
  while(this.bytes+v.byteLength>this.limit&&this.items.size){const key=this.items.keys().next().value;this.bytes-=this.items.get(key).byteLength;this.items.delete(key);}
  this.items.set(k,v);this.bytes+=v.byteLength;return v;}
}
export class FrameMeter{
 constructor(){this.reset();}
 reset(){this.n=0;this.t=0;this.fps=0;}
 tick(dt){if(!Number.isFinite(dt)||dt<=0||dt>1){this.n=0;this.t=0;return null;}this.n++;this.t+=dt;if(this.t<1)return null;this.fps=Math.round(this.n/this.t);this.n=0;this.t=0;return this.fps;}
}
