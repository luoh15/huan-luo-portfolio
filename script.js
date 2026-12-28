'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const nav = $('#main-nav');
const menu = $('.menu-toggle');
const viewer = $('#viewer');
const simulationDetails = $('#simulation');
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
  const initial = release ? pick('收缩态支架', 'Crimped stent') : pick('已展开初始态', 'Deployed stent');
  const simulation = release ? pick('支架释放仿真', 'Deployment') : pick('球囊后扩张仿真', 'Post-dilation');
  $('#left-caption').textContent = initial;
  $('#right-caption').textContent = simulation;
  video.setAttribute('aria-label', initial + pick('与', ' vs. ') + simulation);
  play.classList.toggle('playing', !video.paused);
  label(play, video.paused ? pick('播放', 'Play') : pick('暂停', 'Pause'));
  label(expand, dialog.open ? pick('退出放大', 'Close comparison') : pick('放大对照', 'Enlarge comparison'));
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
expand.addEventListener('click', () => {
  if (dialog.open) return dialog.close();
  movePlayer(dialog);
  dialog.showModal();
  refreshControls();
  expand.focus({ preventScroll: true });
});
dialog.addEventListener('close', () => {
  movePlayer($('#fusion-demo'));
  refreshControls();
  expand.focus({ preventScroll: true });
});
simulationDetails.addEventListener('toggle', () => {
  if (!simulationDetails.open) video.pause();
});
// Preserve shared direct links to the comparison after moving it into the project.
function openComparisonLink() {
  if (location.hash === '#fusion' || location.hash === '#fusion-demo') {
    simulationDetails.open = true;
  }
}
window.addEventListener('hashchange', openComparisonLink);
openComparisonLink();
dialog.addEventListener('click', e => {
  if (e.target === dialog) dialog.close();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) video.pause();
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
const translations = $$('[data-en]').map(el => [el, el.textContent]);
const labels = $$('[data-label-en]').map(el => [el, el.getAttribute('aria-label')]);
const altTexts = $$('[data-alt-en]').map(el => [el, el.alt]);
function setLanguage(value) {
  language = value === 'en' ? 'en' : 'zh';
  document.documentElement.lang = pick('zh-CN', 'en');
  document.title = pick('罗欢 Huan Luo｜医学影像算法负责人', 'Huan Luo | Medical Imaging Algorithm Lead');
  translations.forEach(([el, zh]) => { el.textContent = pick(zh, el.dataset.en) });
  labels.forEach(([el, zh]) => el.setAttribute('aria-label', pick(zh, el.dataset.labelEn)));
  altTexts.forEach(([el, zh]) => { el.alt = pick(zh, el.dataset.altEn) });
  $$('[data-patent]').forEach(el => {
    el.href = 'https://patents.google.com/patent/' + el.dataset.patent + '/' + language;
  });
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === language));
  refreshControls();
  renderFrame(Number(scrub.value));
  activeSection();
}
$$('[data-lang]').forEach(b => b.addEventListener('click', () => {
  setLanguage(b.dataset.lang);
  const url = new URL(location.href);
  if (language === 'en') url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  history.replaceState(null, '', url);
}));
setLanguage(new URLSearchParams(location.search).get('lang'));
