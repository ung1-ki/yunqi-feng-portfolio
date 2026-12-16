(() => {
  const names = ['joyy','weibo','australian','internship'];
  const compact = matchMedia('(max-width: 767px), (max-width: 900px) and (pointer: coarse)');
  const body = document.body, content = document.getElementById('content-area');
  const back = document.getElementById('back-to-home');
  const query = () => new URL(location.href).searchParams.get('work');
  function show(name) {
    if (!names.includes(name)) return;
    body.classList.add('yf-work');
    document.querySelector('.hero').style.display='none';
    content.classList.add('active');
    back.classList.add('active');
    content.querySelectorAll('.project-page').forEach(page=>page.classList.toggle('active',page.id===name+'-page'));
    content.scrollTop=0;
    if(name==='internship'){
      document.querySelectorAll('#internship-page video').forEach(video=>{
        video.playsInline=true;
        const src=video.querySelector('source[data-src]');
        if(src&&!src.hasAttribute('src')){src.src=src.dataset.src;video.preload='none';video.load()}
      });
    }
  }
  function home() {
    body.classList.remove('yf-work');
    document.querySelectorAll('video').forEach(v=>v.pause());
    content.querySelectorAll('.project-page.active').forEach(p=>p.classList.remove('active'));
    content.classList.remove('active');
    back.classList.remove('active');
    document.querySelector('.hero').style.display='flex';
  }
  document.querySelectorAll('[data-yf-work]').forEach(a=>a.addEventListener('click',e=>{
    if(location.protocol==='file:')return;
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    history.pushState({yf:true},'',a.href);
    show(a.dataset.yfWork);
  }));
  back.addEventListener('click',e=>{
    if(!names.includes(query()))return;
    e.preventDefault();
    const url=new URL(location.href);url.searchParams.delete('work');
    if(location.protocol==='file:'){location.href=url.href;return;}
    history.replaceState(null,'',url);
    home();
  });
  window.addEventListener('popstate',()=>{if(names.includes(query()))show(query());else if(body.classList.contains('yf-work'))home()});
  const toggle=document.querySelector('.weibo-video-drawer-toggle');
  if(toggle) new MutationObserver(()=>toggle.setAttribute('aria-label',toggle.getAttribute('aria-expanded')==='true'?'收起视频':'展开视频抽屉')).observe(toggle,{attributes:true,attributeFilter:['aria-expanded']});
  const hint=document.querySelector('.weibo-drag-copy');
  const originalBackText=back.textContent;
  function hints(){
    hint.textContent=compact.matches?'左右拖动图片 · 点下方箭头看视频':'按住拖拽图片，滚轮展开视频';
    back.textContent=compact.matches?'← 作品集首页':originalBackText;
  }
  hints();compact.addEventListener('change',hints);
  show(query());
})();