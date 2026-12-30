'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const nav = $('#main-nav');
const menu = $('.menu-toggle');
const viewer = $('#viewer');

const dialog = $('#enlarged');
const video = $('#fusion-video');
const play = $('#play');
const speed = $('#speed');
const expand = $('#expand');
const scrub = $('#scrub');
const count = $('#frame-count');
const error = $('.play-error');
const fps = 15;
// Each source frame contains the same DSA frame in both halves.
// Poster values are one-based indices of the frames shown before playback.
const clips = {
  'stent-wide': { total: 82, poster: 54 },
  'stent-detail': { total: 41, poster: 27 },
  'balloon-wide': { total: 82, poster: 50 },
  'balloon-detail': { total: 41, poster: 30 },
};
let phase = 'stent';
let view = 'wide';
let language = 'zh';
let rate = 1;
let pendingFrame = null;
let raf = 0;
const pick = (zh, en) => language === 'en' ? en : zh;
const current = () => clips[phase + '-' + view];
const label = (el, text) => {
  el.setAttribute('aria-label', text);
  el.title = text;
};
function refreshControls() {
  const release = phase === 'stent';
  const initial = release ? pick('支架释放前', 'Before deployment') : pick('球囊扩张前', 'Before dilation');
  const simulation = release ? pick('支架释放仿真', 'Deployment') : pick('球囊后扩张仿真', 'Post-dilation');
  $('#left-caption').textContent = initial;
  $('#right-caption').textContent = simulation;
  video.setAttribute('aria-label', initial + pick('与', ' vs. ') + simulation);
  play.classList.toggle('playing', !video.paused);
  label(play, video.paused ? pick('播放', 'Play') : pick('暂停', 'Pause'));
  label(expand, dialog.open ? pick('关闭大图', 'Close enlarged view') : pick('放大查看', 'Enlarge comparison'));
  expand.setAttribute('aria-expanded', String(dialog.open));
  label(speed, pick('切换播放速度，当前 ', 'Change speed, currently ') + rate + '×');
  $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  $$('[data-phase]').forEach(b => b.setAttribute('aria-pressed', b.dataset.phase === phase));
}

function renderFrame(frame) {
  const total = current().total;
  frame = Math.max(1, Math.min(total, frame));
  scrub.value = String(frame);
  count.textContent = frame + ' / ' + total;
  scrub.setAttribute('aria-valuetext', pick('第 ' + frame + ' 帧，共 ' + total + ' 帧', 'Frame ' + frame + ' of ' + total));
}

function updateProgress() {
  if (video.readyState >= 1 && !video.seeking && pendingFrame === null) {
    renderFrame(Math.floor(video.currentTime * fps + .0001) + 1);
  }
  if (!video.paused) raf = requestAnimationFrame(updateProgress);
}
async function start() {
  try {
    video.playbackRate = rate;
    await video.play();
  } catch (err) {
    if (err.name !== 'AbortError') error.hidden = false;
  }
}
function togglePlay() {
  if (video.paused) start();
  else video.pause();
}
function changeClip(nextPhase, nextView) {
  if (phase === nextPhase && view === nextView) return;
  const playing = !video.paused;
  video.pause();
  phase = nextPhase;
  view = nextView;
  pendingFrame = null;
  error.hidden = true;
  const stem = 'assets/fusion/' + phase + '-' + view;
  video.poster = stem + '.webp';
  video.src = stem + '.mp4';
  $('#fallback').href = video.src;
  video.load();
  scrub.max = String(current().total);
  renderFrame(current().poster);
  refreshControls();
  if (playing) start();
}

function seekFrame() {
  if (pendingFrame === null) return;
  if (video.readyState < 1) {
    if (video.networkState !== HTMLMediaElement.NETWORK_LOADING) {
      video.preload = 'auto';
      video.load();
    }
    return;
  }
  video.currentTime = (pendingFrame - .5) / fps;
  pendingFrame = null;
}

video.addEventListener('loadedmetadata', seekFrame);
scrub.addEventListener('input', () => {
  video.pause();
  pendingFrame = Number(scrub.value);
  renderFrame(pendingFrame);
  seekFrame();
});
video.addEventListener('play', () => {
  error.hidden = true;
  refreshControls();
  cancelAnimationFrame(raf);
  updateProgress();
});
video.addEventListener('pause', () => {
  cancelAnimationFrame(raf);
  updateProgress();
  refreshControls();
});
video.addEventListener('error', () => { error.hidden = false });
video.addEventListener('click', togglePlay);
play.addEventListener('click', togglePlay);
speed.addEventListener('click', () => {
  rate = rate === 1 ? .5 : rate === .5 ? .25 : 1;
  speed.textContent = rate + '×';
  video.playbackRate = rate;
  refreshControls();
});
$$('[data-phase]').forEach(b => b.addEventListener('click', () => changeClip(b.dataset.phase, view)));
$$('[data-view]').forEach(b => b.addEventListener('click', () => changeClip(phase, b.dataset.view)));

