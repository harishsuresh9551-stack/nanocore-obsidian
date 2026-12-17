(()=>{
const $=s=>document.getElementById(s),film=$('film'),cv=$('cinema'),note=$('notes'),c=note.getContext('2d')
let slow=0,t=0,play=false,stamp=performance.now(),lastDraw=-1000,W,H,quality=1,chapter=0
const gl=cv.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true})
$('into').onclick=()=>{if(document.fullscreenElement===film)document.exitFullscreen();film.hidden=true;play=false;window.onresize()}
$('backfilm').onclick=()=>{stopDemo();film.hidden=false;play=!window.reducedMotion;stamp=performance.now();if(t>=56)t=0;if(gl&&ready)draw();else $('filmFallback').hidden=false}
$('fsfilm').onclick=()=>document.fullscreenElement?document.exitFullscreen():film.requestFullscreen()
let ready=false
if(!gl){$('filmFallback').hidden=false;return}
const V=`#version 300 es
precision highp float;
layout(location=0) in vec3 a;
layout(location=1) in vec3 b;
layout(location=2) in vec3 color;
layout(location=3) in vec3 props;
uniform mat3 rot;
uniform vec3 eye;
uniform vec4 lens;
uniform highp int kind;
out vec3 col,norm,pos,view;
out vec2 st;
out float mat;
const float tau=6.2831853;
void main(){
 int i=gl_VertexID;
 vec3 p,n;
 mat=props.y;col=color;st=vec2(0);
 if(kind==0){
 // One rounded cuboid. The mesh samples the flat faces and the bevel arcs.
 int face=i/150,axis=face/2,u=(axis+1)%3,v=(axis+2)%3;
 int j=(i%150)/6,k=i%6;
 int ix=j%5+((k==1||k==2||k==4)?1:0),iy=j/5+((k==2||k==4||k==5)?1:0);
 float r=min(props.x,min(b.x,min(b.y,b.z))*.99);
 vec3 h=b-vec3(r);
 vec3 d=vec3(0);d[axis]=(face%2==0?1.:-1.)*b[axis];
 float q[6]=float[6](-1.,-.4142,0.,0.,.4142,1.);
 d[u]=(ix<3?-1.:1.)*h[u]+r*q[ix];
 d[v]=(iy<3?-1.:1.)*h[v]+r*q[iy];
 vec3 anchor=clamp(d,-h,h);n=normalize(d-anchor);p=a+anchor+n*r;
 }else if(kind==1){
 int k=i%6;float ang=tau*(float(i/6)+((k==1||k==2||k==4)?1.:0.))/8.;
 vec3 z=normalize(b-a),x=normalize(cross(z,abs(z.y)<.94?vec3(0,1,0):vec3(1,0,0))),y=cross(x,z);
 n=cos(ang)*x+sin(ang)*y;
 p=((k==2||k==4||k==5)?b:a)+n*props.x;
 }else{
 p=a;n=vec3(0,0,1);
 }
 pos=p;norm=rot*n;view=rot*(p-eye);
 float z=lens.z-view.z;
 gl_Position=vec4(view.x*lens.x/lens.y+z*lens.w,view.y*lens.x,z*1.002-.2,z);
 if(kind==2){gl_PointSize=clamp(props.x*lens.x*props.z/z,1.,1024.);}
}`
const F=`#version 300 es
precision highp float;
in vec3 col,norm,pos,view;
in float mat;
uniform highp int kind;
uniform vec4 lens;
uniform float focus;
uniform int labMaterials;
out vec4 frag;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 surfaceResponse(vec3 normal,vec3 viewDirection,vec3 lightDirection,vec3 baseColor,float metal,float roughness){
 vec3 halfway=normalize(viewDirection+lightDirection);
 float nl=max(dot(normal,lightDirection),0.);
 float nv=max(dot(normal,viewDirection),.02);
 float nh=max(dot(normal,halfway),0.);
 float vh=max(dot(viewDirection,halfway),0.);
 float a2=pow(roughness,4.);
 float d=a2/(3.141593*pow(nh*nh*(a2-1.)+1.,2.));
 float k=pow(roughness+1.,2.)*.125;
 float geometry=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);
 vec3 f0=mix(vec3(.04),baseColor,metal);
 vec3 fresnel=f0+(1.-f0)*pow(1.-vh,5.);
 vec3 diffuse=(1.-fresnel)*(1.-metal)*baseColor*.31831;
 return (diffuse+fresnel*d*geometry/max(4.*nl*nv,.001))*nl;
}
void main(){
 if(kind==2){
 float r=length(gl_PointCoord-.5)*2.;
 if(r>1.) discard;
 float m=mat<0.?pow(1.-r,3.)*.26:exp(-r*r*5.)*.68+1.-smoothstep(.08,.28,r);
 frag=vec4(col*matAbs,m);return;
 }
 vec3 N=normalize(norm),E=normalize(vec3(0,0,lens.z)-view);
 vec3 R=reflect(-E,N);
 float nd=abs(dot(E,N)),rim=pow(1.-nd,3.);
 vec3 key=normalize(vec3(-.48,.82,.6));
 float light=.52+.49*max(0.,dot(N,key))+.19*max(0.,N.x);
 float windowA=exp(-pow(abs(R.x+.42)*4.,2.))*.8+exp(-pow(abs(R.x-.63)*8.,2.))*.54;
 float strip=exp(-pow(abs(R.y-.5)*9.,2.))+.52*exp(-pow(abs(R.y+.16)*17.,2.));
 float grain=hash(gl_FragCoord.xy)-.5;
 float polished=step(.9,mat);
 vec3 rgb=col*light;
 rgb+=col*(.14*R.y+.23*windowA)*polished;
 rgb+=vec3(1.,.96,.9)*(.20*strip+.13*windowA+.28*rim)*(.24+.76*polished);
 if(mat>.9&&mat<1.5){
 rgb*=.86+.14*cos(pos.x*3.+pos.y*.7)+.10*sin(pos.x*7.+pos.z*.4);
 rgb+=.11*exp(-pow(abs(pos.x+.76)*3.,2.));
 }
 if(mat<.5)rgb*=.8+.22*smoothstep(-.6,-.04,pos.y);
 if(kind==0&&N.y>.5){
 float lx=min(abs(pos.x),abs(abs(pos.x)-2.44));
 float shadow=(1.-smoothstep(.48,.86,lx))*(1.-smoothstep(.97,1.46,abs(pos.z)));
 if(abs(pos.x)<1.37&&pos.y<.8||abs(pos.x)>1.4&&pos.y<.12)rgb*=1.-.5*shadow;
 if(abs(pos.x)<1.36&&pos.y<.14)rgb*=.8;
 }
 if(labMaterials==1){
 float metal=polished*.82;
 float roughness=mix(.62,.36+.06*sin(pos.z*105.),polished);
 vec3 baseColor=pow(clamp(col,0.,1.),vec3(2.2));
 vec3 response=surfaceResponse(N,E,key,baseColor,metal,roughness)*2.6;
 response+=surfaceResponse(N,E,normalize(vec3(.65,.32,-.6)),baseColor,metal,roughness)*1.05;
 vec3 reflected=vec3(.94,.90,.84)*(.12+.2*strip+.14*windowA);
 vec3 ambient=baseColor*(.34+.16*max(0.,N.y))+reflected*(.08+.37*metal);
 vec3 lit=pow(response+ambient,vec3(.4545));
 rgb=mix(rgb,lit,.56);
 }
 rgb+=.035*grain+.019*sin(pos.y*510.+pos.z*450.)*polished;
 if(mat<.5){
 vec2 cell=fract(vec2(pos.x+pos.z,pos.y+pos.z)*25.)-.5;
 rgb+=.062*(1.-smoothstep(.04,.2,length(cell)));
 }
 if(mat>1.5)rgb=mix(rgb,col*1.4+.06,.79);
 if(mat>2.5)rgb+=vec3(.28,.10,.01)*pow(max(0.,1.-nd),.65);
 float defocus=smoothstep(.25,3.7,abs(view.z-focus));
 rgb=mix(rgb,vec3(.87,.84,.8),defocus*.13);
 frag=vec4(rgb,1.);
}`.replace('matAbs','abs(mat)')
function shader(type,src){
 let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s
}
let prog=gl.createProgram()
gl.attachShader(prog,shader(gl.VERTEX_SHADER,V));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,F));gl.linkProgram(prog)
if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
gl.useProgram(prog)
let loc=k=>gl.getUniformLocation(prog,k)
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf)
for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12);gl.vertexAttribDivisor(i,1)}
const B=new Float32Array(12*550),TUB=new Float32Array(12*22000),P=new Float32Array(12*5000)
let nb,nt,np
function add(arr,j,a,b,color,r,m){
 arr.set(a,j);arr.set(b,j+3);arr.set(color,j+6);arr[j+9]=r;arr[j+10]=m;arr[j+11]=cv.height
}
function box(x,y,z,w,h,d,color,r=.025,mat=1){add(B,nb,[x,y,z],[w/2,h/2,d/2],color,r,mat);nb+=12}
function rod(a,b,r,color,mat=1){add(TUB,nt,a,b,color,r,mat);nt+=12}
const flame=[1,.38,.035],white=[1,.84,.51],steel=[.63,.65,.65],gold=[.85,.49,.22],ink=[.20,.21,.24],blue=[.27,.44,.5],amber=[.97,.58,.16],glass=[.47,.61,.6]
function glow(a,size,color=flame,value=1){add(P,np,a,a,color,size,value);np+=12}
const {sin,cos,PI,exp,sqrt,pow}=Math,tau=2*PI
const mix=(a,b,u)=>a+(b-a)*u,cl=x=>Math.max(0,Math.min(1,x)),s=x=>cl(x)**2*(3-2*cl(x)),ease=(a,b,x=t)=>s((x-a)/(b-a))
let matrix,distance,fov,center,offset
function camera(yaw,tilt,dist,target,shift){
 let a=cos(yaw),b=sin(yaw),u=cos(tilt),v=sin(tilt)
 matrix=[a,b*v,-b*u,0,u,v,b,-a*v,a*u]
 distance=dist;center=target;offset=shift;fov=2.48
 gl.uniformMatrix3fv(loc('rot'),false,matrix);gl.uniform3fv(loc('eye'),center)
 gl.uniform4f(loc('lens'),fov,W/H,dist,shift);gl.uniform1f(loc('focus'),1)
}
function project(x,y,z){
 let d=[x-center[0],y-center[1],z-center[2]],v=i=>d[0]*matrix[i]+d[1]*matrix[i+3]+d[2]*matrix[i+6]
 let k=fov*H*.5/(distance-v(2));return [W*(1+offset)/2+k*v(0),H/2-k*v(1)]
}

