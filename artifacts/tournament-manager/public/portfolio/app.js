/* Portfolio R13 — standalone page served at /portfolio/ (hash routes: #/pl/, #/en/, #/<lang>/<project-slug>).
 * Content: data/portfolio-content.json. Media: only files listed in data/media-release.json are shown publicly.
 * Author preview (local dev only, see scripts/portfolio-author-preview.mjs): /portfolio/?podglad=autor */
(() => {
  'use strict';
  const root = document.getElementById('main');
  const langButtons = [...document.querySelectorAll('[data-lang]')];
  const dialog = document.getElementById('lightbox');
  const imgLarge = document.getElementById('lightbox-image');
  const titleLarge = document.getElementById('lightbox-title');
  const capLarge = document.getElementById('lightbox-caption');
  const banner = document.getElementById('author-banner');
  let data = null;
  /* Warm light page by default; the choice of the dark one is remembered on this device. */
  const themeButton = document.getElementById('theme-toggle');
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  function setTheme(dark) {
    if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#1c1512' : '#f6eee2');
  }
  function paintTheme(lang) {
    const d = labels[lang];
    themeButton.textContent = isDark() ? d.themeToLight : d.themeToDark;
    themeButton.setAttribute('aria-label', `${d.themeAria}: ${themeButton.textContent}`);
  }
  try { if (localStorage.getItem('portfolio-theme') === 'dark') setTheme(true); } catch { /* storage may be blocked */ }
  let release = { approvedImages: [], approvedMedia: [] };
  let author = null;
  let lastZoomButton = null;

  const labels = {
    pl: {
      projects: 'Projekty', site: 'Strona główna', skip: 'Przejdź do treści', getInto: 'Poznaj projekt',
      filter: 'Szukaj projektu', filterPlaceholder: 'Nazwa, mechanika, obszar…', noResults: 'Brak projektów pasujących do zapytania.',
      loop: 'Jak działa projekt', loopEyebrow: 'PĘTLA GRY / DROGA UŻYTKOWNIKA',
      loopLead: 'Trzy kroki wyjaśniają doświadczenie odbiorcy przed wejściem w szczegółowe mechaniki.', step: 'KROK',
      problem: 'Problem', decision: 'Moja decyzja', impact: 'Znaczenie dla odbiorcy', evidence: 'Co potwierdza materiał',
      limitation: 'Czego ten materiał nie dowodzi', contribution: 'Mój wkład', author: 'Rola', phase: 'Stan projektu',
      gallery: 'Materiały i dowody',
      galleryLead: 'Oryginalne kadry z gry, dokumentacja projektowa, schematy i iteracje.',
      galleryLeadText: 'Opisy oryginalnych materiałów z prototypów, dokumentacji uczelnianej i praktyk. Kadry pokazuję dopiero po potwierdzeniu praw do ich publikacji.',
      videos: 'Nagrania', zoom: 'Powiększ', back: 'Wszystkie projekty', next: 'Następny projekt', page: 'str.',
      caveat: 'Przy każdym materiale podana jest wersja lub źródło. Kadr i klip potwierdzają tylko to, co na nich widać.',
      kinds: { current: 'Nowsze wersje', prototype: 'Prototyp', academic: 'Projekt uczelniany', gdd: 'GDD', design: 'Design', diagram: 'Schemat', iteration: 'Iteracje', internship: 'Praktyki' },
      mediaKinds: { clip: 'Klip', screen: 'Kadr', design: 'Design', diagram: 'Schemat', archive: 'Archiwum' },
      eyebrowCase: 'W SKRÓCIE: PROBLEM I ROZWIĄZANIE', eyebrowCases: 'OD ZASADY DO GRY', eyebrowSources: 'ŹRÓDŁA', readGuide: 'Każdy projekt otwiera się tak samo: najpierw czym jest i jak działa, potem co zmieniłem i dlaczego, z filmami i kadrami.',
      glossaryTitle: 'Słowniczek: co znaczą użyte słowa', glossary: [['Build', 'wersja gry, którą da się uruchomić'], ['Prototyp', 'wczesna wersja do sprawdzania pomysłów'], ['GDD', 'dokument z zasadami gry'], ['HUD', 'informacje na ekranie w trakcie gry'], ['HP', 'punkty życia'], ['Balans', 'wyrównanie szans i siły elementów'], ['Roguelike', 'gra podzielona na próby: po porażce zaczynasz od nowa'], ['Softlock', 'sytuacja, w której nie da się grać dalej'], ['Klip / Kadr', 'nagranie / zrzut z projektu'], ['Schemat', 'rysunek zasad odtworzony z dokumentów'], ['Archiwum', 'starsza wersja']],
      introTitle: 'Wprowadzenie', workTitle: 'Co zaprojektowałem i zmieniłem', workLead: 'Najpierw mój wkład, potem zmiany krok po kroku i dowody: kadry, filmy, dokumenty.', contactTitle: 'Kontakt', contactLead: 'Szukasz projektanta gier albo chcesz o coś zapytać? Napisz.', contactMail: 'E-mail', contactCv: 'CV (PDF)', contactSite: 'Strona z moimi grami i narzędziami',
      basics: 'Podstawy w minutę', atlas: 'Kulki i ich moce', changes: 'Mój tok rozumowania: jak było i jak wyszło', changesEyebrow: 'OD POMYSŁU DO GRY',
      changeTags: { added: 'Dodane', improved: 'Ulepszone', removed: 'Usunięte' }, changeWas: 'Jak było', changeStart: 'Punkt wyjścia', changePlan: 'Co pomyślałem', changeDecision: 'Co zrobiłem', changeResult: 'Jak wyszło', changesNav: 'Tok rozumowania', before: 'Było', plan: 'Projekt', after: 'Jest', showcaseNav: 'Ekrany i opcje',
      tagCount: { added: (n) => `${n} ${n === 1 ? 'nowa rzecz' : n < 5 ? 'nowe rzeczy' : 'nowych rzeczy'}`, improved: (n) => `${n} ${n === 1 ? 'ulepszenie' : n < 5 ? 'ulepszenia' : 'ulepszeń'}`, removed: (n) => `${n} ${n === 1 ? 'rzecz usunięta' : n < 5 ? 'rzeczy usunięte' : 'rzeczy usuniętych'}` },
      materials: { clip: 'Filmy', frame: 'Kadry z projektu', design: 'Plansze i dokumenty', diagram: 'Schematy', text: 'Opisane decyzje i zmiany' },
      themeToDark: 'Ciemny', themeToLight: 'Jasny', themeAria: 'Zmień motyw strony',
      linkTo: 'Odnośnik do decyzji', showAll: (n) => `Pokaż wszystkie materiały (${n})`, sections: 'Sekcje projektu', navCase: 'Studium', prev: 'Poprzedni obraz', nextImage: 'Następny obraz',
      cases: 'Decyzje projektowe', casesLead: 'Każda decyzja: klip lub kadr, materiał projektowy i granica dowodu.', caseDecision: 'Jak to zaprojektowałem', caseProof: 'Jak wyszło i co pokazuje materiał', openCase: 'Decyzja',
      clips: 'Więcej mechanik w ruchu', badge: (n, m) => (m ? `${m} ${m === 1 ? 'klip' : m < 5 ? 'klipy' : 'klipów'} · ` : '') + `${n} ${n < 5 ? 'decyzje i zmiany' : 'decyzji i zmian'}`,
      filterAll: 'Wszystkie', filters: 'Rodzaj materiału', count: (n) => `${n} ${n === 1 ? 'materiał' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'materiały' : 'materiałów'}`,
      close: 'Zamknij', brandAria: 'Portfolio — strona główna',
      nav: 'Główna nawigacja', contact: 'Kontakt', review: 'Bez zgody na publikację', authorBanner: 'Podgląd autora (tylko lokalnie): widać kadry, które nie mają jeszcze zgody na publikację. Publiczna wersja pokazuje wyłącznie materiały z listy zatwierdzonych.',
      description: 'Jakub Powierski — Game Designer / Systems Designer. Studia przypadków sześciu projektów: mechaniki, ekonomia i systemy rozgrywki.',
      loadError: 'Nie udało się wczytać portfolio. Odśwież stronę.',
    },
    en: {
      projects: 'Projects', site: 'Main site', skip: 'Skip to content', getInto: 'Explore case study',
      filter: 'Find a project', filterPlaceholder: 'Name, mechanics, discipline…', noResults: 'No matching projects.',
      loop: 'How the project works', loopEyebrow: 'GAME LOOP / USER JOURNEY',
      loopLead: 'Three steps explain the experience before diving into individual mechanics.', step: 'STEP',
      problem: 'Problem', decision: 'My design decision', impact: 'User / player impact', evidence: 'What the evidence shows',
      limitation: 'What it does not prove', contribution: 'My contribution', author: 'Role', phase: 'Project status',
      gallery: 'Source material & evidence',
      galleryLead: 'Original in-game frames, design documentation, diagrams and iterations.',
      galleryLeadText: 'Descriptions of original prototype, academic-project and internship material. Frames are shown once their publication rights are confirmed.',
      videos: 'Recordings', zoom: 'Enlarge', back: 'All projects', next: 'Next project', page: 'p.',
      caveat: 'Each item names its version or source. A frame or clip proves only what it shows.',
      kinds: { current: 'Newer versions', prototype: 'Prototype', academic: 'University project', gdd: 'GDD', design: 'Design', diagram: 'Diagram', iteration: 'Iterations', internship: 'Internship' },
      mediaKinds: { clip: 'Clip', screen: 'Frame', design: 'Design', diagram: 'Diagram', archive: 'Archive' },
      eyebrowCase: 'IN SHORT: PROBLEM AND SOLUTION', eyebrowCases: 'FROM RULE TO GAME', eyebrowSources: 'SOURCES', readGuide: 'Every project opens the same way: first what it is and how it works, then what I changed and why, with clips and frames.',
      glossaryTitle: 'Glossary: what the words mean', glossary: [['Build', 'a version of the game that can be run'], ['Prototype', 'an early version for testing ideas'], ['GDD', 'the document with the game rules'], ['HUD', 'on-screen information during play'], ['HP', 'hit points'], ['Balance', 'making chances and strengths even'], ['Roguelike', 'a game split into attempts: after defeat you start over'], ['Softlock', 'a state where you cannot play on'], ['Clip / Frame', 'a recording / a capture of the project'], ['Diagram', 'a drawing of the rules rebuilt from documents'], ['Archive', 'an older version']],
      introTitle: 'Introduction', workTitle: 'What I designed and changed', workLead: 'My contribution first, then the changes step by step and the evidence: frames, clips, documents.', contactTitle: 'Contact', contactLead: 'Looking for a game designer or want to ask something? Write to me.', contactMail: 'E-mail', contactCv: 'CV (PDF, Polish)', contactSite: 'The site with my games and tools',
      basics: 'The basics in a minute', atlas: 'Balls and their powers', changes: 'My line of thought: before and after', changesEyebrow: 'FROM IDEA TO GAME',
      changeTags: { added: 'Added', improved: 'Improved', removed: 'Removed' }, changeWas: 'How it was', changeStart: 'Starting point', changePlan: 'What I thought', changeDecision: 'What I did', changeResult: 'How it turned out', changesNav: 'Line of thought', before: 'Before', plan: 'Design', after: 'Now', showcaseNav: 'Screens and options',
      tagCount: { added: (n) => `${n} added`, improved: (n) => `${n} improved`, removed: (n) => `${n} removed` },
      materials: { clip: 'Clips', frame: 'Project frames', design: 'Boards and documents', diagram: 'Diagrams', text: 'Described decisions and changes' },
      themeToDark: 'Dark', themeToLight: 'Light', themeAria: 'Change the page theme',
      linkTo: 'Link to this decision', showAll: (n) => `Show all material (${n})`, sections: 'Project sections', navCase: 'Case study', prev: 'Previous image', nextImage: 'Next image',
      cases: 'Design decisions', casesLead: 'Each decision: a clip or frame, design material and the limits of the evidence.', caseDecision: 'How I designed it', caseProof: 'How it turned out and what the material shows', openCase: 'Decision',
      clips: 'More mechanics in motion', badge: (n, m) => (m ? `${m} ${m === 1 ? 'clip' : 'clips'} · ` : '') + `${n} decisions and changes`,
      filterAll: 'All', filters: 'Material type', count: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
      close: 'Close', brandAria: 'Portfolio — home',
      nav: 'Main navigation', contact: 'Contact', review: 'Not cleared for publication', authorBanner: 'Author preview (local only): shows frames that are not yet cleared for publication. The public version shows approved material only.',
      description: 'Jakub Powierski — Game Designer / Systems Designer. Case studies of six projects: mechanics, economies and gameplay systems.',
      loadError: 'The portfolio could not be loaded. Please refresh the page.',
    },
  };

  const escape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fold = (s, lang) => String(s).toLocaleLowerCase(lang).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const pad = (n) => String(n).padStart(2, '0');

  function route() {
    const parts = (location.hash || '#/pl/').replace(/^#\/?/, '').split('/').filter(Boolean);
    return { lang: parts[0] === 'en' ? 'en' : 'pl', slug: parts[1] || null, caseId: parts[2] || null };
  }
  const url = (lang, slug) => `#/${lang}/${slug || ''}`;
  const projectBySlug = (slug) => data.projects.find((p) => p.slug === slug) || null;

  /* Public: only allowlisted files. Author preview: allowlisted first, then the private local copies. */
  function imageUrl(file) {
    if (release.approvedImages.includes(file)) return `assets/${encodeURIComponent(file)}`;
    if (author && author.images && author.images[file]) return `__author/assets/${encodeURIComponent(file)}`;
    return null;
  }
  const mediaUrl = (file) => (release.approvedMedia.includes(file) ? `media/${encodeURIComponent(file)}` : null);
  /* Some diagrams have an English version. */
  const fileFor = (m, lang) => (lang === 'en' && m.fileEn && release.approvedImages.includes(m.fileEn) ? m.fileEn : m.file);
  const isPending = (file) => !release.approvedImages.includes(file);

  function picture(src, alt, cls = '', loading = 'lazy') {
    return `<img class="${cls}" src="${escape(src)}" alt="${escape(alt)}" loading="${loading}" decoding="async">`;
  }
  function sourceLine(im, lang) {
    const title = im.source[lang];
    const hasPage = /(strona|slajd|page|slide) \d+/.test(title);
    return hasPage || !im.page ? title : `${title} · ${labels[lang].page} ${im.page}`;
  }

  function setChrome(lang, project) {
    const d = labels[lang];
    document.documentElement.lang = lang;
    const brand = document.getElementById('brand');
    brand.href = url(lang); brand.setAttribute('aria-label', d.brandAria);
    const navProjects = document.getElementById('nav-projects');
    navProjects.href = url(lang); navProjects.textContent = d.projects;
    if (!project) navProjects.setAttribute('aria-current', 'page'); else navProjects.removeAttribute('aria-current');
    document.getElementById('nav-site').textContent = d.site;
    paintTheme(lang);
    document.getElementById('primary-nav').setAttribute('aria-label', d.nav);
    document.getElementById('skip-link').textContent = d.skip;
    document.getElementById('footer-mail').textContent = d.contact;
    document.getElementById('lightbox-close').setAttribute('aria-label', d.close);
    document.getElementById('lightbox-prev').setAttribute('aria-label', d.prev);
    document.getElementById('lightbox-next').setAttribute('aria-label', d.nextImage);
    langButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang)));
    document.title = (project ? `${project.label} — ` : '') + 'Portfolio — Jakub Powierski';
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', project ? `${project.label} — ${project[lang].overview}` : d.description);
    banner.hidden = !author;
    if (author) banner.textContent = d.authorBanner;
  }

  const projectMedia = (p) => [...p.cases.flatMap((x) => x.media), ...p.clips, ...(p.basics ? p.basics.items.map((x) => x.media) : []), ...(p.showcase || []).flatMap((s) => s.items), ...(p.changes || []).flatMap((x) => [...(x.before || []), ...(x.plan || []), ...(x.after || [])]), ...(p.atlas ? p.atlas.groups.flatMap((g) => g.balls.map((b) => b.media).filter(Boolean)) : [])];
  const clipCount = (p) => new Set(projectMedia(p).filter((m) => m.type === 'video' && mediaUrl(m.file)).map((m) => m.file)).size;

  function renderCards(lang, query = '') {
    const d = labels[lang];
    const q = fold(query.trim(), lang);
    const matches = data.projects.filter((p) => fold([
      p.label, p.category[lang], p.role[lang], p[lang].overview, p[lang].caseStudy.problem, p[lang].caseStudy.decision,
    ].join(' '), lang).includes(q));
    if (!matches.length) return `<p class="empty-results">${escape(d.noResults)}</p>`;
    return `<div class="card-grid">${matches.map((p, i) => {
      const src = imageUrl(p.featuredImage);
      const hero = p.images.find((im) => im.file === p.featuredImage) || p.images[0];
      return `<a class="project-card${src ? '' : ' no-media'}" style="--project-accent:${escape(p.accent)}" href="${url(lang, p.slug)}">
        ${src ? `<span class="card-visual">${picture(src, hero.alt[lang], 'card-media', i < 3 ? 'eager' : 'lazy')}<span class="card-badge">${escape(d.badge(p.cases.length + (p.changes || []).length, clipCount(p)))}</span></span>` : ''}
        <div class="card-body">
          <span class="card-overline">${escape(p.category[lang])}</span>
          <h3>${escape(p.label)}</h3>
          <p>${escape(p[lang].overview)}</p>
          <div class="card-end"><span>${escape(p.stage[lang])}</span><b>${escape(d.getInto)} <span aria-hidden="true">↗</span></b></div>
        </div>
      </a>`;
    }).join('')}</div>`;
  }

  function renderContact(lang) {
    const d = labels[lang];
    const mail = document.getElementById('footer-mail').getAttribute('href');
    return `<section class="about-section" id="contact" aria-labelledby="contact-title"><div class="shell contact-grid"><div><h2 id="contact-title">${escape(d.contactTitle)}</h2><p class="about-lead">${escape(d.contactLead)}</p></div>
      <ul class="contact-list"><li><span>${escape(d.contactMail)}</span><a href="${escape(mail)}">${escape(mail.replace('mailto:', ''))}</a></li><li><span>${escape(d.contactCv)}</span><a href="assets/cv-jakub-powierski.pdf" target="_blank" rel="noopener">Jakub Powierski — CV</a></li><li><span>${escape(d.contactSite)}</span><a href="${escape(document.getElementById('nav-site').getAttribute('href'))}">${escape(d.site)}</a></li></ul></div></section>`;
  }
  function renderHome(lang) {
    const d = labels[lang];
    const intro = data.intro[lang];
    const about = data.about && data.about[lang];
    root.innerHTML = `
      <section class="hero" id="about"><div class="shell hero-inner">
        <div>
          <p class="eyebrow">PORTFOLIO</p>
          <p class="hero-name">${escape(about ? about.title : 'Jakub Powierski')}</p>
          <h1>${escape(intro.title)}</h1>
          <p class="hero-description">${escape(about ? about.lead : intro.description)}</p>
          <div class="about-actions"><a class="link-pill" href="#projects">${escape(intro.explore)} <span aria-hidden="true">↘</span></a><a class="link-ghost" href="#contact" data-contact>${escape(d.contactTitle)}</a></div>
        </div>
        ${about ? `<dl class="about-facts">${about.facts.map(([k, v]) => `<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl>` : ''}
      </div></section>
      <section class="projects-section" id="projects" aria-labelledby="projects-title"><div class="shell">
        <div class="section-head"><div><p class="eyebrow">PORTFOLIO / 01—${pad(data.projects.length)}</p><h2 id="projects-title">${escape(intro.projects)}</h2><p class="read-guide">${escape(d.readGuide)}</p></div>
          <div class="search-box"><label for="search-projects">${escape(d.filter)}</label><input id="search-projects" type="search" autocomplete="off" placeholder="${escape(d.filterPlaceholder)}"></div>
        </div>
        <div id="project-results" aria-live="polite">${renderCards(lang)}</div>
      </div></section>
      ${renderContact(lang)}`;
    const contactLink = root.querySelector('[data-contact]');
    contactLink.addEventListener('click', (ev) => { ev.preventDefault(); const target = root.querySelector('#contact'); target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); target.querySelector('a').focus({ preventScroll: true }); });
    root.querySelector('.link-pill').addEventListener('click', (ev) => {
      ev.preventDefault();
      const target = root.querySelector('#projects');
      target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      root.querySelector('#search-projects').focus({ preventScroll: true });
    });
    const input = root.querySelector('#search-projects');
    input.addEventListener('input', () => { root.querySelector('#project-results').innerHTML = renderCards(lang, input.value); });
  }

  function evidenceCard(im, lang, p) {
    const d = labels[lang];
    const src = imageUrl(fileFor(im, lang));
    const tags = `<div class="evidence-tags"><span class="source-tag">${escape(d.kinds[im.kind] || im.kind)}</span>${src && author && isPending(im.file) ? `<span class="review-tag">${escape(d.review)}</span>` : ''}</div>`;
    const info = `<div class="evidence-info">${tags}<h3>${escape(im.title[lang])}</h3><p>${escape(im.caption[lang])}</p><small>${escape(sourceLine(im, lang))}</small></div>`;
    if (!src) return `<article class="evidence-card text-only" data-kind="${escape(im.kind)}">${info}</article>`;
    return `<article class="evidence-card" data-kind="${escape(im.kind)}">
      <button class="evidence-zoom" type="button" data-src="${escape(src)}" data-alt="${escape(im.alt[lang])}" data-caption="${escape(`${im.alt[lang]} · ${sourceLine(im, lang)}. ${im.caption[lang]}`)}" data-title="${escape(p.label)}" aria-label="${escape(d.zoom)}: ${escape(im.title[lang])}">${picture(src, im.alt[lang])}</button>
      ${info}
    </article>`;
  }

  /* Clips behave like GIFs (muted, looping, start when visible) but keep native controls and respect reduced motion. */
  function video(m, lang, title) {
    const src = mediaUrl(m.file);
    if (!src) return '';
    const poster = mediaUrl(m.poster);
    const tall = m.h > m.w ? ' is-tall' : '';
    return `<video class="clip${tall}" controls muted loop playsinline preload="none" width="${m.w}" height="${m.h}"${poster ? ` poster="${escape(poster)}"` : ''} aria-label="${escape(title)}" data-clip><source src="${escape(src)}" type="video/mp4"></video>`;
  }
  function zoomable(m, lang, p, loading = 'lazy') {
    const src = imageUrl(fileFor(m, lang));
    if (!src) return '';
    const tall = m.h > m.w ? ' is-tall' : '';
    const label = labels[lang].mediaKinds[m.kind] || m.kind;
    return `<button class="media-zoom kind-${escape(m.kind)}${tall}" type="button" data-src="${escape(src)}" data-alt="${escape(m.caption[lang])}" data-caption="${escape(`${label}: ${m.caption[lang]}`)}" data-title="${escape(p.label)}" aria-label="${escape(`${labels[lang].zoom}: ${m.caption[lang]}`)}"><img src="${escape(src)}" alt="${escape(m.caption[lang])}" width="${m.w}" height="${m.h}" loading="${loading}" decoding="async"></button>`;
  }
  function mediaFigure(m, lang, p, cls) {
    const body = m.type === 'video' ? video(m, lang, m.caption[lang]) : zoomable(m, lang, p);
    if (!body) return '';
    return `<figure class="${cls}">${body}<figcaption><span class="media-kind">${escape(labels[lang].mediaKinds[m.kind] || m.kind)}</span> ${escape(m.caption[lang])}</figcaption></figure>`;
  }
  function renderCases(lang, p) {
    const d = labels[lang];
    if (!p.cases.length) return '';
    return `<section class="decisions-section" aria-labelledby="cases-title"><div class="shell"><p class="eyebrow">${escape(d.eyebrowCases)}</p><h2 id="cases-title">${escape(d.cases)}</h2><p class="section-lead">${escape(d.casesLead)}</p>
      ${p.cases.map((x, n) => {
        const figures = x.media.map((m, k) => mediaFigure(m, lang, p, k ? 'case-thumb' : 'case-main')).filter(Boolean);
        return `<article class="decision" id="case-${escape(x.id)}"><header><span class="decision-no">${escape(d.openCase)} ${pad(n + 1)}</span><h3>${escape(x.title[lang])} <a class="decision-link" href="${url(lang, p.slug)}/${escape(x.id)}" aria-label="${escape(`${d.linkTo}: ${x.title[lang]}`)}">#</a></h3><p class="decision-lead">${escape(x.lead[lang])}</p></header>
          <div class="decision-body${x.media[0].h > x.media[0].w ? ' has-tall' : ''}">${figures[0] || ''}<div class="decision-text"><h4>${escape(d.caseDecision)}</h4><p>${escape(x.decision[lang])}</p><h4 class="proof">${escape(d.caseProof)}</h4><p class="proof-text">${escape(x.proof[lang])}</p></div></div>
          ${figures.length > 1 ? `<div class="case-strip">${figures.slice(1).join('')}</div>` : ''}
        </article>`;
      }).join('')}
    </div></section>`;
  }
  /* How much material of each kind a project shows. */
  function materialCounts(lang, p) {
    const d = labels[lang];
    const sets = { clip: new Set(), frame: new Set(), design: new Set(), diagram: new Set() };
    const group = (k) => (k === 'diagram' ? 'diagram' : k === 'design' || k === 'gdd' ? 'design' : 'frame');
    projectMedia(p).concat(p.heroClip ? [p.heroClip] : []).forEach((m) => { if (m.type === 'video') { if (mediaUrl(m.file)) sets.clip.add(m.file); } else if (imageUrl(m.file)) sets[group(m.kind)].add(m.file); });
    p.images.forEach((im) => { if (imageUrl(im.file) && !Object.values(sets).some((x) => x.has(im.file))) sets[group(im.kind)].add(im.file); });
    return `<ul class="material-counts" aria-label="${escape(d.gallery)}">${Object.entries(sets).filter(([, v]) => v.size).map(([k, v]) => `<li>${escape(d.materials[k])}: <b>${v.size}</b></li>`).join('')}<li>${escape(d.materials.text)}: <b>${p.cases.length + (p.changes || []).length}</b></li></ul>`;
  }
  /* The basics: what the project is, one plain sentence and one picture or clip at a time. */
  function renderBasics(lang, p) {
    if (!p.basics) return '';
    return `<h3 class="basics-title" id="basics-title">${escape(labels[lang].basics)}</h3><p class="section-lead">${escape(p.basics.lead[lang])}</p>
      <div class="basics-grid">${p.basics.items.map((x, n) => `<article class="basic-card">${x.media.type === 'video' ? video(x.media, lang, x.title[lang]) : zoomable(x.media, lang, p)}<div><span class="basic-no">${n + 1}</span><h4>${escape(x.title[lang])}</h4><p>${escape(x.text[lang])}</p></div></article>`).join('')}</div>`;
  }
  function renderAtlas(lang, p) {
    if (!p.atlas) return '';
    return `<section class="atlas-section" aria-labelledby="atlas-title"><div class="shell"><p class="eyebrow">${escape(p.atlas.eyebrow[lang])}</p><h2 id="atlas-title">${escape(labels[lang].atlas)}</h2><p class="section-lead">${escape(p.atlas.lead[lang])}</p>
      <div class="atlas-tabs" role="group" aria-label="${escape(labels[lang].atlas)}">${p.atlas.groups.map((g, n) => `<button type="button" class="atlas-tab${n ? '' : ' is-current'}" aria-pressed="${!n}" data-group="${escape(g.id)}" style="--group:${escape(g.color)}">${escape(g.title[lang])}</button>`).join('')}</div>
      ${p.atlas.groups.map((g, n) => `<div class="atlas-group" data-group="${escape(g.id)}" style="--group:${escape(g.color)}"${n ? ' hidden' : ''}><p class="atlas-plan"><strong>${escape(g.title[lang])}.</strong> ${escape(g.plan[lang])}</p>
        <div class="atlas-grid">${g.balls.map((b) => `<article class="atlas-ball">${b.media ? video(b.media, lang, b.name[lang]) : ''}<div><h3>${b.icon && imageUrl(b.icon) ? `<img src="${escape(imageUrl(b.icon))}" alt="" width="34" height="34" loading="lazy">` : ''}${escape(b.name[lang])}</h3><span class="atlas-when">${escape(b.when[lang])}</span><p>${escape(b.text[lang])}</p></div></article>`).join('')}</div></div>`).join('')}
    </div></section>`;
  }
  function renderShowcase(lang, p) {
    if (!p.showcase || !p.showcase.length) return '';
    return `<section class="showcase-section" aria-labelledby="showcase-title"><div class="shell"><h2 id="showcase-title">${escape(labels[lang].showcaseNav)}</h2>
      ${p.showcase.map((s) => `<article class="showcase-block"><h3>${escape(s.title[lang])}</h3><p class="section-lead">${escape(s.lead[lang])}</p><div class="showcase-row${s.items.every((m) => m.h > m.w) ? ' is-tall-row' : ''}">${s.items.map((m) => mediaFigure(m, lang, p, 'showcase-item')).join('')}</div></article>`).join('')}
    </div></section>`;
  }
  /* Design history: what it was, how the change was designed, what was decided and what came out. */
  function renderChanges(lang, p) {
    const d = labels[lang];
    if (!p.changes || !p.changes.length) return '';
    const count = (t) => p.changes.filter((x) => x.tag === t).length;
    const panel = (label, list, cls) => (list || []).map((m) => { const f = mediaFigure(m, lang, p, 'change-shot ' + cls); return f && f.replace(/<figure class="([^"]*)">/, (w, c) => `<figure class="${c}"><span class="change-label">${escape(label)}</span>`); }).join('');
    return `<section class="changes-section" aria-labelledby="changes-title"><div class="shell"><p class="eyebrow">${escape(d.changesEyebrow)}</p><h2 id="changes-title">${escape(d.changes)}</h2><p class="section-lead">${escape(p.changesLead[lang])} <span class="change-counts">${['added', 'improved', 'removed'].filter(count).map((t) => `<b class="tag tag-${t}">${escape(d.tagCount[t](count(t)))}</b>`).join(' ')}</span></p>
      ${p.changes.map((x) => `<article class="change" id="change-${escape(x.id)}"><header><b class="tag tag-${x.tag}">${escape(d.changeTags[x.tag])}</b><h3>${escape(x.title[lang])}</h3></header>
        <div class="change-shots">${panel(d.before, x.before, 'is-before')}${(x.plan || []).map((m) => (m.kind === 'screen' ? panel(d.after, [m], 'is-after') : panel(d.plan, [m], 'is-plan'))).join('')}${panel(d.after, x.after, 'is-after')}</div>
        <dl class="change-steps">${[[x.before && x.before.length ? d.changeWas : d.changeStart, x.was], [d.changePlan, x.design], [d.changeDecision, x.decision], [d.changeResult, x.result]].map(([k, t]) => `<div><dt>${escape(k)}</dt><dd>${escape(t[lang])}</dd></div>`).join('')}</dl>
      </article>`).join('')}
    </div></section>`;
  }
  function renderClips(lang, p) {
    const clips = p.clips.filter((m) => mediaUrl(m.file));
    if (!clips.length) return '';
    return `<section class="clips-section" aria-labelledby="clips-title"><div class="shell"><h2 id="clips-title">${escape(labels[lang].clips)}</h2>
      <div class="clip-grid">${clips.map((m) => `<figure class="clip-card">${video(m, lang, m.title[lang])}<figcaption><h3>${escape(m.title[lang])}</h3><p>${escape(m.caption[lang])}</p></figcaption></figure>`).join('')}</div>
    </div></section>`;
  }
  let clipWatcher = null;
  function watchClips() {
    if (clipWatcher) clipWatcher.disconnect();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    clipWatcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) { if (!target.dataset.userPaused) { target.dataset.auto = '1'; target.play().catch(() => {}); } }
      else if (!target.paused) { target.dataset.auto = '1'; target.pause(); }
    }), { threshold: 0.55 });
    root.querySelectorAll('video[data-clip]').forEach((el) => {
      el.addEventListener('pause', () => { if (!el.dataset.auto) el.dataset.userPaused = '1'; delete el.dataset.auto; });
      el.addEventListener('play', () => { delete el.dataset.auto; delete el.dataset.userPaused; });
      clipWatcher.observe(el);
    });
  }

  /* The lightbox walks through every visible image of the page in reading order. */
  const zoomables = () => [...root.querySelectorAll('[data-src]')].filter((b) => b.offsetParent !== null);
  function showImage(btn) {
    lastZoomButton = btn;
    imgLarge.src = btn.dataset.src; imgLarge.alt = btn.dataset.alt;
    titleLarge.textContent = btn.dataset.title; capLarge.textContent = btn.dataset.caption;
    const list = zoomables();
    document.getElementById('lightbox-count').textContent = `${list.indexOf(btn) + 1} / ${list.length}`;
  }
  function stepImage(delta) {
    const list = zoomables();
    if (!lastZoomButton || !list.length) return;
    showImage(list[(list.indexOf(lastZoomButton) + delta + list.length) % list.length]);
  }

  function renderProject(lang, p) {
    const d = labels[lang];
    const r = p[lang];
    const cs = r.caseStudy;
    const index = data.projects.indexOf(p);
    const next = data.projects[(index + 1) % data.projects.length];
    const all = p.images.filter((im) => im.role === 'evidence');
    const shownImages = all.filter((im) => imageUrl(im.file));
    const evidence = shownImages.length ? shownImages : all;
    const heroImage = p.images.find((im) => im.role === 'hero');
    const heroSrc = heroImage && imageUrl(heroImage.file);
    const heroVideo = p.heroClip ? video(p.heroClip, lang, p.heroClip.caption[lang]) : '';
    const block = (label, text, cls = '') => `<div class="case-feature ${cls}"><h3>${escape(label)}</h3><p>${escape(text)}</p></div>`;
    const kinds = [...new Set(evidence.map((im) => im.kind))];
    const filterButtons = kinds.length > 1 ? [`<button class="evidence-filter is-current" type="button" data-filter="all" aria-pressed="true">${escape(d.filterAll)}</button>`,
      ...kinds.map((k) => `<button class="evidence-filter" type="button" data-filter="${escape(k)}" aria-pressed="false">${escape(d.kinds[k] || k)}</button>`)].join('') : '';
    const anyEvidenceImage = evidence.some((im) => imageUrl(im.file));
    root.innerHTML = `<div class="project-detail" style="--project-accent:${escape(p.accent)}">
      <div class="shell"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="${url(lang)}">${escape(d.back)}</a> <span aria-hidden="true">/</span> <span aria-current="page">${escape(p.label)}</span></nav>
        <section class="project-intro${heroVideo || heroSrc ? '' : ' intro-solo'}"><div><p class="eyebrow">${escape(p.category[lang])}</p><h1>${escape(p.label)}</h1><p class="project-overview">${escape(r.overview)}</p>
          <dl class="project-meta"><div><dt>${escape(d.author)}</dt><dd>${escape(p.role[lang])}</dd></div><div><dt>${escape(d.phase)}</dt><dd>${escape(p.stage[lang])}</dd></div></dl>
        </div>
        ${heroVideo ? `<figure class="visual-wrap">${heroVideo}<figcaption class="visual-caption">${escape(p.heroClip.caption[lang])}</figcaption></figure>` : heroSrc ? `<figure class="visual-wrap"><button class="evidence-zoom hero-zoom" type="button" data-src="${escape(heroSrc)}" data-alt="${escape(heroImage.alt[lang])}" data-caption="${escape(`${heroImage.alt[lang]} · ${sourceLine(heroImage, lang)}. ${heroImage.caption[lang]}`)}" data-title="${escape(p.label)}" aria-label="${escape(d.zoom)}: ${escape(heroImage.title[lang])}">${picture(heroSrc, heroImage.alt[lang], '', 'eager')}</button><figcaption class="visual-caption">${escape(heroImage.alt[lang])} · ${escape(sourceLine(heroImage, lang))}${author && isPending(heroImage.file) ? ` · <span class="review-inline">${escape(d.review)}</span>` : ''}</figcaption></figure>` : ''}
        </section>
        <nav class="section-nav" aria-label="${escape(d.sections)}">${[['loop-title', d.introTitle], ...(p.basics ? [['basics-title', d.basics]] : []), ...(p.atlas ? [['atlas-title', d.atlas]] : []), ...(p.showcase && p.showcase.length ? [['showcase-title', d.showcaseNav]] : []), ['work-title', d.workTitle], ...(p.changes && p.changes.length ? [['changes-title', d.changesNav]] : []), ['cases-title', d.cases], ['clips-title', d.clips], ['gallery-title', d.gallery]].filter(([id]) => id !== 'clips-title' || p.clips.some((m) => mediaUrl(m.file))).map(([id, text]) => `<button type="button" data-jump="${id}">${escape(text)}</button>`).join('')}</nav>
      </div>
      <section class="story-section" aria-labelledby="loop-title"><div class="shell"><p class="eyebrow">01</p><h2 id="loop-title">${escape(d.introTitle)}: ${escape(p.label)}</h2>
        ${p.intro ? `<dl class="intro-grid">${p.intro.map((x) => `<div><dt>${escape(x.label[lang])}</dt><dd>${escape(x.text[lang])}</dd></div>`).join('')}</dl>` : ''}
        <details class="glossary"><summary>${escape(d.glossaryTitle)}</summary><dl>${d.glossary.map(([k, v]) => `<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl></details>
        <h3 class="basics-title">${escape(d.loop)}</h3>
        <ol class="loop-grid">${r.playerLoop.map((s, i) => `<li class="loop-step"><div class="loop-number">${escape(d.step)} ${pad(i + 1)}</div><p>${escape(s)}</p></li>`).join('')}</ol>
        ${renderBasics(lang, p)}
      </div></section>
      ${renderAtlas(lang, p)}
      ${renderShowcase(lang, p)}
      <section class="part-section" aria-labelledby="work-title"><div class="shell"><p class="eyebrow">02</p><h2 id="work-title">${escape(d.workTitle)}</h2><p class="section-lead">${escape(d.workLead)}</p>${materialCounts(lang, p)}</div></section>
      <section class="case-section" aria-labelledby="case-title"><div class="shell"><div class="case-heading"><div><p class="eyebrow">${escape(d.eyebrowCase)}</p><h2 id="case-title">${escape(p.caseTitle[lang])}</h2></div><div class="case-index">${pad(index + 1)} / ${pad(data.projects.length)}</div></div>
        <div class="case-grid"><div>${block(d.problem, cs.problem)}${block(d.decision, cs.decision, 'featured')}
          <div class="contribution"><div class="label">${escape(d.contribution)}</div><p>${escape(p.contribution[lang])}</p></div>
        </div><div class="case-proof">${block(d.impact, cs.playerImpact)}${block(d.evidence, cs.existingEvidence)}
          <p class="limitation"><strong>${escape(d.limitation)}:</strong> ${escape(cs.limitation)}</p>
        </div></div>
      </div></section>
      ${renderChanges(lang, p)}
      ${renderCases(lang, p)}
      ${renderClips(lang, p)}
      <section class="evidence-section" aria-labelledby="gallery-title"><div class="shell"><div class="section-head"><div><p class="eyebrow">${escape(d.eyebrowSources)}</p><h2 id="gallery-title">${escape(d.gallery)}</h2></div></div>
        <p class="section-lead">${escape(anyEvidenceImage ? d.galleryLead : d.galleryLeadText)} ${escape(p.sourceSummary[lang])}</p>
        <div class="gallery-tools">${filterButtons ? `<div class="evidence-filter-label" id="filter-label">${escape(d.filters)}</div><div class="evidence-filters" role="group" aria-labelledby="filter-label">${filterButtons}</div>` : ''}<span id="gallery-count" aria-live="polite">${escape(d.count(evidence.length))}</span></div>
        <div class="evidence-grid">${evidence.map((im) => evidenceCard(im, lang, p)).join('')}</div>
        <button type="button" class="show-all" id="show-all" hidden>${escape(d.showAll(evidence.length))}</button>
        <p class="note">${escape(d.caveat)}</p>
      </div></section>
      <div class="shell next-project"><a href="${url(lang, next.slug)}"><span><small>${escape(d.next)}</small>${escape(next.label)}</span><span aria-hidden="true">↗</span></a></div>
    </div>`;
    /* Long galleries start folded; choosing a material type always shows all of that type. */
    const cards = [...root.querySelectorAll('.evidence-card')];
    const showAll = root.querySelector('#show-all');
    const FOLD = 8;
    if (cards.length > FOLD + 2) {
      cards.slice(FOLD).forEach((el) => { el.hidden = true; });
      showAll.hidden = false;
      showAll.addEventListener('click', () => { cards.forEach((el) => { el.hidden = false; }); showAll.hidden = true; const first = cards[FOLD].querySelector('button'); if (first) first.focus({ preventScroll: true }); });
    }
    root.querySelectorAll('.atlas-tab').forEach((btn) => btn.addEventListener('click', () => {
      root.querySelectorAll('.atlas-tab').forEach((t) => { const on = t === btn; t.classList.toggle('is-current', on); t.setAttribute('aria-pressed', String(on)); });
      root.querySelectorAll('.atlas-group').forEach((g) => { g.hidden = g.dataset.group !== btn.dataset.group; });
      watchClips();
    }));
    root.querySelectorAll('[data-jump]').forEach((btn) => btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.jump);
      if (!target) return;
      target.setAttribute('tabindex', '-1');
      target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      target.focus({ preventScroll: true });
    }));
    root.querySelectorAll('.evidence-filter').forEach((btn) => btn.addEventListener('click', () => {
      const k = btn.dataset.filter;
      showAll.hidden = true;
      root.querySelectorAll('.evidence-filter').forEach((b) => { b.setAttribute('aria-pressed', String(b === btn)); b.classList.toggle('is-current', b === btn); });
      let shown = 0;
      root.querySelectorAll('.evidence-card').forEach((el) => { const visible = k === 'all' || el.dataset.kind === k; el.hidden = !visible; if (visible) shown++; });
      root.querySelector('#gallery-count').textContent = d.count(shown);
    }));
    root.querySelectorAll('[data-src]').forEach((btn) => btn.addEventListener('click', () => {
      showImage(btn);
      dialog.showModal();
      document.getElementById('lightbox-close').focus();
    }));
    watchClips();
  }

  /* After an in-page route change, move focus to the new content (keyboard and screen-reader users);
     on the first load keep the natural order so Tab starts at the skip link. */
  function render(moveFocus = true) {
    const { lang, slug, caseId } = route();
    const p = slug ? projectBySlug(slug) : null;
    if (slug && !p) { location.replace(url(lang)); return; }
    setChrome(lang, p);
    if (p) renderProject(lang, p); else renderHome(lang);
    window.scrollTo(0, 0);
    /* #/pl/<project>/<decision> opens the page at one design decision. */
    const target = p && caseId ? document.getElementById(`case-${caseId}`) : null;
    if (target) { target.setAttribute('tabindex', '-1'); requestAnimationFrame(() => { target.scrollIntoView({ behavior: 'instant', block: 'start' }); target.focus({ preventScroll: true }); }); return; }
    if (moveFocus) root.focus({ preventScroll: true });
  }

  async function json(path) {
    /* The offline copy ships its data in data.js, because pages opened from disk cannot fetch files. */
    if (window.PORTFOLIO_INLINE && window.PORTFOLIO_INLINE[path]) return window.PORTFOLIO_INLINE[path];
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok || !(response.headers.get('content-type') || '').includes('json')) throw new Error(`${path}: ${response.status}`);
    return response.json();
  }

  async function start() {
    document.getElementById('lightbox-close').addEventListener('click', () => dialog.close());
    document.getElementById('lightbox-prev').addEventListener('click', () => stepImage(-1));
    document.getElementById('lightbox-next').addEventListener('click', () => stepImage(1));
    dialog.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowLeft') stepImage(-1); if (ev.key === 'ArrowRight') stepImage(1); });
    dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { imgLarge.removeAttribute('src'); if (lastZoomButton && lastZoomButton.isConnected) lastZoomButton.focus(); });
    themeButton.addEventListener('click', () => {
      setTheme(!isDark());
      try { localStorage.setItem('portfolio-theme', isDark() ? 'dark' : 'light'); } catch { /* storage may be blocked */ }
      paintTheme(document.documentElement.lang === 'en' ? 'en' : 'pl');
    });
    langButtons.forEach((button) => button.addEventListener('click', () => {
      const { lang, slug } = route();
      if (button.dataset.lang !== lang) location.hash = url(button.dataset.lang, slug);
    }));
    try {
      [data, release] = await Promise.all([json('data/portfolio-content.json'), json('data/media-release.json')]);
    } catch (error) {
      root.innerHTML = `<div class="shell noscript">${escape(labels[route().lang].loadError)}</div>`;
      return;
    }
    for (const key of ['approvedImages', 'approvedMedia']) release[key] = Array.isArray(release[key]) ? release[key] : [];
    if (new URLSearchParams(location.search).get('podglad') === 'autor') {
      try { const review = await json('__author/review.json'); if (review && review.authorPreview === true) author = review; } catch { author = null; }
    }
    addEventListener('hashchange', () => render(true));
    render(false);
  }
  start();
})();