// Move the existing player so speed, frame and selected view survive an enlargement.
function movePlayer(destination) {
  const playing = !video.paused;
  if (destination.moveBefore) destination.moveBefore(viewer, null);
  else destination.append(viewer);
  if (playing && video.paused) start();
}
let galleryOrigin = null;
expand.addEventListener('click', () => {
  if (dialog.open) return dialog.close();
  movePlayer(dialog);
  dialog.showModal();
  refreshControls();
  expand.focus({ preventScroll: true });
});
dialog.addEventListener('close', () => {
  if (galleryOrigin) video.pause();
  movePlayer($('#fusion-demo'));
  refreshControls();
  (galleryOrigin || expand).focus({ preventScroll: true });
  galleryOrigin = null;
  updateModels();
});
// Keep the registration comparisons together and stop decoding off screen.
const models = $$('.gallery video');
const motion = $('#motion');
let animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let visible = false;
function motionLabel() {
  motion.textContent = animate ? pick('暂停预览', 'Pause previews') : pick('播放预览', 'Play previews');
}
async function updateModels() {
  motionLabel();
  if (!visible || !animate || dialog.open || lightbox.open || document.hidden) {
    models.forEach(model => model.pause());
    return;
  }
  try {
    const time = models[0].currentTime;
    await Promise.all(models.map(model => {
      if (Math.abs(time - model.currentTime) > .06) model.currentTime = time;
      return model.play();
    }));
  } catch (err) {
    if (err.name === 'AbortError') return;
    animate = false;
    models.forEach(model => model.pause());
    motion.hidden = true;
  }
}
const lightbox = $('#model-dialog');
const largeModel = $('#model-dialog video');
const closeModel = $('#model-dialog .gallery-bar button');
const modelPlay = $('#model-play');
const modelTime = $('#model-time');
const modelProject = $('#model-project');
const modelFallback = $('#model-fallback');
const segCards = $$('.seg-demo');
const segNav = $('#seg-nav');
let segIndex = -1;
let modelFps = 6;
largeModel.controls = false;
$('.model-tools').hidden = false;
function toggleModel() {
  if (largeModel.paused) largeModel.play().catch(() => {});
  else largeModel.pause();
}
function refreshModel() {
  modelPlay.textContent = largeModel.paused ? pick('播放', 'Play') : pick('暂停', 'Pause');
  const total = Number(modelTime.max);
  const frame = Math.min(total, Math.floor(largeModel.currentTime * modelFps + .0001) + 1);
  modelTime.value = frame;
  $('#model-frame').textContent = frame + ' / ' + total;
  modelTime.setAttribute('aria-valuetext', pick('第 ' + frame + ' 帧，共 ' + total + ' 帧', 'Frame ' + frame + ' of ' + total));
}
modelPlay.addEventListener('click', toggleModel);
largeModel.addEventListener('click', toggleModel);
for (const event of ['play','pause','timeupdate','seeked']) largeModel.addEventListener(event, refreshModel);
modelTime.addEventListener('input', () => {
  largeModel.pause();
  largeModel.currentTime = (Number(modelTime.value) - .5) / modelFps;
  refreshModel();
});
largeModel.addEventListener('loadedmetadata', () => { modelTime.disabled = false });
largeModel.addEventListener('error', () => {
  if (lightbox.open && largeModel.error) modelFallback.hidden = false;
});
$('#model-full').hidden = !(largeModel.requestFullscreen || largeModel.webkitEnterFullscreen);
$('#model-full').addEventListener('click', () => {
  if (largeModel.requestFullscreen) largeModel.requestFullscreen().catch(() => {});
  else largeModel.webkitEnterFullscreen();
});
largeModel.addEventListener('fullscreenchange', () => {
  largeModel.controls = document.fullscreenElement === largeModel;
});
closeModel.addEventListener('click', () => lightbox.close());
lightbox.addEventListener('click', e => {
  if (e.target === lightbox) lightbox.close();
});
lightbox.addEventListener('close', () => {
  largeModel.pause();
  largeModel.removeAttribute('src');
  largeModel.removeAttribute('poster');
  largeModel.load();
  updateModels();
});
modelProject.addEventListener('click', () => lightbox.close());