// Filaments follow a Fibonacci sphere. Their endpoints map to parallel traces on the device.
function fibres(openness,split){
 const count=730,turn=.32*t,wind=ease(3.4,6.7)*(1-ease(6.7,10))
 for(let i=0;i<count;i++){
 let y=1-2*(i+.5)/count,rad=sqrt(1-y*y),angle=i*2.399963+turn
 let strand=i%73,layer=Math.floor(i/73),x=6.86*(strand/72-.5)
 let row=layer<4?-1.44+layer*.27-split*.72:layer<6?-.54+(layer-4)*.27:layer===6?.07+split*.32:.21+(layer-7)*.32+split*1.1
 let endX=layer<6?x:x*.396
 if(layer===4||layer===5)endX=(x<0?-1:1)*(1.39+Math.abs(x)*.6)
 let prev,progress=ease(4.4+i%17*.052,9.45+i%17*.044)
 let shade=.31+.42*(i%7)/6,colour=[shade,shade*.97,shade*.91]
 for(let j=0;j<=18;j++){
 let u=j/18,l=.21+u*(2.03+.15*sin(17*i)),ang=angle+.42*(1-u)+.045*sin(8*u+i)
 let m=s(progress+sin(progress*PI)*(u-.5)*.19)
 let p=[mix(rad*l*cos(ang),endX,m)+wind*(1.45*sin(u*3+angle*.05)+2.7*(u-.5)),mix(l*y,row,m)+wind*(1.35*sin(u*3.6+t*.7)+.44*x),mix(l*rad*sin(ang),1.5-u*3,m)+wind*1.35*cos(u*3.4)]
 if(j){
 let burn=(1-ease(4.1,8.9))*(1-s((u-.12)/.55))
 let color=burn>0?[mix(colour[0],1.6,burn),mix(colour[1],.41,burn),mix(colour[2],.018,burn)]:colour
 rod(prev,p,(.008+.01*u)*openness,i%31===0?gold:color,j<=3?3:1)
 }
 if(j===18){glow(p,.067*openness,i%5===0?white:steel,.95);if(i%7===0||wind>.4&&i%3===0)glow(p,.15*openness,flame,.6)}
 if(j===5&&i%5===0)glow(p,.33*openness,flame,1.3)
 prev=p
 }
 }
 if(t<7){glow([0,0,1.25],3.5,flame,-4*(1-ease(3.8,7)));glow([0,0,0],1.6,white,1.4*(1-ease(4,7)))}
}
function device(k,split,macro,vg,vd){
 let floor=-split*.72,oxide=split*.32,gate=split*1.1,pad=split*1.9
 const slab=(x,y,z,w,h,d,col,r,m)=>box(x,y,z,w*k,h*k,d*k,col,r,m)
 // Flush n+ inserts flank a continuous p-Si body. SiO2 is the only layer between silicon and gate.
 slab(0,-1.095+floor,0,7,.95,3,ink,.045,0)
 slab(0,-.31+floor,0,2.76,.62,3,ink,.009,0)
 slab(0,-1.602+floor,0,6.94,.065,2.94,steel,.022,1)
 for(let side of [-1,1]){
 let x=side*2.44
 slab(x,-.31,0,2.12,.62,3,blue,.015,0)
 slab(x,.035,0,1.28,.07,2.42,[.35,.37,.38],.02,1)
 }
 slab(0,.064+oxide,0,2.76,.128,3,glass,.012,1)
 slab(0,.146+gate,0,2.76,.036,3,[.39,.22,.13],.009,1)
 slab(0,.455+gate,0,2.76,.582,3,[.67,.37,.19],.035,1)
 slab(0,.768+gate,0,2.73,.044,2.96,gold,.018,1)
 for(let i=-1;i<=1;i++){
 let x=i*2.44,y=i===0?.79+gate:.07,top=i===0?1.14+pad:.60+pad*.55
 for(let j=-2;j<=2;j++)for(let h=-1;h<=1;h++){
 let u=x+.374*h,z=j*.43
 slab(u,(y+top)/2,z,.236,top-y,.234,steel,.034,1)
 slab(u,top-.043,z,.268,.084,.27,gold,.012,1)
 }
 slab(x,top+.096,0,1.39,.192,2.51,steel,.038,1)
 slab(x,top+.202,0,1.32,.02,2.43,[.76,.75,.70],.009,1)
 if(k>.85)for(let j=-14;j<=14;j++)rod([x+j*.041,top+.214,-1.15],[x+j*.041,top+.214,1.15],.003,[.47,.47,.46])
 }
 if(macro>.05){
 // Schematic tetrahedral silicon surface, magnified for the interface pass.
 for(let i=-27;i<28;i++)for(let j=0;j<7;j++){
 let pos=[.05*i+.025*(j%2),-.025-j*.047+floor,1.518]
 let size=.014*macro
 rod(pos,[pos[0],pos[1],1.539],size,[.51,.55,.59],1)
 if(j>0)for(let sign of [-1,1])rod(pos,[pos[0]+.025*sign,pos[1]+.047,1.518],size*.27,steel)
 }
 for(let i=-60;i<=60;i++){
 let a=[i*.022,.038+oxide+.012*sin(i*5),1.515],b=[i*.022+.012,.089+oxide+.014*cos(i*3),1.515]
 rod(a,b,.003*macro,steel);rod(b,[(i+1)*.022,.038+oxide+.012*sin((i+1)*5),1.515],.003*macro,steel)
 glow(a,.024*macro,white,.52);glow(b,.019*macro,glass,.64)
 }
 }
 if(t<25)return
 let inv=cl((vg-.45)/.68),field=vg/1.15,drift=ease(40,44)*vd/.46
 for(let i=-11;i<=11;i++){
 let x=i*.112
 if(field>.01){
 let tip=[x,.014,1.526]
 rod([x,.121,1.526],tip,.0055*field,[.62,.245,.03],2)
 for(let side of [-1,1])rod(tip,[x+side*.012,.039,1.526],.004*field,[.62,.245,.03],2)
 }
 }
 if(inv>.002){
 for(let i=0;i<6;i++){
 let y=-.013-i*.009
 rod([-1.395,y,1.509],[1.395,y*(1-vd/1.15),1.509],.0022*inv,[.53,.16,.015],2)
 }
 }
 for(let i=0;i<78;i++){
 let seed=(i*.6180339)%1,edge=((seed+(t>48?chargeTravel(51):0))%1)<.5?-1:1
 
 let u=(seed+chargeTravel(t))%1,x=(u-.5)*4.88
 let destY=-.021-(i%7)*.014*(1-vd*cl((x+1.38)/2.76))
 let startX=edge*(1.43+(i%37)/37*1.82),startY=-.12-.43*seed
 let alpha=s((vg-.45)/.29)
 let pull=s((vg-.08)/.37)
 let approachX=edge*(1.41+Math.abs(startX-edge*1.41)*.77)
 let position=[mix(mix(startX,approachX,pull),x,alpha),mix(mix(startY,-.09-.12*seed,pull),destY,alpha),1.538+.004*(i%5)]
 glow(position,.035+.017*alpha,[1,.61,.18],(.82+.26*alpha)*ease(25,27))
 if(i%4===0)glow(position,.147,flame,-.58*alpha)
 }
 // Minority electrons move to the surface with increasing field, remaining in silicon.
 for(let i=0;i<56;i++){
 let x=(i/55-.5)*2.67,y=mix(-.66-.62*((i*17)%31)/31,-.057,s((vg-.08)/.72))
 glow([x,y,1.537],.026,amber,(.12+.24*field)*ease(25,27))
 }
}
function chargeTravel(v){
 let a=cl((v-40)/4),b=cl((v-48)/3)
 return .33*(4*(a**3-.5*a**4)+Math.max(0,Math.min(4,v-44))+3*(b-b**3+.5*b**4))
}
function call(kind,arr,size,n){
 gl.uniform1i(loc('kind'),kind)
 gl.bufferData(gl.ARRAY_BUFFER,arr.subarray(0,size),gl.DYNAMIC_DRAW)
 gl.drawArraysInstanced(kind===2?gl.POINTS:gl.TRIANGLES,0,n,size/12)
}
function caption(str,x,y,a,small=false){
 c.save();c.globalAlpha=cl(a);c.textAlign='center';c.font='500 '+(small?13:16)+'px Arial';c.fillStyle='#292622';c.fillText(str,x,y);c.restore()
}
function label(str,p,a,dx=0,dy=-60){
 if(a<=0)return
 let [x,y]=p,X=x+dx,Y=y+dy;c.save();c.globalAlpha=a;c.strokeStyle='#3f352caa';c.lineWidth=1
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();c.beginPath();c.arc(x,y,3.2,0,tau);c.fillStyle='#f97921';c.fill();c.restore()
 caption(str,X,Y+(dy>0?19:-9),a)
}
function arrow(x1,x2,y,text,color,amount){
 c.save();c.globalAlpha=cl(amount);c.strokeStyle=c.fillStyle=color;c.lineWidth=1.6
 c.beginPath();c.moveTo(x1,y);c.lineTo(x2,y);c.lineTo(x2-Math.sign(x2-x1)*8,y-4);c.moveTo(x2,y);c.lineTo(x2-Math.sign(x2-x1)*8,y+4);c.stroke()
 c.font='600 13px Arial';c.textAlign='center';c.fillText(text,(x1+x2)/2,y-9);c.restore()
}

