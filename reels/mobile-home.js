(() => {
 const root=document.getElementById('folio');
 if(!root)return;
 const mobile=matchMedia('(max-width:767px),(max-width:900px) and (pointer:coarse)');
 const rail=root.querySelector('.showcase'), slides=[...rail.children], dots=[...root.querySelectorAll('.progress b')];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const behavior=()=>reduce.matches?'instant':'smooth';
 let index=0;
 function update(){
    if(!mobile.matches || !rail.clientWidth || rail.clientWidth!==previousWidth)return;
    index=Math.max(0,Math.min(slides.length-1,Math.round(rail.scrollLeft/rail.clientWidth)));
    dots.forEach((dot,i)=>dot.classList.toggle('on',i===index));
    root.querySelector('.progress').setAttribute('aria-label','精选作品 '+(index+1)+' / '+slides.length+'，'+slides[index].querySelector('strong').textContent);
 }
 function advance(step){
    let next=(index+step+slides.length)%slides.length;
    rail.scrollTo({left:next*rail.clientWidth,behavior:behavior()});
 }
 root.querySelectorAll('.chooser button').forEach((btn,i)=>btn.addEventListener('click',()=>advance(i?1:-1)));
 rail.addEventListener('scroll',update,{passive:true});
 // Touch uses native horizontal snapping. Mirror the gesture with a mouse in desktop preview.
 let drag=null, preventOpen=false;
 rail.addEventListener('pointerdown',e=>{
   preventOpen=false;
   if(e.pointerType==='touch'||e.button!==0)return;
   const link=e.target.closest('a');
   if(!link)return;
   drag={x:e.clientX,idx:index,origin:rail.scrollLeft,id:e.pointerId};
   link.setPointerCapture(e.pointerId);
 });
 rail.addEventListener('dragstart',e=>e.preventDefault());
 rail.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const diff=drag.x-e.clientX;
   if(Math.abs(diff)<7&&!preventOpen)return;
   if(!preventOpen){rail.classList.add('dragging');preventOpen=true}
   rail.scrollLeft=drag.origin+diff;
 });
 function drop(e){
   if(!drag||e.pointerId!==drag.id)return;
   const dx=drag.x-e.clientX;
   if(preventOpen||Math.abs(dx)>=7){
    preventOpen=true;
    const target=drag.idx+(Math.abs(dx)>32?Math.sign(dx):0);
    rail.classList.remove('dragging');
    rail.scrollTo({left:Math.max(0,Math.min(slides.length-1,target))*rail.clientWidth,behavior:behavior()});
   }
   drag=null;
 }
 rail.addEventListener('pointerup',drop);
 rail.addEventListener('pointercancel',drop);
 rail.addEventListener('click',e=>{if(preventOpen && e.detail!==0){e.preventDefault();preventOpen=false}},true);
 rail.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const next=(index+(e.key==='ArrowLeft'?-1:1)+slides.length)%slides.length;
    slides[next].focus({preventScroll:true});rail.scrollTo({left:next*rail.clientWidth,behavior:behavior()});
 });
 // Keep the selected project in view when the browser width changes.
 let previousWidth=rail.clientWidth;
 function fit(){
   if(!mobile.matches || !rail.clientWidth || previousWidth===rail.clientWidth)return;
   previousWidth=rail.clientWidth;
   rail.scrollTo({left:index*previousWidth,behavior:'instant'});
 }
 if('ResizeObserver' in window)new ResizeObserver(fit).observe(rail);
 else window.addEventListener('resize',fit);
 update();
 const sections=[...root.querySelectorAll('details')];
 sections.forEach(d=>d.addEventListener('toggle',()=>{
  if(!d.open)return;
  for(const other of sections)if(other!==d)other.open=false;
  requestAnimationFrame(()=>{
    const position=d.getBoundingClientRect();
    if(position.bottom>innerHeight-16 || position.top<0)d.scrollIntoView({block:'start',behavior:behavior()});
  });
 }));
})();