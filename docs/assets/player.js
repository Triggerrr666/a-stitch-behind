'use strict';
(() => {
  const q=s=>document.querySelector(s);
  const all=s=>[...document.querySelectorAll(s)];
  const film=q('#film'), enter=q('#start'), rail=q('#scrub'), toggle=q('#toggle');
  const cc=q('#captions'), lang=q('#lang'), line=q('.thread');
  const chapters=all('#chapters button'), total=Number(rail.max);
  const making=film.dataset.kind==='essay';
  const pageTitle=document.title, zhTitle=document.documentElement.dataset.titleZh;
  const pair=q('[data-pair]');
  const quality=q('#quality'), slow=q('#slow');
  const hd=film.getAttribute('src');
  let isSmall=false, waitTimer=null, restoreRate=null;
  let ccIntent=null;
  const titles=all('[data-zh]'), labels=all('[data-label]');
  titles.forEach(node=>node.dataset.en=node.textContent);
  labels.forEach(node=>node.dataset.labelEn=node.getAttribute('aria-label'));
  let zh=false, pending=null, hasStarted=false;
  let lastFrame=0, lastChapter=-1;
  const stamp=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const clamp=x=>Math.max(0,Math.min(x,total));
  const chosen=()=>film.textTracks[zh?1:0];
  function markCC(){
    let enabled=false;
    for(const t of film.textTracks) if(t.mode==='showing')enabled=true;
    if(film.readyState===0&&ccIntent!==null)enabled=ccIntent;
    cc.setAttribute('aria-pressed',String(enabled));
    cc.title=cc.getAttribute('aria-label');
  }
  function setCC(on){
    for(const t of film.textTracks)t.mode=(on&&t===chosen())?'showing':'disabled';
    markCC();
  }
  function playStatus(){
    const playing=!film.paused&&!film.ended;
    toggle.classList.toggle('playing',playing);
    const txt=film.ended?(zh?'重新播放':'Replay'):playing?(zh?'暂停':'Pause'):(zh?'播放':'Play');
    toggle.setAttribute('aria-label',txt);
    toggle.title=txt;
  }
  function locale(){
    zh=location.hash==='#zh';
    if(making&&zh&&ccIntent===null)ccIntent=true;
    const show=ccIntent??(cc.getAttribute('aria-pressed')==='true');
    document.documentElement.lang=zh?'zh-Hans':'en';
    document.title=zh?zhTitle:pageTitle;
    if(pair)pair.href=pair.dataset.pair+(zh?'#zh':'');
    titles.forEach(n=>n.textContent=zh?n.dataset.zh:n.dataset.en);
    labels.forEach(n=>n.setAttribute('aria-label',zh?n.dataset.label:n.dataset.labelEn));
    q('nav').setAttribute('aria-label',zh?'影片选项':'Options');
    lang.textContent=zh?'English':'中文';lang.lang=zh?'en':'zh-Hans';
    lang.setAttribute('aria-label',lang.textContent);lang.href=zh?'#en':'#zh';
    q('#screen').href=zh?'screen/#zh':'screen/';
    q('.download').title=q('.download').getAttribute('aria-label');
    playStatus();setCC(show);describeQuality();
  }
  function describeQuality(){
    if(!quality)return;
    quality.textContent=isSmall?'540p':'1080p';
    const label=isSmall
      ? (zh?'当前为 540p，切换到 1080p 高清版':'Playing at 540p. Switch to 1080p HD')
      : (zh?'当前为 1080p，切换到 540p 省流版':'Playing at 1080p. Switch to the smaller 540p version');
    quality.title=label;
    quality.setAttribute('aria-label',label);
  }
  function clearSlowNotice(){
    clearTimeout(waitTimer);waitTimer=null;
    if(slow)slow.hidden=true;
  }
  function maybeSlow(){
    if(!slow||isSmall||film.paused||waitTimer!==null)return;
    waitTimer=setTimeout(()=>{
      waitTimer=null;
      if(!isSmall&&!film.paused&&film.readyState<3)slow.hidden=false;
    },3500);
  }
  function swapQuality(){
    const resume=!film.paused&&!film.ended;
    const at=film.ended?0:pending??film.currentTime;
    if(hasStarted)ccIntent=cc.getAttribute('aria-pressed')==='true';
    const rate=restoreRate??film.playbackRate;
    const started=hasStarted;
    if(document.activeElement===slow)quality.focus({preventScroll:true});
    clearSlowNotice();
    film.pause();
    cancelAnimationFrame(lastFrame);
    isSmall=!isSmall;describeQuality();
    pending=at>0?at:null;
    restoreRate=rate;
    film.preload=started?'auto':'none';
    film.setAttribute('src',isSmall?quality.dataset.small:hd);
    film.load();
    move(at);
    if(resume)start();
  }
  function draw(){
    const points=stitchAmplitude, n=points.length;
    const slots=Math.min(n,Math.max(48,Math.round(line.getBoundingClientRect().width/3.8)));
    let path='';
    for(let i=0;i<slots;i++){
      const start=Math.floor(n*i/slots),stop=Math.floor(n*(i+1)/slots);
      const vals=points.slice(start,stop);
      const h=.52*Math.max(...vals)+.48*vals.reduce((a,b)=>a+b,0)/vals.length;
      const x=(i+.5)*2112/slots;
      path+='M'+x.toFixed(2)+' '+(50-h/2).toFixed(2)+'v'+h.toFixed(2);
    }
    q('#steps').setAttribute('d',path);
    q('#steps').setAttribute('stroke-width',(2112/slots*.48).toFixed(2));
  }
  function move(t){
    const sec=clamp(Number(t)||0), p=sec/total;
    rail.value=String(sec);
    q('#current').textContent=stamp(sec);
    rail.setAttribute('aria-valuetext',stamp(sec)+' / '+stamp(total));
    q('#completed').setAttribute('width',String(p*2112));
    line.style.setProperty('--played',(p*100)+'%');
    const active=chapters.reduce((n,el,i)=>sec+.005>=Number(el.dataset.time)?i:n,0);
    if(active!==lastChapter){
      chapters.forEach((el,i)=>i===active?el.setAttribute('aria-current','true'):el.removeAttribute('aria-current'));
      lastChapter=active;
    }
  }
  function sync(){
    move(pending===null?film.currentTime:pending);
    if(!film.paused&&!film.ended)lastFrame=requestAnimationFrame(sync);
  }
  function reveal(){
    const focus=document.activeElement===enter;
    enter.hidden=true;film.controls=true;hasStarted=true;
    if(focus)film.focus({preventScroll:true});
  }
  function start(){
    reveal();
    if(film.ended&&pending===null)film.currentTime=0;
    const result=film.play();
    if(result)result.catch(e=>{
      if(e.name!=='AbortError'){film.controls=true;playStatus();}
    });
  }
  function seek(t,auto){
    t=clamp(t);move(t);
    if(!hasStarted)reveal();
    if(film.readyState===0){
      pending=t;
      if(film.networkState!==2)film.load();
    }else{
      pending=null;film.currentTime=t;
    }
    if(auto)start();
  }
  enter.addEventListener('click',start);
  toggle.addEventListener('click',()=>film.paused?start():film.pause());
  rail.addEventListener('input',e=>seek(Number(e.currentTarget.value),false));
  rail.addEventListener('keydown',e=>{
    if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      let delta=['ArrowRight','ArrowUp'].includes(e.key)?1:-1;
      const base=pending??(film.readyState>0?film.currentTime:Number(rail.value));
      seek(base+delta*(e.shiftKey?10:1),false);
    }
  });
  chapters.forEach(el=>el.addEventListener('click',()=>seek(Number(el.dataset.time),true)));
  cc.addEventListener('click',()=>{ccIntent=cc.getAttribute('aria-pressed')!=='true';setCC(ccIntent);});
  film.textTracks.addEventListener('change',markCC);
  film.addEventListener('loadedmetadata',()=>{
    // WebKit can reset programmatically selected tracks while loading a new source.
    if(ccIntent!==null)setCC(ccIntent);
    if(restoreRate!==null){film.playbackRate=restoreRate;restoreRate=null;}
    if(pending!==null){const t=pending;pending=null;film.currentTime=t;}
    move(film.currentTime);
  });
  if(quality&&slow){
    quality.addEventListener('click',swapQuality);
    slow.addEventListener('click',swapQuality);
    film.addEventListener('waiting',maybeSlow);
    film.addEventListener('stalled',maybeSlow);
    ['playing','canplay','pause','ended','error'].forEach(name=>film.addEventListener(name,clearSlowNotice));
  }
  film.addEventListener('play',()=>{
    reveal();playStatus();cancelAnimationFrame(lastFrame);sync();
  });
  film.addEventListener('pause',()=>{playStatus();cancelAnimationFrame(lastFrame);move(pending??film.currentTime);});
  film.addEventListener('seeked',()=>move(film.currentTime));
  film.addEventListener('ended',()=>{playStatus();move(total);});
  film.addEventListener('error',()=>{
    q('.failure').hidden=false;
    q('#score').hidden=true;enter.hidden=true;film.controls=true;
  });
  window.addEventListener('hashchange',locale);
  if(film.canPlayType('video/mp4')&&!film.error){
    film.controls=false;
    enter.hidden=false;q('#score').hidden=false;
    if(quality&&slow)quality.hidden=false;
    locale();move(0);draw();
    if(window.ResizeObserver)new ResizeObserver(draw).observe(line);
    else window.addEventListener('resize',draw);
  }else locale();
})();
