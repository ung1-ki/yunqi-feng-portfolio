(() => {
 if (typeof HTMLDialogElement === 'undefined') return;
 document.querySelectorAll('.yf-exhibit').forEach(gallery => {
   const links = Array.from(gallery.querySelectorAll('.yf-photo-pair a'));
   const player = document.querySelector('.yf-stage video, #modeling .yc-modeling video');
   const viewer = document.createElement('dialog');
   viewer.className = 'yf-viewer';
   viewer.setAttribute('aria-label', '展览现场大图');
   viewer.innerHTML = `
     <div class="yf-view-top"><span></span><button type="button" aria-label="关闭大图" autofocus>×</button></div>
     <img class="yf-view-image" draggable="false" alt="">
     <div class="yf-view-controls">
       <button type="button" aria-label="上一张">←</button>
       <output aria-live="polite"></output>
       <button type="button" aria-label="下一张">→</button>
     </div>`;
   document.body.append(viewer);
   viewer.querySelector('.yf-view-top span').textContent = gallery.dataset.title || document.querySelector('h1').textContent;
   const [dismiss, prev, next] = viewer.querySelectorAll('button');
   const photo = viewer.querySelector('img');
   const status = viewer.querySelector('output');
   let index = 0, finger = null, playing = false;
   function show(i) {
     if (i < 0 || i >= links.length) return;
     index = i;
     const link = links[i];
     photo.alt = link.querySelector('img').alt;
     photo.src = link.href;
     status.textContent = (i+1) + ' / ' + links.length + '　' + link.dataset.caption;
     prev.disabled = !i;
     next.disabled = i === links.length-1;
   }
   links.forEach((a,i) => a.addEventListener('click', e => {
     if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
     e.preventDefault();
     playing = player && !player.paused;
     if (playing) player.pause();
     show(i);
     viewer.showModal();
   }));
   dismiss.addEventListener('click', () => viewer.close());
   prev.addEventListener('click', () => show(index-1));
   next.addEventListener('click', () => show(index+1));
   viewer.addEventListener('keydown', e => {
     if (['ArrowLeft','ArrowRight'].includes(e.key)) {
       e.preventDefault();
       show(index + (e.key === 'ArrowLeft' ? -1 : 1));
     }
   });
   photo.addEventListener('touchstart', e => {
     finger = e.touches.length === 1 ? e.touches[0] : null;
   }, {passive:true});
   photo.addEventListener('touchcancel', () => { finger = null; });
   photo.addEventListener('touchend', e => {
     const origin = finger;
     finger = null;
     if (!origin || e.touches.length || (window.visualViewport && window.visualViewport.scale > 1.05)) return;
     const dx = e.changedTouches[0].clientX - origin.clientX;
     const dy = e.changedTouches[0].clientY - origin.clientY;
     if (Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.5) show(index + (dx<0?1:-1));
   }, {passive:true});
   viewer.addEventListener('close', () => {
     if (playing && !document.hidden && (!player.closest('.project-page') || player.closest('.project-page.active'))) player.play().catch(() => {});
     playing = false;
   });
 });
})();
