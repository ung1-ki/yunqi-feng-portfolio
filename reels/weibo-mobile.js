(() => {
  const page = document.getElementById('weibo-page');
  const root = page.querySelector('.wb-mobile');
  const compact = matchMedia('(max-width: 767px), (max-width: 900px) and (pointer: coarse)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sources = [...page.querySelectorAll('.weibo-video-card')];
  const topics = [...page.querySelectorAll('.weibo-barrage-item')];
  const first = [16,38,13,47,14,3,55,20,59,25,29,39,37,72,51,57,68,31,30,79,73,82,83,88,15,24,52,67,74,75,90,11,27,32,33,44,58,71];
  const sequence = Array.from({length:90},(_,n)=>n+1);
  const order = [...new Set([...first,...sequence])];
  const imagePath = index => './images/weibo/weibo-' + String(order[index]).padStart(3,'0')+'.webp';
  const pad = n => String(n).padStart(2,'0');
  const icon = path => '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const arrow = icon('M5 12h14m-6-6 6 6-6 6');
  const close = icon('M5 5l14 14M5 19 19 5');
  const plays = icon('M7 4v16l13-8z');
  const pick = sel => root.querySelector(sel);
  let index=0, selected=1;
  const active = () => compact.matches && page.classList.contains('active');
  root.innerHTML = `
    <div class="wb-head"><span><img alt="" src="./images/weibo-ai-transparent.png">新浪微博</span></div>
    <div class="wb-title">
      <h2>广东文旅</h2>
      <div class="wb-switch" role="group" aria-label="作品类别">
        <button type="button" aria-pressed="true" aria-controls="wb-posters">图文<sup>${order.length}</sup></button>
        <button type="button" aria-pressed="false" aria-controls="wb-films">视频<sup>${pad(sources.length)}</sup></button>
      </div>
    </div>
    <div class="wb-posters" id="wb-posters">
      <button type="button" class="wb-stream" aria-label="查看微博话题数据" aria-haspopup="dialog"></button>
      <div class="wb-reel" role="group" aria-label="拖动浏览广东文旅图文，点按图片放大"></div>
      <button type="button" class="wb-pause"></button>
    </div>
    <div id="wb-films" hidden>
      <video controls playsinline preload="none"></video>
      <div class="wb-clips"></div>
    </div>
    <button class="wb-topics" type="button" aria-haspopup="dialog">
      <span class="wb-subject"><strong></strong><span></span></span>
      <span class="wb-more">全部话题 ${icon('M9 5l7 7-7 7')}</span>
    </button>
    <dialog class="wb-reader" aria-label="图文大图">
      <button class="wb-close" type="button" aria-label="关闭大图">${close}</button>
      <div><img alt="" draggable="false"></div>
      <footer><button type="button" aria-label="上一张大图">${arrow}</button><output></output><button type="button" aria-label="下一张大图">${arrow}</button></footer>
    </dialog>
    <dialog class="wb-list" aria-label="微博话题与传播数据">
      <header><h3>微博话题</h3><button class="wb-close" type="button" aria-label="关闭话题">${close}</button></header>
      <ol></ol>
    </dialog>`;
  const reel=pick('.wb-reel'), reader=pick('.wb-reader'), list=pick('.wb-list');
  const player=pick('#wb-films video'), videos=pick('.wb-clips'), viewer=pick('.wb-reader img');
  const buttons = [...root.querySelectorAll('.wb-switch button')];
  const posters=pick('#wb-posters'), pause=pick('.wb-pause');
  let paused=reduced.matches, drag=null, ignoreTap=false, frame=0, last=0;
  let points=[],phase=.027, velocity=0, size=0;
  const count=16;
  const wrap=(n,len)=>((n%len)+len)%len;
  const curve=document.createElementNS('http://www.w3.org/2000/svg','path');

  function syncReader(){
    reader.classList.remove('zoomed');
    viewer.src=imagePath(index);
    viewer.alt='广东文旅图文 '+(index+1);
    pick('.wb-reader output').textContent=pad(index+1)+' / '+order.length;
    viewer.parentNode.scrollTop=viewer.parentNode.scrollLeft=0;
  }
  const cards=Array.from({length:count},(_,n)=>{
    const card=document.createElement('button'), img=new Image();
    card.type='button';img.alt='';img.draggable=false;img.decoding='async';
    card.append(img);reel.append(card);
    card.onclick=e=>{
      if(ignoreTap && e.detail!==0)return;
      index=Number(card.dataset.photo);
      syncReader();reader.showModal();animateIfVisible();
    };
    return card;
  });
  // The asymmetric bends follow the narrow screen diagonally. Sample once on
  // resize so the animation doesn't have to query SVG lengths each frame.
  function fit(){
    const w=reel.clientWidth,h=reel.clientHeight;
    if(!w||!h||!active())return;
    const point=(x,y)=>[x*w,y*h].join(' ');
    curve.setAttribute('d',[
      'M',point(.685,.092),'C',point(.35,.032),point(.015,.33),point(.193,.492),
      'C',point(.36,.645),point(.73,.171),point(.837,.446),
      'C',point(.94,.713),point(.525,.865),point(.198,.908)
    ].join(' '));
    const length=curve.getTotalLength();
    points=Array.from({length:481},(_,n)=>curve.getPointAtLength(length*n/480));
    size=Math.min(w*.179,length/count*1.105,94);
    reel.style.setProperty('--tile',size+'px');
    draw();
  }
  function draw(){
    if(!points.length)return;
    cards.forEach((card,n)=>{
      const t=phase+n/count, f=t-Math.floor(t);
      const photo=wrap(n-Math.floor(t)*count,order.length);
      if(card.dataset.photo!==String(photo)){
        card.dataset.photo=String(photo);
        card.firstChild.src=imagePath(photo);
        card.setAttribute('aria-label','放大查看图文 '+(photo+1));
      }
      const pos=f*480,k=Math.min(479,Math.floor(pos));
      const a=points[k],b=points[k+1],r=pos-k;
      const x=a.x+(b.x-a.x)*r+Math.cos(n*7.7)*size*.072;
      const y=a.y+(b.y-a.y)*r+Math.sin(n*5.2)*size*.074;
      const direction=Math.atan2(b.y-a.y,b.x-a.x);
      const turn=21*Math.sin(direction*2)+Math.sin(n*4.9)*10;
      const fade=Math.min(1, f*26,(1-f)*26);
      const scale=(1+Math.sin(n*7.25)*.105)*(.77+.23*fade);
      card.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%) rotate('+turn.toFixed(1)+'deg) scale('+scale.toFixed(3)+')';
      card.style.zIndex=String(1+Math.floor(f*count));
      card.style.opacity=String(fade);
      card.style.pointerEvents=fade<.4?'none':'auto';
    });
  }
  function moving(){
    return active()&&!document.hidden&&!posters.hidden&&!reader.open&&!list.open;
  }
  function tick(now){
    frame=0;
    if(!moving() || paused || drag)return;
    const dt=last?Math.min(.05,(now-last)/1000):0;
    last=now;
    phase+=(.021+velocity)*dt;
    velocity*=Math.exp(-6*dt);
    draw();frame=requestAnimationFrame(tick);
  }
  function animateIfVisible(){
    const run=moving()&&!paused;
    root.classList.toggle('wb-running',run);
    if(frame)cancelAnimationFrame(frame);
    frame=last=0;
    if(run&&!drag)frame=requestAnimationFrame(tick);
  }
  function setPaused(value){
    paused=value;
    pause.setAttribute('aria-label',paused?'播放图片与弹幕':'暂停图片与弹幕');
    pause.innerHTML=paused?plays:icon('M8 5v14M16 5v14');
    animateIfVisible();
  }
  pause.onclick=()=>setPaused(!paused);
  reduced.addEventListener('change',()=>setPaused(reduced.matches));
  document.addEventListener('visibilitychange',animateIfVisible);
  reel.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    ignoreTap=false;velocity=0;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,origin:phase};
    animateIfVisible();
  });
  reel.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(!ignoreTap && Math.hypot(dx,dy)<6)return;
    if(!ignoreTap){reel.setPointerCapture(e.pointerId);ignoreTap=true;reel.classList.add('dragging');}
    if(!drag.axis)drag.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
    const change=drag.axis==='x'?-dx:dy;
    const next=drag.origin+change/(reel.clientWidth*1.8);
    velocity=Math.max(-.75,Math.min(.75,1000*(next-phase)/Math.max(12,e.timeStamp-drag.at)));
    phase=next;drag.at=e.timeStamp;draw();
  });
  function release(e){
    if(!drag || e.pointerId!==drag.id)return;
    if(e.timeStamp-drag.at>90||paused)velocity=0;
    drag=null;reel.classList.remove('dragging');
    animateIfVisible();
  }
  reel.addEventListener('pointerup',release);
  reel.addEventListener('pointercancel',release);
  reel.addEventListener('lostpointercapture',release);
  reel.addEventListener('pointerleave',e=>{if(!reel.hasPointerCapture(e.pointerId))release(e);});
  function stepReader(change){
    index=wrap(index+change,order.length);syncReader();
  }
  viewer.onclick=()=>reader.classList.toggle('zoomed');
  let touch;
  viewer.addEventListener('touchstart',e=>{
    touch=e.touches.length===1 && !reader.classList.contains('zoomed') ? e.touches[0] : null;
  },{passive:true});
  viewer.addEventListener('touchend',e=>{
    if(!touch || e.touches.length)return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>44 && Math.abs(dx)>Math.abs(dy)*1.4)stepReader(dx<0?1:-1);
  },{passive:true});
  root.querySelectorAll('.wb-reader footer button').forEach((btn,i)=>{
    btn.onclick=()=>stepReader(i?1:-1);
  });
  root.addEventListener('keydown',e=>{
    if(list.open || posters.hidden || !['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const offset=e.key==='ArrowLeft'?-1:1;
    if(reader.open)stepReader(offset);
    else{phase+=offset/count;draw();}
  });
  for(const dlg of [reader,list]){
    dlg.querySelector('.wb-close').onclick=()=>dlg.close();
    dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
    dlg.addEventListener('close',animateIfVisible);
  }
  // Keep the moving headlines in sync with the same 25 topics as the desktop page.
  const rows=Array.from({length:3},()=>{
    const row=document.createElement('span');row.className='wb-lane';
    pick('.wb-stream').append(row);return row;
  });
  topics.forEach((topic,n)=>{
    const chip=document.createElement('span');
    chip.textContent=topic.querySelector('strong').textContent;
    if(topic.classList.contains('is-hot'))chip.className='wb-hot';
    rows[n%rows.length].append(chip);
  });
  rows.forEach(row=>[...row.children].forEach(chip=>row.append(chip.cloneNode(true))));
  setPaused(paused);
  function topicInfo(t){
    const line=document.createElement('span');
    for (const node of t.querySelectorAll('span:not(.weibo-barrage-fire)')){
      const field=document.createElement('span');field.textContent=node.textContent.trim();
      if(node.classList.contains('weibo-barrage-rank'))field.className='wb-rank';
      line.append(field);
    }
    return line;
  }
  const headline=pick('.wb-subject');
  headline.firstChild.textContent=topics[0].querySelector('strong').textContent;
  headline.lastChild.replaceWith(topicInfo(topics[0]));
  for (const t of topics) {
    const li=document.createElement('li');
    li.append(t.querySelector('strong').cloneNode(true),topicInfo(t));
    pick('.wb-list ol').append(li);
  }
  pick('.wb-stream').onclick=pick('.wb-topics').onclick=()=>{player.pause();list.showModal();list.scrollTop=0;animateIfVisible();};
  sources.forEach((source,i)=>{
    const vid=source.querySelector('video');
    const choose=document.createElement('button');choose.type='button';
    const caption=source.querySelector('.weibo-video-caption strong').textContent.trim();
    choose.innerHTML='<img alt="" loading="lazy" src="'+vid.getAttribute('poster')+'"><span></span>'+plays;
    choose.querySelector('span').textContent=caption;
    videos.append(choose);
    choose.onclick=()=>select(i,true);
  });
  function select(i,play){
    selected=i;
    const vid=sources[i].querySelector('video');
    [...videos.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    if (player.getAttribute('src')!==vid.dataset.src) {
      player.pause();player.poster=vid.poster;player.src=vid.dataset.src;
      player.setAttribute('aria-label',videos.children[i].textContent);
    }
    if(play){
      player.muted=false;
      player.play().catch(()=>{});
    }
  }
  buttons.forEach((btn,n)=>btn.onclick=()=>{
    buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)));
    pick('#wb-posters').hidden=!!n;pick('#wb-films').hidden=!n;
    if (n)select(selected,false);
    else{player.pause();fit();}
    animateIfVisible();
  });
  function update(){
    if(!active()){
      player.pause();
      if(list.open)list.close();
      if(reader.open)reader.close();
      drag=null;animateIfVisible();
      return;
    }
    animateIfVisible();
    requestAnimationFrame(fit);
  }
  root.dataset.ready='';root.hidden=!compact.matches;
  compact.addEventListener('change',()=>{root.hidden=!compact.matches;update();});
  new MutationObserver(update).observe(page,{attributes:true,attributeFilter:['class']});
  if (window.ResizeObserver)new ResizeObserver(fit).observe(reel);
  window.addEventListener('resize',fit);
  update();
})();