// The segmentation clips run at 20 fps. The synchronized CTA and motion loops use 6 fps.
function showModel(card) {
  const study = card.dataset.study;
  const pair = study === 'registration';
  const segmented = study === 'segmentation';
  const title = pair ? pick('4D CTA 配准前后对比', '4D CTA before and after registration') : card.querySelector('h4').textContent;
  lightbox.classList.toggle('seg-player', segmented);
  $('.pair-labels').hidden = !pair;
  $('#model-title').textContent = title;
  modelProject.href = segmented ? '#segmentation' : study === 'vessel-model' ? '#aorta' : '#registration';
  segNav.hidden = !segmented;
  segIndex = segCards.indexOf(card);
  if (segmented) $('#seg-count').textContent = (segIndex + 1) + ' / ' + segCards.length;
  modelFps = segmented ? 20 : 6;
  modelTime.max = segmented ? '300' : '18';
  modelTime.disabled = true;
  modelFallback.hidden = true;
  modelFallback.href = card.href;
  largeModel.setAttribute('aria-label', title);
  if (segmented) largeModel.poster = card.querySelector('img').src;
  else largeModel.removeAttribute('poster');
  largeModel.src = card.href;
  refreshModel();
  if (!lightbox.open) lightbox.showModal();
  largeModel.play().catch(() => { /* The play button remains available. */ });
}
function stepSegmentation(delta) {
  showModel(segCards[(segIndex + delta + segCards.length) % segCards.length]);
}
$('#seg-prev').addEventListener('click', () => stepSegmentation(-1));
$('#seg-next').addEventListener('click', () => stepSegmentation(1));
lightbox.addEventListener('keydown', e => {
  if (segNav.hidden || e.target === modelTime || e.target === largeModel || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    stepSegmentation(e.key === 'ArrowLeft' ? -1 : 1);
  }
});
$$('[data-study]').forEach(card => card.addEventListener('click', e => {
  if (!lightbox.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const study = card.dataset.study;
  if (study === 'stent' || study === 'balloon') {
    galleryOrigin = card;
    changeClip(study, 'wide');
    expand.click();
    start();
  } else {
    showModel(card);
  }
  updateModels();
}));
motion.hidden = false;
motion.addEventListener('click', () => {
  animate = !animate;
  updateModels();
});
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  updateModels();
}).observe($('.gallery'));
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting && !dialog.open) video.pause();
}).observe($('#fusion-demo'));
dialog.addEventListener('click', e => {
  if (e.target === dialog) dialog.close();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { video.pause(); largeModel.pause(); }
  updateModels();
});
video.controls = false;
$('.playbar').hidden = false;
$('.select-row').hidden = false;

function openMenu(on) {
  menu.setAttribute('aria-expanded', String(on));
  nav.classList.toggle('open', on);
}
menu.addEventListener('click', () => openMenu(!nav.classList.contains('open')));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) openMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    openMenu(false);
    menu.focus();
  }
});

const anchors = $$('#main-nav a').map(link => [link, $(link.hash)]);
function activeSection() {
  let active;
  for (const [link, section] of anchors) {
    if (section.getBoundingClientRect().top < window.innerHeight * .32) active = link;
  }
  for (const [link] of anchors) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', activeSection, { passive: true });
window.addEventListener('resize', activeSection);
const translations = $$('[data-en]').map(el => [el, el.dataset.zh ?? el.textContent]);
const labels = $$('[data-label-en]').map(el => [el, el.dataset.labelZh ?? el.getAttribute('aria-label')]);
function setLanguage(value) {
  language = value === 'en' ? 'en' : 'zh';
  document.documentElement.lang = pick('zh-CN', 'en');
  document.title = pick('罗欢 Huan Luo｜医学影像算法负责人', 'Huan Luo | Medical Imaging Algorithm Lead');
  translations.forEach(([el, zh]) => { el.textContent = pick(zh, el.dataset.en) });
  labels.forEach(([el, zh]) => el.setAttribute('aria-label', pick(zh, el.dataset.labelEn)));
  $$('[data-patent]').forEach(el => {
    el.href = 'https://patents.google.com/patent/' + el.dataset.patent + '/' + language;
  });
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === language));
  refreshControls();
  renderFrame(Number(scrub.value));
  motionLabel();
  activeSection();
}
$$('[data-lang]').forEach(b => b.addEventListener('click', () => {
  setLanguage(b.dataset.lang);
  const url = new URL(location.href);
  if (url.protocol === 'file:') {
    url.searchParams.set('lang', language);
  } else {
    url.pathname = new URL(pick('./', 'en.html'), url).pathname;
    url.searchParams.delete('lang');
  }
  history.replaceState(null, '', url);
}));
setLanguage(new URLSearchParams(location.search).get('lang') || document.documentElement.lang);