// Resolve a multisampled colour and depth buffer before the macro lens pass.
const post=gl.createProgram()
gl.attachShader(post,shader(gl.VERTEX_SHADER,`#version 300 es
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`))
gl.attachShader(post,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
uniform sampler2D scene,depth;
uniform vec4 optical;
uniform vec2 pixel;
out vec4 outColor;
float z(vec2 p){return .1/(1.001-texture(depth,p).r);}
void main(){
 float center=z(uv);
 float blur=optical.y*smoothstep(.18,2.3,abs(center-optical.x));
 vec3 color=texture(scene,uv).rgb;
 float total=1.,shade=0.;
 vec2 dir=vec2(1,0);
 float occl=0.;
 if(center<80.||optical.y>2.){
 for(int j=0;j<12;j++){
 float radius=sqrt((float(j)+.5)/12.);
 dir=mat2(-.737,.675,-.675,-.737)*dir;
 vec2 p=uv+pixel*dir*radius*(blur+.48);
 float dz=z(p);
 float w=dz>center+1.?0.45:1.;
 color+=texture(scene,p).rgb*w;
 total+=w;
 float h=center-z(uv+pixel*dir*radius*16.);
 occl+=smoothstep(.04,.34,h)*(1.-smoothstep(.6,2.3,h));
 }
 }
 color/=total;
 color*=1.-.032*occl;
 if(center>80.){
 vec2 ground=(uv-vec2(.51,.16))*vec2(3.85,18.);
 color*=1.-.18*exp(-dot(ground,ground))*optical.z;
 }
 float r=dot(uv-.5,uv-.5);
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 color+=.013*noise-.115*r;
 outColor=vec4(color,1.);
}`))
gl.linkProgram(post)
if(!gl.getProgramParameter(post,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(post))
let ms=gl.createFramebuffer(),resolve=gl.createFramebuffer()
const colorBuffer=gl.createRenderbuffer(),depthBuffer=gl.createRenderbuffer()
const textures=[gl.createTexture(),gl.createTexture()]
window.addEventListener('pagehide',event=>{
 if(event.persisted||gl.isContextLost())return
 gl.deleteBuffer(buf)
 gl.deleteProgram(prog);gl.deleteProgram(post)
 gl.deleteFramebuffer(ms);gl.deleteFramebuffer(resolve)
 gl.deleteRenderbuffer(colorBuffer);gl.deleteRenderbuffer(depthBuffer)
 textures.forEach(texture=>gl.deleteTexture(texture))
})
function lensSize(){
 const samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES))
 for(let i=0;i<2;i++){
 let target=i?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,format=i?gl.DEPTH_COMPONENT24:gl.RGBA8
 gl.bindFramebuffer(gl.FRAMEBUFFER,ms)
 let rb=i?depthBuffer:colorBuffer;gl.bindRenderbuffer(gl.RENDERBUFFER,rb)
 gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,cv.width,cv.height)
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,target,gl.RENDERBUFFER,rb)
 gl.bindFramebuffer(gl.FRAMEBUFFER,resolve);gl.activeTexture(gl.TEXTURE0+i)
 gl.bindTexture(gl.TEXTURE_2D,textures[i])
 gl.texImage2D(gl.TEXTURE_2D,0,format,cv.width,cv.height,0,i?gl.DEPTH_COMPONENT:gl.RGBA,i?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null)
 for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,i?gl.NEAREST:gl.LINEAR)
 for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,target,gl.TEXTURE_2D,textures[i],0)
 }
}
function finish(){
 const w=cv.width,h=cv.height
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,resolve)
 gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
 gl.useProgram(post)
 gl.uniform1i(gl.getUniformLocation(post,'scene'),0);gl.uniform1i(gl.getUniformLocation(post,'depth'),1)
 gl.uniform2f(gl.getUniformLocation(post,'pixel'),1/w,1/h)
 let blur=1.4+4.4*(1-ease(7,11))+4.1*ease(14,17)*(1-ease(19,22))
 gl.uniform4f(gl.getUniformLocation(post,'optical'),distance-(t<9?1.35:1.38-center[2]),blur,ease(9,11)*(1-ease(14,16)+ease(21,24))*(1-ease(33,38)),0)
 gl.drawArrays(gl.TRIANGLES,0,3);gl.useProgram(prog)
}
function draw(){
 if(film.hidden||gl.isContextLost())return
 gl.useProgram(prog);gl.uniform1i(loc('labMaterials'),0)
 W=film.clientWidth;H=film.clientHeight;chapter=t>=27?1:0
 let r=Math.min(devicePixelRatio,1920/W,1200/H)*quality
 if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){
 cv.width=Math.round(W*r);cv.height=Math.round(H*r)
 note.width=W;note.height=H;gl.viewport(0,0,cv.width,cv.height);lensSize()
 }
 c.clearRect(0,0,W,H)
 gl.bindFramebuffer(gl.FRAMEBUFFER,ms);gl.clearColor(.916,.899,.873,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND)
 nb=nt=np=0
 let approach=ease(.3,5.6),weave=ease(5.6,11.6),zoom=ease(13.4,17.4)*(1-ease(19.3,23.7)),join=ease(19.7,24.5),face=ease(25,32),close=ease(33,40)*(1-ease(46,49)),end=ease(51,56)
 let split=.96*(1-join)*(1-.97*zoom),k=ease(8.3,11.3)
 let dist=9.6-5.65*approach+6.75*weave-9.58*zoom+.96*weave*(1-zoom)*(1-join)-1.25*join-.72*face-2.58*close-2.74*end
 let a=.26+.14*sin(t*.58)
 a=mix(a,.11,zoom);a=mix(a,.02,face);a+=.19*end
 let pitch=mix(.29,.49,weave)-.42*zoom-.16*join-.26*face+.06*end
 let focusX=zoom*mix(-.79,.63,ease(16.5,20.3))
 let target=[focusX,.12+.18*weave-.3*join-.26*zoom,1.49*zoom+.8*close+.94*end]
 let shift=(W/H>1.2?.24:0)*(1-ease(2.6,5.2))
 camera(a,pitch,dist*Math.max(1,1.64*H/W),target,shift)
 let vg=1.15*ease(31,39)*(1-ease(48,53.5)),vd=.46*ease(40,44)*(1-ease(51.2,54.7))
 if(t<10.55)fibres(1-ease(9.25,10.56),split)
 if(k>.001)device(k,split,zoom,vg,vd)
 if(nb)call(0,B,nb,900)
 if(nt)call(1,TUB,nt,48)
 gl.enable(gl.BLEND);gl.depthMask(false);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 if(np)call(2,P,np,1)
 gl.depthMask(true)
 finish();let outline=ease(23.4,25)*(1-ease(29.5,31.4))
 for(let i=-1;i<=1;i++)label(['Source','Gate','Drain'][i+1],project(i*2.44,i?.82:1.36,0),outline,i*36,-H*.077)
 let reveal=ease(11.1,12)*(1-ease(13.65,14.45))
 label('p-type silicon',project(-2.6,-1.04-split*.72,1.51),reveal,-W*.165,-65)
 label('n⁺ drain',project(2.8,-.28,1.51),reveal,W*.145,-32)
 label('SiO₂',project(-1.25,.05+.32*split,1.51),reveal,-W*.23,-92)
 label('n⁺ source',project(-2.68,-.31,1.51),reveal,-W*.115,-43)
 let current=ease(40,42)*(1-ease(49,51.15))
 if(current>0){
 arrow(W*.39,W*.61,H*.68,'Electrons','#ffbf75',current)
 arrow(W*.61,W*.39,H*.753,'Conventional current','#e2f4ff',current)
 }
 let title=t<5?'':t<9?'Unfolding':t<14.7?'The layer stack':t<21?'Silicon / SiO₂':t<27?'The assembled device':t<31?'Off':vg<=.45&&t<40?'Gate field':t<40?'Inversion':t<48?'Conduction':vg>.45?'Channel depletion':'Off'
 $('intro').style.opacity=1-ease(2.5,4.4)
 $('cap').style.opacity=ease(8,9);film.classList.toggle('tight',t>14&&t<22||t>=32)
 $('folio').textContent=chapter?'02   /   Switching':'01   /   Anatomy'
 $('shot').textContent=title
 $('readout').innerHTML=chapter?'VGS &nbsp;'+vg.toFixed(2)+' V<br>VDS &nbsp;'+vd.toFixed(2)+' V':''
 $('anatomy').classList.toggle('selected',!chapter);$('switching').classList.toggle('selected',!!chapter)
 $('ftime').textContent='00:'+String(Math.floor(t)).padStart(2,'0')+' / 00:56'
 $('seek').value=t;$('seek').style.setProperty('--p',100*t/56+'%')
 $('runfilm').innerHTML=play?'Ⅱ':'▶'
}
function go(x,auto){
 t=Math.max(0,Math.min(56,x));play=auto;if(!auto)quality=1;stamp=performance.now();draw()
}
$('anatomy').onclick=()=>go(0,true);$('switching').onclick=()=>go(27,true)
$('seek').oninput=e=>go(+e.target.value,false)
$('replay').onclick=()=>go(chapter?27:0,true)
$('runfilm').onclick=cv.onclick=()=>go(t>=56?0:t,!play)
film.onwheel=e=>{if(!e.ctrlKey){e.preventDefault();go(t+Math.sign(e.deltaY)*Math.min(1.2,Math.abs(e.deltaY)*.01),false)}}
window.addEventListener('keydown',e=>{
 if(film.hidden||e.target.tagName==='BUTTON'||e.target.tagName==='INPUT')return
 if(e.code==='Space'){e.preventDefault();$('runfilm').click()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')go(t+(e.key==='ArrowRight'?1:-1),false)
})
window.addEventListener('resize',draw)
function tick(now){
 if(!film.hidden&&play&&!document.hidden){
 t=Math.min(56,t+Math.max(0,Math.min(.12,(now-stamp)/1000)));if(t>=56)play=false
 if(now-stamp>46){slow++}else{slow=Math.max(0,slow-1)}
 if(slow>12&&quality>.68){quality*=.81;slow=0}
 if(now-lastDraw>=1000/50||!play){draw();lastDraw=now}
 }
 stamp=now;requestAnimationFrame(tick)
}

// The interactive view reuses the film renderer. Cache the solids so carrier animation needs only a 2D overlay.
window.live3D=function(){
 if(gl.isContextLost()||deviceMode==='xray'||deviceMode==='microscope')return false
 W=$('chip').clientWidth;H=$('chip').clientHeight
 if(!W||!H)return false
 gl.useProgram(prog);gl.uniform1i(loc('labMaterials'),1)
 let r=drag?.moved ? .78 : Math.min(devicePixelRatio,1.65,1800/W)
 let w=Math.round(W*r),h=Math.round(H*r)
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h);lensSize()}
 nb=nt=np=0
 let a=.84+.0083*L,mid=(3.5+a)/2,ox=.086+.061*T,ex=spreadAmount*.79
 let gy=ox+ex*1.2,oy=ex*.47,by=-ex*.57,top=gy+.85+ex*.24
 const liveSteel=[.64,.64,.67],si=[.32,.094,.16],contact=[.15,.37,.46],cu=[.71,.52,.29]
 let key=[0,-.15+ex*.41,0],tilt=pitch,angle=-yaw
 let bb=[]
 for(let X of [-3.5,3.5])for(let Z of [-1.5,1.5])for(let Y of [by-1.65,0])bb.push([X,Y,Z])
 for(let j of [-1,0,1])for(let X of [-.73,.73])for(let Z of [-1.21,1.21])bb.push([j*mid+X,(j?.795:top+.21),Z])
 let d=7,span
 for(let n=0;n<5;n++){
 camera(angle,tilt,d,key,0)
 let pts=bb.map(v=>project(...v)),xx=pts.map(k=>k[0]),yy=pts.map(k=>k[1])
 let left=Math.min(...xx),right=Math.max(...xx),up=Math.min(...yy),down=Math.max(...yy)
 span=Math.max((right-left)/(W*.86),(down-up)/(H-(labels?108:36)))
 d=Math.max(5,d*(1+.74*(span-1)))
 key[1]+=(H/2-(up+down)/2)*d/(H*1.24)
 }
 camera(angle,tilt,d/zoom,[key[0]-panX*d/(H*1.24*zoom),key[1]+panY*d/(H*1.24*zoom),0],0)
 gl.bindFramebuffer(gl.FRAMEBUFFER,ms);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
 box(0,by-1.11,0,7,.98,3,si,.025,0)
 box(0,by-.31,0,2*a,.62,3,si,.005,0)
 box(0,by-1.64,0,6.98,.08,2.98,[.21,.26,.36],.016)
 box(0,oy+ox/2,0,2*a,ox,3,[.85,.69,.36],.008)
 box(0,gy+.028,0,2*a,.056,3,[.28,.18,.125],.009)
 box(0,gy+.329,0,2*a,.546,3,cu,.025)
 box(0,gy+.626,0,2*a-.025,.048,2.97,[.91,.75,.46],.012)
 for(let side of [-1,0,1]){
 let x=side*mid,base=side?.053:gy+.65,cap=side?.54:top
 if(side){
 box(x,-.31,0,3.5-a,.62,3,contact,.012,0)
 box(x,.027,0,1.3,.054,2.48,liveSteel,.01)
 }
 for(let j=-2;j<=2;j++)for(let k=-1;k<=1;k++){
 let X=x+.39*k,z=.458*j
 box(X,(base+cap)/2,z,.232,cap-base,.26,liveSteel,.024)
 box(X,base+.025,z,.28,.05,.294,[.38,.46,.55],.01)
 box(X,cap-.027,z,.254,.054,.27,cu,.005)
 }
 box(x,cap+.091,0,1.4,.182,2.56,liveSteel,.026)
 box(x,cap+.197,0,1.365,.03,2.53,[.81,.83,.85],.007)
 for(let j=-12;j<=12;j++)rod([x+.047*j,cap+.212,-1.19],[x+.047*j,cap+.212,1.19],.0026,[.5,.5,.5])
 }
 call(0,B,nb,900);call(1,TUB,nt,48)
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,resolve)
 gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST)
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,resolve);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null)
 gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST)
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 scene.width=w;scene.height=h
 const ctx=scene.getContext('2d');ctx.drawImage(cv,0,0)
 ctx.scale(r,r)
 const p=(x,y,z=1.51)=>project(x,y,z)
 hits=[]
 function path(pts,id,col){
 let shape=new Path2D();pts.forEach(v=>shape.lineTo(...v));shape.closePath()
 if(id>=0)hits.push([shape,id])
 if(col){ctx.fillStyle=col;ctx.fill(shape)}
 }
 function zone(id,x,X,y,Y,z=1.5){
 path([p(x,y,z),p(X,y,z),p(X,Y,z),p(x,Y,z)],id)
 path([p(x,Y,z),p(X,Y,z),p(X,Y,-z),p(x,Y,-z)],id)
 let edge=angle<0?X:x
 path([p(edge,y,z),p(edge,Y,z),p(edge,Y,-z),p(edge,y,-z)],id)
 }
 function stroke(pts,col,width=1){
 ctx.lineWidth=width;ctx.strokeStyle=col;ctx.beginPath();pts.forEach(v=>ctx.lineTo(...v));ctx.stroke()
 }
 function textAt(str,pos,col='#fff',size=14){
 ctx.font='600 '+size+'px Segoe UI';ctx.fillStyle=col;ctx.textAlign='center';ctx.fillText(str,...pos)
 }
 function tag(str,x,y,color,id,anchor){
 ctx.font='600 13px Segoe UI'
 let half=ctx.measureText(str).width/2+13
 x=Math.max(half+5,Math.min(W-half-5,x))
 if(anchor){
 let [X,Y]=anchor
 stroke([[X,Y],[X,y+(Y>y?23:-23)],[x,y]],color+'b8')
 ctx.beginPath();ctx.arc(X,Y,3,0,7);ctx.fillStyle=color;ctx.fill()
 }
 let rect=new Path2D();rect.roundRect(x-half,y-14,half*2,28,5)
 ctx.fillStyle='#171118f5';ctx.fill(rect);ctx.strokeStyle=color+'77';ctx.stroke(rect)
 hits.push([rect,id]);textAt(str,[x,y+4],color,13)
 }
 for(let j of [-1,1]){
 let x=j*mid,id=j<0?4:1
 zone(id,Math.min(j*3.5,j*a),Math.max(j*3.5,j*a),-.62,0)
 zone(id,x-.7,x+.7,0,.752,1.28)
 if(labels&&W>640)textAt(j===1?'n⁺  DRAIN':'n⁺  SOURCE',p(x,-.45),'#e2f3ff',13)
 }
 zone(3,-a,a,oy,oy+ox)
 zone(0,-a,a,gy,gy+.65)
 zone(0,-.7,.7,gy+.65,top+.212,1.28)
 let charge=G>vt,depth=charge?.07+.13*(G-vt):0,edge=charge?.016+(depth-.016)*Math.sqrt(Math.max(0,1-D/(G-vt))):0
 if(charge){
 let A=p(-a,by),B=p(a,by)
 ctx.shadowBlur=14;ctx.shadowColor=cyan
 path([A,B,p(a,by-edge),p(-a,by-depth)],5,'#14ccd7aa')
 stroke([A,B],cyan,1.7);ctx.shadowBlur=0
 }
 if(labels){
 textAt('GATE',p(0,gy+.239),'#321b13',14)
 textAt('p-type silicon',p(0,by-1.28),'#d7dafa',15)
 let m=p(0,by-.74)
 for(let j of [-1,1]){
 let A=p(j*a,by-.74)
 stroke([p(j*a,by-.66),p(j*a,by-.82),A,m],'#b6c6e2')
 }
 tag('L  '+L+' nm',m[0],m[1],'#d2dcff',2)
 if(W>450)tag('Source   0 V',W*.18,26,'#c3d4e9',4,p(-mid,.76,0))
 tag('Gate   '+G.toFixed(2)+' V',W*.5,20,'#ffbd8c',0,p(0,top+.22,0))
 if(W>450)tag('Drain   '+D.toFixed(2)+' V',W*.82,26,cyan,1,p(mid,.76,0))
 tag('Gate oxide   '+T.toFixed(2)+' nm',W*.24,H-24,'#ffcb6d',3,p(-a*.8,oy+ox*.5))
 tag(charge?'Inversion channel':'No channel',W*.76,H-24,charge?cyan:'#d5cdfa',5,p(.8*a,by-.04))
 }
 
 geo={live:true,dots:ctx=>{
 ctx.shadowBlur=7;ctx.shadowColor=cyan;ctx.fillStyle='#e0ffff'
 function point(x,y){let q=p(x,y);ctx.beginPath();ctx.arc(...q,2.25,0,7);ctx.fill()}
 for(let i=0;i<19;i++){
 let u=(i*.618+phase)%1
 point(-3.44+u*(3.39-a),-.045-(i%4)*.045)
 point(a+.05+u*(3.39-a),-.045-(i%4)*.045)
 }
 if(charge)for(let i=0;i<13+23*(G-vt);i++){
 let u=(i*.618+phase)%1
 point(-a+2*a*u,by-.014-(depth*(1-u)+edge*u)*(.12+.19*(i%4)))
 }
 ctx.shadowBlur=0
 }}
 dirty=false
 return true
}
ready=true
cv.addEventListener('webglcontextlost',event=>{event.preventDefault();play=false;ready=false;$('filmFallback').hidden=false;window.live3D=null;update()})
cv.addEventListener('webglcontextrestored',()=>{$('filmFallback').textContent='Reload to restore the WebGL film renderer.'})
update()

draw();requestAnimationFrame(tick)
})()
