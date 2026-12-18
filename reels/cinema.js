(() => {
  const solo = document.body.classList.contains('yc-standalone');
  const params = new URLSearchParams(location.search);
  if (solo && params.get('cv') === '1') {
    const next = document.querySelector('[data-next]');
    if (next) next.href += '?cv=1';
  }
  document.querySelectorAll('article.yc').forEach(stage => {
    const video = stage.querySelector('video');
    const launch = stage.querySelector('.yc-play');
    const audio = stage.querySelector('.yc-audio');
    const foot = stage.querySelector('.yc-playing');
    const direct = stage.querySelector('.yc-direct');
    const choices = [...stage.querySelectorAll('[data-key]')];
    const scenes = [...stage.querySelectorAll('[data-seek]')];
    const page = stage.closest('.project-page');
    const script = stage.classList.contains('yc-script');
    const notes = stage.querySelectorAll('[data-note]');
    let key = stage.dataset.start;
    let playId = 0;
    function sound() {
      const muted = video.muted || !video.volume;
      audio.textContent = muted ? '开启声音 ♪' : '关闭声音 ♪';
      audio.setAttribute('aria-pressed', String(!muted));
    }
    function controls(on) {
      launch.hidden = on;
      video.controls = on;
      audio.hidden = !on;
      stage.classList.toggle('yc-live', on);
      sound();
    }
    function stop() {
      playId++;
      video.pause();
    }
    async function start() {
      const id = ++playId;
      controls(true);
      try {
        await video.play();
      } catch (err) {
        if (id !== playId || err.name === 'AbortError') return;
        if (err.name === 'NotAllowedError' && !video.muted) {
          video.muted = true;
          sound();
          try { await video.play(); return; } catch (error) {
            if (id !== playId || error.name === 'AbortError') return;
          }
        }
        controls(false);
      }
    }
    function select(item, autoplay = true) {
      const d = item.dataset;
      if (d.key !== key) {
        stop();
        key = d.key;
        video.poster = d.poster || d.base + '.jpg';
        video.src = d.src || d.base + '.mp4';
        video.setAttribute('aria-label', d.label);
        video.load();
        if (direct) direct.href = solo ? video.src : d.page;
        launch.setAttribute('aria-label', '播放' + d.label);
        const time = d.duration || item.querySelector('small').textContent.split('　').pop();
        const name = d.label.split(' · ').slice(1).join(' · ');
        launch.querySelector('span').lastChild.nodeValue = '播放' + (script ? name : '短片') + '　' + time;
        foot.textContent = name + '　/　' + time;
        choices.forEach(c => c.setAttribute('aria-pressed', String(c === item)));
        const noteKey = script && key === 'feature' ? 'trailer' : key;
        if (notes.length > 1) notes.forEach(n => { n.hidden = n.dataset.note !== noteKey; });
        if (solo && script && /^https?:$/.test(location.protocol)) {
          const url = new URL(location.href);
          if (key === 'trailer') url.searchParams.set('cut', key);
          else url.searchParams.delete('cut');
          history.replaceState(history.state, '', url);
        }
      }
      if (autoplay) start();
    }
    audio.addEventListener('click', () => {
      if (video.muted || !video.volume) {
        if (!video.volume) video.volume = 1;
        video.muted = false;
        if (video.paused) start();
      } else video.muted = true;
      sound();
    });
    launch.addEventListener('click', () => { video.muted = false; start(); });
    video.addEventListener('volumechange', sound);
    video.addEventListener('play', () => {
      if (page && !page.classList.contains('active')) stop();
      else controls(true);
    });
    choices.forEach(item => item.addEventListener('click', () => select(item)));
    let cue;
    scenes.forEach(item => item.addEventListener('click', () => {
      if (cue) video.removeEventListener('loadedmetadata', cue);
      cue = () => { video.currentTime = Number(item.dataset.seek); };
      if (video.readyState >= 1) cue();
      else video.addEventListener('loadedmetadata', cue, {once:true});
      start();
    }));
    if (scenes.length) video.addEventListener('timeupdate', () => {
      const match = scenes.filter(s => +s.dataset.seek <= video.currentTime + .05).pop();
      scenes.forEach(s => s.classList.toggle('yc-current', s === match));
    });
    stage.addEventListener('keydown', e => {
      if (['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) e.stopPropagation();
    });
    if (page) {
      controls(false);
      if (script && params.get('project') === 'shotroom') {
        const entry = choices.find(c => c.dataset.key === 'shotroom');
        if (entry) select(entry, false);
      }
      if (page.id==='modeling-page' && params.get('project')==='hidden-here') {
        select(choices.find(c=>c.dataset.key==='here'), false);
      }
      new MutationObserver(() => {
        if (!page.classList.contains('active')) stop();
        else if (page.id === 'modeling-page' && params.get('project') === 'gulugulu') {
          params.delete('project');
          const item=page.querySelector('#gulugulu');
          page.scrollTop = Math.max(0,item.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - 30);
        } else page.scrollTop = 0;
      }).observe(page, {attributes:true, attributeFilter:['class']});
      if (script) {
        stage.querySelector('[data-read]').addEventListener('click', () => {
          stop();
          const link = document.getElementById('download-script');
          link.focus({preventScroll:true});
          link.parentNode.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
        });
        const viewer = document.getElementById('script-page-viewer');
        new MutationObserver(() => { if (!viewer.hidden) stop(); }).observe(viewer,{attributes:true,attributeFilter:['hidden']});
      }
    } else if (solo) {
      if (script && params.get('cut') === 'trailer') select(choices[0]);
      else start();
    }
    window.addEventListener('pagehide', stop);
  });
  if (solo) return;
  const open = params.get('section');
  if (['script','film','modeling'].includes(open)) {
    const mobile = matchMedia('(max-width:767px), (max-width:900px) and (pointer:coarse)');
    if (mobile.matches) {
      const slugs = {script:'a-love-in-tavis.html?cut=trailer',film:'dream-life.html',modeling:'little-things-island.html'};
      if (open === 'script' && params.get('project') === 'shotroom') slugs.script='shotroom.html';
      if (open === 'modeling' && ['gulugulu','hidden-here'].includes(params.get('project'))) slugs.modeling=params.get('project')+'.html';
      location.replace('./reels/' + slugs[open]);
      return;
    }
    document.querySelector('.hero-navigation [href="#' + open + '"]').click();
    document.getElementById('back-to-home').addEventListener('click', () => {
      if (location.protocol === 'file:') return;
      const url = new URL(location.href);
      url.searchParams.delete('section');
      if (['gulugulu','hidden-here','shotroom'].includes(url.searchParams.get('project'))) url.searchParams.delete('project');
      history.replaceState(history.state, '', url);
    }, {once:true});
  }
})();