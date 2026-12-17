'use strict'
const $=id=>document.getElementById(id), ranges=NanocoreModel.ranges
const controls=ranges.map(([name,u,min,max,step,v],i)=>{
 let box=document.createElement('div')
 box.innerHTML='<label for="p'+i+'">'+name+'<output id="v'+i+'"></output></label><input type="range" id="p'+i+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"><div class="limits"><span>'+min+' '+u+'</span><span>'+(i===0?'Vₜₕ = 0.45 V':'')+'</span><span>'+max+' '+u+'</span></div>'
 $('settings').append(box)
 let el=$('p'+i);el.oninput=update;return el
})
const geometries=NanocoreModel.presets
for(let [l,t] of geometries){
 let b=document.createElement('button');b.textContent=l+' nm';b.title=t+' nm oxide'
 b.onclick=()=>{controls[2].value=l;controls[3].value=t;update()};$('presets').append(b)
}
let G,D,L,T,P,paused=false,phase=0,hover=[null,null]
const vt=NanocoreModel.threshold,cyan='#70DED7',purple='#BEA6ED',gold='#D4B478'
// W = 100 nm, mobility = 0.02 m²/Vs. Return microamps.
function current(g,d,len=L,thick=T){return NanocoreModel.current(g,d,len,thick)}
// Mean sqrt(barrier) for a linear drop across SiO2, source end, m* = 0.5 me
const tunnel=NanocoreModel.tunnel
function update(){
 ;[G,D,L,T]=controls.map(e=>+e.value)
 controls.forEach((e,i)=>{
 e.style.setProperty('--p',100*(e.value-e.min)/(e.max-e.min)+'%')
 $('v'+i).textContent=(+e.value).toFixed(i===2?0:2)+' '+ranges[i][1]
 })
 Array.from($('presets').children).forEach((b,i)=>b.classList.toggle('active',L===geometries[i][0]&&T===geometries[i][1]))
 let on=G>vt,I=current(G,D);P=tunnel(G,T)
 $('state').textContent=on?'ON':'OFF';$('state').classList.toggle('off',!on)
 $('amps').textContent=I>=1000?(I/1000).toFixed(3)+' mA':I.toFixed(I&&I<1?4:2)+' µA'
 $('prob').textContent=P.toExponential(2)
 $('region').textContent=!on?'Cutoff':D>=G-vt-1e-10?'Saturation':'Linear'
 $('hint').textContent=!on?'Raise gate voltage above 0.45 V to form a channel.':!D?'Apply drain voltage to move electrons.':T<1.5?'Thin oxide raises leakage risk. Tunnelling is '+(P/tunnel(G,3)).toExponential(1)+'× as likely as at 3 nm.':'Lower the gate below 0.45 V to switch off. Thinner oxide increases leakage risk.'
 $('transfer').textContent='Vᴅꜱ = '+D.toFixed(2)+' V';$('output').textContent='Vɢꜱ = '+G.toFixed(2)+' V'
 layout();sync();render();if(mode===3){graph(0);graph(1)}
 window.refreshObsidian?.()
}
function fit(el){
 let w=el.clientWidth,h=el.clientHeight,r=Math.min(devicePixelRatio,2)
 if(el.width!==Math.round(w*r)||el.height!==Math.round(h*r)){el.width=Math.round(w*r);el.height=Math.round(h*r)}
 let c=el.getContext('2d');c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);return [c,w,h]
}
const paths=[
'M12 2 22 7 22 17 12 22 2 17 2 7Z M2 7 12 12 22 7 M12 12V22',
'M2 6Q7 1 12 6T22 6M2 12Q7 7 12 12T22 12M2 18Q7 13 12 18T22 18',
'M3 12H9M9 5V19M13 5V19M13 7H19V2M13 17H19V22',
'M3 3V21H22M6 16C12 16 11 6 21 6',
'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
'M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16M8 12H16M12 8V16',
'M2 6H22V18H2ZM9 6V18M15 6V18',
'M2 7 12 2 22 7 12 12ZM2 12 12 17 22 12M2 17 12 22 22 17',
'M3 3H13L22 12 12 22 3 13ZM8 8H9',
'M2 12H22M15 5 22 12 15 19M3 6H8M3 18H8']
const icon=i=>'<svg viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>'
$('full').innerHTML=icon(4);$('home').innerHTML=icon(5)
let mode=0,yaw=.32,pitch=.36,zoom=1,panX=0,panY=0,spreadAmount=0,selected=-1,deviceMode="cinematic",flat=false,spread=false,labels=true,flow=true,drag=null,hot=-1,dirty=true,hits=[],scene=document.createElement('canvas'),project,geo
const tabs=['3D device','Field map','Schematic','I–V curves','Values'];paths.push('M4 3H20V21H4ZM4 9H20M12 9V21M4 15H20')
function buttons(id,names,icons,action){
 names.forEach((n,i)=>{let b=document.createElement('button');b.innerHTML=icon(icons[i])+n;b.onclick=()=>{action(i);clearTip();update()};$(id).append(b)})
}
buttons('nav',tabs,[0,1,2,3,10],i=>{if(i!==mode&&i<2){flat=i===1;spread=false}mode=i})
$('nav').append($('nav').children[3]);$('nav').insertBefore($('nav').children[1],$('nav').lastElementChild);
buttons('tools',['3D view','Section','Explode','Labels','Electrons'],[0,6,7,8,9],i=>{
 if(i<2){flat=!!i;spread=false}
 if(i===2)spread=!spread
 if(i===3)labels=!labels
 if(i===4)flow=!flow
})
function home(){yaw=.32;pitch=.36;zoom=1;panX=panY=0;flat=spread=false;labels=flow=true;clearTip();update()}
$('home').onclick=home
function layout(){
 dirty=true
 ;[...$('nav').children].forEach((b,i)=>b.classList.toggle('active',mode===[0,2,4,1,3][i]))
 ;[...$('tools').children].forEach((b,i)=>b.classList.toggle('active',[!flat,flat,spread,labels,flow][i]))
 $('title').textContent=['NMOS cross-section','Electric field','Equivalent circuit','I–V characteristics','Operating point'][mode]
 $('tools').hidden=$('chip').hidden=$('home').hidden=mode>1
 $('pause').hidden=mode>1
 $('circuit').toggleAttribute('hidden',mode!==2)
 document.querySelector('aside').hidden=mode!==3
 $('meter').style.setProperty('--fill',100*current(G,D)/current(1.5,1.5)+'%')
 let on=G>vt
 $('topic').textContent=[spread?'Layer stack':T<1.5?'Oxide tunnelling':!on?'Cutoff':!D?'No drain bias':D>=G-vt-1e-10?'Pinch-off':'Inversion channel','Oxide field','Parasitic capacitance','Reading the curves'][mode]
 $('lesson').textContent=[spread?'The gate and oxide are lifted for inspection. The oxide insulates the gate from silicon while its electric field controls the channel.':T<1.5?'At '+T.toFixed(2)+' nm the WKB transmission probability is '+(P/tunnel(G,3)).toExponential(1)+' times its value at 3 nm. Thinner oxide makes electron leakage more likely.':!on?'At or below 0.45 V the model has no inversion channel. Raise gate voltage to connect source and drain.':!D?'The gate has formed a channel. Increase drain voltage to drive electrons from source to drain.':D>=G-vt-1e-10?'Near the drain the channel narrows to a pinch-off point. More drain voltage now has little effect on current in this model.':'Above 0.45 V the gate attracts electrons into a conducting channel. Lower gate voltage to switch off, or try the 14 nm preset to explore leakage.',
 'Estimated source-end field is '+(10*Math.max(0,G-vt)/T).toFixed(2)+' MV/cm using gate overdrive divided by oxide thickness. Thinning the oxide increases tunnelling even at the same bias.',
 'The gate must charge Cgs and Cgd as it switches. Cgd couples drain voltage changes back to the gate. The DC model ignores these charging transients.',
 'Drag the upper curve to adjust gate voltage or the lower curve to set drain voltage. The dots mark the same operating point.'][mode]
 $('hint').textContent=mode<2?'Drag to rotate   /   Hover a part and scroll to adjust   /   Click to focus its slider':mode===2?'Hover G or D and scroll to change bias':'Drag across either plot to set voltage'
 if(mode===2&&detail)circuit()
}
function fieldColor(field){
 const palette=[[30,25,81],[61,76,141],[35,131,153],[92,179,133],[239,217,106]]
 const index=Math.max(0,Math.min(4,field/15*4))
 const low=Math.min(3,Math.floor(index)),weight=index-low
 const rgb=palette[low].map((channel,i)=>Math.round(channel+(palette[low+1][i]-channel)*weight))
 return 'rgb('+rgb.join(',')+')'
}
function build(){
 if(window.live3D&&mode===0&&!flat&&window.live3D())return
 const w=$('chip').clientWidth,h=$('chip').clientHeight,r=Math.min(devicePixelRatio,2)
 scene.width=w*r;scene.height=h*r
 const c=scene.getContext('2d');c.scale(r,r)
 let A=flat?0:yaw,B=flat?0:pitch,ca=Math.cos(A),sa=Math.sin(A),cb=Math.cos(B),sb=Math.sin(B)
 let d=flat?0:214,a=80+L*.815,t=(mode===1?74:14)+T*4,lift=spreadAmount*88,q=-t-spreadAmount*36,g=-t-65-lift,base=g+65,on=G>vt
 const radius=330*Math.abs(ca)+d/2*Math.abs(sa),dy=(330*Math.abs(sa)+d/2*Math.abs(ca))*Math.abs(sb)
 let top=(g-12)*cb-dy,bottom=148*cb+dy
 let scale=Math.min((w-112)/(2*radius),(h-89)/(bottom-top))
 let S=Math.max(.12,scale)*zoom,cx=w/2+panX,cy=h/2-(top+bottom)*S/2+6+panY
 const p=project=(x,y,z=0)=>[cx+(x*ca+(z-d/2)*sa)*S,cy+(y*cb+(x*sa-(z-d/2)*ca)*sb)*S]
 hits=[];geo={a,t,q,g,base,S,d}
 function line(points,col,width=1,fill=null,id=-1){
 let path=new Path2D();points.forEach(([x,y])=>path.lineTo(x,y))
 if(fill){path.closePath();c.save();if(deviceMode==='xray'&&id!==5)c.globalAlpha=id===0?.42:.66;c.fillStyle=fill;c.fill(path);c.restore();hits.push([path,id])}
 if(col){c.strokeStyle=col;c.lineWidth=width;c.stroke(path)}
 return path
 }
 function paint(start,end,colors){
 let v=c.createLinearGradient(...start,...end);colors.forEach((s,i)=>v.addColorStop(i/(colors.length-1),s));return v
 }
 function txt(str,x,y,col,size=13,align='center',font='Segoe UI',weight=600){
 c.fillStyle=col;c.font=weight+' '+size+'px '+font;c.textAlign=align;c.fillText(str,x,y)
 }
 // Each material has a polished cap, milled front and shaded right face.
 const bulk=['#754055','#481525','#301520','#6d3047','#301520','#9c5c71'],
 well=['#527d93','#28516a','#1c354a','#6897a8','#1b384a','#9fbdc6'],
 steel=['#f0f8ff','#97abc2','#526880','#f7fcff','#4d627c','#c5def7'],
 copper=['#e8d8b9','#b79a62','#6e5436','#d4b478','#5d482d','#e8d8b9'],
 oxide=['#fff3a2','#ffbd43','#cc7618','#fff2ac','#a76615','#ffe19a'],
 dark=['#526176','#28354b','#162338','#71859d','#152239','#667488']
 function box(x,X,y,Y,z,Z,m,id=-1,metal=false){
 const [hi,mid,lo,cap,side,rim]=m,f=p(x,y,z),b=p(X,y,z),e=p(X,y,Z),u=p(x,Y,z)
 if(!flat){
 if(!(m===well&&x<0))line([b,e,p(X,Y,Z),p(X,Y,z)],rim+'99',.8,paint(b,e,[lo,side,lo]),id)
 line([f,b,e,p(x,y,Z)],rim,1,paint(f,e,metal?[mid,cap,hi,mid,cap,mid]:[mid,cap,mid]),id)
 }
 const face=line([f,b,p(X,Y,z),u],rim+'aa',1,paint(f,metal?b:u,metal?[mid,hi,mid,lo,mid,hi,mid]:[hi,mid,lo]),id)
 c.save();c.clip(face)
 if(metal){
 for(let i=x;i<X;i+=2)line([p(i,y,z),p(i,Y,z)],'rgba(255,255,255,'+(.06+.05*Math.sin(i*38))+')',.75)
 }else if(m===bulk||m===well){
 for(let j=y+8;j<Y;j+=9)for(let i=x+6;i<X;i+=10){
 let [xx,yy]=p(i,j,z);c.fillStyle=m===well?'#bcecff44':'#b4adff40';c.fillRect(xx,yy,1.35,1.35)
 }
 }
 c.restore()
 line([f,b],rim,1.45)
 }
 // Ground grid and contact shadow
 if(!flat){
 for(let i=-750;i<=750;i+=46){
 line([p(i,171,-360),p(i,171,590)],'#7095bc19')
 line([p(-760,171,i),p(760,171,i)],'#7095bc19')
 }
 c.save();c.filter='blur(15px)';c.fillStyle='#000a';c.beginPath();[p(-330,165),p(330,165),p(330,165,d),p(-330,165,d)].forEach(v=>c.lineTo(...v));c.fill();c.restore()
 }
 box(-330,330,136,148,0,d,dark)
 box(-330,330,0,136,0,d,bulk)
 for(let side of [-1,1]){
 let x=side<0?-330:a,X=side<0?-a:330,id=side<0?4:1
 box(x,X,0,60,0,d,well,id)
 let m=side*249
 box(m-61,m+61,-7,0,d*.08,d*.92,dark,id)
 for(let z of flat?[0]:[.74,.46,.18]){
 for(let k of [-34,0,34])box(m+k-10,m+k+10,-34,-7,d*z,d*z+d*.1,steel,id,true)
 }
 box(m-67,m+67,-52,-34,d*.06,d*.94,steel,id,true)
 box(m-67,m+67,-55,-52,d*.06,d*.94,steel,id)
 if(!flat)for(let k=-56;k<=56;k+=7)line([p(m+k,-55,d*.08),p(m+k,-55,d*.92)],'#ffffff44',.7)
 let [xx,yy]=p((x+X)/2,45);txt(side<0?'n⁺  SOURCE':'n⁺  DRAIN',xx,yy,'#e1f3ff',Math.max(11,13*S),'center','Consolas')
 }
 if(spread)for(let i of [-a,a]){c.setLineDash([4,5]);line([p(i,base),p(i,0)],'#fdd7a8aa');c.setLineDash([])}
 box(-a,a,q,q+t,0,d,oxide,3)
 box(-a,a,base-6,base,0,d,dark,0)
 box(-a,a,g,base-6,0,d,copper,0,true)
 box(-a,a,g-6,g,0,d,copper,0)
 if(!flat)for(let i=-a+4;i<a;i+=5)line([p(i,g-6),p(i,g-6,d)],'#ffe5cf55',.8)
 let [gx,gy]=p(0,g+35);txt('GATE',gx,gy,'#321a17',15,'center','Consolas',700)
 if(mode===1){
 let map=paint(p(-a,q),p(a,q),Array.from({length:25},(_,i)=>fieldColor(10*Math.max(0,G-vt-D*i/24)/T)))
 line([p(-a,q),p(a,q),p(a,q+t),p(-a,q+t)],gold,1.2,map,3)
 let E=Math.max(0,G-vt)/T
 for(let x=-a+8;x<a;x+=13){
 let strength=Math.max(0,G-vt-D*(x+a)/(2*a))/T
 if(!strength)continue;c.globalAlpha=Math.min(1,.45+strength*2)
 line([p(x,q+5),p(x,q+t-7)],'#f4faff',1.6)
 line([p(x-4,q+t-13),p(x,q+t-6),p(x+4,q+t-13)],'#f4faff',1.6)
 }
 c.globalAlpha=1
 let bar=paint([24,0],[156,0],Array.from({length:25},(_,i)=>fieldColor(15*i/24)))
 c.fillStyle=bar;c.fillRect(24,h-30,132,6)
 txt('0    7.5    15 MV/cm',24,h-10,'#e8d8b9',11,'left','Consolas')
 }
 if(on){
 let depth=6+15*(G-vt),end=2+depth*Math.sqrt(Math.max(0,1-D/(G-vt)))
 c.shadowBlur=17;c.shadowColor=cyan
 line([p(-a,0),p(a,0),p(a,end),p(-a,depth)],'#76fffc',1.2,paint(p(0,0),p(0,depth),['#48ffff','#08798d']),5)
 c.shadowBlur=0
 }
 let [sx,sy]=p(0,116)
 txt('p-type silicon',sx,sy,'#cccafa',Math.max(12,15*S))
 let [ax,ay]=p(-a,76),[bx,by]=p(a,76)
 line([[ax,ay-7],[ax,ay+7],[ax,ay],[bx,by],[bx,by-7],[bx,by+7]],'#b2c3e4')
 let mx=(ax+bx)/2,my=(ay+by)/2
 function badge(x,y,str,color,id){
 c.font='600 13px Consolas';let size=c.measureText(str).width/2+10
 let f=new Path2D();f.roundRect(x-size,y-12,size*2,24,4);c.fillStyle='#0d1826';c.fill(f);c.strokeStyle=color+'99';c.stroke(f);hits.push([f,id]);txt(str,x,y+4,color,13,'center','Consolas')
 }
 badge(mx,my,'L = '+L+' nm','#d7dbff',2)
 if(labels){
 function leader(pos,x,y,str,color,id){
 let [u,v]=pos
 line([[u,v],[u,y>v?y-20:y+20],[x,y]],color+'bb')
 c.fillStyle=color;c.beginPath();c.arc(u,v,3,0,7);c.fill()
 badge(x,y,str,color,id)
 }
 leader(p(-249,-55,d*.52),w*.19,39,'S  0.00 V','#c2d8f2',4)
 leader(p(0,g-6,d*.53),w*.5,22,'G  '+G.toFixed(2)+' V','#ffbb87',0)
 leader(p(249,-55,d*.52),w*.81,39,'D  '+D.toFixed(2)+' V',cyan,1)
 leader(p(-a*.8,q+t*.5),w*(mode===1?.33:.22),h-26,'Gate oxide  '+T.toFixed(2)+' nm',gold,3)
 leader(p(a*.72,6),w*.7,h-26,on?'Inversion channel':'No channel',on?cyan:'#b5bdd3',5)
 }
 dirty=false
}
function render(){
 if(mode>1||!$('chip').clientWidth||!$('chip').clientHeight)return
 if(dirty)build()
 const el=$('chip'),c=el.getContext('2d'),r=Math.min(devicePixelRatio,2)
 if(el.width!==scene.width||el.height!==scene.height){el.width=scene.width;el.height=scene.height}
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,el.width,el.height);c.drawImage(scene,0,0)
 c.scale(r,r)
 if(hot>=0||selected>=0){for(let [path,id] of hits)if(id>=0&&(hot===id||selected===id)){c.fillStyle=id===selected?'#d4b47855':'#b6feff25';c.fill(path)}}
 let {a,S,base}=geo,p=project
 if(geo.live){if(flow)geo.dots(c);return}
 if(flow){
 function dot(x,y){
 let [u,v]=p(x,y);c.beginPath();c.arc(u,v,2.4,0,7);c.fillStyle='#ddffff';c.fill()
 }
 c.shadowBlur=7;c.shadowColor=cyan
 for(let i=0;i<20;i++){
 let u=(i*.618+phase)%1
 dot(-324+u*(318-a),5+i%4*4);dot(a+6+u*(318-a),5+i%4*4)
 }
 if(G>vt)for(let i=0;i<10+18*(G-vt);i++){
 let u=(i*.618+phase)%1
 dot((u*2-1)*a,2+(i%4)*(1.3+G-vt)*Math.sqrt(Math.max(0,1-D*u/(G-vt))))
 }
 
 c.shadowBlur=0
 }
}
function clearTip(){
 hot=-1;$('tip').hidden=true
 controls.forEach(e=>e.parentNode.classList.remove('hot'))
}
function point(e){
 let rect=$('stage').getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
 clearTip()
 if(mode===2)hot=Number(e.target.closest('[data-id]')?.dataset.id??-1)
 else{
 let c=$('chip').getContext('2d');c.save();c.resetTransform()
 for(let i=hits.length-1;i>=0;i--)if(c.isPointInPath(hits[i][0],x,y)){hot=hits[i][1];break}
 c.restore()
 }
 if(hot>=0){
 let tip=$('tip');tip.hidden=false
 if(hot<4){
 controls[hot].parentNode.classList.add('hot')
 tip.innerHTML=ranges[hot][0]+'<strong>'+$('v'+hot).textContent+'</strong><br><small>Scroll to adjust · Click for slider</small>'
 }else tip.innerHTML=hot===4?'Source · grounded at 0 V':'Channel · controlled by the gate'
 if(hot<5){
 let k=hot,mark=j=>j===k?'#69eeff':'#8298af'
 tip.innerHTML+=`<svg style="display:block;width:222px;height:100px;margin:7px 0" viewBox="0 0 222 100">
 <g stroke="#8ca7c1" stroke-width="1.4"><path d="M9 46H128V90H9Z" fill="#34375c"/><path d="M9 46H47V65H9Z" fill="${mark(4)}"/><path d="M90 46H128V65H90Z" fill="${mark(1)}"/><path d="M47 25H90V39H47Z" fill="${k===0?'#69eeff':'#aa6740'}"/><path d="M47 40H90V46H47Z" fill="${k===3?'#69eeff':'#ffbc54'}"/>
 <path d="M27 46V27M68 25V17M110 46V27M152 50H171M171 30V70M180 30V70M180 33H201V18M180 67H201V82" />
 <path stroke="${k===2?cyan:'#bbbde5'}" d="M47 73V81M47 77H90M90 73V81"/></g>
 <path stroke="${mark(0)}" stroke-width="3" d="M152 50H171M171 30V70"/><path stroke="${mark(1)}" stroke-width="3" d="M180 33H201V18"/>
 <g font-family="Consolas" font-size="12" stroke="none" text-anchor="middle">
 <text x="27" y="22" fill="${mark(4)}">S</text><text x="68" y="13" fill="${mark(0)}">G</text><text x="110" y="22" fill="${mark(1)}">D</text>
 <text x="201" y="13" fill="${mark(1)}">D</text><text x="201" y="95" fill="${mark(4)}">S</text><text x="154" y="43" fill="${mark(0)}">G</text></g></svg>`
 tip.innerHTML+='<small>'+['Gate bias sets channel charge.','Drain bias drives electron flow.','Shorter gates increase model current.','Thinner oxide increases tunnelling.','The source sets the voltage reference.'][k]+'</small>'
 }
 tip.style.left=Math.max(0,Math.min(rect.width-tip.offsetWidth-6,x+17))+'px'
 tip.style.top=(y+tip.offsetHeight+25>rect.height?y-tip.offsetHeight-14:y+17)+'px'
 }
 if(mode<2)render()
}
for(let el of [$('chip'),$('circuit')]){
 el.onpointermove=e=>{
 if(drag){
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.abs(dx)+Math.abs(dy)>3&&mode<2){
 drag.moved=true;clearTip()
 if(drag.pan){panX=drag.px+dx;panY=drag.py+dy}else if(mode===0&&deviceMode!=="section"){yaw=drag.a+dx*.005;pitch=Math.max(-.25,Math.min(1.54,drag.b-dy*.005))}
 layout();render()
 }
 }else point(e)
 }
 el.onpointerleave=()=>{clearTip();render()}
 el.onpointerdown=e=>{point(e);let step=e.target.closest('[data-step]');if(step&&hot>=0){controls[hot].value=+controls[hot].value+.05*Number(step.dataset.step);clearTip();update();return}drag={x:e.clientX,y:e.clientY,a:yaw,b:pitch,id:hot,pan:e.shiftKey||e.button===1,px:panX,py:panY};el.setPointerCapture(e.pointerId)}
 el.onpointerup=e=>{let moved=drag?.moved;if(drag&&!moved&&drag.id>=0){if(mode===2&&controls[drag.id])controls[drag.id].focus();else window.selectComponent?.(drag.id)};drag=null;if(moved)update()}
 el.onpointercancel=()=>{drag=null;update()}
 el.addEventListener('wheel',e=>{
 if(e.ctrlKey)return
 point(e)
 if(!controls[hot]){if(mode<2){e.preventDefault();zoom=Math.min(3.6,Math.max(.6,zoom*Math.exp(-e.deltaY*.001)));dirty=true;render()}return}
 e.preventDefault()
 let n=hot,b=controls[n]
 b.value=+b.value-Math.sign(e.deltaY)*(e.shiftKey?+b.step:[.05,.05,2,.05][n])
 update();point(e)
 },{passive:false})
}
function circuit(){
 $('circuit').innerHTML=`<g stroke="#92b4cf" stroke-width="2.5" fill="none">
 <path d="M450 46V76l-8 5 16 9-16 9 16 9-8 5V185H395V210M395 250V275H450V360l-8 5 16 9-16 9 16 9-8 5V421M367 196V264M367 230H115M395 218V242M395 230H450V275"/>
 <path d="M231 230V163M207 163H255M207 151H255M231 151V128H450M231 230V300M207 300H255M207 312H255M231 312V335H450M450 128H710V224M686 224H734M686 236H734M710 236V335H450M450 154H581V210M581 246V309H450M559 210H603M559 246H603L581 210Z"/>
 <path d="M395 230 409 223V237Z" fill="#92b4cf"/>
 </g>
 <g font-family="Consolas" font-size="19" fill="#d4e5f7">
 <text x="471" y="102">Rd</text><text x="471" y="388">Rs</text>
 <text x="157" y="164">Cgd</text><text x="157" y="314">Cgs</text><text x="747" y="237">Cds</text>
 <text x="609" y="235" font-size="14">Body diode</text>
 <text x="470" y="429">S  0 V</text>
 <text x="508" y="66" fill="#55e8ff">Id  ${$('amps').textContent}</text>
 <text x="450" y="29" text-anchor="middle" data-id="1" fill="#55e8ff">D  ${D.toFixed(2)} V</text>
 <text x="71" y="207" data-id="0" fill="#ffbb87">G  ${G.toFixed(2)} V</text></g>
 <path d="M395 193V267" stroke="${G>vt?cyan:'#384660'}" stroke-width="6" stroke-dasharray="${G>vt?'none':'8 9'}"/>
 <g fill="#09111c" stroke="#55e8ff" stroke-width="3"><circle cx="115" cy="230" r="8" data-id="0"/><circle cx="450" cy="46" r="8" data-id="1"/><circle cx="450" cy="421" r="8"/></g>
 <g fill="#acd6f7">${[[231,230],[450,128],[450,154],[450,275],[450,309],[450,335]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4"/>').join('')}</g>`
}
function graph(i){
 let el=$('g'+i),[c,w,h]=fit(el),color=i?purple:cyan,F=x=>i?current(G,x):current(x,D)
 let pin=saved?.params,ref=x=>i?current(pin[0],x,pin[2],pin[3]):current(x,pin[1],pin[2],pin[3]);let m=Math.max(F(1.5),pin?ref(1.5):0)||100,k=10**Math.floor(Math.log10(m)),max=Math.ceil(m/k*4)/4*k
 let left=66,r=w-24,top=15,base=h-38,X=x=>left+x/1.5*(r-left),Y=y=>base-y/max*(base-top)
 function line(x,y,u,v,s='#2a3543'){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=s;c.stroke()}
 c.font='12px Consolas, monospace';c.fillStyle='#afbed1'
 for(let j=0;j<=4;j++){
 let y=Y(max*j/4);line(left,y,r,y);c.textAlign='right';c.fillText(+((max*j/4).toPrecision(3)),left-7,y+4)
 }
 c.textAlign='center'
 for(let j=0;j<=6;j++){
 let x=X(j/4);line(x,top,x,base);c.fillText(j/4,x,base+16)
 }
 c.save();c.translate(14,(top+base)/2);c.rotate(-Math.PI/2);c.fillText('Iᴅ (µA)',0,0);c.restore()
 c.fillText(i?'Drain voltage (V)':'Gate voltage (V)',w/2,h-5)
 if(pin){
 c.strokeStyle=gold;c.setLineDash([6,5]);c.lineWidth=1.6;c.beginPath()
 for(let j=0;j<=150;j++)c.lineTo(X(j/100),Y(ref(j/100)))
 c.stroke();c.setLineDash([]);c.fillStyle=gold;c.beginPath();c.arc(X(pin[i]),Y(ref(pin[i])),4,0,7);c.fill()
 }
 let x0=i?D:G,x=X(x0),y=Y(F(x0))
 c.beginPath();for(let j=0;j<=150;j++)c.lineTo(X(j/100),Y(F(j/100)))
 c.strokeStyle=color;c.lineWidth=2.4;c.stroke()
 c.lineTo(r,base);c.lineTo(left,base)
 let grad=c.createLinearGradient(0,top,0,base);grad.addColorStop(0,color+'32');grad.addColorStop(1,color+'04');c.fillStyle=grad;c.fill()
 c.lineWidth=1;c.setLineDash([4,4]);line(x,base,x,y,color);line(left,y,x,y,color)
 if(!i){line(X(vt),top,X(vt),base,'#ffbf6b99');c.fillStyle=gold;c.fillText('Vₜₕ',X(vt)+17,top+10)}
 c.setLineDash([]);c.beginPath();c.arc(x,y,5,0,7);c.fillStyle=color;c.fill();c.strokeStyle='white';c.lineWidth=2;c.stroke()
 let u=hover[i]
 if(u!==null){
 c.lineWidth=1;line(X(u),top,X(u),base,'#adc3db')
 let p=Math.min(r-150,Math.max(left,X(u)-75))
 c.fillStyle='#263544';c.fillRect(p,0,150,23);c.fillStyle='white';c.fillText(u.toFixed(2)+' V · '+(+F(u).toPrecision(4))+' µA',p+75,16)
 }
}
for(let i of [0,1]){
 let el=$('g'+i);el.title='Drag to set '+ranges[i][0].toLowerCase()
 el.onpointermove=el.onpointerdown=e=>{
 let u=Math.max(0,Math.min(1.5,1.5*(e.offsetX-66)/(el.clientWidth-90)))
 hover[i]=u
 if(e.buttons===1){controls[i].value=u;update()}else graph(i)
 }
 el.onpointerleave=()=>{hover[i]=null;graph(i)}
}
let saved=null,demoTimer=0,detail=false,highGate=1.1
function setParams(vals){
 vals.forEach((v,i)=>{if(v!=null)controls[i].value=v})
 clearTip();update()
}
function stopDemo(){
 clearInterval(demoTimer);demoTimer=0;$('demo').textContent='▷  Run demo';$('demo').classList.remove('lit')
}
$('demo').onclick=()=>{
 if(demoTimer){stopDemo();return}
 paused=false;playback()
 let n=0
 let steps=[[0,.5,45,1.5],[.45,.5,45,1.5],[1.1,.5,45,1.5],[1.1,1.25,45,1.5],[1.1,.5,90,3],[1.1,.5,14,.8]]
 function advance(){
 if(paused)return
 let i=Math.floor(n/31)%steps.length,f=Math.min(1,(n%31)/9)
 let a=steps[(i+steps.length-1)%steps.length],b=steps[i]
 if(!n||n>=31&&n%31<=9)setParams(b.map((v,j)=>!n||n<31?v:a[j]+(v-a[j])*f))
 $('demo').textContent='■  Demo  '+(i+1)+' / 6'
 n++
 }
 $('demo').classList.add('lit');advance();demoTimer=setInterval(advance,105)
}
$('gateToggle').onclick=()=>{
 stopDemo()
 if(G>vt){highGate=G;setParams([0])}else setParams([highGate])
}
$('detail').onclick=()=>{detail=!detail;update()}
$('pin').onclick=()=>{saved=sample();update()}
$('unpin').onclick=()=>{saved=null;update()}
$('restore').onclick=()=>{if(saved){stopDemo();setParams(saved.params)}}
$('presets').addEventListener('click',stopDemo)
$('stage').addEventListener('wheel',stopDemo,{capture:true})
$('stage').addEventListener('pointerdown',e=>{if(e.target.closest('aside,#circuit'))stopDemo()})
controls.forEach((el,i)=>{
 el.addEventListener('input',stopDemo)
 let out=$('v'+i)
 out.title='Click to type a value';out.tabIndex=0
 function edit(){
 stopDemo()
 let field=document.createElement('input')
 field.type='number';field.className='entry';field.min=el.min;field.max=el.max;field.step=el.step;field.value=el.value
 out.hidden=true;out.after(field)
 field.onblur=()=>{if(field.value!=='')el.value=field.value;field.remove();out.hidden=false;update()}
 field.onkeydown=e=>{if(e.key==='Escape')field.value=el.value;if(e.key==='Enter'||e.key==='Escape')field.blur()}
 field.focus();field.select()
 }
 out.onclick=e=>{e.preventDefault();edit()};out.onkeydown=e=>{if(e.key==='Enter')edit()}
})
function sample(){return NanocoreModel.evaluate([G,D,L,T])}
function compare(){
 const now=sample()
 let specs=[['Drain current','µA','Iᴅ'],['DC power','µW','Iᴅ × Vᴅꜱ'],['Static resistance','kΩ','Vᴅꜱ / Iᴅ'],['Transconductance','µS','∂Iᴅ / ∂Vɢꜱ'],['Oxide field','MV/cm','Vᴏᴠ / tₒₓ'],['Tunnelling probability','','WKB'],['Oxide capacitance','aF','εₒₓ WL / tₒₓ'],['Gate overdrive¹','V','Vɢꜱ − Vₜₕ']]
 let val=(n,i)=>n===null?'—':i===5?n.toExponential(2):n===0?'0':Number(n.toPrecision(5)).toString()
 $('results').innerHTML=specs.map(([name,unit,eq],i)=>{
 let n=now.values[i],ref=saved?.values[i]
 let change=ref&&n!==null?n/ref:null
 return '<tr><td>'+name+' <small>'+unit+'</small></td><td>'+eq+'</td><td>'+val(n,i)+'</td><td>'+(saved?val(ref,i):'—')+'</td><td>'+(change==null?'—':val(change,0)+'×')+'</td></tr>'
 }).join('')
 $('ref').textContent=saved?'Pinned   '+saved.params[0]+' V  /  '+saved.params[1]+' V  /  '+saved.params[2]+' nm  /  '+saved.params[3]+' nm':'Pin this point, then change a parameter.'
 $('restore').disabled=$('unpin').disabled=!saved
}
function sync(){
 $('gateToggle').textContent=G>vt?'Switch off':'Switch on'
 $('numbers').hidden=mode!==4;$('detail').hidden=mode!==2
 $('detail').textContent=detail?'Bias circuit':'Show parasitics'
 $('pause').hidden=mode===3||mode===4
 $('bar').classList.toggle('compact',mode>1)
 if(mode===3&&saved){
 $('topic').textContent='Pinned comparison'
 $('lesson').textContent='The amber dashed curves show the pinned device at '+saved.params[2]+' nm gate length and '+saved.params[3]+' nm oxide. Solid curves show the live settings.'
 }
 if(mode===4){
 compare()
 $('topic').textContent='Model constants'
 $('lesson').textContent='Width 100 nm   ·   Threshold 0.45 V   ·   Mobility 200 cm²/V·s   ·   SiO₂ barrier 3.1 eV   ·   Effective mass 0.5 mₑ'
 $('hint').textContent='Click a cyan parameter value to enter an exact number.'
 }
 if(mode===2&&!detail){
 $('title').textContent='DC bias circuit';bias()
 $('topic').textContent='DC bias'
 $('lesson').textContent=G<=vt?'The source and body are grounded. Raise the gate above 0.45 V to create a conducting path.':D===0?'The channel is present, but both ends are at the same voltage. Increase drain bias to drive current.':'Conventional current flows from drain to source. Electrons move in the opposite direction. Use the ± controls to change either bias.'
 $('hint').textContent='Click ± or scroll over a supply to adjust its voltage.'
 }
 if(mode===0&&T<1.5&&!spread){
 $('topic').textContent='Oxide leakage'
 $('lesson').textContent='With '+T.toFixed(2)+' nm oxide, tunnelling is '+(P/tunnel(G,3)).toExponential(1)+'× as likely as at 3 nm under the same bias. The probability is per electron, not a leakage current.'
 }
 if(mode===0&&G>vt&&D>0&&!spread&&T>=1.5&&D<G-vt)$('lesson').textContent='Electrons move from source to drain. Switch off the gate to break the channel, or try 14 nm to see how thin oxide increases leakage risk.'
}
function bias(){
 let on=G>vt,run=on&&D>0,lit=run?'#58ebfd':'#7186a1',col=on?'#58ebfd':'#4a5c75'
 function supply(i,x,label,v,color){
 return `<g data-id="${i}" fill="${color}" text-anchor="middle">
 <rect x="${x-90}" y="134" width="180" height="186" fill="#0b1521" stroke="#34485d" rx="9"/>
 <text x="${x}" y="165" font-size="14">${label}</text>
 <text x="${x}" y="207" font-size="26" font-family="Consolas">${v.toFixed(2)} V</text>
 <circle cx="${x}" cy="262" r="32" fill="none" stroke="${color}" stroke-width="2"/>
 <path d="M${x-7} 248h14m-7 -7v14m-7 19h14" stroke="${color}" stroke-width="2"/>
 ${[-1,1].map(sign=>`<g data-step="${sign}" style="cursor:pointer"><rect x="${x+sign*62-18}" y="244" width="36" height="36" rx="5" fill="#213649"/><text x="${x+sign*62}" y="269" font-size="24">${sign>0?'+':'−'}</text></g>`).join('')}</g>`
 }
 $('circuit').innerHTML=`<g fill="none" stroke="#91a8c0" stroke-width="2.5">
 <path d="M143 134V87H310V227H385M143 320V383H757V320M490 383V307H408V279M408 193V154H490V87H757V134"/>
 <path d="M385 165V290" stroke="#ffc17b" stroke-width="5"/>
 <path d="M408 154V307" stroke="${col}" stroke-width="7" stroke-dasharray="${on?'none':'39 19'}"/>
 <path d="M408 229H490V307M426 222L413 229 426 236Z" fill="none"/>
 <path d="M490 383V408M467 408H513M475 416H505M483 424H497"/>
 </g>
 <g fill="#acc0d3" font-size="17"><text x="356" y="212" fill="#ffc17b">G</text><text x="505" y="153">D</text><text x="505" y="313">S</text><text x="505" y="236">B</text></g>
 <path d="M757 134V87H490V154H408V307H490V383H757V320" fill="none" stroke="${lit}" stroke-width="3" stroke-dasharray="6 15" style="opacity:${run?1:0};animation:stream ${Math.max(.27,1.45/(1+current(G,D)/140))}s linear infinite;animation-play-state:${paused?'paused':'running'}"/>
 <g fill="${lit}" text-anchor="middle" font-family="Consolas"><text x="611" y="61" font-size="21">← Iᴅ  ${$('amps').textContent}</text><text x="422" y="354" font-size="14">${$('region').textContent}</text></g>
 ${supply(0,143,'Gate bias',G,'#ffc17b')}${supply(1,757,'Drain bias',D,cyan)}`
}

