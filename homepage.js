const search = document.querySelector('input[type=search]');
const expand = document.querySelector('#expand');
const statusLine = document.querySelector('#status');
const papers = [...document.querySelectorAll('#papers article')].filter(paper => {
  paper.hidden = !paper.querySelector('img[src]');
  return !paper.hidden;
});
const normalize = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const keywords = papers.map(paper => normalize(paper.textContent));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let expanded = false;

// Keep the poster in place until a hovered clip has a frame to show.
let activePreview;
function stopPreview() {
  if (!activePreview) return;
  const video = activePreview.querySelector('video');
  activePreview.setAttribute('aria-pressed', 'false');
  activePreview = null;
  video.pause();
  video.remove();
  video.removeAttribute('src');
  video.load();
}

function playPreview(button) {
  if (activePreview === button) return;
  stopPreview();
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  video.addEventListener('playing', () => video.classList.add('ready'), { once: true });
  video.src = button.dataset.video;
  button.append(video);
  button.setAttribute('aria-pressed', 'true');
  activePreview = button;
  video.play().catch(() => {
    if (video.isConnected) stopPreview();
  });
}

const previewObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting && entry.target === activePreview) stopPreview();
  }
});
for (const button of document.querySelectorAll('#papers [data-video]')) {
  previewObserver.observe(button);
  const row = button.closest('article');
  row.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !motion.matches && !navigator.connection?.saveData) {
      playPreview(button);
    }
  });
  row.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && activePreview === button) stopPreview();
  });
  button.addEventListener('click', () => {
    if (activePreview === button) stopPreview();
    else playPreview(button);
  });
  button.addEventListener('blur', () => {
    if (activePreview === button) stopPreview();
  });
}
document.addEventListener('visibilitychange', stopPreview);
motion.addEventListener('change', stopPreview);

function filterPapers() {
  stopPreview();
  const terms = search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
  let count = 0;
  papers.forEach((paper, i) => {
    const match = terms.length ? terms.every(term => keywords[i].includes(term)) : expanded || i < 8;
    paper.hidden = !match;
    if (match) count++;
  });
  statusLine.textContent = terms.length ? (count ? count + ' of ' + papers.length + ' publications' : 'No matches. Try another title, author, venue or year.') : '';
  document.querySelector('.note').hidden = !papers.some(paper => !paper.hidden && paper.textContent.includes('*'));
  expand.hidden = terms.length > 0;
  expand.setAttribute('aria-expanded', String(expanded));
  expand.textContent = expanded ? 'Show recent papers ↑' : 'Show all ' + papers.length + ' publications ↓';
}
search.addEventListener('input', filterPapers);
expand.addEventListener('click', () => {
  expanded = !expanded;
  filterPapers();
  if (!expanded) document.querySelector('#publications').scrollIntoView();
});
filterPapers();

const clips = [...document.querySelectorAll('.scene video')];
const viewer = document.querySelector('#viewer');
const player = viewer.querySelector('video');
const caption = viewer.querySelector('#viewer-caption');
const visible = new Set();
function playback() {
  const autoplay = !motion.matches && !navigator.connection?.saveData && !document.hidden && !viewer.open;
  for (const video of clips) {
    if (autoplay && visible.has(video)) {
      video.play().catch(() => {}); // Keep the poster if the browser blocks autoplay.
    } else video.pause();
  }
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  playback();
});
clips.forEach(clip => observer.observe(clip));
document.addEventListener('visibilitychange', playback);
motion.addEventListener('change', playback);

// The preview crops to the grid. The player preserves the original framing.
for (const clip of clips) {
  const link = clip.closest('.scene');
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    stopPreview();
    viewer.querySelector('h2').textContent = link.dataset.title;
    caption.textContent = link.dataset.caption || '';
    caption.hidden = !link.dataset.caption;
    player.src = clip.src;
    player.poster = clip.poster;
    player.setAttribute('aria-label', clip.getAttribute('aria-label'));
    viewer.showModal();
    playback();
    player.play().catch(() => {}); // Native controls remain available if playback is blocked.
  });
}
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('close', () => {
  player.pause();
  player.removeAttribute('src');
  player.load();
  playback();
});
