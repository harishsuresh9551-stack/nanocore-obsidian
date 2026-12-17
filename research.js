(function () {
  'use strict'
  const app=NanocoreApp
  const {model,panels,el,button,panel,actions,table,formatted,download,csv,png,insight,currentSeries,drawPlot,miniDevice,colors,metricLabels,open}=app
  const root=$('workspacePanel')
  const text=(parent,value)=>parent.append(el('p',value))
  const paramsHeader=model.ranges.map(([name,unit])=>`${name} (${unit})`)
  const allHeader=[...paramsHeader,...metricLabels]
  const row=point=>[...point.params,...point.values]
  const saveJSON=(name,object)=>download(name,JSON.stringify(object,null,2),'application/json')
  const shortDate=time=>new Date(time).toLocaleString()
  function labeled(parent,label,type,options={}){
    const input=el(type==='textarea'?'textarea':'input',null,type==='textarea'?options:{type,...options})
    const wrapper=el('label',label);wrapper.append(input);parent.append(wrapper)
    return input
  }
  function fields(parent){
    const row=el('div',null,{class:'fields'});parent.append(row);return row
  }
  function measurements(parent,point){
    table(parent,['Quantity','Calculated value'],[...model.ranges.map(([name,unit],i)=>[name,`${point.params[i]} ${unit}`]),...metricLabels.map((name,i)=>[name,formatted(point.values[i],i)])])
  }
  let quantumCanvas,quantumReadout
  panels.quantum={
    mount(){
      const card=panel('Oxide potential barrier')
      quantumCanvas=el('canvas',null,{class:'schematic','aria-label':'Oxide potential barrier relative to the injecting electron'})
      quantumReadout=el('div')
      card.append(quantumCanvas,quantumReadout)
      text(card,'The WKB result estimates transmission probability through the illustrative SiO₂ barrier. Current density would require a carrier supply and a transport model. The comparison uses a 3 nm oxide at the same gate bias.')
      actions(card,button('3 nm reference',()=>setParams([null,null,null,3])),button('0.8 nm oxide',()=>setParams([null,null,null,.8])),button('Barrier PNG',()=>png(quantumCanvas,'nanocore-barrier.png')))
      this.refresh(sample())
    },
    refresh(point){
      const [g,,,t]=point.params
      const overdrive=point.values[7],probability=point.values[5],reference=model.tunnel(g,3)
      quantumReadout.replaceChildren()
      table(quantumReadout,['Quantity','Estimate'],[
        ['Oxide thickness',t.toFixed(2)+' nm'],['Source-end barrier','3.10 eV'],['Barrier at opposite oxide interface',(3.1-overdrive).toFixed(2)+' eV'],
        ['Gate overdrive',overdrive.toFixed(2)+' V'],['Transmission probability',probability.toExponential(3)],['Relative to 3 nm oxide',(probability/reference).toExponential(3)+'×'],
      ])
      const points=[[0,0],[0,3.1],[t,3.1-overdrive],[t,0],[4,0]]
      drawPlot(quantumCanvas,[{points,color:colors[1]}],{xLabel:'Distance across oxide (nm)',yLabel:'Potential barrier (eV)'})
    },
  }
  let comparisons=[],comparisonNumbers,comparisonCanvas,comparisonMetric=0,comparisonAngle=.45,comparisonTilt=.45
  function drawComparison(point){
    const [g,d]=point.params
    const points=model.presets.map(([l,t])=>model.evaluate([g,d,l,t]))
    for(let i=0;i<comparisons.length;i++)miniDevice(comparisons[i],...model.presets[i],comparisonAngle,comparisonTilt)
    comparisonNumbers.replaceChildren()
    table(comparisonNumbers,['Quantity',...model.presets.map(([l])=>l+' nm')],[
      ['Gate length (nm)',...points.map(p=>p.params[2])],['Oxide thickness (nm)',...points.map(p=>p.params[3])],
      ...metricLabels.map((name,i)=>[name,...points.map(p=>formatted(p.values[i],i))]),
    ])
    drawPlot(comparisonCanvas,[{points:points.map(p=>[p.params[2],p.values[comparisonMetric]]).reverse(),color:colors[1]}],{xLabel:'Gate length in preset (nm)',yLabel:metricLabels[comparisonMetric],log:comparisonMetric===5})
  }
  panels.technology={
    mount(){
      const card=panel('90, 45 and 14 nm geometries')
      text(card,'Drag any device to rotate all three. These presets pair a shorter gate with a thinner oxide. They represent educational geometries.')
      const grid=el('div',null,{class:'cluster'});card.append(grid)
      comparisons=model.presets.map(([l,t])=>{
        const mini=panel(null,grid,'inset')
        mini.append(el('h3',`${l} nm gate · ${t} nm oxide`))
        const canvas=el('canvas',null,{class:'mini-device',tabindex:'0','aria-label':`${l} nm device. Use arrow keys to rotate all models.`})
        mini.append(canvas)
        let dragStart
        canvas.addEventListener('pointerdown',event=>{dragStart=[event.clientX,event.clientY,comparisonAngle,comparisonTilt];canvas.setPointerCapture(event.pointerId)})
        canvas.addEventListener('pointermove',event=>{
          if(!dragStart)return
          comparisonAngle=dragStart[2]+(event.clientX-dragStart[0])*.007
          comparisonTilt=Math.max(.08,Math.min(1.47,dragStart[3]+(event.clientY-dragStart[1])*.007))
          comparisons.forEach((node,i)=>miniDevice(node,...model.presets[i],comparisonAngle,comparisonTilt))
        })
        for(const type of ['pointerup','pointercancel'])canvas.addEventListener(type,()=>{dragStart=null})
        canvas.addEventListener('keydown',event=>{
          if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return
          event.preventDefault()
          if(event.key==='ArrowLeft'||event.key==='ArrowRight')comparisonAngle+=event.key==='ArrowLeft'?-.15:.15
          else comparisonTilt=Math.max(.08,Math.min(1.47,comparisonTilt+(event.key==='ArrowUp'?.12:-.12)))
          drawComparison(sample())
        })
        return canvas
      })
      comparisonNumbers=el('div');comparisonCanvas=el('canvas',null,{class:'plot','aria-label':'Drain current by preset gate length'})
      const metric=el('select',null,{'aria-label':'Comparison chart metric'})
      metricLabels.forEach((label,i)=>metric.append(el('option',label,{value:i})))
      metric.value=comparisonMetric
      metric.addEventListener('change',()=>{
        comparisonMetric=Number(metric.value)
        comparisonCanvas.setAttribute('aria-label',metricLabels[comparisonMetric]+' by preset gate length')
        drawComparison(sample())
      })
      actions(card,metric)
      card.append(comparisonCanvas,comparisonNumbers)
      text(card,'At the same bias, reducing length increases W/L and thinning the oxide increases capacitance per area. Both raise model current and DC power. For the full gate, area also decreases with length, so total oxide capacitance depends on the ratio L/tₒₓ. Thinner oxide increases the estimated field and WKB transmission.')
      actions(card,button('Reset cameras',()=>{comparisonAngle=.45;comparisonTilt=.45;drawComparison(sample())}),button('Comparison CSV',()=>{
        const [g,d]=sample().params
        csv('nanocore-technology.csv',[allHeader,...model.presets.map(([l,t])=>row(model.evaluate([g,d,l,t])))])
      }))
      drawComparison(sample())
    },
    refresh:drawComparison,
  }
  const storageKey='nanocore-obsidian-experiments-v1'
  let storageIssue=''
  let experiments=[]
  try{
    const stored=JSON.parse(localStorage.getItem(storageKey)??'[]')
    if(Array.isArray(stored))experiments=stored
  }catch(error){storageIssue='Saved experiments could not be read in this browser.'}
  function persist(){
    try{localStorage.setItem(storageKey,JSON.stringify(experiments));storageIssue=''}
    catch(error){storageIssue='Browser storage is unavailable or full. Export your results before closing this page.'}
  }
  function getExperiment(id){return experiments.find(item=>item.id===id)}
  app.recent=()=>[...experiments].reverse().slice(0,2)
  let notebook,activeId=null,recording=null,playbackTimer=0
  const recordingLimit=450
  function stopRecording(){
    if(!recording)return
    clearInterval(recording.timer);recording=null;persist()
  }
  function stopTimeline(){clearInterval(playbackTimer);playbackTimer=0}
  function addPoint(experiment,elapsed=null){
    const point=sample()
    experiment.points.push({...point,time:Date.now(),elapsed})
    persist()
    return point
  }
  function drawNotebook(){
    if(!notebook||!notebook.list.isConnected)return
    const {list,details,query,status}=notebook
    const filter=query.value.trim().toLowerCase()
    list.replaceChildren()
    for(const item of [...experiments].reverse()){
      if(!`${item.title} ${item.notes}`.toLowerCase().includes(filter))continue
      list.append(button(item.title,()=>{activeId=item.id;drawNotebook()},{'aria-pressed':String(activeId===item.id)}))
    }
    if(!list.childElementCount)list.append(el('p',filter?'No matching experiments.':'No experiments saved.'))
    const experiment=getExperiment(activeId)
    details.replaceChildren()
    status.textContent=storageIssue||(recording?'Recording changes every 300 ms.':'')
    if(!experiment)return
    const title=el('h3',experiment.title)
    details.append(title,el('p',`Created ${shortDate(experiment.created)}`))
    const edit=fields(details)
    const notes=labeled(edit,'Research notes','textarea',{maxlength:5000})
    notes.value=experiment.notes
    notes.addEventListener('change',()=>{experiment.notes=notes.value;persist();status.textContent=storageIssue||'Notes saved.'})
    actions(details,
      button('Record operating point',()=>{addPoint(experiment);drawNotebook()},{class:'primary'}),
      button(recording?.id===activeId?'Stop recording':'Start recording',()=>{
        if(recording?.id===activeId){stopRecording();drawNotebook();return}
        stopTimeline();stopRecording()
        const started=Date.now(),initial=addPoint(experiment,0)
        recording={id:experiment.id,started,last:initial.params.join(','),count:1}
        recording.timer=setInterval(()=>{
          const now=sample()
          const signature=now.params.join(',')
          if(signature===recording.last)return
          addPoint(experiment,Date.now()-started);recording.last=signature
          if(++recording.count>=recordingLimit){stopRecording();drawNotebook();status.textContent='Recording stopped at 450 changes.'}
          else if(notebook.list.isConnected)notebook.status.textContent=`Recording · ${recording.count} samples`
        },300)
        drawNotebook()
      }),
      button('Export CSV',()=>csv('nanocore-experiment.csv',[['Timestamp','Elapsed (ms)',...allHeader],...experiment.points.map(point=>[new Date(point.time).toISOString(),point.elapsed,...row(point)])])),
      button('Export JSON',()=>saveJSON('nanocore-experiment.json',experiment)),
      button('Use in report',()=>{reportDraft.title=experiment.title;reportDraft.observations=experiment.notes;reportDraft.comparison=experiment.points;open('reports')}),
      button('Delete experiment',()=>{
        if(!window.confirm(`Delete "${experiment.title}" and its recorded operating points?`))return
        if(recording?.id===experiment.id)stopRecording()
        stopTimeline()
        experiments=experiments.filter(item=>item.id!==experiment.id);activeId=null;persist();drawNotebook()
      }))
    if(experiment.points.length){
      const picks=fields(details)
      const selection=el('select',null,{'aria-label':'Recorded operating point'})
      experiment.points.forEach((point,i)=>selection.append(el('option',`${i+1} · ${shortDate(point.time)}`,{value:i})))
      selection.selectedIndex=experiment.points.length-1
      picks.append(selection)
      actions(details,button('Restore selected',()=>{
        stopDemo();setParams(experiment.points[Number(selection.value)].params);status.textContent='Operating point restored.'
      }),button('Play timeline',()=>{
        stopRecording();stopTimeline();stopDemo()
        let index=0
        const replay=()=>{
          if(index>=experiment.points.length){stopTimeline();status.textContent='Timeline complete.';return}
          const point=experiment.points[index]
          selection.selectedIndex=index
          setParams(point.params);status.textContent=`Playing point ${index+1} of ${experiment.points.length}`
          const next=experiment.points[++index]
          playbackTimer=setTimeout(replay,next?.elapsed>point.elapsed&&point.elapsed!=null?Math.min(2500,next.elapsed-point.elapsed):650)
        }
        replay()
      }),button('Pause timeline',()=>{stopTimeline();status.textContent='Timeline paused.'}))
      table(details,['Point','Time','Vɢꜱ (V)','Vᴅꜱ (V)','L (nm)','tₒₓ (nm)','Iᴅ (µA)','WKB P','DC power (µW)'],
        experiment.points.map((point,i)=>[i+1,shortDate(point.time),...point.params,formatted(point.values[0]),formatted(point.values[5],5),formatted(point.values[1])]))
    }
  }
  panels.history={
    mount(){
      const card=panel('Research notebook')
      const fieldRow=fields(card)
      const name=labeled(fieldRow,'Experiment name','text',{maxlength:100})
      const query=labeled(fieldRow,'Search experiments','search')
      const status=el('p',null,{class:'status',role:'status'})
      const list=el('div',null,{class:'actions'})
      const details=el('div',null,{class:'inset'})
      notebook={list,details,query,status}
      const create=()=>{
        const title=name.value.trim()
        if(!title){status.textContent='Enter an experiment name.';name.focus();return}
        const item={id:globalThis.crypto?.randomUUID?.()??String(Date.now())+'-'+Math.random(),title,notes:'',created:Date.now(),points:[]}
        experiments.push(item);activeId=item.id;name.value='';query.value='';persist();drawNotebook()
      }
      actions(card,button('Create experiment',create,{class:'primary'}))
      name.addEventListener('keydown',event=>{if(event.key==='Enter')create()})
      query.addEventListener('input',drawNotebook)
      card.append(status,list,details);drawNotebook()
    },
  }
  let sweeps=[]
  let sweepInputs,sweepCharts,sweepTable,sweepLegend,sweepStatus
  function sweepPlot(){
    sweepLegend.replaceChildren()
    for(const sweep of sweeps)sweepLegend.append(el('span',sweep.label,{style:`color:${sweep.color};margin-right:12px`}))
    const axis=sweeps[0]?.axis??Number(sweepInputs.axis.value)
    const [name,unit]=model.ranges[axis]
    for(const [i,metric] of [0,5,1].entries()){
      const series=sweeps.map(sweep=>({color:sweep.color,points:sweep.points.map(point=>[point.params[axis],point.values[metric]])}))
      if(series.length)drawPlot(sweepCharts[i],series,{xLabel:`${name} (${unit})`,yLabel:metricLabels[metric],log:metric===5})
      else fit(sweepCharts[i])
    }
    sweepTable.replaceChildren()
    if(sweeps.length)table(sweepTable,['Series',`${name} (${unit})`,'Iᴅ (µA)','WKB transmission','Power (µW)'],
      sweeps.flatMap(sweep=>sweep.points.map(point=>[sweep.label,point.params[axis],formatted(point.values[0]),formatted(point.values[5],5),formatted(point.values[1])])))
  }
  function runSweep(overlay){
    const {axis,start,end,step}=sweepInputs
    const index=Number(axis.value)
    const [,unit,min,max,modelStep]=model.ranges[index]
    const low=start.valueAsNumber,high=end.valueAsNumber,increment=step.valueAsNumber
    const aligned=value=>Math.abs(value/modelStep-Math.round(value/modelStep))<1e-7
    if(![low,high,increment].every(Number.isFinite)||low<min||high>max||low>=high||increment<modelStep||!aligned(low-min)||!aligned(high-min)||!aligned(increment)){
      sweepStatus.textContent=`Use ${min}–${max} ${unit} and increments aligned to ${modelStep} ${unit}. Increase the maximum above the minimum.`;return
    }
    if(overlay&&sweeps.length&&(sweeps[0].axis!==index||sweeps.length>=5)){
      sweepStatus.textContent='An overlay supports up to five sweeps of the same parameter. Start a new sweep to change axes.';return
    }
    const count=Math.floor((high-low)/increment+1e-8)+1
    if(count>500){sweepStatus.textContent='Choose a larger step for a maximum of 500 samples.';return}
    if(!overlay)sweeps=[]
    const points=[],base=sample().params
    for(let i=0;i<count;i++){
      const params=[...base];params[index]=Number((low+i*increment).toFixed(8));points.push(model.evaluate(params))
    }
    const label=`Sweep ${sweeps.length+1} · `+base.flatMap((v,i)=>i===index?[]:[`${v} ${ranges[i][1]}`]).join(' / ')
    sweeps.push({axis:index,label,color:colors[sweeps.length],points})
    sweepStatus.textContent=`${count} calculations added.`
    sweepPlot()
  }
  panels.sweep={
    mount(){
      const card=panel('Parameter sweep')
      const inputs=fields(card)
      const axis=el('select',null,{'aria-label':'Sweep parameter'})
      model.ranges.forEach(([name],i)=>axis.append(el('option',name,{value:i})))
      inputs.append(axis)
      const start=labeled(inputs,'Minimum','number'),end=labeled(inputs,'Maximum','number'),step=labeled(inputs,'Step','number')
      sweepInputs={axis,start,end,step}
      axis.value=sweeps[0]?.axis??0
      const defaults=()=>{
        const [,,min,max,delta]=model.ranges[Number(axis.value)]
        start.value=min;end.value=max;step.value=delta
        for(const control of [start,end]){control.min=min;control.max=max;control.step=delta}
        step.min=delta;step.step=delta
      }
      axis.addEventListener('change',defaults);defaults()
      actions(card,button('Run sweep',()=>runSweep(false),{class:'primary'}),button('Add overlay',()=>runSweep(true)),
        button('CSV',()=>{if(sweeps.length)csv('nanocore-sweeps.csv',[['Series',...allHeader],...sweeps.flatMap(sweep=>sweep.points.map(point=>[sweep.label,...row(point)]))])}),
        button('Clear',()=>{sweeps=[];sweepStatus.textContent='Sweeps cleared.';sweepPlot()}))
      sweepStatus=el('p',null,{class:'status',role:'status'})
      sweepLegend=el('div',null,{class:'actions'})
      const plots=el('div',null,{class:'sweep-plots'})
      sweepCharts=['Drain current','Transmission probability (log axis)','DC power'].map(label=>{
        const canvas=el('canvas',null,{class:'plot','aria-label':label})
        plots.append(canvas);return canvas
      })
      sweepTable=el('div');card.append(sweepStatus,sweepLegend,plots,sweepTable)
      text(card,'Each sweep captures the remaining three parameters at launch. The WKB axis uses logarithmic spacing.')
      sweepPlot()
    },
    refresh(){if(sweepCharts?.[0].isConnected)sweepPlot()},
  }
  const reportDraft={title:'NMOS operating-point study',objective:'Characterize the selected NMOS geometry and bias.',observations:'',conclusion:'',comparison:[]}
  let reportResults,reportComparison,reportPlots
  function drawReport(point){
    if(!reportResults?.isConnected)return
    reportResults.replaceChildren();measurements(reportResults,point)
    for(const [i,canvas] of reportPlots.entries())drawPlot(canvas,[{points:currentSeries(Boolean(i),point.params),color:colors[i]}],{
      xLabel:i?'Drain voltage (V)':'Gate voltage (V)',yLabel:'Drain current (µA)',threshold:i?null:vt,marker:[point.params[i],point.values[0]],
    })
    const [g,d]=point.params
    const comparePoints=reportDraft.comparison.length?reportDraft.comparison:model.presets.map(([l,t])=>model.evaluate([g,d,l,t]))
    reportComparison.replaceChildren()
    table(reportComparison,['Point','Gate length (nm)','Oxide (nm)','Iᴅ (µA)','Power (µW)','WKB P'],
      comparePoints.map((item,i)=>[item.time?shortDate(item.time):`Preset ${i+1}`,item.params[2],item.params[3],formatted(item.values[0]),formatted(item.values[1]),formatted(item.values[5],5)]))
  }
  panels.reports={
    mount(){
      const card=panel('NANOCORE · Research report')
      const created=new Date()
      text(card,`${created.toLocaleString()} · Computational educational estimates`)
      const inputSection=el('div',null,{class:'no-print form-wide'})
      const inputs=fields(inputSection)
      const output=el('div')
      const entries=[
        ['title','Experiment title','text'],['objective','Objective','textarea'],['observations','Observations','textarea'],['conclusion','Conclusions','textarea'],
      ]
      entries.forEach(([key,name,type])=>{
        const control=labeled(inputs,name,type,{maxlength:5000})
        control.value=reportDraft[key]
        const label=el('p',`${name} · ${control.value||'—'}`)
        control.addEventListener('input',()=>{reportDraft[key]=control.value;label.textContent=`${name} · ${control.value||'—'}`})
        output.append(label)
      })
      actions(inputSection,button('Print / PDF',()=>window.print(),{class:'primary'}),
        button('CSV',()=>csv('nanocore-report.csv',[['Label',...allHeader],['Live',...row(sample())],...reportDraft.comparison.map((p,i)=>[`Saved ${i+1}`,...row(p)])])),
        button('JSON',()=>saveJSON('nanocore-report.json',{...reportDraft,created:created.toISOString(),result:sample(),scope:'Computational educational estimates'})),
        button('Transfer PNG',()=>png(reportPlots[0],'nanocore-report-transfer.png')),button('Output PNG',()=>png(reportPlots[1],'nanocore-report-output.png')))
      card.append(inputSection,output)
      card.append(el('h3','Device configuration and calculated results'))
      reportResults=el('div');card.append(reportResults)
      const grid=el('div',null,{class:'sweep-plots'})
      reportPlots=['Transfer characteristic','Output characteristic'].map(label=>{
        const canvas=el('canvas',null,{class:'plot','aria-label':label})
        grid.append(canvas);return canvas
      })
      card.append(grid,el('h3','Comparison'));reportComparison=el('div');card.append(reportComparison)
      card.append(el('h3','Assumptions and scientific limitations'))
      text(card,'The square-law model uses a fixed 0.45 V threshold, 100 nm width, 0.02 m²/(V·s) mobility and relative oxide permittivity of 3.9. WKB uses a 3.1 eV SiO₂ barrier and effective mass 0.5 mₑ.')
      text(card,'The idealized calculation omits short-channel effects, subthreshold current, velocity saturation, temperature dependence and dynamic charging. WKB estimates barrier transmission per incident carrier. Industrial TCAD and experimental measurements require independent calibration.')
      drawReport(sample())
    },
    refresh:drawReport,
  }
  app.start=()=>open('overview')
})()
