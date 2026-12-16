(() => {
  const page = document.getElementById('weibo-page');
  const root = page.querySelector('.wb-mobile');
  const compact = matchMedia('(max-width: 767px), (max-width: 900px) and (pointer: coarse)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sources = [...page.querySelectorAll('.weibo-video-card')];
  const topics = [...page.querySelectorAll('.weibo-barrage-item')];
  const first = [16,13,14,20,29,37,57,31,25,55,30,38,79,73,82,83,88,47,15,24,51,52,67,74,75,90,39,3,11,27,32,33,44,58,71];
  const order = [...new Set([...first,...Array.from({length:90},(_,n)=>n+1).filter(num=>num!==72),72])];
  const imagePath = index => './images/weibo/weibo-' + String(order[index]).padStart(3,'0')+'.webp';
  const pad = n => String(n).padStart(2,'0');
  const icon = path => '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const arrow = icon('M5 12h14m-6-6 6 6-6 6');
  const close = icon('M5 5l14 14M5 19 19 5');
  const plays = icon('M7 4v16l13-8z');
  const pick = sel => root.querySelector(sel);
  let index=0, selected=1, lastWidth=0;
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
      <div class="wb-reel" role="group" aria-label="广东文旅图文作品"></div>
      <div class="wb-controls">
        <button type="button" aria-label="上一张">${arrow}</button>
        <div class="wb-index"><b>01</b><span></span>${order.length}</div>
        <button type="button" aria-label="下一张">${arrow}</button>
      </div>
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
  const cards = order.map((num,i) => {
    const b = document.createElement('button');
    b.type='button';b.setAttribute('aria-label','放大查看图文 '+(i+1));b.tabIndex=-1;
    const img = new Image();img.draggable=false;img.alt='';img.decoding='async';
    b.append(img);reel.append(b);
    b.onclick=()=>{
      if (i!==index) {seek(i);return}
      syncReader();
      reader.showModal();
    };
    return b;
  });
  // Two edge copies let the native scroll strip wrap in either direction.
  const ends=[cards[cards.length-1].cloneNode(true),cards[0].cloneNode(true)];
  ends.forEach((b,i)=>{
    b.setAttribute('aria-hidden','true');
    b.onclick=()=>seek(i?0:cards.length-1);
  });
  reel.prepend(ends[0]);reel.append(ends[1]);
  function syncReader(){
    reader.classList.remove('zoomed');
    viewer.src=imagePath(index);
    viewer.alt='广东文旅图文 '+(index+1);
    pick('.wb-reader output').textContent=pad(index+1)+' / '+cards.length;
    viewer.parentNode.scrollTop=viewer.parentNode.scrollLeft=0;
  }
  viewer.onclick=()=>reader.classList.toggle('zoomed');
  let touch;
  viewer.addEventListener('touchstart',e=>{
    touch=e.touches.length===1 && !reader.classList.contains('zoomed') ? e.touches[0] : null;
  },{passive:true});
  viewer.addEventListener('touchend',e=>{
    if(!touch || e.touches.length)return;
    const dx=e.changedTouches[0].clientX-touch.clientX;
    const dy=e.changedTouches[0].clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>44 && Math.abs(dx)>Math.abs(dy)*1.4)seek(index+(dx<0?1:-1),true);
  },{passive:true});
  function mark(i) {
    index=Math.max(0, Math.min(cards.length-1,i));
    cards.forEach((card,n)=>{
      const d=Math.min(Math.abs(n-index),cards.length-Math.abs(n-index));
      card.classList.toggle('current',!d);
      card.tabIndex=d?-1:0;
      if (d<=3 && !card.firstChild.hasAttribute('src')) card.firstChild.src=imagePath(n);
    });
    if(!ends[0].firstChild.hasAttribute('src')){
      ends[0].firstChild.src=imagePath(cards.length-1);ends[1].firstChild.src=imagePath(0);
    }
    pick('.wb-index b').textContent=pad(index+1);
    pick('.wb-index span').style.setProperty('--done',((index+1)/cards.length*100)+'%');
    if (reader.open) syncReader();
  }
  const step=()=>(ends[1].offsetLeft-ends[0].offsetLeft)/(cards.length+1);
  function seek(n,instant=false){
    const dest=(n+cards.length)%cards.length;
    const snap=instant || reduced.matches || Math.abs(dest-index)>2 || reader.open;
    if(snap) mark(dest);
    reel.scrollTo({left:(dest+1)*step(),behavior:snap?'instant':'smooth'});
  }
  function fit(){
    if (!active() || !reel.clientWidth) return;
    if (lastWidth!==reel.clientWidth) {lastWidth=reel.clientWidth;seek(index,true);}
  }
  let edgeTimer=0;
  function settle(){
    if(drag || !active() || !reel.clientWidth || !step())return;
    const pos=Math.round(reel.scrollLeft/step());
    if(pos===0 || pos===cards.length+1)seek(pos-1,true);
  }
  reel.addEventListener('scroll',()=>{
    if (!reel.clientWidth || lastWidth!==reel.clientWidth || !step()) return;
    const pos=Math.round(reel.scrollLeft/step());
    const n=(pos-1+cards.length)%cards.length;
    ends[0].classList.toggle('current',pos===0);
    ends[1].classList.toggle('current',pos===cards.length+1);
    if(n!==index)mark(n);
    clearTimeout(edgeTimer);
    if(pos===0 || pos===cards.length+1)edgeTimer=setTimeout(settle,140);
  },{passive:true});
  // Native touch scrolling, with a matching drag gesture for desktop previews.
  let drag=null,skipClick=false;
  reel.addEventListener('pointerdown',e=>{
    skipClick=false;
    if(e.pointerType!=='mouse'||e.button!==0)return;
    drag={x:e.clientX,left:reel.scrollLeft,id:e.pointerId};
  });
  reel.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId || !(e.buttons&1))return;
    const dx=e.clientX-drag.x;
    if(!skipClick && Math.abs(dx)<6)return;
    if(!skipClick){reel.setPointerCapture(e.pointerId);reel.classList.add('dragging');skipClick=true;}
    reel.scrollLeft=drag.left-dx;
  });
  function release(){
    if(!drag)return;
    drag=null;
    if(!skipClick)return;
    const n=Math.round(reel.scrollLeft/step())-1;
    reel.classList.remove('dragging');seek(n);
  }
  reel.addEventListener('pointerup',release);
  reel.addEventListener('pointercancel',release);
  reel.addEventListener('click',e=>{if(skipClick){e.stopPropagation();skipClick=false;}},true);
  root.querySelectorAll('.wb-controls button,.wb-reader footer button').forEach((btn,i)=>{
    btn.onclick=()=>seek(index+(i%2?1:-1));
  });
  root.addEventListener('keydown',e=>{
    if(list.open || !pick('#wb-films').hidden || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();seek(index+(e.key==='ArrowLeft'?-1:1),true);
    if(!reader.open)cards[index].focus({preventScroll:true});
  });
  for (const dlg of [reader,list]){
    dlg.querySelector('.wb-close').onclick=()=>dlg.close();
    dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
  }
  reader.addEventListener('close',()=>{if(active())seek(index,true)});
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
  pick('.wb-topics').onclick=()=>{player.pause();list.showModal();list.scrollTop=0;};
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
    else{player.pause();fit();seek(index,true);}
  });
  function update(){
    if(!active()){
      player.pause();
      if(list.open)list.close();
      if(reader.open)reader.close();
      return;
    }
    mark(index);
    requestAnimationFrame(fit);
  }
  root.dataset.ready='';root.hidden=!compact.matches;
  compact.addEventListener('change',()=>{root.hidden=!compact.matches;update();});
  new MutationObserver(update).observe(page,{attributes:true,attributeFilter:['class']});
  if (window.ResizeObserver)new ResizeObserver(fit).observe(reel);
  window.addEventListener('resize',fit);
  update();
})();