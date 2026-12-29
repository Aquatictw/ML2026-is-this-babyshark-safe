(() => {
  const blocked = new Set(globalThis.__smallScreenRules.blocked);
  let timer = null, overlay = null, styledPlayer = null;
  let flaggedTitleId = null;
  let session=null;
  let currentId=null, playback=null;
  const learnedBlocks=new Set();
  // Optional on-device integration check. Ordinary watch URLs show no extra UI.
  function reportStep(text) {
    let badge=document.getElementById('small-screen-check');
    if(location.hash!=='#smallscreen-test'||!document.body){badge?.remove();return;}
    if(!badge){
      badge=document.createElement('div');
      badge.id='small-screen-check';
      badge.style.cssText='position:fixed;top:64px;left:10px;z-index:2147483647;background:#173b36;color:white;font:14px sans-serif;padding:8px;pointer-events:none;';
      document.body.append(badge);
    }
    const content='幼兒filter 測試 ｜ '+text;
    if(badge.textContent!==content) badge.textContent=content;
  }
  const CARD_SELECTOR = 'ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,ytd-reel-item-renderer,yt-lockup-view-model,ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2';
  const hidden = new Map();
  function videoId(input) {
    try {
      const url = new URL(input, location.href);
      if (!['http:', 'https:'].includes(url.protocol)) return null;
      if (!(url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com'))) return null;
      const id = url.pathname === '/watch' ? url.searchParams.get('v') :
        /^\/(shorts|embed|live)\//.test(url.pathname) ? url.pathname.split('/')[2] : null;
      return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : null;
    } catch { return null; }
  }

  // Only inspect the current player. Recommendation titles can belong to other videos.
  function activeTitle(id) {
    if (location.pathname.startsWith('/shorts/')) {
      const reel = document.querySelector('ytd-reel-video-renderer[is-active]');
      if (!reel || (reel.hasAttribute('video-id') && reel.getAttribute('video-id') !== id)) return '';
      return reel.querySelector('h2.ytd-reel-player-header-renderer, #video-title, yt-shorts-video-title-view-model, h2')?.textContent.trim() || '';
    }
    const watch = document.querySelector('ytd-watch-flexy:not([hidden]), ytm-watch');
    if (watch?.hasAttribute('video-id') && watch.getAttribute('video-id') !== id) return '';
    return (watch || document).querySelector('ytd-watch-metadata h1, h1.title, #title h1, h1.ytm-slim-video-metadata-section-renderer')?.textContent.trim() || '';
  }

  // Keep a title match while the same video plays, even if YouTube redraws the header.
  const warning = /恐怖版|驚悚版|惊悚版|血腥暴力|血腥畫面|血腥画面|兒童不宜|儿童不宜|少兒不宜|少儿不宜|成人限定|限成人|未滿18歲請勿觀看|\b(?:horror (?:version|remix)|graphic violence|explicit gore|adults only|not (?:suitable )?for (?:kids|children)|jump ?scares?)\b/i;
  function shouldBlock(id) {
    if (id !== flaggedTitleId) flaggedTitleId = null;
    if (!id) return false;
    if (blocked.has(id)) return true;
    if (learnedBlocks.has(id)) return true;
    if (warning.test(activeTitle(id).normalize('NFKC'))) flaggedTitleId = id;
    return flaggedTitleId === id;
  }

  function removeOverlay() {
    if (overlay) overlay.remove();
    overlay = null;
    if (styledPlayer) {
      const {element, value, priority} = styledPlayer;
      if (value) element.style.setProperty('position', value, priority);
      else element.style.removeProperty('position');
      styledPlayer = null;
    }
  }

  function activePlayer() {
    return location.pathname.startsWith('/shorts/')
      ? document.querySelector('ytd-reel-video-renderer[is-active] #movie_player, ytd-reel-video-renderer[is-active] .html5-video-player, ytd-reel-video-renderer[is-active] ytd-player')
      : document.querySelector('#movie_player') || document.querySelector('ytd-player');
  }
  function coverCurrent(id) {
    const player = activePlayer();
    if (!player) { removeOverlay(); return false; }
    player.querySelectorAll('video').forEach(video => { if (!video.paused || !overlay) video.pause(); });
    if (overlay?.dataset.videoId === id && overlay.isConnected && overlay.parentElement === player) {
      return true;
    }
    removeOverlay();
    if (getComputedStyle(player).position === 'static') {
      styledPlayer = {element: player, value: player.style.getPropertyValue('position'), priority: player.style.getPropertyPriority('position')};
      player.style.setProperty('position', 'relative');
    }
    overlay = document.createElement('div');
    overlay.id = 'ml-screen-guide-cover';
    overlay.dataset.videoId = id;
    overlay.setAttribute('role', 'alert');
    Object.assign(overlay.style, {
      position:'absolute', inset:'0', zIndex:'2147483646', background:'#173b36', color:'#fff',
      display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
      gap:'8px', padding:'12px', boxSizing:'border-box', fontFamily:'system-ui,sans-serif',
      textAlign:'center', lineHeight:'1.45', cursor:'default'
    });
    const title = document.createElement('strong');
    title.textContent = '這部影片不適合觀看';
    title.style.fontSize = 'clamp(17px, 3vw, 25px)';
    const hint = document.createElement('span');
    hint.textContent = '請點選其他影片';
    hint.style.cssText = 'font-size:16px;color:#def5be';
    for (const type of ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','touchstart','touchend']) {
      overlay.addEventListener(type, event => event.stopPropagation());
    }
    overlay.append(title, hint);
    player.append(overlay);
    return true;
  }

  function restoreCard(element, original) {
    if (original.value) element.style.setProperty('display', original.value, original.priority);
    else element.style.removeProperty('display');
  }

  function scan() {
    clearTimeout(timer);
    timer = null;
    checkPlayer();
    const toHide = new Set();
    document.querySelectorAll('a[href]').forEach(anchor => {
      const id = videoId(anchor.href);
      if (!id || !(blocked.has(id)||learnedBlocks.has(id))) return;
      const card = anchor.closest(CARD_SELECTOR);
      if (card) toHide.add(card.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer') || card);
    });
    for (const [card, original] of hidden) {
      if (!toHide.has(card) || !card.isConnected) { restoreCard(card, original); hidden.delete(card); }
    }
    for (const card of toHide) {
      if (!hidden.has(card)) hidden.set(card, {value:card.style.getPropertyValue('display'),priority:card.style.getPropertyPriority('display')});
      card.style.setProperty('display','none','important');
    }
  }

  function detach() {
    session?.analysis.stop();
    session=null;
  }
  function playable(id,player,video) {
    if (!video || !player.isConnected || document.hidden ||
        player.matches('.ad-showing,.ad-interrupting') || video.mediaKeys) return false;
    const container=player.closest('ytd-watch-flexy[video-id],ytd-reel-video-renderer[video-id]');
    return !container || container.getAttribute('video-id')===id;
  }
  function checkPlayer() {
    const id = videoId(location.href);
    if(id!==currentId) {
      detach();
      currentId=id;
      playback=id ? __screenAnalysis.createPlaybackWindow() : null;
    }
    if(playback?.passed) {detach();reportStep('已播放 35 秒，放行');return;}
    if (shouldBlock(id)) {reportStep(learnedBlocks.has(id)?'模型遮擋':'名單或標題遮擋');detach();coverCurrent(id);return;}
    removeOverlay();
    if (!id) {reportStep('等待影片');detach();return;}
    const player=activePlayer();
    const video=player?.querySelector('video.html5-main-video') || player?.querySelector('video');
    if (!playable(id,player,video)) {
      reportStep(!video?'尚無播放器':video.mediaKeys?'播放器已設定媒體金鑰':document.hidden?'分頁在背景':'廣告或切換中');
      detach();return;
    }
    if (session?.id===id && session.video===video && session.src===video.currentSrc &&
        !session.analysis.retry) return;
    detach();
    reportStep('準備取樣');
    const src=video.currentSrc;
    const valid=()=>videoId(location.href)===id && activePlayer()===player &&
      player.contains(video) && video.currentSrc===src && playable(id,player,video);
    session={id,video,src,analysis:__screenAnalysis.monitor(video,valid,()=>{
      if(!valid()) return;
      learnedBlocks.add(id);
      scan();
    },reportStep,playback)};
  }

  function schedule() {
    // React before the first paint when a blocked player is inserted or replaced.
    if (!overlay?.isConnected && blocked.has(videoId(location.href))) checkPlayer();
    if (timer === null) timer = setTimeout(scan, 100);
  }
  function guardPlayback(event) {
    if (event.target.tagName !== 'VIDEO') return;
    checkPlayer();
    if (overlay?.parentElement?.contains(event.target)) event.target.pause();
  }
  function guardKeys(event) {
    if (!overlay?.isConnected || overlay.dataset.videoId !== videoId(location.href)) return;
    if (event.target.isContentEditable || event.target.closest?.('input,textarea,select,button,a,[role="textbox"]')) return;
    if (['Space','KeyK','MediaPlayPause'].includes(event.code)) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }

  const observer = new MutationObserver(schedule);
  // documentElement may not exist yet at document_start.
  observer.observe(document, {
    childList:true, subtree:true, attributes:true, attributeFilter:['href','is-active','video-id']
  });
  document.addEventListener('yt-navigate-finish',scan);
  document.addEventListener('yt-navigate-start',detach);
  document.addEventListener('visibilitychange',checkPlayer);
  document.addEventListener('loadeddata',checkPlayer,true);
  globalThis.addEventListener('pagehide',detach);
  // Also notice ad transitions and video source changes on reused players.
  setInterval(checkPlayer,1000);
  document.addEventListener('yt-page-data-updated',schedule);
  document.addEventListener('DOMContentLoaded',scan,{once:true});
  globalThis.addEventListener('popstate',scan);
  globalThis.addEventListener('pageshow',scan);
  document.addEventListener('play',guardPlayback,true);
  document.addEventListener('playing',guardPlayback,true);
  globalThis.addEventListener('keydown',guardKeys,true);
  scan();
})();
