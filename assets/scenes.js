
(()=>{
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer=window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const lerp=(a,b,t)=>a+(b-a)*t;

  // Smooth, organic color blending between each consecutive scene.
  const main=$('main');
  const sceneSections=main?$$(':scope > section',main):[];
  sceneSections.forEach((section,index)=>{
    if(index===0)return;
    const from=getComputedStyle(sceneSections[index-1]).backgroundColor;
    const to=getComputedStyle(section).backgroundColor;
    section.style.setProperty('--flow-from',from);
    section.style.setProperty('--flow-to',to);
  });

  // A fixed-length pendant with a continuously damped swing and a separate,
  // time-based light envelope. Pointer entry/exit never toggles the lamp itself.
  const hero=$('.hero'),lampRig=$('.lamp-rig'),lampCord=$('.lamp-cord-layer'),lampBeam=$('.lamp-beam');
  const cordLine=$('#lamp-cord-line'),cordShadow=$('#lamp-cord-shadow'),cordGlint=$('#lamp-cord-glint'),ceilingPlate=$('#lamp-ceiling-plate');
  const lampInnerGlow=$('.lamp-inner-glow'),lampEmissionSoft=$('.lamp-emission-soft'),lampEmissionMid=$('.lamp-emission-mid'),lampEmissionHot=$('.lamp-emission-hot'),lampEmissionCore=$('.lamp-emission-core');
  let lampFrame=0,lastLampFrame=0,pointerActive=false,targetPointer=null;
  let pendulumAngle=0,pendulumVelocity=0,aimAngle=0,lightLevel=0;
  let beamLengthCurrent=190,beamWidthCurrent=120;
  let lightStartLevel=0,lightTargetLevel=0,lightTransitionStart=0,lightTransitionDuration=0;
  let lightTransitioning=false,lightTargetActive=false;
  const cordLength=84;
  const maxSwing=34*Math.PI/180;
  if(hero&&lampRig&&lampCord&&cordLine){
    const getAnchor=(width)=>({x:width*.78,y:7});
    const makeCordPath=(anchor,pivot,angularVelocity=0)=>{
      const dx=pivot.x-anchor.x,dy=pivot.y-anchor.y;
      const distance=Math.max(1,Math.hypot(dx,dy));
      const nx=-dy/distance,ny=dx/distance;
      const flex=(angularVelocity===0?0.45:Math.sign(angularVelocity)*(0.55+Math.min(1.3,Math.abs(angularVelocity)*3)));
      const c1x=anchor.x+dx*.32+nx*flex*.38;
      const c1y=anchor.y+dy*.32+ny*flex*.38;
      const c2x=anchor.x+dx*.68+nx*flex;
      const c2y=anchor.y+dy*.68+ny*flex;
      return `M ${anchor.x.toFixed(2)} ${anchor.y.toFixed(2)} C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${pivot.x.toFixed(2)} ${pivot.y.toFixed(2)}`;
    };
    const wrapDegrees=(value)=>((value%360)+540)%360-180;
    // A reversible, time-based fade. Every new transition starts from the
    // exact current brightness, so quick enter/leave movements cannot snap.
    const setLightTarget=(active)=>{
      if(lightTargetActive===active)return;
      lightStartLevel=lightLevel;
      lightTargetLevel=active?.92:0;
      lightTransitionStart=performance.now();
      lightTransitionDuration=active?2000:3000;
      lightTargetActive=active;
      lightTransitioning=true;
    };
    const paintLamp=(time)=>{
      const r=hero.getBoundingClientRect();
      const width=r.width,height=r.height;
      const anchor=getAnchor(width);
      if(!targetPointer)targetPointer={x:anchor.x,y:anchor.y+cordLength+180};
      lampCord.setAttribute('viewBox',`0 0 ${width.toFixed(1)} ${height.toFixed(1)}`);
      ceilingPlate.setAttribute('x',(anchor.x-22).toFixed(2));

      const px=clamp(targetPointer.x,0,width),py=clamp(targetPointer.y,0,height);
      const dt=lastLampFrame?Math.min(40,time-lastLampFrame):16;
      const seconds=dt/1000;
      lastLampFrame=time;

      const dxFromAnchor=px-anchor.x,dyFromAnchor=py-anchor.y;
      const desiredSwing=pointerActive
        ?clamp(Math.atan2(dxFromAnchor,Math.max(34,dyFromAnchor)),-maxSwing,maxSwing)
        :0;
      // Soft pendulum: low acceleration and high damping avoid a sharp chase or snap-back.
      const stiffness=pointerActive?1.05:.72;
      const damping=pointerActive?2.15:1.95;
      const acceleration=(desiredSwing-pendulumAngle)*stiffness-pendulumVelocity*damping;
      pendulumVelocity+=acceleration*seconds;
      pendulumAngle+=pendulumVelocity*seconds;
      if(pendulumAngle>maxSwing){pendulumAngle=maxSwing;pendulumVelocity=Math.min(0,pendulumVelocity)*.35;}
      if(pendulumAngle< -maxSwing){pendulumAngle=-maxSwing;pendulumVelocity=Math.max(0,pendulumVelocity)*.35;}
      if(!pointerActive&&Math.abs(pendulumAngle)<.00045&&Math.abs(pendulumVelocity)<.001){pendulumAngle=0;pendulumVelocity=0;}

      const pivot={x:anchor.x+Math.sin(pendulumAngle)*cordLength,y:anchor.y+Math.cos(pendulumAngle)*cordLength};
      const path=makeCordPath(anchor,pivot,pendulumVelocity);
      cordLine.setAttribute('d',path);
      cordShadow.setAttribute('d',path);
      cordGlint.setAttribute('d',makeCordPath({x:anchor.x-.65,y:anchor.y+1},{x:pivot.x-.65,y:pivot.y-1},pendulumVelocity));
      lampRig.style.left=(pivot.x-75)+'px';
      lampRig.style.top=(pivot.y-69)+'px';
      hero.classList.add('lamp-following');

      let aimTarget=0;
      if(pointerActive){
        const aimDx=px-pivot.x,aimDy=py-pivot.y;
        if(Math.hypot(aimDx,aimDy)>3)aimTarget=-Math.atan2(aimDx,aimDy)*180/Math.PI;
      }
      const aimDelta=wrapDegrees(aimTarget-aimAngle);
      const aimTau=pointerActive?1.15:3.2;
      aimAngle+=aimDelta*(1-Math.exp(-seconds/aimTau));
      if(!pointerActive&&Math.abs(aimDelta)<.025)aimAngle=0;

      const theta=aimAngle*Math.PI/180;
      const sourceX=pivot.x-36*Math.sin(theta);
      const sourceY=pivot.y+36*Math.cos(theta);
      // Smooth the beam geometry too. The cursor target can move instantly,
      // but the light cone must never snap between a short and a long shape.
      const targetBeamDistance=Math.max(165,Math.hypot(px-sourceX,py-sourceY));
      const beamLengthEase=1-Math.exp(-seconds/1.05);
      beamLengthCurrent+=(targetBeamDistance-beamLengthCurrent)*beamLengthEase;
      const targetBeamWidth=clamp(beamLengthCurrent*.36,120,390);
      const beamWidthEase=1-Math.exp(-seconds/.95);
      beamWidthCurrent+=(targetBeamWidth-beamWidthCurrent)*beamWidthEase;
      hero.style.setProperty('--aim-angle',aimAngle.toFixed(3)+'deg');
      hero.style.setProperty('--beam-angle',aimAngle.toFixed(3)+'deg');
      hero.style.setProperty('--lamp-origin-x',sourceX.toFixed(2)+'px');
      hero.style.setProperty('--lamp-origin-y',sourceY.toFixed(2)+'px');
      hero.style.setProperty('--beam-length',beamLengthCurrent.toFixed(2)+'px');
      hero.style.setProperty('--beam-width',beamWidthCurrent.toFixed(2)+'px');

      // Smoothstep envelope with explicit durations: 2s fade-in, 3s fade-out.
      // Re-entry reverses from the current value instead of restarting at full power.
      if(lightTransitioning){
        const progress=clamp((time-lightTransitionStart)/lightTransitionDuration,0,1);
        const eased=progress*progress*(3-2*progress);
        lightLevel=lightStartLevel+(lightTargetLevel-lightStartLevel)*eased;
        if(progress>=1){lightLevel=lightTargetLevel;lightTransitioning=false;}
      }
      if(lampBeam){
        lampBeam.style.opacity=(lightLevel*.82).toFixed(5);
        lampBeam.style.filter=`blur(${(31+lightLevel*11).toFixed(1)}px) saturate(${(1+lightLevel*.12).toFixed(3)})`;
      }
      if(lampInnerGlow)lampInnerGlow.style.opacity=(lightLevel*.96).toFixed(5);
      if(lampEmissionSoft)lampEmissionSoft.style.opacity=(lightLevel*.28).toFixed(5);
      if(lampEmissionMid)lampEmissionMid.style.opacity=(lightLevel*.74).toFixed(5);
      if(lampEmissionHot)lampEmissionHot.style.opacity=(lightLevel*.96).toFixed(5);
      if(lampEmissionCore)lampEmissionCore.style.opacity=(lightLevel*.92).toFixed(5);
      hero.classList.toggle('lamp-active',lightLevel>.003);

      const pendulumMoving=Math.abs(desiredSwing-pendulumAngle)>.00045||Math.abs(pendulumVelocity)>.001;
      const aimMoving=Math.abs(aimDelta)>.045;
      const lightMoving=lightTransitioning;
      const beamMoving=Math.abs(targetBeamDistance-beamLengthCurrent)>.6||Math.abs(targetBeamWidth-beamWidthCurrent)>.6;
      if(pendulumMoving||aimMoving||lightMoving||beamMoving){lampFrame=requestAnimationFrame(paintLamp);}
      else{lampFrame=0;lastLampFrame=0;}
    };
    const queueLamp=()=>{if(!lampFrame)lampFrame=requestAnimationFrame(paintLamp);};
    const moveLamp=(event)=>{
      const r=hero.getBoundingClientRect();
      targetPointer={x:clamp(event.clientX-r.left,0,r.width),y:clamp(event.clientY-r.top,0,r.height)};
      if(!pointerActive)setLightTarget(true);
      pointerActive=true;
      queueLamp();
    };
    const resetLamp=()=>{
      const r=hero.getBoundingClientRect(),anchor=getAnchor(r.width);
      if(pointerActive)setLightTarget(false);
      pointerActive=false;
      // Keep the last pointer position while the lamp returns and the beam fades.
      // Resetting it here used to collapse the beam in a single frame.
      queueLamp();
    };
    if(finePointer&&!reduce){
      hero.addEventListener('pointerenter',moveLamp,{passive:true});
      hero.addEventListener('pointermove',moveLamp,{passive:true});
      hero.addEventListener('pointerleave',resetLamp,{passive:true});
      hero.addEventListener('pointercancel',resetLamp,{passive:true});
      window.addEventListener('blur',resetLamp,{passive:true});
      const r=hero.getBoundingClientRect(),anchor=getAnchor(r.width);
      targetPointer={x:anchor.x,y:Math.min(r.height-80,anchor.y+cordLength+180)};
      queueLamp();
      window.addEventListener('resize',()=>{
        const bounds=hero.getBoundingClientRect();
        if(!pointerActive){const a=getAnchor(bounds.width);targetPointer={x:a.x,y:Math.min(bounds.height-80,a.y+cordLength+180)};}
        queueLamp();
      },{passive:true});
    }
  }

  // The whole first-screen copy uses the same subtle, fabric-like letter response.
  const heroName=$('.hero-name'),heroCopy=$('.hero-copy');
  const allReactiveLetters=[];
  if(heroName){
    heroName.setAttribute('aria-label','Masih Roughani');
    const nameRows=$$(':scope > span, :scope > em',heroName);
    nameRows.forEach(row=>{
      const value=row.textContent;
      row.textContent='';
      Array.from(value).forEach((character,index)=>{
        const letter=document.createElement('span');
        letter.className='name-char';letter.textContent=character;
        letter.style.setProperty('--char-index',index);
        letter.setAttribute('aria-hidden','true');
        row.appendChild(letter);allReactiveLetters.push(letter);
      });
      row.setAttribute('aria-hidden','true');
    });
  }
  if(heroCopy){
    const textTargets=$$('.hero-eyebrow,.hero-tagline,.hero-description,.hero-actions a,.hero-footnote span',heroCopy);
    textTargets.forEach(element=>{
      const accessibleText=element.textContent.replace(/\s+/g,' ').trim();
      if(accessibleText)element.setAttribute('aria-label',accessibleText);
      const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
      const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
      nodes.forEach(node=>{
        const value=node.nodeValue;
        if(!value)return;
        const fragment=document.createDocumentFragment();
        const run=document.createElement('span');
        run.className='fabric-run';
        const parts=value.split(/(\s+)/);
        let charIndex=0;
        parts.forEach(part=>{
          if(!part)return;
          if(/^\s+$/.test(part)){run.appendChild(document.createTextNode(part));return;}
          const word=document.createElement('span');
          word.className='fabric-word';
          Array.from(part).forEach(character=>{
            const letter=document.createElement('span');
            letter.className='fabric-char';letter.textContent=character;
            letter.style.setProperty('--char-index',charIndex++);
            letter.setAttribute('aria-hidden','true');
            word.appendChild(letter);allReactiveLetters.push(letter);
          });
          run.appendChild(word);
        });
        fragment.appendChild(run);
        node.parentNode.replaceChild(fragment,node);
      });
    });
  }
  if(finePointer&&!reduce&&allReactiveLetters.length){
    let textRaf=0,lastX=0,lastY=0;
    const reactToCopy=(event)=>{
      lastX=event.clientX;lastY=event.clientY;
      if(textRaf)cancelAnimationFrame(textRaf);
      textRaf=requestAnimationFrame(()=>{
        allReactiveLetters.forEach(letter=>{
          const rect=letter.getBoundingClientRect();
          const dx=lastX-(rect.left+rect.width/2),dy=lastY-(rect.top+rect.height/2);
          const distance=Math.hypot(dx,dy);
          const isName=letter.classList.contains('name-char');
          const radius=isName?390:250;
          const strength=Math.max(0,1-distance/radius);
          let scale=isName?1:.72;
          if(letter.parentElement&&letter.parentElement.tagName==='EM')scale*=.62;
          const tx=distance?clamp(dx/distance*strength*2.7*scale,-2.7*scale,2.7*scale):0;
          const ty=distance?clamp(dy/distance*strength*1.8*scale,-1.8*scale,1.8*scale):0;
          const rotation=clamp(dx/radius*strength*.85*scale,-.85*scale,.85*scale);
          letter.style.setProperty('--name-x',tx.toFixed(2)+'px');
          letter.style.setProperty('--name-y',ty.toFixed(2)+'px');
          letter.style.setProperty('--name-r',rotation.toFixed(2)+'deg');
        });
      });
    };
    const resetCopy=()=>{
      if(textRaf)cancelAnimationFrame(textRaf);
      allReactiveLetters.forEach(letter=>{
        letter.style.setProperty('--name-x','0px');
        letter.style.setProperty('--name-y','0px');
        letter.style.setProperty('--name-r','0deg');
      });
    };
    hero.addEventListener('pointermove',reactToCopy,{passive:true});
    hero.addEventListener('pointerleave',resetCopy,{passive:true});
  }

  // Identity-only orbital filament. At rest it travels around the whole section;
  // on hover it eases after the pointer, then forms a separate rotating ring around it.
  const identitySection=$('#identity'),threadCanvas=$('[data-identity-thread]');
  if(identitySection&&threadCanvas&&!reduce){
    const ctx=threadCanvas.getContext('2d',{alpha:true});
    if(ctx){
      let width=1,height=1,dpr=1,frame=0,lastTime=0,inside=false,returning=false,circleMode=false;
      let threadVisible=!('IntersectionObserver' in window);
      let orbitAngle=-Math.PI*.42,swirlAngle=0,loopLevel=0;
      let lastPointerX=0,lastPointerY=0;
      const head={x:0,y:0,vx:0,vy:0};
      const target={x:0,y:0};
      let samples=[];
      let lastTangent={x:1,y:0};
      const sectionRect=()=>identitySection.getBoundingClientRect();
      const orbitGeometry=()=>({
        cx:width*.5,cy:height*.5,
        rx:Math.max(90,width*.465),ry:Math.max(82,height*.435)
      });
      const orbitPoint=(angle)=>{
        const g=orbitGeometry();
        return {x:g.cx+g.rx*Math.cos(angle),y:g.cy+g.ry*Math.sin(angle)};
      };
      const orbitSpan=()=>{
        const g=orbitGeometry();
        return clamp(330/((g.rx+g.ry)*.5),.42,.96);
      };
      const seedOrbitSamples=(angle)=>{
        const count=46,span=orbitSpan();
        samples=[];
        for(let i=0;i<count;i++){
          const a=angle-span*i/(count-1),pt=orbitPoint(a);
          samples.push({x:pt.x,y:pt.y});
        }
      };
      const resizeThread=()=>{
        const r=sectionRect();
        width=Math.max(1,r.width);height=Math.max(1,r.height);
        dpr=Math.min(1.5,window.devicePixelRatio||1,Math.sqrt(2200000/(width*height)));
        threadCanvas.width=Math.round(width*dpr);
        threadCanvas.height=Math.round(height*dpr);
        threadCanvas.style.width=width+'px';threadCanvas.style.height=height+'px';
        ctx.setTransform(dpr,0,0,dpr,0,0);
        if(!inside&&!returning){
          const p=orbitPoint(orbitAngle);head.x=p.x;head.y=p.y;head.vx=head.vy=0;
          seedOrbitSamples(orbitAngle);
        }else{
          target.x=clamp(target.x,0,width);target.y=clamp(target.y,0,height);
        }
        queueThread();
      };
      const pushSample=(x,y)=>{
        const previous=samples[0]||{x:head.x,y:head.y};
        const dx=x-previous.x,dy=y-previous.y,dist=Math.hypot(dx,dy);
        if(dist<1.35)return;
        const count=Math.max(1,Math.ceil(dist/4.5));
        for(let i=1;i<=count;i++){
          const t=i/count;
          samples.unshift({x:previous.x+dx*t,y:previous.y+dy*t});
        }
        let length=0;
        for(let i=0;i<samples.length-1;i++){
          length+=Math.hypot(samples[i+1].x-samples[i].x,samples[i+1].y-samples[i].y);
          if(length>338){samples.length=i+2;break;}
        }
        if(samples.length>96)samples.length=96;
      };
      const drawOrbitGuide=(time)=>{
        const g=orbitGeometry();
        ctx.save();ctx.beginPath();ctx.ellipse(g.cx,g.cy,g.rx,g.ry,0,0,Math.PI*2);
        ctx.setLineDash([2,10]);ctx.lineDashOffset=-time*.008;
        ctx.strokeStyle='rgba(49,91,255,.11)';ctx.lineWidth=.85;ctx.stroke();ctx.restore();
      };
      const drawArrow=(tip,tx,ty,alpha)=>{
        const angle=Math.atan2(ty,tx);
        ctx.save();ctx.translate(tip.x,tip.y);ctx.rotate(angle);ctx.globalAlpha=alpha;
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-10,-4.1);ctx.lineTo(-7.2,0);ctx.lineTo(-10,4.1);ctx.closePath();
        ctx.fillStyle='rgba(49,91,255,.96)';ctx.shadowColor='rgba(49,91,255,.28)';ctx.shadowBlur=7;ctx.fill();
        ctx.restore();
      };
      const drawFilament=(time)=>{
        if(samples.length<2)return;
        const points=samples.slice(0,96).map((p,i)=>{
          const t=i/Math.max(1,Math.min(95,samples.length-1));
          const wave=Math.sin(t*Math.PI*2.1-time*.0011)*1.4*t*(1-loopLevel*.55);
          return {x:p.x,y:p.y+wave};
        });
        const first=points[0],second=points[1];
        let tx=first.x-second.x,ty=first.y-second.y,mag=Math.hypot(tx,ty);
        if(mag>.001){tx/=mag;ty/=mag;lastTangent={x:tx,y:ty};}
        else{tx=lastTangent.x;ty=lastTangent.y;}
        const tip={x:head.x,y:head.y};
        points[0]=tip;
        const path=()=>{
          ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
          for(let i=1;i<points.length-1;i++){
            const mx=(points[i].x+points[i+1].x)*.5,my=(points[i].y+points[i+1].y)*.5;
            ctx.quadraticCurveTo(points[i].x,points[i].y,mx,my);
          }
          const last=points[points.length-1];ctx.lineTo(last.x,last.y);
        };
        const alpha=inside?1:.82;
        ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.lineJoin='round';
        path();ctx.strokeStyle='rgba(49,91,255,.09)';ctx.lineWidth=6;ctx.shadowColor='rgba(49,91,255,.22)';ctx.shadowBlur=11;ctx.stroke();ctx.shadowBlur=0;
        const gradient=ctx.createLinearGradient(tip.x,tip.y,points[points.length-1].x,points[points.length-1].y);
        gradient.addColorStop(0,'rgba(49,91,255,.94)');gradient.addColorStop(.32,'rgba(67,91,181,.74)');gradient.addColorStop(.76,'rgba(76,82,104,.38)');gradient.addColorStop(1,'rgba(76,82,104,.045)');
        path();ctx.strokeStyle=gradient;ctx.lineWidth=1.65;ctx.stroke();
        path();ctx.strokeStyle='rgba(255,255,255,.56)';ctx.lineWidth=.48;ctx.stroke();
        drawArrow(tip,tx,ty,alpha);
        ctx.restore();
      };
      const renderThread=(time)=>{
        frame=0;if(!threadVisible||document.hidden){lastTime=0;return;}
        const dt=lastTime?Math.min(32,time-lastTime):16.67;lastTime=time;
        const seconds=dt/1000;
        orbitAngle+=seconds*.205;
        const orbit=orbitPoint(orbitAngle);

        if(!inside&&!returning){
          head.x=orbit.x;head.y=orbit.y;head.vx=head.vy=0;
          seedOrbitSamples(orbitAngle);
          loopLevel+=(0-loopLevel)*(1-Math.exp(-seconds/.42));
        }else{
          const distToTarget=Math.hypot(target.x-head.x,target.y-head.y);
          if(inside && !circleMode && distToTarget<30){
            circleMode=true;
            swirlAngle=Math.atan2(head.y-target.y,head.x-target.x);
          }

          let desiredX=orbit.x,desiredY=orbit.y;
          if(inside){
            if(circleMode){
              loopLevel+=(1-loopLevel)*(1-Math.exp(-seconds/.13));
              const radius=24;
              swirlAngle+=seconds*5.6;
              desiredX=target.x+Math.cos(swirlAngle)*(radius*loopLevel);
              desiredY=target.y+Math.sin(swirlAngle)*(radius*loopLevel);
            }else{
              loopLevel+=(0-loopLevel)*(1-Math.exp(-seconds/.20));
              desiredX=target.x;desiredY=target.y;
            }
          }else{
            loopLevel+=(0-loopLevel)*(1-Math.exp(-seconds/.26));
            desiredX=orbit.x;desiredY=orbit.y;
          }

          const stiffness=inside?(circleMode?24.0:15.6):12.8;
          const damping=inside?(circleMode?8.9:8.0):7.1;
          const ax=(desiredX-head.x)*stiffness-head.vx*damping;
          const ay=(desiredY-head.y)*stiffness-head.vy*damping;
          head.vx+=ax*seconds;head.vy+=ay*seconds;
          head.x+=head.vx*seconds;head.y+=head.vy*seconds;
          pushSample(head.x,head.y);

          if(returning&&Math.hypot(orbit.x-head.x,orbit.y-head.y)<2.2&&Math.hypot(head.vx,head.vy)<3.2){
            returning=false;circleMode=false;head.x=orbit.x;head.y=orbit.y;head.vx=head.vy=0;seedOrbitSamples(orbitAngle);
          }
        }

        ctx.clearRect(0,0,width,height);
        drawOrbitGuide(time);
        drawFilament(time);
        const orbitNeedsFrame=!inside||returning;
        const pointerNeedsFrame=inside&&(Math.hypot(target.x-head.x,target.y-head.y)>.34||Math.abs(head.vx)>.08||Math.abs(head.vy)>.08||circleMode||loopLevel>.01);
        if(orbitNeedsFrame||pointerNeedsFrame){frame=requestAnimationFrame(renderThread);}
        else{frame=0;lastTime=0;}
      };
      const queueThread=()=>{if(threadVisible&&!document.hidden&&!frame)frame=requestAnimationFrame(renderThread);};
      if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{threadVisible=entry.isIntersecting;if(threadVisible)queueThread();else{cancelAnimationFrame(frame);frame=0;lastTime=0;}},{rootMargin:'80px'}).observe(identitySection);
      document.addEventListener('visibilitychange',queueThread);
      const moveThread=(event)=>{
        if(event.pointerType==='touch')return;
        const r=sectionRect();
        const nx=clamp(event.clientX-r.left,0,width);
        const ny=clamp(event.clientY-r.top,0,height);
        const moved=Math.hypot(nx-lastPointerX,ny-lastPointerY);
        target.x=nx;target.y=ny;
        lastPointerX=nx;lastPointerY=ny;
        if(moved>.8){
          circleMode=false;
        }
        if(!inside){
          inside=true;returning=false;circleMode=false;
          identitySection.classList.add('has-thread');
        }
        queueThread();
      };
      const leaveThread=()=>{
        if(!inside)return;
        inside=false;returning=true;circleMode=false;
        identitySection.classList.remove('has-thread');
        queueThread();
      };
      identitySection.addEventListener('pointerenter',moveThread,{passive:true});
      identitySection.addEventListener('pointermove',moveThread,{passive:true});
      identitySection.addEventListener('pointerleave',leaveThread,{passive:true});
      identitySection.addEventListener('pointercancel',leaveThread,{passive:true});
      window.addEventListener('resize',resizeThread,{passive:true});
      resizeThread();
      queueThread();
    }
  }

  // Portrait and project artifacts get restrained 3D pointer response.
  const tiltTargets=$$('[data-tilt], [data-tilt-card], .schematic-door');
  if(finePointer&&!reduce){
    tiltTargets.forEach(el=>{
      el.addEventListener('pointermove',e=>{
        const r=el.getBoundingClientRect();
        const nx=(e.clientX-r.left)/r.width-.5,ny=(e.clientY-r.top)/r.height-.5;
        if(el.matches('[data-tilt-card]')){
          el.style.setProperty('--tilt-x',(nx*9).toFixed(2)+'deg');
          el.style.setProperty('--tilt-y',(-ny*8).toFixed(2)+'deg');
        }else if(el.classList.contains('schematic-door')){
          el.style.setProperty('--diagram-x',(nx*5).toFixed(2)+'deg');
          el.style.setProperty('--diagram-y',(-ny*4).toFixed(2)+'deg');
        }else{
          el.style.transform=`perspective(1200px) rotateY(${(nx*5).toFixed(2)}deg) rotateX(${(-ny*4).toFixed(2)}deg)`;
        }
      });
      el.addEventListener('pointerleave',()=>{
        if(el.matches('[data-tilt-card]')){el.style.setProperty('--tilt-x','0deg');el.style.setProperty('--tilt-y','0deg')}
        else if(el.classList.contains('schematic-door')){el.style.setProperty('--diagram-x','0deg');el.style.setProperty('--diagram-y','0deg')}
        else el.style.transform='perspective(1200px) rotateY(0deg) rotateX(0deg)';
      });
    });
  }

  // Page 03: both skill rails are locked 1:1 to document scrolling for a consistent physical pace.
  const zoomSection=$('#zoom-interlude'),zoomPin=zoomSection?.querySelector('.zoom-pin');
  const skillRailA=$('[data-skill-rail="a"]'),skillRailB=$('[data-skill-rail="b"]');
  const skillWindowA=$('[data-skill-window="a"]'),skillWindowB=$('[data-skill-window="b"]');
  let lastRailDistance=-1;
  let skillMetrics={pinHeight:0,stickyTop:76,travelA:0,travelB:0,travel:0,tailHold:220,scrollSpan:0};
  const measureSkillScene=()=>{
    if(!zoomSection||!zoomPin||!skillRailA||!skillRailB||!skillWindowA||!skillWindowB)return;
    skillMetrics.stickyTop=window.matchMedia('(max-width:760px)').matches?64:76;
    skillMetrics.pinHeight=zoomPin.offsetHeight;
    skillMetrics.travelA=Math.max(0,skillRailA.scrollHeight-skillWindowA.clientHeight);
    skillMetrics.travelB=Math.max(0,skillRailB.scrollHeight-skillWindowB.clientHeight);
    skillMetrics.travel=Math.max(skillMetrics.travelA,skillMetrics.travelB);
    // A short tail hold lets the completed rails breathe before the next section enters.
    skillMetrics.scrollSpan=skillMetrics.travel+skillMetrics.tailHold;
    lastRailDistance=-1;
    zoomSection.style.height=`${Math.ceil(skillMetrics.pinHeight+skillMetrics.scrollSpan)}px`;
    updateSkillRailPositions();
  };
  const updateSkillRailPositions=(position)=>{
    if(!zoomSection||!skillRailA||!skillRailB||reduce)return;
    const top=position??zoomSection.getBoundingClientRect().top;
    const distance=clamp(skillMetrics.stickyTop-top,0,skillMetrics.travel);
    if(distance===lastRailDistance)return;lastRailDistance=distance;
    // Each pixel of document scroll moves each rail by one pixel in its own direction.
    const railAY=-skillMetrics.travelA+Math.min(distance,skillMetrics.travelA);
    const railBY=-Math.min(distance,skillMetrics.travelB);
    skillRailA.style.setProperty('--rail-y',railAY.toFixed(2)+'px');
    skillRailB.style.setProperty('--rail-y',railBY.toFixed(2)+'px');
    const progress=skillMetrics.travel>0?clamp(distance/skillMetrics.travel,0,1):1;
    zoomSection.style.setProperty('--zoom-progress',progress.toFixed(3));
    zoomSection.style.setProperty('--zoom-progress-smooth',progress.toFixed(3));
  };
  measureSkillScene();
  // The pinned horizontal chapter advances sideways while the page itself continues vertical scrolling.
  const storySection=$('#ways-of-thinking'),storyTrack=$('[data-story-track]'),storyDots=$$('.story-dots i');
  const storyPin=$('.story-pin'),storyDotCanvas=$('.story-dot-field');
  if(storyPin&&storyTrack&&storyDotCanvas){
    const dotCtx=storyDotCanvas.getContext('2d',{alpha:true});
    let dotWidth=0,dotHeight=0,dotDpr=1,dotFrame=0;
    let dotPointer={x:-10000,y:-10000},dotCurrent={x:-10000,y:-10000};
    let dotStrength=0,dotTargetStrength=0,dotHasPosition=false;
    const dotSpacing=24,dotRadius=.82,dotInfluenceRadius=132;

    const drawDotField=()=>{
      if(!dotCtx)return;
      dotCtx.clearRect(0,0,dotWidth,dotHeight);
      const cols=Math.ceil(dotWidth/dotSpacing)+1;
      const rows=Math.ceil(dotHeight/dotSpacing)+1;
      for(let row=0;row<rows;row++){
        const baseY=11+row*dotSpacing;
        for(let col=0;col<cols;col++){
          const baseX=11+col*dotSpacing;
          const dx=baseX-dotCurrent.x,dy=baseY-dotCurrent.y;
          const dist=Math.sqrt(dx*dx+dy*dy);
          if(dist>dotInfluenceRadius*2.7||dotStrength<.008)continue;
          const influence=dotStrength*Math.exp(-(dist*dist)/(2*dotInfluenceRadius*dotInfluenceRadius));
          const lift=8.8*influence;
          const spread=1.9*influence;
          const angle=dist>.01?Math.atan2(dy,dx):0;
          const x=baseX+Math.cos(angle)*spread;
          const y=baseY-lift+Math.sin(angle)*spread*.25;
          const radius=dotRadius+.56*influence;

          if(influence>.035){
            dotCtx.beginPath();
            dotCtx.fillStyle=`rgba(55,72,130,${Math.min(.14,influence*.16)})`;
            dotCtx.arc(baseX,baseY+1.05*influence,radius*.9,0,Math.PI*2);
            dotCtx.fill();
          }
          dotCtx.beginPath();
          dotCtx.fillStyle=`rgba(62,76,119,${.1+.46*influence})`;
          dotCtx.arc(x,y,radius,0,Math.PI*2);
          dotCtx.fill();
          if(influence>.46){
            dotCtx.beginPath();
            dotCtx.fillStyle=`rgba(255,255,255,${(influence-.34)*.2})`;
            dotCtx.arc(x-.2,y-.24,radius*.32,0,Math.PI*2);
            dotCtx.fill();
          }
        }
      }
    };

    const resizeDotField=()=>{
      const rect=storyPin.getBoundingClientRect();
      dotWidth=Math.max(1,Math.round(rect.width));
      dotHeight=Math.max(1,Math.round(rect.height));
      dotDpr=Math.min(window.devicePixelRatio||1,1.25);
      storyDotCanvas.width=Math.round(dotWidth*dotDpr);
      storyDotCanvas.height=Math.round(dotHeight*dotDpr);
      dotCtx.setTransform(dotDpr,0,0,dotDpr,0,0);
      drawDotField();
    };

    const animateDotField=()=>{
      dotFrame=0;
      if(document.hidden||storySection.classList.contains('offscreen'))return;
      dotCurrent.x+=(dotPointer.x-dotCurrent.x)*.12;
      dotCurrent.y+=(dotPointer.y-dotCurrent.y)*.12;
      dotStrength+=(dotTargetStrength-dotStrength)*.1;
      drawDotField();
      const moving=Math.abs(dotPointer.x-dotCurrent.x)+Math.abs(dotPointer.y-dotCurrent.y)>.32;
      const fading=Math.abs(dotTargetStrength-dotStrength)>.006;
      if(moving||fading){
        dotFrame=requestAnimationFrame(animateDotField);
      }else if(dotStrength<.008){
        dotCurrent.x=-10000;
        dotCurrent.y=-10000;
        dotHasPosition=false;
        drawDotField();
      }
    };

    const requestDotFrame=()=>{if(!dotFrame&&!document.hidden)dotFrame=requestAnimationFrame(animateDotField)};
    const moveDotPointer=(event)=>{
      const rect=storyDotCanvas.getBoundingClientRect();
      dotPointer.x=event.clientX-rect.left;
      dotPointer.y=event.clientY-rect.top;
      if(!dotHasPosition){
        dotCurrent.x=dotPointer.x;
        dotCurrent.y=dotPointer.y;
        dotHasPosition=true;
      }
      dotTargetStrength=1.42;
      requestDotFrame();
    };
    const leaveDotPointer=()=>{
      dotTargetStrength=0;
      dotPointer.x=dotCurrent.x;
      dotPointer.y=dotCurrent.y;
      requestDotFrame();
    };

    storyPin.addEventListener('pointermove',moveDotPointer,{passive:true});
    storyPin.addEventListener('pointerleave',leaveDotPointer,{passive:true});
    window.addEventListener('resize',resizeDotField,{passive:true});
    resizeDotField();
  }

  const progressBar=$('.scroll-progress span');
  let scrollRaf=0,lastStory=-1,lastProgress=-1,storyMetrics=null;
  const measureStory=()=>{
    if(!storySection||!storyPin||!storyTrack||reduce)return;
    storyMetrics={stickyTop:parseFloat(getComputedStyle(storyPin).top)||76,span:Math.max(1,storySection.offsetHeight-storyPin.offsetHeight),maxX:Math.max(0,storyTrack.scrollWidth-window.innerWidth)};
    lastStory=-1;
  };
  const updateScrollScenes=()=>{
    if(scrollRaf)return;
    scrollRaf=requestAnimationFrame(()=>{
      scrollRaf=0;
      // Collect geometry first, then change compositor transforms.
      const max=document.documentElement.scrollHeight-window.innerHeight;
      const railTop=zoomSection&&!reduce?zoomSection.getBoundingClientRect().top:null;
      const storyTop=storyMetrics?storySection.getBoundingClientRect().top:null;
      const deckTop=deckScroll&&!reduce&&!compactDeck()?deckScroll.getBoundingClientRect().top:null;
      const pageProgress=max>0?clamp(window.scrollY/max,0,1):0;
      if(railTop!==null)updateSkillRailPositions(railTop);
      if(storyTop!==null){
        const p=clamp((storyMetrics.stickyTop-storyTop)/storyMetrics.span,0,1);
        if(p!==lastStory){
          lastStory=p;
          storyTrack.style.transform=`translate3d(${-storyMetrics.maxX*p}px,0,0)`;
          const active=Math.min(2,Math.floor(p*3));
          storyDots.forEach((d,i)=>d.classList.toggle('active',i===active));
        }
      }
      if(deckTop!==null)updateProjectDeck(deckTop);
      if(progressBar&&pageProgress!==lastProgress){lastProgress=pageProgress;progressBar.style.transform=`scaleX(${pageProgress})`;}
    });
  };
  window.addEventListener('scroll',updateScrollScenes,{passive:true});
  window.addEventListener('resize',()=>{measureSkillScene();measureStory();updateScrollScenes();},{passive:true});
  window.addEventListener('load',()=>{measureSkillScene();measureStory();updateScrollScenes();},{once:true});
  measureStory();updateScrollScenes();

  // Scroll reveals; reduced-motion users get immediately visible content.
  const revealTargets=$$('.section-heading,.identity-section .tx,.identity-panel,.work-intro,.project-section .tx,.project-section .pl,.workshop-section .pl,.future-card,.contact-section .tx,.zoom-copy');
  revealTargets.forEach(el=>el.classList.add('reveal'));
  if('IntersectionObserver'in window&&!reduce){
    const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');io.unobserve(entry.target)}}),{threshold:.1,rootMargin:'0px 0px -30px 0px'});
    revealTargets.forEach(el=>io.observe(el));
  }else revealTargets.forEach(el=>el.classList.add('is-visible'));





  // Selected work: two project stories travel together as one playing-card deal.
  const selectedWork=$('#selected-work');
  const selectedWorkCanvas=selectedWork?.querySelector('.work-mesh-canvas');
  const deckScroll=$('#work-deck-scroll');
  const deckSticky=deckScroll?.querySelector('.work-deck-sticky');
  const deckStage=deckScroll?.querySelector('.work-deck-stage');
  const deckStack=deckScroll?.querySelector('.work-pair-stack');

  // Build one independent card layer per project.
  // Each project gets its own scroll step and alternates its landing side.
  if(deckStack){
    const projectTiles=[...deckStack.querySelectorAll('.work-project')];
    deckStack.replaceChildren();
    projectTiles.forEach((tile,index)=>{
      const layer=document.createElement('div');
      layer.className='work-pair-layer work-single-layer';
      layer.dataset.projectIndex=String(index);
      layer.dataset.side=index%2===0?'left':'right';
      layer.appendChild(tile);
      deckStack.appendChild(layer);
    });
  }

  const pairLayers=deckStack?[...deckStack.querySelectorAll('.work-pair-layer')]:[];
  const deckCounter=deckScroll?.querySelector('.work-deck-counter');
  const deckProgress=deckScroll?.querySelector('.work-deck-progress span');
  const deckClamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  let deckMetrics={stickyTop:0,stickyHeight:0,scrollRange:0,step:0,width:0};
  let lastDeckProgress=-1;

  const readProjectDetails=card=>{
    const id=(card.getAttribute('href')||'').replace(/^#/,'');
    const section=id?document.getElementById(id):null;
    const tx=section?.querySelector('.tx');
    const rows=[...(tx?.querySelectorAll('dl > div')||[])];
    const rowValue=label=>{
      const row=rows.find(item=>(item.querySelector('dt')?.textContent||'').trim().toLowerCase()===label);
      return row?.querySelector('dd')?.textContent.trim()||'';
    };
    return {
      id,
      number:(section?.querySelector('.project-overline span:first-child')?.textContent||'PROJECT').trim(),
      type:(tx?.querySelector(':scope > .m')?.textContent||'Selected work').trim(),
      title:(tx?.querySelector('h2 .l')?.textContent||card.querySelector('.work-card-title')?.textContent||'Project').trim(),
      summary:(tx?.querySelector('.d')?.textContent||'').trim(),
      stack:rowValue('built with').split(',').map(v=>v.trim()).filter(Boolean),
      note:rowValue('notes')
    };
  };

  const hydrateProjectTiles=()=>{
    if(!deckScroll)return;
    deckScroll.querySelectorAll('.work-project').forEach(tile=>{
      const card=tile.querySelector('.work-card');
      if(!card)return;
      const data=readProjectDetails(card);
      const set=(selector,value)=>{
        const node=tile.querySelector(selector);
        if(node&&value)node.textContent=value;
      };
      set('.work-detail-index',data.number);
      set('.work-detail-type',data.type);
      set('.work-detail-title',data.title);
      set('.work-detail-summary',data.summary);
      const tags=tile.querySelector('.work-detail-tags');
      if(tags){
        tags.replaceChildren();
        data.stack.forEach(label=>{
          const tag=document.createElement('span');
          tag.textContent=label;
          tags.appendChild(tag);
        });
      }
      const built=tile.querySelector('.work-detail-built');
      if(built)built.hidden=!data.stack.length;
      const note=tile.querySelector('.work-detail-note');
      if(note){note.textContent=data.note;note.hidden=!data.note}
      const link=tile.querySelector('.work-detail-link');
      if(link)link.href='#'+data.id;
      tile.setAttribute('aria-label',data.title+' project and details');
    });
  };

  const compactQuery=window.matchMedia('(max-width:760px) and (max-height:720px)');
  const compactDeck=()=>compactQuery.matches;
  const measureProjectDeck=()=>{
    if(!deckScroll||!deckSticky||!deckStage||!pairLayers.length)return;
    const compact=compactDeck();
    document.documentElement.classList.toggle('compact-deck',compact);
    if(reduce||compact){
      deckScroll.style.height='auto';
      pairLayers.forEach((layer,i)=>{
        layer.inert=false;layer.removeAttribute('aria-hidden');layer.style.position='relative';layer.style.opacity='1';
        layer.style.transform='none';layer.style.pointerEvents='auto';layer.style.zIndex=String(i+1);
      });
      return;
    }
    pairLayers.forEach(layer=>{layer.style.position='';});
    const mobile=window.matchMedia('(max-width:760px)').matches;
    const stickyHeight=deckSticky.offsetHeight;
    const stickyTop=mobile?70:Math.max(28,(window.innerHeight-stickyHeight)/2);
    deckSticky.style.top=stickyTop+'px';
    const step=deckClamp(window.innerHeight*.55,mobile?300:360,mobile?430:520);
    const scrollRange=step*Math.max(1,pairLayers.length-1);
    deckMetrics={stickyTop,stickyHeight,scrollRange,step,width:deckStage.clientWidth};lastDeckProgress=-1;
    deckScroll.style.height=Math.ceil(stickyHeight+scrollRange+8)+'px';
    updateProjectDeck();
  };

  const updateProjectDeck=(position)=>{
    if(!deckScroll||!deckStage||!pairLayers.length||reduce||compactDeck())return;
    const top=position??deckScroll.getBoundingClientRect().top;
    const progress=deckClamp((deckMetrics.stickyTop-top)/Math.max(1,deckMetrics.scrollRange),0,1);
    if(progress===lastDeckProgress)return;lastDeckProgress=progress;
    const stageProgress=progress*Math.max(1,pairLayers.length-1);
    const activeIndex=Math.min(pairLayers.length-1,Math.round(stageProgress));
    pairLayers.forEach((layer,i)=>{
      const side=layer.dataset.side==='left'?-1:1;
      const phase=stageProgress-i;
      const enter=deckClamp(1+phase,0,1);
      const ease=enter*enter*(3-2*enter);
      const depth=Math.max(0,phase);
      const x=side*((deckMetrics.width*.72+180)*(1-ease)+depth*3);
      const y=-28*(1-ease)+depth*5;
      const rotation=side*(5*(1-ease)+depth*.12);
      const scale=.965+.035*ease-depth*.009;
      const opacity=phase < -1?0:Math.min(1,enter*4)*Math.max(.62,1-depth*.055);
      const pointer=i===activeIndex;
      layer.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${rotation.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      layer.style.opacity=opacity.toFixed(3);
      layer.style.zIndex=String(i+10);
      if(layer.inert===pointer||!layer.hasAttribute('aria-hidden')){layer.inert=!pointer;layer.style.pointerEvents=pointer?'auto':'none';layer.setAttribute('aria-hidden',pointer?'false':'true');}
    });
    const current=activeIndex+1;
    if(deckCounter)deckCounter.textContent=String(current).padStart(2,'0')+' / '+String(projectsTotal).padStart(2,'0');
    if(deckProgress)deckProgress.style.transform=`scaleX(${progress})`;
  };

  const projectsTotal=deckScroll?.querySelectorAll('.work-project').length||5;
  if(deckScroll&&deckSticky&&deckStage&&pairLayers.length){
    hydrateProjectTiles();
    measureProjectDeck();
    window.addEventListener('resize',()=>{measureProjectDeck();updateScrollScenes()},{passive:true});
    window.addEventListener('load',measureProjectDeck,{once:true});
  }

  // A soft reactive mesh remains behind the dealt cards.
  if(selectedWork&&selectedWorkCanvas&&!reduce){
    const ctx=selectedWorkCanvas.getContext('2d');
    let w=0,h=0,dpr=Math.min(window.devicePixelRatio||1,2);
    const pointer={x:0,y:0,tx:0,ty:0,active:false};
    const nodes=[
      {bx:.10,by:.22,ax:16,ay:12,sx:.62,sy:.54,size:6.5},
      {bx:.24,by:.42,ax:20,ay:14,sx:.84,sy:.68,size:8},
      {bx:.40,by:.28,ax:15,ay:13,sx:.75,sy:.58,size:6},
      {bx:.57,by:.47,ax:18,ay:12,sx:.58,sy:.72,size:8.5},
      {bx:.71,by:.23,ax:16,ay:12,sx:.66,sy:.81,size:6},
      {bx:.84,by:.39,ax:18,ay:13,sx:.92,sy:.64,size:7}
    ];
    const setMeshSize=()=>{
      const r=selectedWork.getBoundingClientRect();
      w=Math.max(1,Math.round(r.width));h=Math.max(1,Math.round(r.height));
      dpr=Math.min(window.devicePixelRatio||1,1,Math.sqrt(1800000/(w*h)));
      selectedWorkCanvas.width=Math.round(w*dpr);selectedWorkCanvas.height=Math.round(h*dpr);
      selectedWorkCanvas.style.width=w+'px';selectedWorkCanvas.style.height=h+'px';
      ctx.setTransform(dpr,0,0,dpr,0,0);
      if(!pointer.active){pointer.x=pointer.tx=w*.48;pointer.y=pointer.ty=h*.38}
    };
    const drawSmoothMesh=pts=>{
      if(pts.length<2)return;
      ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);
      for(let i=1;i<pts.length-1;i++){
        const mx=(pts[i].x+pts[i+1].x)/2,my=(pts[i].y+pts[i+1].y)/2;
        ctx.quadraticCurveTo(pts[i].x,pts[i].y,mx,my);
      }
      const last=pts[pts.length-1];ctx.quadraticCurveTo(last.x,last.y,last.x,last.y);
    };
    let meshFrame=0,meshVisible=false,lastMeshPaint=0;
    const drawMesh=timeStamp=>{
      meshFrame=0;if(!meshVisible||document.hidden)return;
      if(timeStamp-lastMeshPaint<32){meshFrame=requestAnimationFrame(drawMesh);return;}lastMeshPaint=timeStamp;
      pointer.x+=(pointer.tx-pointer.x)*.1;pointer.y+=(pointer.ty-pointer.y)*.1;
      ctx.clearRect(0,0,w,h);
      const time=timeStamp*.0012;
      const pts=nodes.map((n,i)=>{
        let x=n.bx*w+Math.sin(time*n.sx+i*.8)*n.ax;
        let y=n.by*h+Math.cos(time*n.sy+i*.65)*n.ay;
        const dx=pointer.x-x,dy=pointer.y-y,dist=Math.hypot(dx,dy);
        const pull=pointer.active?Math.max(0,1-dist/260):0;
        x+=dx*pull*.18;y+=dy*pull*.14;
        return{x,y,pull,size:n.size+pull*2.4};
      });
      if(pointer.active){
        const halo=ctx.createRadialGradient(pointer.x,pointer.y,0,pointer.x,pointer.y,170);
        halo.addColorStop(0,'rgba(49,91,255,.12)');halo.addColorStop(.4,'rgba(49,91,255,.06)');halo.addColorStop(1,'rgba(49,91,255,0)');
        ctx.fillStyle=halo;ctx.beginPath();ctx.arc(pointer.x,pointer.y,170,0,Math.PI*2);ctx.fill();
      }
      ctx.lineWidth=34;ctx.strokeStyle='rgba(49,91,255,.025)';drawSmoothMesh(pts);ctx.stroke();
      ctx.lineWidth=1.4;ctx.strokeStyle='rgba(49,91,255,.20)';drawSmoothMesh(pts);ctx.stroke();
      for(let i=0;i<pts.length-2;i++){
        ctx.strokeStyle='rgba(49,91,255,'+(0.07+(pts[i].pull+pts[i+2].pull)*.07)+')';
        ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pts[i].x,pts[i].y);ctx.lineTo(pts[i+2].x,pts[i+2].y);ctx.stroke();
      }
      pts.forEach(p=>{
        const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,25+p.pull*16);
        glow.addColorStop(0,'rgba(49,91,255,.18)');glow.addColorStop(.45,'rgba(49,91,255,.08)');glow.addColorStop(1,'rgba(49,91,255,0)');
        ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,25+p.pull*16,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='rgba(49,91,255,'+(.62+p.pull*.24)+')';ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1.8,p.size*.28),0,Math.PI*2);ctx.fill();
      });
      meshFrame=requestAnimationFrame(drawMesh);
    };
    selectedWork.addEventListener('pointermove',e=>{
      const r=selectedWork.getBoundingClientRect();
      pointer.tx=e.clientX-r.left;pointer.ty=e.clientY-r.top;pointer.active=true;
    });
    selectedWork.addEventListener('pointerleave',()=>{pointer.active=false;pointer.tx=w*.48;pointer.ty=h*.38});
    setMeshSize();const startMesh=()=>{if(meshVisible&&!document.hidden&&!meshFrame)meshFrame=requestAnimationFrame(drawMesh)}; if('IntersectionObserver' in window){new IntersectionObserver(entries=>{meshVisible=entries[0].isIntersecting;if(meshVisible)startMesh();else if(meshFrame){cancelAnimationFrame(meshFrame);meshFrame=0}}).observe(selectedWork)}else{meshVisible=true;startMesh()}document.addEventListener('visibilitychange',startMesh);
    window.addEventListener('resize',setMeshSize,{passive:true});
  }

  // Mobile navigation.
  const menu=$('.menu-toggle'),nav=$('#main-nav');
  if(menu&&nav){
    menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open)});
    nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{menu.setAttribute('aria-expanded','false');nav.classList.remove('open')}));
  }

  // Small panel spotlight for project schematics.
  if(finePointer&&!reduce){
    $$('.project-section .pl').forEach(panel=>panel.addEventListener('pointermove',e=>{
      const r=panel.getBoundingClientRect();panel.style.setProperty('--panel-x',((e.clientX-r.left)/r.width*100)+'%');panel.style.setProperty('--panel-y',((e.clientY-r.top)/r.height*100)+'%');
    }));
  }


})();