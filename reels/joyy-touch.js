// Mobile controls for the existing JOYY gallery. The desktop marquee keeps its native animation.
(() => {
  'use strict';
  const root = document.getElementById('joyy-page');
  const gallery = root.querySelector('[data-joyy-gallery]');
  const stack = gallery.querySelector('[data-joyy-marquee]');
  const compact = matchMedia('(max-width:767px), (max-width:900px) and (pointer:coarse)');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const rows = Array.from(stack.querySelectorAll('.joyy-marquee-row'), (row, i) => ({
    row, track:row.firstElementChild, segment:row.firstElementChild.firstElementChild,
    speed:[24,-20,22][i], offset:0, step:0, period:0, rest:0, inertia:0, pending:0
  }));
  if (!rows.length) return;
  const cards = rows.flatMap(r => Array.from(r.segment.children));
  const find = (s) => gallery.querySelector(s);
  const player = find('.joyy-viewer');
  const movie = player.querySelector('video');
  const pause = find('[data-wall-pause]');
  const progress = find('.joyy-progress i');
  let active = false, paused = reduce.matches, pointer, last = 0, frame, current = 0, suppress = 0;

  function paint(r) {
    if (!r.period) return;
    r.offset = ((r.offset % r.period) + r.period) % r.period;
    r.track.style.transform = 'translate3d(' + (-r.offset).toFixed(2) + 'px,0,0)';
  }
  function measure(){
    if(!active) return;
    rows.forEach((r,i)=>{
      const period = r.segment.getBoundingClientRect().width;
      if (!period) return;
      const step = period / r.segment.children.length;
      r.offset = r.period ? r.offset * period / r.period : [0.11,0.56,0.28][i] * step;
      r.period = period;
      r.step = step;
      r.row.scrollLeft = 0;
      paint(r);
    });
  }
  function animate(now) {
    frame = 0;
    if(!active || player.open || document.hidden) return;
    const seconds = Math.max(0, Math.min(0.05,(now-last)/1000));
    last = now;
    let moving = !paused;
    for (const r of rows) {
      if (pointer && pointer.r === r) continue;
      if (Math.abs(r.pending) > .1) {
        const dx = r.pending * (reduce.matches ? 1 : 1-Math.exp(-16*seconds));
        r.offset += dx;
        r.pending -= dx;
        moving = true;
      } else if (Math.abs(r.inertia)>8) {
        r.offset += seconds*r.inertia;
        r.inertia *= Math.exp(-6*seconds);
        moving = true;
      } else if (!paused && now >= r.rest) {
        r.offset += seconds*r.speed;
      } else continue;
      paint(r);
    }
    if(moving) frame=requestAnimationFrame(animate);
  }
  function start(){
    if(!frame && active && !player.open && !document.hidden){
      last=performance.now();
      frame=requestAnimationFrame(animate);
    }
  }
  function updatePause() {
    pause.setAttribute('aria-label',paused ? '开始自动滚动':'暂停自动滚动');
    pause.title=pause.getAttribute('aria-label');
    pause.dataset.paused=String(paused);
  }
  function refresh() {
    active = compact.matches && root.classList.contains('active');
    pointer=null;
    if (!active) {
      if(player.open) player.close();
      cancelAnimationFrame(frame); frame=0;
      for(const r of rows) r.track.style.removeProperty('transform');
      return;
    }
    stack.querySelectorAll('.is-playing').forEach(el=>el.classList.remove('is-playing'));
    stack.querySelectorAll('video').forEach(v=>{if(!v.paused) v.pause()});
    updatePause();measure();start();
  }
  function manual(r) {
    r.rest = performance.now()+2400;
    r.inertia=0;
  }
  function shift(dir) {
    for(const r of rows) {
      manual(r);
      r.pending += dir*r.step;
    }
    start();
  }
  function openClip(index) {
    current=(index+cards.length)%cards.length;
    const card=cards[current], sample=card.querySelector('video');
    find('.joyy-clip-title').textContent=card.getAttribute('aria-label').replace(/^播放短视频预览：/,'');
    find('.joyy-clip-index').textContent=String(current+1).padStart(2,'0')+' / '+cards.length;
    progress.style.transform='scaleX(0)';
    if(!player.open)player.showModal();
    movie.poster=sample.poster;
    movie.src=sample.dataset.src;
    movie.play().catch(()=>{});
  }
  function focusTile(r,card) {
    r.row.scrollLeft=0;
    r.pending=0;manual(r);
    r.offset = Array.from(card.parentElement.children).indexOf(card)*r.step - (r.row.clientWidth-r.step)/2;
    paint(r);
  }
  // Cancel the desktop hover player only after a card can process keyboard focus.
  for(const event of ['pointerover','pointerout','focusin','focusout']){
    stack.addEventListener(event,e=>{
      if(active && e.target.closest('[data-joyy-card]'))e.stopPropagation();
    });
  }
  for(const r of rows) {
    r.row.addEventListener('pointerdown',e=>{
      if(!active || !e.isPrimary || e.button!==0 || pointer) return;
      manual(r);
      r.pending=0;suppress=0;
      pointer={id:e.pointerId,r,x:e.clientX,y:e.clientY,t:performance.now(),origin:e.clientX,drag:false,v:0};
      (e.target.closest('button')||r.row).setPointerCapture(e.pointerId);
    });
    r.row.addEventListener('pointermove',e=>{
      const p=pointer;
      if(!p || p.id!==e.pointerId) return;
      if(!p.drag && Math.abs(e.clientX-p.origin)<5) return;
      p.drag=true;
      const now=performance.now(), dx=p.x-e.clientX;
      p.v=.4*p.v+.6*dx/Math.max(8,now-p.t)*1000;
      r.offset+=dx;
      p.x=e.clientX;p.t=now;
      r.row.classList.add('is-dragging');
      paint(r);
    });
    function release(e) {
      const p=pointer;
      if(!p || p.id!==e.pointerId) return;
      pointer=null;
      r.row.classList.remove('is-dragging');
      manual(r);
      if(p.drag) {
        suppress=performance.now()+400;
        if(!reduce.matches && e.type==='pointerup' && performance.now()-p.t<110)
          r.inertia=Math.max(-1300,Math.min(1300,p.v));
      }
      start();
    }
    ['pointerup','pointercancel','lostpointercapture'].forEach(type=>r.row.addEventListener(type,release));
    r.row.addEventListener('wheel',e=>{
      if(!active || e.ctrlKey) return;
      const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
      if(!d) return;
      e.preventDefault();
      manual(r);r.pending=0;
      r.offset+=d*(e.deltaMode===1?18:1);
      paint(r);
    },{passive:false});
    r.row.addEventListener('focusin',e=>{
      const card=e.target.closest('button');
      if(active && !pointer && card && card.matches(':focus-visible')){
        paused=true;
        updatePause();
        focusTile(r,card);
      }
    });
    r.row.addEventListener('keydown',e=>{
      if(!active || !['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      const list=Array.from(r.segment.children);
      const next=list[(list.indexOf(e.target)+list.length+(e.key==='ArrowRight'?1:-1))%list.length];
      next.focus({preventScroll:true});focusTile(r,next);
    });
  }
  stack.addEventListener('click',e=>{
    if(!active) return;
    e.stopPropagation();
    const card=e.target.closest('[data-joyy-card]');
    if(!card || (e.detail && performance.now()<suppress))return;
    const src=card.querySelector('video').dataset.src;
    const idx=cards.findIndex(c=>c.querySelector('video').dataset.src===src);
    if(idx>=0) openClip(idx);
  },true);
  pause.addEventListener('click',()=>{
    paused=!paused;
    rows.forEach(r=>{r.rest=0;r.inertia=0});
    updatePause();start();
  });
  find('[data-wall-prev]').addEventListener('click',()=>shift(-1));
  find('[data-wall-next]').addEventListener('click',()=>shift(1));
  find('[data-clip-prev]').addEventListener('click',()=>openClip(current-1));
  find('[data-clip-next]').addEventListener('click',()=>openClip(current+1));
  find('[data-clip-close]').addEventListener('click',()=>player.close());
  const toggleMovie=()=>movie.paused?movie.play().catch(()=>{}):movie.pause();
  const view=find('.joyy-watch');
  view.addEventListener('click',e=>{if(!e.detail || performance.now()>=suppress)toggleMovie()});
  let swipe=null;
  view.addEventListener('pointerdown',e=>{
    swipe=e.clientX;
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointercancel',()=>swipe=null);
  view.addEventListener('pointerup',e=>{
    if(swipe!==null && Math.abs(swipe-e.clientX)>38) {
      suppress=performance.now()+400;
      openClip(current+(swipe>e.clientX?1:-1));
    }
    swipe=null;
  });
  player.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){
      e.preventDefault();
      openClip(current+(e.key==='ArrowRight'?1:-1));
    }
  });
  movie.addEventListener('timeupdate',()=>progress.style.transform='scaleX('+(movie.currentTime/movie.duration||0)+')');
  for(const event of ['play','pause']) movie.addEventListener(event,()=>{
    view.classList.toggle('stopped',movie.paused);
    view.setAttribute('aria-label',movie.paused?'继续播放':'暂停播放');
  });
  player.addEventListener('close',()=>{
    movie.pause();movie.removeAttribute('src');movie.load();
    rows.forEach(r=>{r.row.scrollLeft=0;r.rest=performance.now()+550});
    start();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) movie.pause();else start();
  });
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['class']});
  new ResizeObserver(measure).observe(stack);
  compact.addEventListener('change',refresh);
  reduce.addEventListener('change',()=>{paused=reduce.matches; updatePause();start()});
  refresh();
})();