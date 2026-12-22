(() => {
  'use strict';

  /* Menu (small screens) */
  const button = document.querySelector('.menu-button');
  const nav = document.querySelector('.site-nav');

  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Close' : 'Menu';
  };

  button.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      button.focus();
    }
  });

  /* Mark the section being read in the navigation */
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map((link) => document.querySelector(link.hash));
  let queued = false;

  const markCurrent = () => {
    queued = false;
    const line = window.innerHeight * 0.35;
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    let current = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= line) current = i;
    });
    if (atEnd) {
      // The last sections can be too short to reach the line: trust the link just followed.
      const followed = links.findIndex((link) => link.hash === window.location.hash);
      current = followed >= current ? followed : sections.length - 1;
    }
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const queueMark = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(markCurrent);
  };
  window.addEventListener('scroll', queueMark, { passive: true });
  window.addEventListener('resize', queueMark);
  window.addEventListener('hashchange', queueMark);
  queueMark();

  /* On phones, fold the longer secondary lists under their headings.
     Wider screens show everything. */
  const phone = window.matchMedia('(max-width: 46rem)');
  const folds = [...document.querySelectorAll('[data-fold]')].map((heading, i) => {
    const panel = heading.nextElementSibling;
    const toggle = document.createElement('button');
    const title = heading.textContent;
    panel.id = panel.id || `fold-${i + 1}`;
    toggle.type = 'button';
    toggle.className = 'fold';
    toggle.textContent = title;
    toggle.setAttribute('aria-controls', panel.id);

    const open = (isOpen) => {
      toggle.setAttribute('aria-expanded', String(isOpen));
      heading.classList.toggle('is-folded', !isOpen);
      // "until-found" keeps folded text reachable by the browser's page search.
      if (isOpen) panel.removeAttribute('hidden');
      else panel.setAttribute('hidden', 'until-found');
    };
    toggle.addEventListener('click', () => open(toggle.getAttribute('aria-expanded') !== 'true'));
    panel.addEventListener('beforematch', () => open(true));

    return {
      heading,
      panel,
      open,
      apply(isPhone) {
        heading.replaceChildren(isPhone ? toggle : title);
        open(!isPhone);
      },
    };
  });
  const applyFolds = () => folds.forEach((fold) => fold.apply(phone.matches));
  phone.addEventListener('change', applyFolds);
  applyFolds();

  // A link to something folded opens it first.
  const reveal = (hash) => {
    const target = hash.length > 1 && document.getElementById(hash.slice(1));
    if (!target) return;
    folds.forEach((fold) => {
      if (fold.heading === target || fold.panel.contains(target)) fold.open(true);
    });
  };
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link) reveal(link.hash);
  });
  reveal(window.location.hash);

  // Folding moves everything below it, so put a visitor who followed a direct link back on target.
  const landing = window.location.hash.length > 1
    && document.getElementById(window.location.hash.slice(1));
  if (landing) {
    const land = () => landing.scrollIntoView({ behavior: 'instant' });
    land();
    window.addEventListener('load', land, { once: true });
  }

  /* Resources: list whatever is in the /documents folder.
     To add a document, upload the file there. Its file name becomes its title.
     On Vercel the list is written at each deploy by scripts/list-documents.js.
     Anywhere else it comes from the GitHub repository. */
  const FOLDER = 'documents';
  const SOURCES = [
    `${FOLDER}/index.json`,
    `https://api.github.com/repos/weareraman/weareraman.github.io/contents/${FOLDER}`,
  ];
  const holder = document.getElementById('documents');

  const titleFrom = (name) => {
    const base = name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ');
    return (/\s/.test(base) ? base : base.replace(/-+/g, ' ')).trim();
  };
  const sizeOf = (bytes) => (bytes < 1048576
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1048576).toFixed(1)} MB`);

  const showDocuments = (files) => {
    const documents = files
      .filter((file) => file.type === 'file' && !file.name.startsWith('.') && file.name !== 'index.json')
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

    if (!documents.length) {
      const note = document.createElement('p');
      note.textContent = 'Documents will be listed here as they are added.';
      holder.replaceChildren(note);
      return;
    }

    const list = document.createElement('ul');
    list.className = 'link-list';
    documents.forEach((file) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const detail = document.createElement('p');
      const type = file.name.includes('.') ? file.name.split('.').pop().toUpperCase() : 'File';
      link.href = `${FOLDER}/${encodeURIComponent(file.name)}`;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = titleFrom(file.name);
      detail.textContent = `${type}, ${sizeOf(file.size)}`;
      item.append(link, detail);
      list.append(item);
    });
    holder.replaceChildren(list);
  };

  const load = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} returned ${response.status}`);
    const files = await response.json();
    if (!Array.isArray(files)) throw new Error(`${url} is not a list`);
    return files;
  };

  // If both sources fail, the link to the folder already in the page stays in place.
  load(SOURCES[0])
    .catch(() => load(SOURCES[1]))
    .then(showDocuments)
    .catch((error) => console.warn('Could not load the document list:', error.message));
})();