function playback(){
 $('pause').innerHTML='<svg viewBox="0 0 24 24"><path fill="currentColor" d="'+(paused?'M7 4L20 12 7 20Z':'M6 5H9V19H6ZM15 5H18V19H15Z')+'"/></svg>'+(paused?'Resume':'Pause')
}
$('pause').onclick=()=>{paused=!paused;playback();if(mode===2)sync()}
$('reset').onclick=()=>{stopDemo();highGate=1.1;controls.forEach((e,i)=>e.value=ranges[i][5]);paused=false;phase=0;hover=[null,null];playback();home()}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
window.onresize=update
playback();update()
let last=0
function frame(now){
 if(now-last>=33){
 if(!document.hidden && $('film').hidden && mode<2 && !$('stage').hidden){
   const elapsed=Math.min(60,now-last)
   const target=spread?1:0
   const orbitActive=window.orbitEnabled&&!drag&&!paused&&!window.reducedMotion
   let changed=false
   if(Math.abs(spreadAmount-target)>.001){
     spreadAmount=window.reducedMotion?target:spreadAmount+(target-spreadAmount)*.32
     if(Math.abs(spreadAmount-target)<.006)spreadAmount=target
     changed=true
   }
   if(orbitActive){yaw+=elapsed*.00039;changed=true}
   if(changed)dirty=true
   const moving=flow&&!paused&&G>vt&&D>0&&!window.reducedMotion
   if(moving) phase=(phase+elapsed*.001*(.15+Math.min(D,G-vt)*.95)*Math.sqrt(45/L))%1
   if(changed||moving)render()
 }

 last=now
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
