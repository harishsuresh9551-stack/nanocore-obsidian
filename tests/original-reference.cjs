// Original equations extracted from the supplied NANOCORE Nano Transistor Lab.
// Source SHA-256: 1f6335b9da0fad067ae4c632478514322218335e9402d54ffc5dac0a8a69f495
module.exports = function original([G,D,L,T]) {
  const vt=.45
  function current(g,d,len=L,thick=T){
   let v=Math.max(0,g-vt),x=Math.min(d,v)
   return 1e6*.02*3.9*8.854e-12/(thick*1e-9)*100/len*x*(v-x/2)
  }
  function tunnel(g,t){
   let u=Math.max(0,g-vt),a=3.1
   let mean=u?2*(a**1.5-(a-u)**1.5)/(3*u):Math.sqrt(a)
   return Math.exp(-2*t*1e-9*Math.sqrt(2*.5*9.109e-31*1.602e-19)*mean/1.05457e-34)
  }
  const P=tunnel(G,T)
  let I=current(G,D),v=Math.max(0,G-vt),beta=current(vt+1,1)*2
  return {params:[G,D,L,T],values:[I,I*D,I?1000*D/I:null,beta*Math.min(v,D),10*v/T,P,3.9*8.854e-12*100*L/T*1e9,Math.max(0,G-vt)]}
}
