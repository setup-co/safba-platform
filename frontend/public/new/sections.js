import { createIcons, icons } from './icons.js';

const nav = document.getElementById('mainNav');
const toggle = document.getElementById('navToggle');
const compactNav = matchMedia('(max-width: 1100px)');

function setMenu(open, restoreFocus = false) {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
  if (restoreFocus) toggle.focus();
}

toggle.addEventListener('click', event => {
  const open = !nav.classList.contains('is-open');
  setMenu(open);
  if (open && event.detail === 0) nav.querySelector('a').focus();
});
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || !compactNav.matches) return;
  setMenu(false);
  const target = document.getElementById(link.hash.slice(1));
  const heading = target?.querySelector('h2, h3');
  if (heading) {
    heading.tabIndex = -1;
    requestAnimationFrame(() => heading.focus({ preventScroll: true }));
  }
});
document.addEventListener('click', event => {
  if (!nav.contains(event.target) && !toggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('is-open')) setMenu(false, true);
});
compactNav.addEventListener('change', () => setMenu(false));

function currentSection() {
  setMenu(false);
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', currentSection);
currentSection();
createIcons({ icons });

function element(tag, classes, text) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (text) node.textContent = text;
  return node;
}

function action(label, url) {
  const link = element('a', 'btn btn-ghost resource-button', label);
  link.href = url;
  return link;
}

function mountResource(sectionId, containerId, endpoint, render) {
  const section = document.getElementById(sectionId);
  const container = document.getElementById(containerId);
  let state = 'idle';
  let observer;

  async function load() {
    if (state !== 'idle') return;
    state = 'loading';
    observer?.disconnect();
    container.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout?.(10000) });
      if (!response.ok) throw new Error('Resource request failed');
      render(container, await response.json());
      state = 'ready';
    } catch {
      state = 'idle';
      const panel = element('div', 'resource-error');
      const notice = element('p', '', 'دریافت اطلاعات ممکن نشد.');
      notice.setAttribute('role', 'status');
      const retry = element('button', 'btn btn-ghost resource-button', 'تلاش دوباره');
      retry.type = 'button';
      retry.addEventListener('click', () => {
        retry.disabled = true;
        notice.textContent = 'در حال دریافت اطلاعات…';
        load();
      });
      panel.append(notice, retry);
      container.replaceChildren(panel);
    } finally { container.setAttribute('aria-busy', 'false'); }
  }

  function loadFromHash() {
    if (location.hash === '#' + sectionId) load();
  }
  window.addEventListener('hashchange', loadFromHash);
  if (!('IntersectionObserver' in window)) { load(); return; }
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) load();
  }, { rootMargin: '220px' });
  observer.observe(section);
  loadFromHash();
}

mountResource('license', 'licenseRecords', '/api/settings', (container, settings) => {
  const article = element('article', 'license-document');
  const description = element('div');
  description.append(element('p', '', settings.licenseDescription || 'توضیحات مجوز هنوز منتشر نشده است.'));
  const media = element('figure', 'license-media');
  const url = new URL(settings.licenseImagePath || '.', location.href);
  if (url.origin === location.origin && url.pathname.startsWith('/uploads/')) {
    const link = action('مشاهده تصویر مجوز', url.href);
    link.target = '_blank';
    link.rel = 'noopener';
    const image = element('img');
    image.alt = 'تصویر پروانه خرده‌فروشی برق سافبا';
    image.decoding = 'async';
    image.addEventListener('error', () => {
      link.remove();
      media.hidden = true;
      description.append(element('p', 'license-image-status', 'تصویر مجوز در دسترس نیست.'));
    }, { once: true });
    image.src = url.href;
    description.append(link);
    media.append(image, element('figcaption', '', 'تصویر پروانه خرده‌فروشی برق'));
  } else {
    media.hidden = true;
    description.append(element('p', 'license-image-status', 'تصویر مجوز هنوز منتشر نشده است.'));
  }
  article.append(description, media);
  container.replaceChildren(article);
});

mountResource('regulations', 'regulationRecords', '/api/regulations', (container, records) => {
  if (!Array.isArray(records)) throw new Error('Invalid document list');
  if (!records.length) {
    container.replaceChildren(element('p', 'resource-state', 'هنوز سندی در این بخش منتشر نشده است.'));
    return;
  }
  const dateFormat = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' });
  const sizeFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  const list = records.map(doc => {
    const row = element('article', 'regulation-record');
    const badge = element('div', 'resource-icon');
    const icon = element('i');
    icon.dataset.lucide = 'file-check-2';
    badge.setAttribute('aria-hidden', 'true');
    badge.append(icon);
    const body = element('div');
    body.append(element('h3', '', doc.title || doc.originalName || 'سند'));
    if (doc.description) body.append(element('p', '', doc.description));
    const meta = element('div', 'regulation-meta');
    if (doc.originalName) meta.append(element('bdi', '', doc.originalName));
    const published = new Date(doc.createdAt);
    if (doc.createdAt && Number.isFinite(published.getTime())) {
      const time = element('time', '', dateFormat.format(published));
      time.dateTime = published.toISOString();
      meta.append(time);
    }
    if (doc.fileSize > 0) meta.append(element('span', '', sizeFormat.format(doc.fileSize / 1024) + ' کیلوبایت'));
    if (meta.childElementCount) body.append(meta);
    row.append(badge, body);
    if (Number.isSafeInteger(doc.id) && doc.id > 0) {
      const download = action('دانلود سند', '/api/regulations/' + doc.id + '/download');
      download.setAttribute('aria-label', 'دانلود ' + (doc.title || doc.originalName || 'سند'));
      row.append(download);
    }
    return row;
  });
  container.replaceChildren(...list);
  createIcons({ icons });
});
