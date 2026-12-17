(function () {
  'use strict'
  const model = NanocoreModel
  const groups = [
    ['Research workspace', [
      ['overview','Overview',10,'Explore the live operating point of a nanoscale NMOS transistor.'],
      ['device','3D Device Laboratory',0,'Inspect the NMOS layer stack, its contacts, and the inversion channel.'],
      ['field','Electric Field Analysis',1,'Explore the estimated source-to-drain variation in oxide field.'],
      ['circuit','Circuit Analysis',2,'Adjust the DC supplies or inspect the parasitic capacitance network.'],
      ['iv','I–V Characteristics',3,'Compare transfer and output curves at the current bias.'],
      ['quantum','Quantum Tunnelling',7,'Explore how oxide thickness and gate overdrive affect transmission.'],
      ['technology','Technology Comparison',6,'Compare three educational geometries under the same gate and drain biases.'],
    ]],
    ['Research tools',[
      ['guided','Guided Experiments',9,'Run six interactive experiments using the live NMOS model.'],
      ['history','Experiment History',8,'Record, compare, and restore operating points stored on this browser.'],
      ['sweep','Parameter Sweep Lab',3,'Evaluate one parameter across a supported range and compare sweeps.'],
      ['reports','Research Reports',10,'Prepare a printable record of the model, operating point, and your observations.'],
    ]],
    ['Education',[
      ['learning','Learning Studio',6,'Explore the physical structure and electrical behaviour of an NMOS transistor.'],
      ['films','Scientific Films',0,'Follow the original animated chapters on transistor anatomy and switching.'],
      ['docs','Model Documentation',10,'Review the equations, model assumptions, and scientific limitations.'],
    ]],
  ]
  const lookup = Object.fromEntries(groups.flatMap(([group, pages])=>pages.map(page=>[page[0],[group,...page]])))
  const panels = {}
  const viewModes = { overview:0, device:0, field:1, circuit:2, iv:3, values:4 }
  let page = 'overview'
  let sidebarClosed = matchMedia('(max-width:760px)').matches
  let presentation = null
  const metricLabels = ['Drain current (µA)','DC power (µW)','Static resistance (kΩ)','Transconductance (µS)','Oxide field (MV/cm)','Transmission probability','Oxide capacitance (aF)','Gate overdrive (V)']
  const components = [
    ['Gate electrode','Gate bias controls the inversion charge at the silicon surface.',0],
    ['n⁺ drain','Collects electrons transported across the channel under positive drain bias.',1],
    ['Gate length','The channel length enters the current model through the width-to-length ratio.',2],
    ['SiO₂ gate oxide','Insulates the gate electrically while coupling its electric field into silicon.',3],
    ['n⁺ source','Supplies electrons to the inversion channel and sets the 0 V reference.',null],
    ['Inversion channel','Positive gate overdrive forms an electron-rich conducting path at the interface.',0],
  ]
  const modes = [['cinematic','Cinematic'],['section','Cross-section'],['exploded','Exploded'],['xray','X-ray'],['electrons','Electron flow'],['microscope','Microscope']]
  const colors=['#70ded7','#d4b478','#bea6ed','#df99ab','#a9cee1']
  function el(tag, text, attrs={}) {
    const node=document.createElement(tag)
    if(text!=null)node.textContent=text
    for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value)
    return node
  }
  function button(text, action, attrs={}) {
    const node=el('button',text,{type:'button',...attrs})
    node.addEventListener('click',action)
    return node
  }
  function panel(title,parent=$('workspacePanel'),cls='panel') {
    const node=el('div',null,{class:cls})
    if(title)node.append(el('h2',title))
    parent.append(node)
    return node
  }
  function formatted(number,index) {
    if(number==null)return '—'
    if(index===5)return number.toExponential(2)
    return Number(number.toPrecision(5)).toString()
  }
  function table(parent,head,rows) {
    const wrap=el('div',null,{class:'table-scroll',tabindex:'0'})
    const tableNode=el('table',null,{class:'data-table'})
    const tr=tableNode.createTHead().insertRow()
    for(const col of head)tr.append(el('th',col,{scope:'col'}))
    const tbody=tableNode.createTBody()
    for(const row of rows){
      const entry=tbody.insertRow()
      row.forEach((value,i)=>entry.append(i===0?el('th',value,{scope:'row'}):el('td',value)))
    }
    wrap.append(tableNode);parent.append(wrap)
    return wrap
  }
  function actions(parent,...buttons) {
    const row=el('div',null,{class:'actions no-print'})
    row.append(...buttons);parent.append(row)
    return row
  }
  function download(filename,data,type) {
    const url=URL.createObjectURL(new Blob([data],{type}))
    const link=el('a',null,{href:url,download:filename})
    document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  function csv(filename,rows) {
    const encode=value=>{
      const text=String(value??'')
      const safe=typeof value==='string'&&/^[=+\-@\t\r]/.test(text)?"'"+text:text
      return '"'+safe.replaceAll('"','""')+'"'
    }
    download(filename,rows.map(row=>row.map(encode).join(',')).join('\r\n'),'text/csv;charset=utf-8')
  }
  function png(canvas,filename) {
    canvas.toBlob(blob=>{if(blob)download(filename,blob,'image/png')},'image/png')
  }
  function insight(point=sample()) {
    const [g,d,l,t]=point.params
    const [i,power,,,field,probability,vCap,overdrive]=point.values
    const state=!point.on?`At ${g.toFixed(2)} V the gate is at or below the 0.45 V threshold, so the square-law model gives zero drain current.`
      :d===0?`Gate overdrive is ${overdrive.toFixed(2)} V and an inversion channel is present. With zero drain bias the model gives no net drift current.`
      :point.region==='Linear'?`Drain bias is below the ${overdrive.toFixed(2)} V overdrive. Increasing drain bias raises current until the model reaches saturation.`
      :`Drain bias has reached gate overdrive (${overdrive.toFixed(2)} V). The model pinches off the drain end and holds current constant as drain bias increases.`
    return `${state} At L = ${l} nm and tₒₓ = ${t.toFixed(2)} nm, Iᴅ = ${formatted(i)} µA and DC power = ${formatted(power)} µW.`
  }
  function currentSeries(isOutput,params=sample().params) {
    return Array.from({length:151},(_,n)=>{
      const x=n/100
      const [g,d,l,t]=params
      return [x,isOutput?model.current(g,x,l,t):model.current(x,d,l,t)]
    })
  }
  function drawPlot(canvas,series,{xLabel='',yLabel='',log=false,mini=false,threshold=null,marker=null}={}) {
    if(!canvas.clientWidth||!canvas.clientHeight)return
    const [ctx,w,h]=fit(canvas)
    const points=series.flatMap(item=>item.points)
    if(!points.length)return
    const transform=n=>log?Math.log10(n):n
    const xs=points.map(([x])=>x),ys=points.map(([,y])=>transform(y))
    let xMin=Math.min(...xs),xMax=Math.max(...xs),yMin=log?Math.floor(Math.min(...ys)):0,yMax=log?Math.ceil(Math.max(...ys)):Math.max(...ys)*1.08
    if(xMax===xMin)xMax=xMin+1
    if(yMax===yMin)yMax=yMin+1
    const left=mini?4:67,right=w-(mini?4:16),top=mini?5:15,bottom=h-(mini?6:37)
    const xPos=x=>left+(right-left)*(x-xMin)/(xMax-xMin)
    const yPos=y=>bottom-(bottom-top)*(transform(y)-yMin)/(yMax-yMin)
    const line=(x,y,x2,y2,color)=>{
      ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
    }
    ctx.fillStyle='#110e14';ctx.fillRect(0,0,w,h);ctx.font='10px Consolas, monospace'
    for(let n=0;n<=4;n++){
      const y=yMin+(yMax-yMin)*n/4,x=xMin+(xMax-xMin)*n/4
      const py=yPos(log?10**y:y),px=xPos(x)
      ctx.lineWidth=1
      line(left,py,right,py,'#342836');line(px,top,px,bottom,'#342836')
      if(!mini){
        ctx.fillStyle='#cdbfc7';ctx.textAlign='right';ctx.fillText(log?(10**y).toExponential(0):formatted(y),left-6,py+3)
        ctx.textAlign='center';ctx.fillText(formatted(x),px,bottom+14)
      }
    }
    if(threshold!=null)line(xPos(threshold),top,xPos(threshold),bottom,'#d4b478')
    series.forEach(({points:values,color=colors[0],dashed},index)=>{
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash(dashed?[5,4]:[])
      ctx.beginPath();values.forEach(([x,y],n)=>n?ctx.lineTo(xPos(x),yPos(y)):ctx.moveTo(xPos(x),yPos(y)));ctx.stroke()
      ctx.setLineDash([])
    })
    if(marker){ctx.fillStyle='#e8d8b9';ctx.beginPath();ctx.arc(xPos(marker[0]),yPos(marker[1]),3,0,Math.PI*2);ctx.fill()}
    if(!mini){
      ctx.textAlign='center';ctx.fillStyle='#e8d8b9';ctx.fillText(xLabel,(left+right)/2,h-4)
      ctx.save();ctx.translate(13,(top+bottom)/2);ctx.rotate(-Math.PI/2);ctx.fillText(yLabel,0,0);ctx.restore()
    }
  }
  function polygon(ctx,points,fill,stroke='#b79a6266') {
    ctx.beginPath()
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.stroke()
  }
  function miniDevice(canvas,l,t,angle,tilt) {
    const [ctx,w,h]=fit(canvas)
    if(!w||!h)return
    const scale=Math.min(w/8.6,h/3.7)
    const p=(x,y,z)=>[w/2+scale*(x*Math.cos(angle)+z*Math.sin(angle)),h*.57+scale*(y*Math.cos(tilt)+(x*Math.sin(angle)-z*Math.cos(angle))*Math.sin(tilt))]
    const slab=(x,X,y,Y,z,Z,tones)=>{
      polygon(ctx,[p(X,y,z),p(X,y,Z),p(X,Y,Z),p(X,Y,z)],tones[2])
      polygon(ctx,[p(x,y,z),p(X,y,z),p(X,y,Z),p(x,y,Z)],tones[1])
      polygon(ctx,[p(x,y,z),p(X,y,z),p(X,Y,z),p(x,Y,z)],tones[0])
    }
    const a=.63+l*.011,oxide=.07+.07*t
    slab(-3.4,3.4,0,1.05,-1,1,['#481525','#6a2c45','#301520'])
    for(const side of [-1,1]){
      const x=side<0?-3.4:a,X=side<0?-a:3.4,mid=(x+X)/2
      slab(x,X,0,.35,-1,1,['#345c73','#548295','#233f55'])
      slab(mid-.51,mid+.51,-.52,0,-.69,.69,['#9f9da6','#d6d0cf','#62606a'])
    }
    slab(-a,a,-oxide,0,-1,1,['#9b7249','#bf9a63','#6d553b'])
    slab(-a,a,-oxide-.55,-oxide,-1,1,['#b79a62','#e8d8b9','#75603c'])
    if(G>vt)polygon(ctx,[p(-a,.015,-1.005),p(a,.015,-1.005),p(a,.085,-1.005),p(-a,.13,-1.005)],'#64d8d3','#70ded7')
  }
  function open(next,{focus=false}={}) {
    if(!lookup[next]&&next!=='values')next='overview'
    page=next
    const [group,,title,,deck]=lookup[next]??['Research workspace','values','Pinned Operating Point',0,'Compare live readings with a saved reference.']
    $('heading').textContent=title;$('workspaceName').textContent=title;$('workspaceGroup').textContent=group;$('deck').textContent=deck
    $('navigation').querySelectorAll('button').forEach(node=>{
      if(node.dataset.page===next)node.setAttribute('aria-current','page')
      else node.removeAttribute('aria-current')
    })
    const isLegacy=Object.hasOwn(viewModes,next)
    $('workGrid').hidden=!isLegacy;$('workspacePanel').hidden=isLegacy
    $('stage').hidden=!isLegacy
    $('workspacePanel').replaceChildren()
    if(isLegacy){
      mode=viewModes[next]
      flat=mode===1
      spread=false
      if(mode===0)applyMode('cinematic',false)
      $('figureLabel').textContent=mode<2?'Device visualization':mode===2?'Interactive schematic':mode===3?'Live characteristic curves':'Numerical comparison'
      $('deviceTools').hidden=mode!==0
      renderInspector()
      update()
      if(mode===0)$('title').textContent='NMOS structure'
    }else{
      panels[next]?.mount()
    }
    if(matchMedia('(max-width:760px)').matches){sidebarClosed=true;syncSidebar()}
    $('workspace').scrollTop=0
    if(focus)$('workspace').focus({preventScroll:true})
  }
  function syncSidebar(){
    document.body.classList.toggle('sidebar-closed',sidebarClosed)
    $('sidebarToggle').setAttribute('aria-expanded',String(!sidebarClosed&&!presentation))
    $('sidebarToggle').disabled=Boolean(presentation)
    if(Object.hasOwn(viewModes,page))update()
  }
  function applyMode(value,renderNow=true){
    deviceMode=value
    flat=value==='section'||value==='microscope'
    spread=value==='exploded'
    flow=value==='electrons'||value==='cinematic'||value==='section'
    if(value==='microscope'){zoom=2.25;panY=16}
    else if(zoom===2.25&&panY===16){zoom=1;panY=0}
    for(const node of $('deviceTools').querySelectorAll('[data-view]'))node.setAttribute('aria-pressed',String(node.dataset.view===value))
    if(renderNow)update()
  }
  function renderInspector(){
    const root=$('inspector');root.replaceChildren()
    const component=panel(null,root,'inspector-card')
    component.append(el('span','Device inspector',{class:'eyebrow'}))
    if(page==='device'||page==='overview'){
      const name=el('h3',selected<0?'NMOS geometry':components[selected][0]);component.append(name)
      if(selected>=0){
        const [,purpose,index]=components[selected]
        component.append(el('p',purpose))
        if(index!=null)component.append(button('Adjust '+ranges[index][0].toLowerCase(),()=>{
          sidebarClosed=false;syncSidebar();document.querySelector('.parameter-panel').open=true;controls[index].focus()
        }))
      }
      const select=el('select',null,{'aria-label':'Inspect transistor component'})
      select.append(el('option','Select a component',{value:'-1'}),...components.map(([name],i)=>el('option',name,{value:i})))
      select.value=selected;select.addEventListener('change',()=>window.selectComponent(Number(select.value)))
      component.append(select)
    }else component.append(el('h3',page==='field'?'Oxide field':page==='circuit'?'Circuit elements':'Operating point'))
    component.append(el('dl',null,{id:'deviceReadouts',class:'readout-grid'}))
    const info=panel(null,root,'inspector-card')
    info.append(el('span','Rule-based analysis',{class:'eyebrow'}),el('h3','Smart Scientific Insights'),el('p',null,{id:'insightText'}))
    if(page==='overview'){
      const trends=panel(null,root,'inspector-card')
      trends.append(el('span','Live transfer curve',{class:'eyebrow'}),el('canvas',null,{id:'miniIV',class:'mini-iv','aria-label':'Live drain current against gate voltage'}))
      trends.append(el('span','Live output curve',{class:'eyebrow'}),el('canvas',null,{id:'miniOutput',class:'mini-iv','aria-label':'Live drain current against drain voltage'}))
      actions(trends,button('Open I–V curves',()=>open('iv')))
      const recent=panel(null,root,'inspector-card')
      recent.append(el('span','Recent experiments',{class:'eyebrow'}))
      const items=window.NanocoreApp?.recent?.()??[]
      for(const item of items)recent.append(el('p',item.title))
      if(!items.length)recent.append(el('p','No experiments recorded yet.'))
      actions(recent,button('Open notebook',()=>open('history')))
    }
    if(page==='field')component.append(el('p','The field scale spans 0–15 MV/cm. The estimate uses the positive local overdrive divided by oxide thickness.'))
    if(page==='circuit')component.append(el('p','G controls inversion. D drives conventional current toward S. The source and body share ground. Rᴅ and Rₛ represent series resistances. Cɢᴅ, Cɢₛ and Cᴅₛ couple terminals dynamically. The body diode represents the junction.'))
    if(page==='iv'||page==='values'){
      actions(component,button('Pin live point',()=>$('pin').click()),button(page==='iv'?'Numerical comparison':'I–V curves',()=>open(page==='iv'?'values':'iv')))
      if(page==='iv')actions(component,button('CSV',exportIV),button('Transfer PNG',()=>png($('g0'),'nanocore-transfer.png')),button('Output PNG',()=>png($('g1'),'nanocore-output.png')))
    }
  }
  function refresh(){
    const point=sample()
    if($('insightText'))$('insightText').textContent=insight(point)
    if($('deviceReadouts')){
      const [g,d,l,t]=point.params
      const list=[['Gate voltage',g.toFixed(2)+' V'],['Drain voltage',d.toFixed(2)+' V'],['Gate length',l+' nm'],['Oxide thickness',t.toFixed(2)+' nm']]
      if(page==='field')list.push(['Source-end field',point.values[4].toFixed(2)+' MV/cm'])
      if(page==='device'||page==='overview')list.push(['Length scale','Exaggerated'],['Colours','Illustrative'])
      $('deviceReadouts').replaceChildren(...list.flatMap(([key,val])=>[el('dt',key),el('dd',val)]))
    }
    if(page==='overview'&&$('miniIV')){
      drawPlot($('miniIV'),[{points:currentSeries(false)}],{mini:true,threshold:vt,marker:[G,point.values[0]]})
      drawPlot($('miniOutput'),[{points:currentSeries(true),color:colors[1]}],{mini:true,marker:[D,point.values[0]]})
    }
    if(mode===0)$('title').textContent=deviceMode==='microscope'?'Virtual microscope':deviceMode==='xray'?'NMOS X-ray':deviceMode==='section'?'NMOS cross-section':deviceMode==='exploded'?'Exploded layer stack':deviceMode==='electrons'?'Electron flow':'NMOS structure'
    if(page==='device'||page==='overview'){
      if(deviceMode==='electrons'){$('topic').textContent='Illustrative electron flow';$('lesson').textContent='Markers show source-to-drain drift when both an inversion channel and drain bias are present. Their density and speed illustrate the model response.'}
      if(deviceMode==='microscope'){
        $('topic').textContent='Schematic silicon interface';$('lesson').textContent='The magnified site pattern illustrates a lattice at the silicon surface. Positions and scales are schematic.'
        if(project&&geo&&!geo.live){
          const ctx=$('chip').getContext('2d');const {a}=geo
          for(let j=0;j<5;j++)for(let i=0;i<24;i++){
            const [x,y]=project(-a+2*a*(i+.5*(j%2))/24,8+j*9)
            ctx.beginPath();ctx.arc(x,y,2.6,0,Math.PI*2);ctx.fillStyle='#e8d8b9aa';ctx.fill()
          }
        }
      }
    }
    panels[page]?.refresh?.(point)
  }
  function exportIV(){
    const transfer=currentSeries(false),output=currentSeries(true)
    csv('nanocore-iv.csv',[['Swept voltage (V)','Transfer Iᴅ (µA)','Output Iᴅ (µA)',...(saved?['Pinned transfer Iᴅ (µA)','Pinned output Iᴅ (µA)']:[])],
      ...transfer.map(([x,y],i)=>[x,y,output[i][1],...(saved?[current(x,saved.params[1],saved.params[2],saved.params[3]),current(saved.params[0],x,saved.params[2],saved.params[3])]:[])])])
  }
  for(const [group,items] of groups){
    const list=el('div',null,{class:'nav-group'})
    list.append(el('p',group,{class:'nav-title'}))
    for(const [slug,name,symbol] of items){
      const entry=button(name,()=>open(slug,{focus:true}),{'data-page':slug})
      entry.insertAdjacentHTML('afterbegin',icon(symbol));list.append(entry)
    }
    $('navigation').append(list)
  }
  for(const [key,label] of modes)$('deviceTools').append(button(label,()=>applyMode(key),{'data-view':key,'aria-pressed':'false'}))
  $('deviceTools').append(button('Field',()=>open('field')),button('Tunnelling',()=>open('quantum')))
  const cameraView=el('select',null,{'aria-label':'Camera view',class:'camera-name'})
  for(const name of ['Camera view','Front','Top','Side','Isometric'])cameraView.append(el('option',name,{value:name}))
  cameraView.addEventListener('change',()=>{
    const pose={Front:[0,0],Top:[0,1.54],Side:[Math.PI/2,.16],Isometric:[.54,.47]}[cameraView.value]
    if(!pose)return
    if(flat)applyMode('cinematic',false)
    ;[yaw,pitch]=pose;zoom=1;panX=panY=0;update()
  })
  $('deviceTools').append(cameraView,
    button('−',()=>{zoom=Math.max(.6,zoom-.2);update()},{'aria-label':'Zoom out'}),
    button('+',()=>{zoom=Math.min(3.6,zoom+.2);update()},{'aria-label':'Zoom in'}),
    button('Orbit',event=>{
      window.orbitEnabled=!window.orbitEnabled
      event.currentTarget.setAttribute('aria-pressed',String(window.orbitEnabled))
      if(window.orbitEnabled&&flat)applyMode('cinematic')
    },{id:'orbit','aria-pressed':'false'}),
    button('Labels',event=>{labels=!labels;event.currentTarget.setAttribute('aria-pressed',String(labels));update()},{id:'labelToggle','aria-pressed':'true'}))
  $('sidebarToggle').onclick=()=>{sidebarClosed=!sidebarClosed;syncSidebar()}
  document.querySelector('.app-header .brand').onclick=event=>{event.preventDefault();open('overview',{focus:true})}
  $('help').onclick=()=>$('helpDialog').showModal()
  $('export').onclick=()=>open('reports')
  $('present').onclick=()=>presentation?endPresentation():startPresentation()
  $('home').onclick=()=>{cameraView.selectedIndex=0;applyMode('cinematic',false);home()}
  $('reset').addEventListener('click',()=>{cameraView.selectedIndex=0;applyMode('cinematic')})
  const motion=matchMedia('(prefers-reduced-motion:reduce)')
  const setMotion=()=>{window.reducedMotion=motion.matches}
  motion.addEventListener('change',setMotion);setMotion()
  window.selectComponent=id=>{selected=id;renderInspector();render();refresh()}
  window.refreshObsidian=refresh
  window.addEventListener('resize',()=>{if(!Object.hasOwn(viewModes,page))panels[page]?.refresh?.(sample())})
  const presentationSteps=[
    ['Introduction to NANOCORE','overview',null,'Explore the NMOS operating point and live measurements.'],
    ['Transistor architecture','device','exploded','Inspect the source, drain, oxide, and gate layers.'],
    ['Gate-controlled switching','device','section','Set the gate below threshold and use Switch on to form the channel.',[0,.5,45,1.5]],
    ['Electron flow','device','electrons','Follow the illustrative source-to-drain drift.',[1.1,.5,45,1.5]],
    ['Linear and saturation regions','iv',null,'Move the drain voltage across gate overdrive.',[1.1,.25,45,1.5]],
    ['Geometry comparison','technology',null,'Compare the three geometries at a shared bias.'],
    ['Quantum tunnelling','quantum',null,'Inspect the barrier and the effect of a thinner oxide.',[1.1,.5,14,.8]],
    ['Smart Scientific Insights','overview',null,'Read the explanation generated for the current operating point.'],
    ['Research report generation','reports',null,'Review the configuration, estimates, and export options.'],
    ['Educational model limitations','docs',null,'Review the assumptions and scope of the model.'],
  ]
  function showPresentationStep(index){
    presentation.index=Math.max(0,Math.min(index,presentationSteps.length-1))
    const [title,route,view,note,params]=presentationSteps[presentation.index]
    window.orbitEnabled=Boolean(view==='exploded'&&!window.reducedMotion)
    if(params)setParams(params)
    open(route)
    if(view)applyMode(view)
    drawPresentationBar()
  }
  function drawPresentationBar(){
    const [title,,,note]=presentationSteps[presentation.index]
    const bar=$('presentationBar');bar.replaceChildren()
    const caption=el('div')
    caption.append(el('span',`${presentation.index+1} / ${presentationSteps.length} · ${title}`,{class:'eyebrow'}),el('div',note))
    bar.append(caption)
    actions(bar,
      button('Previous',()=>showPresentationStep(presentation.index-1),presentation.index===0?{disabled:''}:{}),
      button(presentation.timer?'Pause':'Play',togglePresentation),
      button('Next',()=>showPresentationStep(presentation.index+1),presentation.index===9?{disabled:''}:{}),
      button('Reset',()=>{$('reset').click();showPresentationStep(0)}),
      button('Exit',endPresentation))
  }
  function togglePresentation(){
    if(presentation.timer){clearInterval(presentation.timer);presentation.timer=0}
    else{
      if(presentation.index===9)showPresentationStep(0)
      presentation.timer=setInterval(()=>{
        if(presentation.index===9){togglePresentation();return}
        showPresentationStep(presentation.index+1)
      },15000)
    }
    drawPresentationBar()
  }
  async function startPresentation(){
    stopDemo();presentation={index:0,timer:0,previous:page,params:sample().params}
    document.body.classList.add('presenting');$('presentationBar').hidden=false
    $('present').textContent='Exit presentation';syncSidebar();$('reset').click();showPresentationStep(0)
    try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch{}
  }
  function endPresentation(){
    if(!presentation)return
    const previous=presentation.previous,params=presentation.params
    clearInterval(presentation.timer);presentation=null;window.orbitEnabled=false
    $('presentationBar').hidden=true;document.body.classList.remove('presenting')
    $('present').innerHTML='▷ <span>Present</span>';syncSidebar();setParams(params);open(previous)
    if(document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{})
  }
  window.addEventListener('keydown',event=>{
    if(!presentation||!$('film').hidden||event.target.closest('input,textarea,select,button'))return
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();showPresentationStep(presentation.index+(event.key==='ArrowRight'?1:-1))}
    if(event.code==='Space'){event.preventDefault();togglePresentation()}
    if(event.key==='Escape')endPresentation()
  })
  window.NanocoreApp={model,panels,el,button,panel,actions,table,formatted,download,csv,png,insight,currentSeries,drawPlot,miniDevice,colors,metricLabels,open,refresh}
  syncSidebar()
})()
