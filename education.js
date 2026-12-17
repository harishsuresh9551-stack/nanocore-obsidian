(function () {
  'use strict'
  const {panels,el,button,panel,actions,table,formatted,insight,open,model,miniDevice,refresh}=NanocoreApp
  const lessons=[
    ['Transistor ON/OFF switching','Identify the gate voltage needed to create an inversion channel.','Gate bias sets the surface charge through the oxide.',[0,.5,45,1.5],[
      ['Set the gate to 0 V and observe the current.',[0],'Cutoff and zero current.'],
      ['Raise the gate to 1.10 V while keeping drain bias fixed.',[1.1],'An inversion channel and positive drain current.'],
    ],'A gate-controlled channel gives the NMOS its switching action.','The square-law model omits subthreshold current.'],
    ['Threshold voltage identification','Locate the threshold by stepping through the cutoff boundary.','Threshold is fixed at 0.45 V in this model.',[.40,.5,45,1.5],[
      ['Set the gate just below threshold.',[.44],'Cutoff.'],
      ['Set the gate to the threshold.',[.45],'Zero modeled inversion overdrive.'],
      ['Raise the gate one 0.01 V step.',[.46],'Positive current in saturation.'],
    ],'The modeled current first becomes positive above 0.45 V.','Real devices show a gradual subthreshold transition.'],
    ['Linear and saturation region analysis','Cross the boundary at Vᴅꜱ = Vɢꜱ − Vₜₕ.','The gate overdrive is 0.65 V at the initial gate bias.',[1.1,.1,45,1.5],[
      ['Set drain bias to 0.25 V.',[null,.25],'Linear operation.'],
      ['Increase drain bias to 0.65 V.',[null,.65],'The boundary of saturation.'],
      ['Increase drain bias to 1.20 V.',[null,1.2],'The modeled current remains at the saturation value.'],
    ],'Drain bias raises current below the boundary. Gate overdrive controls saturated current.','The model omits channel-length modulation.'],
    ['Gate length scaling','Measure the modeled inverse dependence on gate length.','Only length varies at the same oxide and biases.',[1.1,.5,90,1.5],[
      ['Set the gate length to 90 nm.',[null,null,90],'Reference current.'],
      ['Halve the gate length to 45 nm.',[null,null,45],'Approximately twice the current at fixed bias.'],
    ],'The W/L factor doubles when length halves at fixed width.','Mobility, threshold and velocity saturation stay idealized across geometries.'],
    ['Oxide thickness and tunnelling','Compare WKB transmission under fixed gate bias.','In the WKB exponent, the barrier width scales with oxide thickness.',[1.1,.5,45,3],[
      ['Set the oxide to 3 nm.',[null,null,null,3],'Low reference transmission.'],
      ['Reduce the oxide to 0.8 nm.',[null,null,null,.8],'Transmission grows by many orders of magnitude.'],
    ],'A narrower barrier increases the per-carrier probability of transmission.','A leakage-current estimate also needs carrier availability and transport.'],
    ['Current and power comparison','Compare the effects of drain bias on current and power.','DC power equals drain current times drain voltage.',[1.1,.7,45,1.5],[
      ['Set drain bias to 0.70 V.',[null,.7],'Saturation with finite DC power.'],
      ['Double the drain bias to 1.40 V.',[null,1.4],'The model holds Iᴅ constant and doubles power.'],
    ],'Higher drain bias can increase dissipation even when current has saturated.','The DC calculation omits temperature feedback and switching loss.'],
  ]
  let lessonIndex=0,stepIndex=0,guidedResult,guidedProgress,guidedDetail,guidedData=[]
  function drawGuidedStep(){
    const [title,objective,background,initial,steps,conclusion,limit]=lessons[lessonIndex]
    guidedDetail.replaceChildren(el('h3',title),el('p',objective),el('p',background),
      el('p','Initial configuration · '+initial.map((value,i)=>`${value} ${model.ranges[i][1]}`).join(' / ')))
    guidedProgress.max=steps.length
    guidedProgress.value=guidedData.length
    if(stepIndex===steps.length){
      guidedDetail.append(el('h3','Conclusion'),el('p',conclusion),el('p',limit))
    }else{
      const [instruction,params,expected]=steps[stepIndex]
      guidedDetail.append(el('h3',`Step ${stepIndex+1} of ${steps.length}`),el('p',instruction),el('p',`Expected observation · ${expected}`))
      actions(guidedDetail,button('Apply step settings',()=>setParams(params)),button('Record and continue',()=>{
        guidedData.push(sample());stepIndex++;drawGuidedStep()
      },{class:'primary'}))
    }
    if(guidedData.length)table(guidedDetail,['Step','Region','Current (µA)','Power (µW)','WKB P'],guidedData.map((point,i)=>[i+1,point.region,formatted(point.values[0]),formatted(point.values[1]),formatted(point.values[5],5)]))
  }
  panels.guided={
    mount(){
      const card=panel('Guided laboratory')
      const selector=el('select',null,{'aria-label':'Select guided experiment'})
      lessons.forEach(([title],i)=>selector.append(el('option',`${i+1}. ${title}`,{value:i})))
      selector.value=lessonIndex
      const reset=()=>{stepIndex=0;guidedData=[];stopDemo();setParams(lessons[lessonIndex][3]);drawGuidedStep()}
      selector.addEventListener('change',()=>{lessonIndex=Number(selector.value);reset()})
      actions(card,selector,button('Reset experiment',reset))
      guidedProgress=el('progress',null,{'aria-label':'Experiment progress'})
      guidedDetail=el('div',null,{class:'inset'})
      guidedResult=el('p',null,{role:'status'})
      card.append(guidedProgress,guidedDetail,guidedResult);drawGuidedStep();this.refresh(sample())
    },
    refresh(point){
      guidedResult.textContent=`Live result · ${point.region} · ${formatted(point.values[0])} µA · ${formatted(point.values[1])} µW · WKB ${formatted(point.values[5],5)}`
    },
  }
  const topics=[
    ['Introduction to nanotechnology','Nanotechnology studies and engineers structures whose relevant dimensions are measured in nanometres.','At these dimensions, surfaces, interfaces, electrostatics and quantum transport can dominate device behaviour.'],
    ['Atoms and nanometres','One nanometre is one billionth of a metre. A gate only a few nanometres thick spans a small number of atomic spacings.','The silicon lattice constant is about half a nanometre. The microscope view uses a schematic lattice and exaggerated geometry.'],
    ['Semiconductor fundamentals','Doping controls whether electrons or holes are the predominant carriers in silicon.','Donors make n-type regions and acceptors make p-type regions. The laboratory device uses heavily doped n⁺ source and drain in a p-type body.'],
    ['What is a MOSFET?','A metal–oxide–semiconductor field-effect transistor uses gate voltage to control current between source and drain.','The gate and body are capacitively coupled across the dielectric. Surface potential sets the carrier concentration at the interface.'],
    ['NMOS transistor architecture','A gate and thin oxide sit above p-type silicon between two n⁺ regions.','The source, drain and body define the junctions and biases. An inversion layer electrically connects the n⁺ regions above threshold.'],
    ['Source, gate and drain','The source supplies electrons, the gate controls the channel, and the drain collects electrons.','Vɢꜱ and Vᴅꜱ are referenced to the source. Conventional current is opposite to the electron drift direction.'],
    ['Gate oxide','The oxide separates the gate electrode from the silicon.','The ideal oxide capacitance per area is εₒₓ/tₒₓ. Reducing thickness increases coupling and modeled tunnelling.'],
    ['Inversion channel','A positive gate voltage can attract enough electrons to form a conducting region just under the oxide.','Past threshold, the ideal inversion charge scales with local overdrive. Positive drain bias lowers local overdrive toward the drain.'],
    ['Threshold voltage','The model begins to form an inversion channel above 0.45 V.','Real threshold depends on device geometry, doping, capacitance, body bias and the extraction method.'],
    ['Cutoff region','At or below threshold the ideal model gives zero drain current.','The approximation omits weak-inversion conduction and other leakage mechanisms.'],
    ['Linear region','A conducting channel spans the device and drain current rises with drain bias.','For 0 ≤ Vᴅꜱ < Vᴏᴠ, Iᴅ = β(VᴏᴠVᴅꜱ − Vᴅꜱ²/2).'],
    ['Saturation region','When drain bias reaches gate overdrive, the channel pinches off near the drain.','The square-law current becomes βVᴏᴠ²/2. Additional drain bias drops across the pinch-off region in this approximation.'],
    ['Quantum tunnelling','Some carriers can pass through a thin insulating barrier by quantum transmission.','The WKB approximation integrates the imaginary wavevector through the modeled oxide barrier, making transmission exponentially sensitive to thickness.'],
    ['Semiconductor scaling','Shorter gates can increase the model current. Thinner oxide strengthens coupling and increases tunnelling.','Commercial nodes use complex device architectures, alternative dielectrics and process-specific geometry. The presets only illustrate parameter trends.'],
    ['Limitations of simplified models','This lab illustrates model behaviour under controlled settings.','Industrial TCAD and laboratory characterization use calibrated geometry, transport and material data. This lab uses a constant-mobility square-law model and a separate source-end WKB estimate.'],
  ]
  let learningIndex=0,learningAdvanced=false,learningCanvas,learningBody
  function drawLearning(){
    const [title,basic,advanced]=topics[learningIndex]
    learningBody.replaceChildren(el('h3',title),el('p',learningAdvanced?advanced:basic))
    miniDevice(learningCanvas,L,T,.48,.45)
  }
  panels.learning={
    mount(){
      const card=panel('Explore the NMOS')
      const topic=el('select',null,{'aria-label':'Learning topic'})
      topics.forEach(([name],i)=>topic.append(el('option',name,{value:i})))
      topic.value=learningIndex
      topic.addEventListener('change',()=>{learningIndex=Number(topic.value);drawLearning()})
      const level=el('select',null,{'aria-label':'Explanation level'})
      level.append(el('option','Beginner',{value:'0'}),el('option','Advanced',{value:'1'}));level.value=learningAdvanced?'1':'0'
      level.addEventListener('change',()=>{learningAdvanced=level.value==='1';drawLearning()})
      actions(card,topic,level)
      learningCanvas=el('canvas',null,{class:'mini-device','aria-label':'Live educational diagram of the NMOS device'})
      learningBody=el('div',null,{class:'inset'})
      card.append(learningCanvas,learningBody)
      actions(card,button('Gate below threshold',()=>setParams([0])),button('Form inversion channel',()=>setParams([1.1])),button('Open 3D laboratory',()=>open('device')))
      drawLearning()
    },
    refresh(){if(learningCanvas?.isConnected)drawLearning()},
  }
  panels.films={
    mount(){
      const studio=panel('Inside the transistor')
      studio.classList.add('film-library')
      studio.append(el('p','MOSFET', {class:'film-title'}),el('p','An animated tour of the device layer stack and gate-controlled switching.'))
      const available=Boolean(window.live3D)
      actions(studio,button('▷ Play Anatomy',()=>{ $('backfilm').click();$('anatomy').click() },available?{class:'primary'}:{disabled:''}),
        button('▷ Play Switching',()=>{ $('backfilm').click();$('switching').click() },available?{}:{disabled:''}))
      if(!available)studio.append(el('p','The original animated film requires WebGL 2 with graphics acceleration.'))
      table(studio,['Chapter','Start','Contents'],[['Anatomy','00:00','Layer stack and Si/SiO₂ interface'],['Switching','00:27','Turn-on, inversion and conduction']])
      studio.append(el('p','Original film credit · IEEE Nanotechnology Council (as shown in the supplied title card).'))
    },
  }
  panels.docs={
    mount(){
      const card=panel('Model documentation')
      const notes=[
        ['Threshold and operating region','Vₒᵥ = max(0, Vɢꜱ − Vₜₕ), with Vₜₕ = 0.45 V. At or below threshold the device is in cutoff. Above threshold it is linear for Vᴅꜱ < Vₒᵥ and saturated at or above Vₒᵥ.'],
        ['Square-law current','Let x = min(Vᴅꜱ, Vₒᵥ) and β = µεₒₓW/(tₒₓL). Then Iᴅ = βx(Vₒᵥ − x/2). Width is 100 nm, mobility is 0.02 m²/(V·s), and oxide relative permittivity is 3.9.'],
        ['WKB transmission','A linear potential profile across SiO₂ is integrated using its mean square-root barrier. The source-end barrier is 3.1 eV and effective mass is 0.5 times electron mass. P ≈ exp(−2∫√(2m*U)/ℏ dx).'],
        ['Derived quantities','DC power = IᴅVᴅꜱ. Static resistance = Vᴅꜱ/Iᴅ when Iᴅ > 0. Transconductance = β min(Vᴅꜱ,Vₒᵥ). Source-end field ≈ Vₒᵥ/tₒₓ. Total ideal oxide capacitance is εₒₓWL/tₒₓ.'],
        ['Scientific limitations','The model assumes long-channel square-law behaviour with fixed mobility and threshold. It omits subthreshold transport, channel-length modulation, velocity saturation and temperature variation. WKB gives transmission probability. NANOCORE is an educational tool and has no industrial TCAD validation.'],
        ['Credits','The original NANOCORE Nano Transistor Lab supplied with this project contributed the scientific equations, device and circuit visualizations, and animated film. The supplied film credits the IEEE Nanotechnology Council on its original title card.'],
      ]
      for(const [title,text] of notes)card.append(el('h3',title),el('p',text))
      actions(card,button('Pinned operating point',()=>open('values')),button('Open research report',()=>open('reports')))
    },
  }
  NanocoreApp.start()
})()
