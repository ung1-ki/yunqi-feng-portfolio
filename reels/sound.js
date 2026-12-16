(() => {
  const video = document.querySelector('.yf-stage video');
  const sound = document.querySelector('.yf-options button');
  if(!video || !sound) return;
  const display = () => {
    sound.hidden = false;
    sound.textContent = video.muted || !video.volume ? '开启声音 ♪' : '关闭声音 ♪';
    sound.setAttribute('aria-pressed',String(!video.muted && video.volume>0));
  };
  function enable() {
    if(!video.volume) video.volume=1;
    video.muted=false;
    if(video.paused)video.play().catch(()=>{});
    display();
  }
  sound.addEventListener('click',()=>{
    if(video.muted || !video.volume)enable();
    else {video.muted=true;display()}
  });
  video.addEventListener('volumechange',display);
  video.muted=false;
  display();
  video.play().catch(err=>{
    if(err.name!=='NotAllowedError')return;
    video.muted=true;
    display();
    video.play().catch(()=>{});
    video.addEventListener('click',e=>{
      if(video.muted && e.clientY < video.getBoundingClientRect().bottom-48){
        e.preventDefault();
        enable();
      }
    },{once:true});
  });
})();