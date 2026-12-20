/* Portfolio R20 — standalone page served at /portfolio/ (hash routes: #/pl/, #/en/, #/<lang>/<project-slug>).
 * Content: data/portfolio-content.json. Media: only files listed in data/media-release.json are shown publicly.
 * Author preview (local dev only, see scripts/portfolio-author-preview.mjs): /portfolio/?podglad=autor */
(() => {
  'use strict';
  const root = document.getElementById('main');
  const langButtons = [...document.querySelectorAll('[data-lang]')];
  const dialog = document.getElementById('lightbox');
  const imgLarge = document.getElementById('lightbox-image');
  const docZoom = dialog.querySelector('.doc-zoom');
  const titleLarge = document.getElementById('lightbox-title');
  const capLarge = document.getElementById('lightbox-caption');
  const banner = document.getElementById('author-banner');
  let data = null;

  const themes = {
    orbit:  { pl:'Orbita', en:'Orbit', bg:'#0d101b', accent:'#97eddf' },
    studio: { pl:'Studio', en:'Studio', bg:'#f2f5fc', accent:'#3d50cb' },
    arcade: { pl:'Neon', en:'Neon', bg:'#190e24', accent:'#ff96d2' },
    grove:  { pl:'Las', en:'Grove', bg:'#0e1c19', accent:'#c5ee89' },
    light:  { pl:'Papier', en:'Paper', bg:'#f6eee2', accent:'#b4472a' },
    dark:   { pl:'Kawa', en:'Coffee', bg:'#1c1512', accent:'#f0a767' },
  };
  const themeButton = document.getElementById('theme-toggle');
  const menu = document.getElementById('theme-list');
  const themePicker = themeButton.parentElement;
  function paintTheme(lang) {
    const current = document.documentElement.dataset.theme;
    document.querySelector('meta[name=theme-color]').content = themes[current].bg;
    const label = lang === 'pl' ? 'Motyw' : 'Theme';
    themeButton.querySelector('.palette-label').textContent = label;
    themeButton.setAttribute('aria-label', labels[lang].themeAria + ' · ' + themes[current][lang]);
    menu.setAttribute('aria-label', label);
    menu.innerHTML = Object.entries(themes).map(([id,t]) =>
      `<button type="button" data-choice="${id}" aria-pressed="${current === id}"><i style="--paper:${t.bg};--ink:${t.accent}" aria-hidden="true"></i>${t[lang]}</button>`).join('');
  }
  function toggleThemes(open, restore = false) {
    menu.hidden = !open;
    themeButton.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('[aria-pressed=true]').focus({ preventScroll:true });
    if (restore) themeButton.focus({ preventScroll:true });
  }
  function wireThemes() {
    themeButton.addEventListener('click', () => toggleThemes(menu.hidden));
    menu.addEventListener('click', (event) => {
      const id = event.target.closest('[data-choice]')?.dataset.choice;
      if (!Object.hasOwn(themes, id)) return;
      document.documentElement.dataset.theme = id;
      document.querySelector('meta[name="theme-color"]').content = themes[id].bg;
      try { localStorage.setItem('portfolio-theme', id); } catch { /* optional preference */ }
      toggleThemes(false, true);
      paintTheme(document.documentElement.lang);
    });
    themePicker.addEventListener('keydown', (event) => {
      if (menu.hidden) return;
      if (event.key === 'Escape') { toggleThemes(false, true); return; }
      const offset = { ArrowRight:1, ArrowLeft:-1, ArrowDown:2, ArrowUp:-2 }[event.key];
      if (!offset) return;
      event.preventDefault();
      const buttons = [...menu.querySelectorAll('button')];
      const index = buttons.indexOf(document.activeElement);
      buttons[(index + offset + buttons.length) % buttons.length].focus({ preventScroll:true });
    });
    const outside = (event) => { if (!menu.hidden && !themePicker.contains(event.target)) toggleThemes(false); };
    document.addEventListener('focusin', outside);
    document.addEventListener('click', outside);
  }
  let release = { approvedImages: [], approvedMedia: [] };
  let author = null;
  let lastZoomButton = null, zoomTrigger = null;

  const labels = {
    pl: {
      projects: 'Projekty', site: 'Serwis główny', skip: 'Przejdź do treści', cardRole: 'Moja rola',
      crumb: 'Ścieżka nawigacji',
      author: 'Rola', zoom: 'Powiększ', back: 'Wszystkie projekty', next: 'Następny projekt', page: 'str.',
      caveat: 'Przy każdym materiale podana jest wersja lub źródło. Kadr i klip potwierdzają tylko to, co na nich widać.',
      kinds: { screen: 'Zrzut ekranu', current: 'Kadr z gry', prototype: 'Kadr z gry', academic: 'Projekt uczelniany', gdd: 'GDD', design: 'Design', diagram: 'Schemat', iteration: 'Iteracja', internship: 'Praktyki', source: 'Oryginał', demo: 'Demonstracja' },
      mediaKinds: { clip: 'Klip', screen: 'Kadr', design: 'Design', diagram: 'Schemat', archive: 'Kadr', source: 'Oryginał', demo: 'Demonstracja' },
      readGuide: 'Na każdej stronie: czym jest projekt, mój udział, jak działa i jak go projektowałem.',
      glossaryTitle: 'Słowniczek: co znaczą użyte słowa', glossary: [['Build', 'wersja gry, którą da się uruchomić'], ['Prototyp', 'wczesna wersja do sprawdzania pomysłów'], ['GDD', 'dokument z zasadami gry'], ['HUD', 'informacje na ekranie w trakcie gry'], ['HP', 'punkty życia'], ['Balans', 'wyrównanie szans i siły elementów'], ['Roguelike', 'gra podzielona na próby: po porażce zaczynasz od nowa'], ['Softlock', 'sytuacja, w której nie da się grać dalej'], ['Klip / Kadr', 'nagranie / zrzut z projektu'], ['Schemat', 'rysunek zasad lub nawigacji, odtworzony później z dokumentów albo zrzutów']],
      contactTitle: 'Kontakt', contactLead: 'Szukasz projektanta gier albo chcesz o coś zapytać? Napisz.', contactMail: 'E-mail', contactCv: 'CV (PDF)', contactSite: 'Strona z moimi grami i narzędziami',
      aboutTitle: 'O projekcie', scopeTitle: 'Mój zakres', teamTitle: 'Rezultat zespołu', howTitle: 'Jak to działa', decisionsTitle: 'Jak to projektowałem', extrasTitle: 'Dodatkowe materiały', extrasOpen: 'Pokaż dodatkowe materiały', extrasClose: 'Zwiń dodatkowe materiały',
      decisionsLead: 'Każda decyzja: problem, moja decyzja i dlaczego, potem co z tego wyszło lub jak to sprawdziłem. Etykieta mówi, co jest wdrożone, co było testem, a co zostało projektem.',
      howLead: 'Kilka chwil z perspektywy gracza: co chce zrobić, jaki ma wybór i co się wtedy dzieje. Przy każdym materiale jest podpowiedź, gdzie patrzeć.',
      howSteps: { player: ['Co gracz chce zrobić', 'Jaki ma wybór', 'Co się dzieje'], user: ['Co użytkownik chce zrobić', 'Jaki ma wybór', 'Co się dzieje'] },
      look: 'Gdzie patrzeć', gap: 'Brakuje materiału', example: 'Przykład',
      extrasEmpty: 'Wszystkie materiały tego projektu są pokazane przy decyzjach powyżej.',
      sources: 'Źródła', index: 'Wszystkie decyzje na tej stronie', problem: 'Problem', change: 'Moja decyzja i dlaczego', changeTest: 'Co sprawdziłem i jak', changePlan: 'Co zaprojektowałem i dlaczego', result: 'Co z tego wyszło', resultTest: 'Wynik testu', seeAlso: 'Zobacz też', topClip: 'klip na górze strony', proofLink: 'porównanie na górze strony', aboutClip: 'klip w części „O projekcie”', entryAria: 'W skrócie',
      codeTitle: 'Kod projektu', codeNote: 'Link pokazuje tylko, gdzie leży kod, a nie kto go napisał.',
      atlas: 'Kulki i ich moce', atlasExtra: 'Dodatek', atlasSeen: (n) => `Pokaz tej kulki: decyzja ${n}`,
      changeTags: { added: 'Dodane', improved: 'Ulepszone', removed: 'Usunięte' }, before: 'Przed', pair: 'Przed i po', plan: 'Projekt', after: 'Po', states: { built: 'Wdrożone', test: 'Test', design: 'Projekt' },
      themeToDark: 'Ciemny', themeToLight: 'Jasny', themeAria: 'Zmień motyw strony',
      linkTo: 'Odnośnik do decyzji', sections: 'Sekcje projektu', prev: 'Poprzedni obraz', nextImage: 'Następny obraz', openCase: 'Decyzja',
      close: 'Zamknij', brandAria: 'Portfolio — strona główna',
      nav: 'Główna nawigacja', contact: 'Kontakt', review: 'Bez zgody na publikację', authorOnlyTitle: 'Tylko w podglądzie autora', authorOnlyLead: 'Oryginały, które wymagają osobnej zgody przed publikacją. W publicznej wersji ich nie ma.', authorBanner: 'Podgląd autora (tylko lokalnie): widać kadry, które nie mają jeszcze zgody na publikację. Publiczna wersja pokazuje wyłącznie materiały z listy zatwierdzonych.',
      description: 'Jakub Powierski — Game Designer / Systems Designer. Studia przypadków sześciu projektów: mechaniki, ekonomia i systemy rozgrywki.',
      loadError: 'Nie udało się wczytać portfolio. Odśwież stronę.',
    },
    en: {
      projects: 'Projects', site: 'Main site', skip: 'Skip to content', cardRole: 'My role',
      crumb: 'Breadcrumb',
      author: 'Role', zoom: 'Enlarge', back: 'All projects', next: 'Next project', page: 'p.',
      caveat: 'Each item names its version or source. A frame or clip proves only what it shows.',
      kinds: { screen: 'Screenshot', current: 'Game frame', prototype: 'Game frame', academic: 'University project', gdd: 'GDD', design: 'Design', diagram: 'Diagram', iteration: 'Iteration', internship: 'Internship', source: 'Original', demo: 'Demonstration' },
      mediaKinds: { clip: 'Clip', screen: 'Frame', design: 'Design', diagram: 'Diagram', archive: 'Frame', source: 'Original', demo: 'Demonstration' },
      readGuide: 'On each page: what the project is, my part, how it works and how I designed it.',
      glossaryTitle: 'Glossary: what the words mean', glossary: [['Build', 'a version of the game that can be run'], ['Prototype', 'an early version for testing ideas'], ['GDD', 'the document with the game rules'], ['HUD', 'on-screen information during play'], ['HP', 'hit points'], ['Balance', 'evening out the odds and the strength of elements'], ['Roguelike', 'a game split into attempts: after defeat you start over'], ['Softlock', 'a state where you cannot play on'], ['Clip / Frame', 'a recording / a screenshot from the project'], ['Diagram', 'a drawing of rules or navigation, rebuilt later from documents or captures']],
      contactTitle: 'Contact', contactLead: 'Looking for a game designer or want to ask something? Write to me.', contactMail: 'Email', contactCv: 'CV (PDF, Polish)', contactSite: 'The site with my games and tools',
      aboutTitle: 'About the project', scopeTitle: 'My scope', teamTitle: 'The team\'s result', howTitle: 'How it works', decisionsTitle: 'How I designed it', extrasTitle: 'Additional material', extrasOpen: 'Show additional material', extrasClose: 'Hide additional material',
      decisionsLead: 'Each decision: the problem, my decision and why, then what came of it or how I checked it. The label says what is implemented, what was a test and what remained a design.',
      howLead: 'A few moments from the player\'s side: what they want to do, what choice they have and what happens then. Each item says where to look.',
      howSteps: { player: ['What the player wants', 'The choice', 'What happens'], user: ['What the user wants', 'The choice', 'What happens'] },
      look: 'Where to look', gap: 'Material missing', example: 'Example',
      extrasEmpty: 'All the material of this project is shown with the decisions above.',
      sources: 'Sources', index: 'All decisions on this page', problem: 'Problem', change: 'My decision and why', changeTest: 'What I tested and how', changePlan: 'What I designed and why', result: 'What came of it', resultTest: 'Test result', seeAlso: 'See also', topClip: 'the clip at the top of the page', proofLink: 'the comparison at the top of the page', aboutClip: 'the clip under “About the project”', entryAria: 'In short',
      codeTitle: 'Project code', codeNote: 'A link only shows where the code is, not who wrote it.',
      atlas: 'Balls and their powers', atlasExtra: 'Optional extra', atlasSeen: (n) => `This ball's show: decision ${n}`,
      changeTags: { added: 'Added', improved: 'Improved', removed: 'Removed' }, before: 'Before', pair: 'Before and after', plan: 'Design', after: 'After', states: { built: 'Implemented', test: 'Test', design: 'Design only' },
      themeToDark: 'Dark', themeToLight: 'Light', themeAria: 'Change the page theme',
      linkTo: 'Link to this decision', sections: 'Project sections', prev: 'Previous image', nextImage: 'Next image', openCase: 'Decision',
      close: 'Close', brandAria: 'Portfolio — home',
      nav: 'Main navigation', contact: 'Contact', review: 'Not cleared for publication', authorOnlyTitle: 'Author preview only', authorOnlyLead: 'Originals that need separate consent before publication. They are not in the public version.', authorBanner: 'Author preview (local only): shows frames that are not yet cleared for publication. The public version shows approved material only.',
      description: 'Jakub Powierski — Game Designer / Systems Designer. Case studies of six projects: mechanics, economies and gameplay systems.',
      loadError: 'The portfolio could not be loaded. Please refresh the page.',
    },
  };

  /* Polish typesetting: a one-letter word (a, i, o, u, w, z) never ends a line; it is tied to the next word. */
  const tie = (s) => (document.documentElement.lang === 'pl' ? s.replace(/(^|[\s(„])([aiouwzAIOUWZ]) /g, '$1$2 ').replace(/(^|[\s(„])([aiouwzAIOUWZ]) /g, '$1$2 ').replace(/(^|[\s(])s\. (?=\d)/g, '$1s. ') : s);
  /* Both languages: a dash or a lone digit never starts a line ('telefonie — polski', 'numerem 4'). */
  const escape = (s) => tie(String(s ?? '')).replace(/ (—|\d\b)/g, ' $1').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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

  function wireProjectSwitch() {
    const picker = document.getElementById('project-switch');
    const trigger = picker.querySelector('summary');
    const closeOutside = (event) => {
      if (picker.open && !picker.contains(event.target)) picker.open = false;
    };
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('click', closeOutside);
    picker.addEventListener('keydown', (event) => {
      if (!picker.open || event.key !== 'Escape') return;
      event.preventDefault();
      picker.open = false;
      trigger.focus({ preventScroll:true });
    });
    picker.addEventListener('click', (event) => {
      const link = event.target.closest('.project-menu a');
      if (!link || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      picker.open = false;
      if (link.hash === location.hash) {
        event.preventDefault();
        root.focus({ preventScroll:true });
        window.scrollTo({ top:0, behavior:'instant' });
      }
    });
  }

  function setChrome(lang, project) {
    const d = labels[lang];
    document.documentElement.lang = lang;
    const brand = document.getElementById('brand');
    brand.href = url(lang); brand.setAttribute('aria-label', d.brandAria);
    const switcher = document.getElementById('project-switch');
    switcher.open = false;
    document.getElementById('switch-label').textContent = d.projects;
    document.getElementById('project-menu').innerHTML = data.projects.map((p, i) =>
      `<a href="${url(lang, p.slug)}"${project === p ? ' aria-current="page"' : ''}>${projectGlyph(i)}<strong>${escape(p.label)}<small>${escape(p.card[lang][1])}</small></strong></a>`
    ).join('');
    const navProjects = document.getElementById('nav-projects');
    navProjects.href = url(lang);
    navProjects.textContent = d.back;
    navProjects.onclick = (event) => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      if (project) { returnCard = project.slug; return; }
      event.preventDefault();
      switcher.open = false;
      root.querySelector('#projects').scrollIntoView({ behavior:'instant', block:'start' });
      root.querySelector('#projects-title').focus({ preventScroll:true });
    };
    const mail = document.getElementById('nav-email');
    mail.href = document.getElementById('footer-mail').href;
    mail.querySelector('span').textContent = data.about[lang].mail;
    mail.setAttribute('aria-label', data.about[lang].mail);
    mail.title = mail.getAttribute('href').replace('mailto:', '');
    const cv = document.getElementById('nav-cv');
    cv.href = document.getElementById('footer-cv').href;
    cv.setAttribute('aria-label', d.contactCv);
    cv.title = d.contactCv;
    paintTheme(lang);
    document.getElementById('primary-nav').setAttribute('aria-label', d.nav);
    document.getElementById('skip-link').textContent = d.skip;
    document.getElementById('footer-mail').textContent = d.contact; document.getElementById('footer-cv').textContent = d.contactCv;
    docZoom.setAttribute('aria-label',lang === 'pl' ? 'Powiększenie dokumentu' : 'Document zoom');
    docZoom.querySelector('button').textContent = lang === 'pl' ? 'Całość' : 'Fit';
    document.getElementById('lightbox-close').setAttribute('aria-label', d.close);
    document.getElementById('lightbox-prev').setAttribute('aria-label', d.prev);
    document.getElementById('lightbox-next').setAttribute('aria-label', d.nextImage);
    langButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang)));
    document.title = (project ? `${project.label} — ` : '') + 'Portfolio — Jakub Powierski';
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', project ? `${project.label} — ${project.card[lang][0]} ${d.cardRole}: ${project.card[lang][1]}` : d.description);
    banner.hidden = !author;
    if (author) banner.textContent = d.authorBanner;
  }

  const imageInfo = (p, file) => p.images.find((im) => im.file === file) || null;


  function sourceLink(ref, lang, cls = 'source-link') {
    const host = new URL(ref.url).hostname === 'gitlab.com' ? 'GitLab' : 'GitHub';
    return `<a class="${cls}" href="${escape(ref.url)}" target="_blank" rel="noopener noreferrer"><span class="code-symbol" aria-hidden="true">&lt;/&gt;</span> ${host} · ${escape(ref.label[lang])} <span aria-hidden="true">↗</span></a>`;
  }

  function caseContext(p, lang) {
    const next = data.projects[(data.projects.indexOf(p) + 1) % data.projects.length];
    return `<div class="study-context">
      <div><b>${lang === 'pl' ? 'Mój udział' : 'My role'}</b> ${escape(p.process.role[lang])}</div>
      <a class="next-study" href="${url(lang,next.slug)}/${escape(next.process.id)}"><small>${lang === 'pl' ? 'Kolejny przykład' : 'Next example'}</small>${escape(next.label)} →</a>
    </div>`;
  }

  function ruleGuide(lang, rule) {
    if (!rule) return '';
    return `<section class="rule-guide" aria-labelledby="parcel-title">
      <h4 id="parcel-title">${escape(rule.title[lang])}</h4>
      <div class="rule-options" role="group" aria-labelledby="parcel-title">${rule.items.map((row, i) =>
        `<button type="button" aria-controls="parcel-answer" aria-pressed="${i === 0}" data-rule="${i}">${escape(row.name[lang])}</button>`).join('')}</div>
      <div id="parcel-answer" aria-live="polite" aria-atomic="true"></div>
      <small>${escape(rule.source[lang])}</small>
      <div class="rule-links">${rule.refs.map((ref) => sourceLink(ref,lang)).join('')}</div>
    </section>`;
  }
  function wireGuide(lang, rule) {
    if (!rule) return;
    const buttons = [...root.querySelectorAll('[data-rule]')];
    const choose = (index) => {
      const row = rule.items[index];
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === index)));
      root.querySelector('#parcel-answer').innerHTML = `<strong>${escape(row.action[lang])}</strong> <code>${escape(row.id)}</code><p>${escape(row.note[lang])}</p>`;
    };
    buttons.forEach((b,i) => b.addEventListener('click', () => choose(i)));
    choose(keepAnchor?.rule ?? 0);
  }

  // Bounds are measured in original image pixels. Both captures keep their native aspect ratio.
  function boardMeasure(m, bounds, lang, body, title) {
    const [x,y,w,h] = bounds;
    const area = Math.round(100 * w * h / (m.w * m.h));
    const label = lang === 'pl' ? 'ok.' : '≈';
    return `<span class="change-label">${escape(title)} <b>${label} ${area}%</b></span>
      <div class="board-frame">${body}<i class="board-bounds" aria-hidden="true" style="left:${x/m.w*100}%;top:${y/m.h*100}%;width:${w/m.w*100}%;height:${h/m.h*100}%"></i></div>
      <small class="board-size">${w} × ${h} px</small>`;
  }

  // Both 50 Hz captures have the same inputY/inputX values. throttle/steer
  // are queued AFTER capture and would shift transitions one frame too early.
  function driveTrace(lang, f) {
    if (!f.inputs) return '';
    const words = lang === 'pl' ? ['Gaz','Skręt','Wspólne sterowanie','Wybierz klatkę przejazdu'] : ['Throttle','Steering','Shared inputs','Choose a driving frame'];
    return `<div class="drive" role="group" aria-label="${words[2]}">
      <div class="drive-bars"><span class="drive-clock"></span>${words.slice(0,2).map((w) =>
        `<div class="input-value"><span>${w}</span><i aria-hidden="true"><em></em></i><strong></strong></div>`).join('')}</div>
      <input type="range" min="0" max="${f.inputs.frames - 1}" step="1" value="0" aria-label="${words[3]}" aria-controls="project-film">
    </div>`;
  }
  function wireTrace(lang, f, film, box, onSeek) {
    const track = box.querySelector('.drive');
    if (!track) return null;
    const { fps, frames, keys } = f.inputs;
    const slider = track.querySelector('input');
    const clock = track.querySelector('.drive-clock');
    const values = [...track.querySelectorAll('.input-value')];
    const number = (n) => n.toFixed(2).replace('.',lang === 'pl' ? ',' : '.');
    let pendingTime;
    function show(time) {
      const n = Math.min(frames - 1, Math.max(0, Math.floor(time * fps + 0.0001)));
      const entry = keys.findLast(([start]) => start <= n);
      slider.value = n;
      clock.textContent = number(n / fps) + ' s';
      values.forEach((v, i) => {
        const val = entry[i+1];
        const bar = v.querySelector('em');
        bar.style.left = (50 + Math.min(val,0) * 50) + '%';
        bar.style.width = Math.abs(val) * 50 + '%';
        v.querySelector('strong').textContent = number(val).replace('-','−');
      });
      slider.setAttribute('aria-valuetext', [clock.textContent, ...values.map((v) => v.querySelector('span').textContent + ' ' + v.querySelector('strong').textContent)].join(', '));
    }
    function seek(index) {
      const time = Number(index) / fps;
      film.pause();
      onSeek();
      if (film.readyState >= 1) film.currentTime = time;
      else pendingTime = time;
      show(time);
    }
    slider.addEventListener('input', () => seek(slider.value));
    if (keepAnchor?.sample != null) seek(keepAnchor.sample);
    film.addEventListener('loadedmetadata', () => {
      if (pendingTime != null) film.currentTime = pendingTime;
    }, { once: true });
    let callback;
    if (film.requestVideoFrameCallback) {
      const sync = (_, meta) => {
        if (!film.paused) show(meta.mediaTime);
        callback = film.requestVideoFrameCallback(sync);
      };
      callback = film.requestVideoFrameCallback(sync);
      stopReels.push(() => film.cancelVideoFrameCallback(callback));
    } else film.addEventListener('timeupdate', () => show(film.currentTime));
    film.addEventListener('seeked', () => show(film.currentTime));
    return show;
  }

  function renderCards(lang, projects, offset) {
    const d = labels[lang];
    /* On phones only the first card is on the first screen; the others load when scrolled to. */
    const eager = matchMedia('(max-width: 720px)').matches ? 1 : 4;
    return `<div class="card-grid">${projects.map((p, n) => {
      const i = n + offset;
      const poster = p.tilePoster && mediaUrl(p.tilePoster.file);
      const src = poster || imageUrl(p.featuredImage);
      const hero = p.images.find((im) => im.file === p.featuredImage) || p.images[0];
      /* The link is named by the project only; the rest of the card is its description (the whole card text was a 300-character name). */
      const id = `card-${escape(p.slug)}`;
      return `<article class="portfolio-tile" style="--project-accent:${escape(p.accent)}">
      <a class="project-card${src ? '' : ' no-media'}" data-slug="${escape(p.slug)}" href="${url(lang, p.slug)}" aria-labelledby="${id}" aria-describedby="${id}-o ${id}-d ${id}-w">
        ${src ? `<span class="card-visual">${picture(src, (poster ? p.tilePoster : hero).alt[lang], 'card-media', i < eager ? 'eager' : 'lazy')}<span class="card-number" aria-hidden="true">${pad(i + 1)}</span></span>` : ''}
        <div class="card-body">
          <span class="card-overline" id="${id}-o">${escape(p.category[lang])}</span>
          <h3 id="${id}">${escape(p.label)}</h3>
          <p id="${id}-d">${escape(p.card[lang][0])}</p>
          <p class="card-did" id="${id}-w"><b>${escape(d.cardRole)}</b> <span>${escape(p.card[lang][1])}</span></p>
        </div>
      </a>
      </article>`;
    }).join('')}</div>`;
  }

  function renderContact(lang) {
    const d = labels[lang];
    const mail = document.getElementById('footer-mail').getAttribute('href');
    return `<section class="about-section" id="contact" aria-labelledby="contact-title"><div class="shell contact-grid"><div><h2 id="contact-title">${escape(d.contactTitle)}</h2><p class="about-lead">${escape(d.contactLead)}</p></div>
      <ul class="contact-list"><li><span>${escape(d.contactMail)}</span><a href="${escape(mail)}">${escape(mail.replace('mailto:', ''))}</a></li><li><span>${escape(d.contactCv)}</span><a href="assets/cv-jakub-powierski.pdf?rev=20261220" download="CV_Jakub_Powierski_2026.pdf">Jakub Powierski — CV</a></li><li><span>${escape(d.contactSite)}</span><a href="/">${escape(d.site)}</a></li></ul></div></section>`;
  }

  // Original decorative landscape. It is separate from the project screenshots.
  function skyline() {
    const trees = [[0,4],[12,10],[24,18],[36,21],[46,18],[57,24],[158,21],[167,16],[179,20],[193,12],[204,5],[213,7]];
    const stars = [[15,8],[22,14],[43,5],[61,12],[84,6],[110,7],[135,4],[155,10],[173,5],[195,6],[56,3],[127,11],[182,9]];
    return `<svg class="skyline" aria-hidden="true" focusable="false" viewBox="0 0 220 42" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges">
      <defs>
        <linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--night)"/><stop offset="1" stop-color="var(--horizon)"/></linearGradient>
        <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff5c3"/><stop offset="1" stop-color="var(--sunset)"/></linearGradient>
        <path id="pine" d="M6 0h1v3h1v2h1v2h1v1H8v1h2v2h1v1h1v1H9v2h2v1h1v2h1v1H8v4H5v-4H0v-1h1v-2h1v-1h2v-2H1v-1h1v-1h1V9h2V8H3V7h1V5h1V3h1Z"/>
      </defs>
      <path fill="url(#sky)" d="M0 0h220v42H0z"/>
      <g fill="#fff3cd">${stars.map(([x,y])=>`<path d="M${x} ${y}h1v1h-1z"/>`).join('')}
        <path d="M33 8h1v2h1v1h-1v2h-1v-2h-1v-1h1zM147 5h1v1h1v1h-1v1h-1V7h-1V6h1z"/>
      </g>
      <path fill="url(#sun)" d="M74 6h7v1h2v1h2v2h2v2h1v2h1v7h-1v2h-1v2h-2v2h-2v1h-2v1h-7v-1h-2v-1h-2v-2h-2v-2h-1v-2h-1v-7h1v-2h1v-2h2V8h2V7h2z"/>
      <path fill="var(--night)" opacity=".32" d="M16 19h25v1H16zM56 19h26v1H56zM70 22h28v1H70zM75 25h16v1H75zM159 13h33v1h-33z"/>
      <path fill="var(--ridge)" d="M0 18h17v-2h7v-3h4v-3h6v4h5v2h6v4h6v3h8v3h5v-2h5v-3h5v2h4v2h5v3h8v-4h5v-2h5v-3h6v-3h5v-2h3v-2h5v3h5v3h6v3h6v3h8v2h5v-4h5v-4h5v-3h6v-4h6v3h4v3h6v3h38v25H0z"/>
      <path fill="var(--forest)" d="M0 13h11v4h6v3h5v3h9v-2h5v-2h7v2h5v3h6v3h7v2h5v2h14v2h16v-3h9v-3h6v3h6v1h17v-4h13v-2h4v-2h4v-2h8v4h8v-3h12v-6h10v-4h11V8h16v34H0z"/>
      <g fill="var(--ground)">${trees.map(([x,y])=>`<use href="#pine" x="${x}" y="${y}"/>`).join('')}
      <path d="M0 24h21v3h13v3h14v3h12v2h12v2h18v5H0zM220 25h-13v2h-12v3h-18v4h-11v1h-13v7h67zM85 33h22v3h-4v2H88v-2h-3zM116 29h11v4h-11zM137 25h19v4h-3v2h-13v-2h-3z"/>
      </g>
      <path fill="var(--flag)" d="M85 32h22v1H85zM116 28h11v1h-11zM137 24h19v1h-19zM149 11h1v13h-1zM150 11h5v1h3v4h-4v-1h-4z"/>
      <path fill="#fff" d="M96 23h6v1h1v4h-1v1h-1v1h-1v2h-2v-2h-1v2h-2v-3h1v-1h-1v-4h1z"/>
      <path fill="#181530" d="M98 25h5v2h-5z"/><path fill="var(--flag)" d="M100 25h1v1h-1zM94 28h7v1h-7zM91 27h3v1h-3zM120 21h1v-1h1v1h1v3h-1v1h-1v-1h-1z"/>
    </svg>`;
  }
  function projectGlyph(i) {
    const paths = [
      'M3 9 12 3l9 6v12H3z M7 21V11h10v10 M8 14h8 M8 17h8',
      'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M12 6v6l4 2',
      'M5 7h14v11H5z M12 7V3h3 M2 11v4 M22 11v4 M9 11v2 M15 11v2 M9 21h6',
      'M3 8a5 5 0 1 0 10 0A5 5 0 1 0 3 8 M11 16a5 5 0 1 0 10 0A5 5 0 1 0 11 16 M16 6h5 M18 4v5 M3 18h4 M5 16v4',
      'M7 3h10v7a5 5 0 0 1-10 0z M7 5H3v2q0 4 4 4 M17 5h4v2q0 4-4 4 M12 15v5 M8 21h8',
      'M3 4h18v16H3z M3 9h18 M9 9v11 M6 6.5h.2'
    ];
    return `<svg class="project-glyph" aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`;
  }
  function renderHome(lang) {
    const about = data.about[lang], pl = lang === 'pl';
    const collection = (title, id, first, end) => `
      <section class="collection" aria-labelledby="${id}">
        <div class="collection-head"><h2 id="${id}" tabindex="-1">${title}</h2><span aria-hidden="true">${pad(first + 1)} — ${pad(end)}</span></div>
        ${renderCards(lang, data.projects.slice(first, end), first)}
      </section>`;
    root.innerHTML = `
      <section class="hero" id="about">
        <div class="panorama">${skyline()}</div>
        <div class="shell hero-inner">
          <h1>${escape(about.title)}</h1>
          <p class="discipline">${escape(data.intro[lang].title)}</p>
          <p class="hero-description">${escape(about.lead)}</p>
          <details class="profile-more"><summary>${pl ? 'Doświadczenie i narzędzia' : 'Experience and tools'}</summary>
            <dl class="about-facts">${about.facts.map(([k, v]) => `<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl>
          </details>
        </div>
      </section>
      <div class="projects-section" id="projects"><div class="shell" id="project-results">
        ${collection(pl ? 'Gry' : 'Games', 'projects-title', 0, 4)}
        ${collection(pl ? 'Narzędzia dla organizatorów i streamerów' : 'Tools for organisers and streamers', 'tools-title', 4, 6)}
      </div></div>
      ${renderContact(lang)}`;
  }

  function evidenceCard(im, lang, p) {
    const d = labels[lang];
    const src = imageUrl(fileFor(im, lang));
    const tags = `<div class="evidence-tags"><span class="source-tag">${escape(d.kinds[im.kind] || im.kind)}</span>${src && author && isPending(im.file) ? `<span class="review-tag">${escape(d.review)}</span>` : ''}</div>`;
    const info = `<div class="evidence-info">${tags}<h4>${escape(im.title[lang])}</h4><p>${escape(im.caption[lang])}</p><small>${escape(sourceLine(im, lang))}</small></div>`;
    if (!src) return '';
    return `<article class="evidence-card" data-kind="${escape(im.kind)}">
      <button class="evidence-zoom" type="button" data-kind="${escape(im.kind)}"${wideDiagram(im) ? ' data-wide="1"' : ''}${portrait(im) ? ' data-tall="1"' : ''} data-src="${escape(src)}" data-alt="${escape(im.alt[lang])}" data-caption="${escape(`${im.alt[lang]} · ${sourceLine(im, lang)}. ${im.caption[lang]}`)}" data-title="${escape(p.label)}" aria-label="${escape(d.zoom)}: ${escape(im.title[lang])}">${picture(src, im.alt[lang])}</button>
      ${info}
    </article>`;
  }

  /* Clips behave like GIFs (muted, looping, start when visible) but keep native controls and respect reduced motion.
     Only the first-screen clip gets its poster at once; the others get it shortly before they scroll into view (watchPosters). */
  function video(m, lang, title, eager = false) {
    const src = mediaUrl(m.file);
    if (!src) return '';
    const poster = mediaUrl(m.poster);
    const tall = m.h > m.w ? ' is-tall' : '';
    return `<video class="clip${tall}" controls muted loop playsinline preload="none" width="${m.w}" height="${m.h}"${poster ? ` ${eager ? 'poster' : 'data-poster'}="${escape(poster)}"` : ''} aria-label="${escape(title)}" data-clip><source src="${escape(src)}" type="video/mp4"></video>`;
  }
  /* Only wide diagrams are shown at full width with sideways scrolling on phones; near-square ones fit the screen as they are. */
  const wideDiagram = (m) => (m.kind === 'diagram' || m.kind === 'source') && m.w >= 900 && m.w >= 1.3 * m.h;
  /* Phone screenshots: on short screens the lightbox shows them larger and lets the visitor scroll. */
  const portrait = (m) => m.h > 1.25 * m.w;
  const kindLabel = (k, lang) => labels[lang].mediaKinds[k] || labels[lang].kinds[k] || k;
  /* "Schemat: Schemat reguł…" -> "Schemat reguł…": no kind prefix when the caption already starts with that word. */
  function withKind(label, caption) {
    const lead = caption.slice(0, label.length);
    return lead.toLowerCase() === label.toLowerCase() && !/\p{L}/u.test(caption.charAt(label.length)) ? caption : `${label}: ${caption}`;
  }
  /* The source of a frame (version, date, document page) goes with its caption, here and in the lightbox. */
  const sourceOf = (m, lang, p) => { const im = m.type === 'image' && imageInfo(p, m.file); return im && im.source ? sourceLine(im, lang) : ''; };
  function zoomable(m, lang, p, loading = 'lazy') {
    const src = imageUrl(fileFor(m, lang));
    if (!src) return '';
    const tall = m.h > m.w ? ' is-tall' : '';
    const source = sourceOf(m, lang, p);
    const caption = withKind(kindLabel(m.kind, lang), m.caption[lang]) + (source ? ` · ${source}` : '');
    return `<button class="media-zoom kind-${escape(m.kind)}${tall}" type="button"${wideDiagram(m) ? ' data-wide="1"' : ''}${portrait(m) ? ' data-tall="1"' : ''} data-src="${escape(src)}" data-alt="${escape(m.caption[lang])}" data-caption="${escape(caption)}" data-title="${escape(p.label)}" aria-label="${escape(`${labels[lang].zoom}: ${m.caption[lang]}`)}"><img src="${escape(src)}" alt="${escape(m.caption[lang])}" width="${m.w}" height="${m.h}" loading="${loading}" decoding="async"></button>`;
  }
  function mediaFigure(m, lang, p, cls, role = null) {
    const body = m.type === 'video' ? video(m, lang, m.caption[lang]) : zoomable(m, lang, p);
    if (!body) return '';
    const source = sourceOf(m, lang, p);
    if (m.file === "ck-design-level-a.webp") cls += " level-sketch";
    if (m.extract) cls += " excerpt";
    const tagText = m.label ? m.label[lang] : role ? labels[lang][role] : '';
    return `<figure class="${cls}${m.wide ? ' is-wide' : ''}">${tagText ? `<span class="change-label">${escape(tagText)}</span>` : ''}${m.extract ? `<div class="source-detail"><blockquote>${escape(m.extract[lang])}</blockquote>${body}</div>` : body}<figcaption>${m.label ? '' : `<span class="media-kind">${escape(kindLabel(m.kind, lang))}</span> `}${escape(m.caption[lang])}${source ? ` <small class="media-source">${escape(source)}</small>` : ''}</figcaption></figure>`;
  }

  /* The same data as an original table, as text: readable on a phone and by a screen reader. */
  function dataTable(t, lang) {
    return `<div class="data-table-wrap" role="region" aria-label="${escape(t.caption[lang])}" tabindex="0"><table class="data-table"><caption>${escape(t.caption[lang])}</caption>
      <thead><tr>${t.head[lang].map((h) => `<th scope="col">${escape(h)}</th>`).join('')}</tr></thead>
      <tbody>${t.rows[lang].map((r) => `<tr>${r.map((c, i) => (i ? `<td>${escape(c)}</td>` : `<th scope="row">${escape(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table>${t.note ? `<p class="data-table-note">${escape(t.note[lang])}</p>` : ''}</div>`;
  }
  /* 01 About the project (R17: its own section right after the opening): what it is, what the player or user does, the goal and
     who it is for. It expands the home card and the entry instead of repeating them. */
  function renderAbout(lang, p) {
    const d = labels[lang];
    const items = p.about || [];
    return `<div class="about-block"><p class="eyebrow">01</p><h2 id="about-title">${escape(d.aboutTitle)}</h2>
      <dl class="about-grid">${items.map((x) => `<div><dt>${escape(x.label[lang])}</dt><dd>${escape(x.text[lang])}</dd></div>`).join('')}</dl></div>`;
  }
  // The phone comparison uses two captures of the same turn.
  function renderProof(lang, p) {
    const f = p.proof;
    if (!f) return '';
    const d = labels[lang];
    const items = f.items.map((m, i) => {
      const body = zoomable(m, lang, p, 'eager');
      if (!body) return '';
      const image = f.bounds ? boardMeasure(m, f.bounds[i], lang, body, d[m.role])
        : `<span class="change-label">${escape(d[m.role])}</span>${body}`;
      return `<figure class="proof-item is-${escape(m.role)}">${image}<figcaption>${escape(m.caption[lang])}</figcaption></figure>`;
    }).filter(Boolean);
    const toggle = f.bounds ? `<button type="button" class="board-toggle" aria-pressed="true">${lang === 'pl' ? 'Obrys planszy' : 'Board outline'}</button>` : '';
    if (items.length !== f.items.length) return '';
    return `<figure class="proof" id="project-proof" aria-labelledby="proof-title"><div class="proof-head"><h2 class="proof-title" id="proof-title">${escape(f.title[lang])}</h2>${toggle}</div><p class="proof-look proof-look-top">${escape(f.look[lang])}</p><div class="proof-pair">${items.join('')}</div>
      <figcaption class="proof-look">${f.source ? `<small class="media-source">${escape(f.source[lang])}</small>` : ''}</figcaption></figure>`;
  }
  /* R17: code links under My scope, visible without opening the extras. A link is not proof of who wrote the code; the note says so. */
  function renderCode(lang, s) {
    if (!s.code || !s.code.length) return '';
    const d = labels[lang];
    const shared = s.sharedRepo ? sourceLink(s.sharedRepo,lang) : '';
    return `<div class="code-links"><div class="code-heading"><h3 id="code-title">${escape(d.codeTitle)}</h3>${shared}</div><ul aria-labelledby="code-title">${s.code.map((c) => `<li><a href="${escape(c.url)}" target="_blank" rel="noopener noreferrer">${escape(c.label[lang])}</a><span class="code-where">${escape(c.where[lang])}</span></li>`).join('')}</ul>
      <p class="code-note">${s.codeNote ? `${escape(s.codeNote[lang])} ` : ''}${escape(d.codeNote)}</p></div>`;
  }
  // One player per recording. A chapter pauses on the source frame, playback restores the full field of view.

  function reelNotes(f, id, lang) {
    return `<details class="reel-notes"><summary>${lang === 'pl' ? 'Komentarz projektanta' : 'Designer commentary'}</summary>
      <ol>${f.notes.map((note, i) => `<li><button type="button" aria-controls="${id}-film" data-note="${i}"><span>0:${pad(Math.floor(note.moment ?? note.at))}</span>${escape(note[lang])}</button></li>`).join('')}</ol>
    </details>`;
  }

  function renderChapters(lang, p, studyClip = null) {
    const f = studyClip?.chapters || p.focus;
    const clip = studyClip || (f.file === p.heroClip.file ? p.heroClip : p.decisions[0].media.find((m) => m.file === f.file));
    if (!clip || !mediaUrl(clip.file)) return '';
    const id = studyClip ? 'case' : 'project';
    const start = f.initial || 0;
    const buttons = f.shots.map((shot, i) => `<button type="button" aria-pressed="${i === start}" data-frame="${i}"><span>0:${pad(Math.floor(shot.at))}</span> ${escape(shot.label[lang])}</button>`).join('');
    const heading = studyClip ? 'h4' : 'h2';
    const src = mediaUrl(clip.file);
    return `<figure class="reel" id="${id}-proof" aria-labelledby="${id}-reel-title">
      <div class="reel-title"><${heading} id="${id}-reel-title">${escape(f.title[lang])}</${heading}><button class="play-full" type="button" aria-controls="${id}-film"><span aria-hidden="true">▶</span> ${lang === 'pl' ? 'Odtwórz' : 'Play'} · ${f.duration} s</button></div>
      <div class="reel-window"><video id="${id}-film" muted playsinline preload="auto" width="${clip.w}" height="${clip.h}" aria-label="${escape(clip.caption[lang])}" controls ${studyClip ? 'data-film' : 'src'}="${escape(src)}"></video></div>
      <div class="reel-stops" role="group" aria-label="${lang === 'pl' ? 'Pokaż kadr' : 'Show frame'}">${buttons}</div>
      ${driveTrace(lang,f)}
      ${f.lenses ? `<div class="reel-lenses" role="group" aria-label="${lang === 'pl' ? 'Powiększ kadr' : 'Zoom frame'}">${f.lenses.map((name, i) => `<button type="button" data-lens="${i}" aria-pressed="${i === 0}">${escape(name[lang])}</button>`).join('')}</div>` : ''}
      <figcaption><div class="frame-caption" aria-live="polite"></div><small>${escape(f.source[lang])}</small>
      ${reelNotes(f, id, lang)}</figcaption></figure>`;
  }
  function wireChapters(lang, f, id = 'project') {
    const film = root.querySelector(`#${id}-film`);
    if (!film) return;
    // A featured study is now visible without expanding a disclosure.
    const parent = film.closest('details');
    if (parent) {
      const load = () => {
        if (!parent.open) { film.pause(); return; }
        if (film.dataset.film) { film.src = film.dataset.film; delete film.dataset.film; }
      };
      parent.addEventListener('toggle', load);
      load();
    } else if (film.dataset.film) {
      const load = () => {
        if (film.dataset.film) { film.src = film.dataset.film; delete film.dataset.film; }
      };
      if ('IntersectionObserver' in window) {
        const firstView = new IntersectionObserver(entries => {
          if (entries.some(item => item.isIntersecting)) { firstView.disconnect(); load(); }
        }, {rootMargin:'720px 0px'});
        firstView.observe(film);
        stopReels.push(() => firstView.disconnect());
        film.closest('.reel').addEventListener('click',load,{once:true,capture:true});
      } else load();
    }
    const box = film.closest('.reel');
    const play = box.querySelector('.play-full');
    const buttons = [...box.querySelectorAll('[data-frame]')];
    const hint = box.querySelector('.frame-caption');
    let selected = keepAnchor?.frames?.[id] ?? f.initial ?? 0;
    const lenses = box.querySelector('.reel-lenses');
    let lens = keepAnchor?.lenses?.[id] ?? (matchMedia('(max-width: 710px)').matches ? f.mobileLens || 0 : 0);
    function zoomOn(index) {
      const shot = f.shots[selected];
      lens = shot.details?.[index - 1] ? index : 0;
      const { x, y, zoom } = lens ? shot.details[lens - 1] : shot;
      film.style.transform = `translate(${(50 - x) * zoom}%, ${(50 - y) * zoom}%) scale(${zoom})`;
      lenses?.querySelectorAll('button').forEach((el, i) => el.setAttribute('aria-pressed', String(i === lens)));
    }
    lenses?.addEventListener('click', (ev) => {
      const button = ev.target.closest('[data-lens]');
      if (button && selected >= 0) zoomOn(Number(button.dataset.lens));
    });
    function frame(i) {
      clearNote();
      selected = i;
      const shot = f.shots[i];
      film.pause();
      film.controls = false;
      if (lenses) lenses.hidden = false;
      zoomOn(lens);
      if (film.readyState >= 1) film.currentTime = shot.at;
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
      hint.textContent = shot.caption[lang];
      trace?.(shot.at);
    }
    const notes = box.querySelector('.reel-notes');
    const cues = [...notes.querySelectorAll('button')];
    const resume = keepAnchor?.reels?.[id];
    const startLabel = play.innerHTML;
    notes.open = Boolean(resume?.open);
    let active = -1;
    function clearNote() {
      if (active >= 0) cues[active].removeAttribute('aria-current');
      if (box.dataset.cue != null) {
        delete box.dataset.cue;
        play.innerHTML = startLabel;
      }
      active = -1;
      delete hint.dataset.time;
    }
    function describe(i) {
      if (i < 0 || i === active) return;
      clearNote();
      active = i;
      cues[i].setAttribute('aria-current', 'time');
      hint.textContent = f.notes[i][lang];
    }
    function annotate() {
      if (selected === -1 && box.dataset.cue == null && !film.error) {
        describe(f.notes.findLastIndex(note => note.at <= film.currentTime));
      }
    }
    function fullView() {
      clearNote();
      selected = -1;
      if (lenses) lenses.hidden = true;
      film.controls = true;
      film.style.transform = '';
      buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      annotate();
    }
    function cueAt(time) {
      film.pause();
      film.currentTime = time;
      fullView();
    }
    const trace = wireTrace(lang, f, film, box, () => {
      fullView();
      film.controls = false;
    });
    // Timed text starts early enough to read. A selected note pauses on the
    // relevant frame and reuses its crop, with no control bar over the image.
    const moment = i => f.notes[i].moment ?? f.notes[i].at;
    function pinNote(i) {
      const time = moment(i);
      const stop = f.shots.findIndex(shot => shot.at === time);
      if (stop >= 0) frame(stop);
      else cueAt(time);
      film.controls = false;
      describe(i);
      box.dataset.cue = i;
      hint.dataset.time = cues[i].querySelector('span').textContent;
      play.textContent = (lang === 'pl' ? 'Odtwórz od ' : 'Play from ') + hint.dataset.time;
    }
    buttons.forEach((b, i) => b.addEventListener('click', () => frame(i)));
    cues.forEach((button, i) => button.addEventListener('click', () => {
      notes.open = false;
      pinNote(i);
      play.focus({ preventScroll:true });
      box.scrollIntoView({ behavior:'instant', block:'nearest' });
    }));
    play.addEventListener('click', () => {
      cueAt(box.dataset.cue == null ? 0 : moment(Number(box.dataset.cue)));
      film.play().catch(() => { if (selected < 0) film.controls = true; });
      film.focus({ preventScroll:true });
    });
    film.addEventListener('timeupdate', annotate);
    film.addEventListener('seeked', annotate);
    film.addEventListener('loadedmetadata', () => {
      if (box.dataset.cue != null) pinNote(Number(box.dataset.cue));
      else if (selected >= 0) frame(selected);
    }, { once:true });
    film.addEventListener('error', () => {
      fullView();
      hint.textContent = lang === 'pl' ? 'Nie udało się wczytać klipu.' : 'The clip could not be loaded.';
    });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) film.pause(); });
      observer.observe(film);
      stopReels.push(() => { observer.disconnect(); film.pause(); });
    }
    if (resume?.cue != null) pinNote(Number(resume.cue));
    else if (resume?.time != null) cueAt(resume.time);
    else if (selected >= 0) frame(selected);
  }
  const stopReels = [];

  // Direct projection of the recorded Unity Tilemap and prefab positions. No inferred path or telemetry.

  // A rule diagram, not a route simulation. All positions are from the saved scene.
  function renderLevel(lang, f) {
    const pl = lang === 'pl';
    const actions = f.stops.map((stop, i) => `<button type="button" data-stop="${i}" aria-pressed="false"><b>${i+1}</b><span>${escape(stop.label[lang])}<small>${escape(stop.note[lang])}</small></span></button>`).join('');
    return `<figure class="level" id="project-proof" aria-labelledby="level-title">
      <div class="level-head"><h2 id="level-title">${escape(f.title[lang])}</h2><button class="gate-toggle" type="button" aria-controls="gate-panel" aria-expanded="false">${pl ? 'Sprawdź bramę' : 'Try the gate'}</button></div>
      <div class="level-grid"><canvas width="840" height="1080" role="img" aria-label="${pl ? 'Labirynt. Start na dole, dźwignie w górnych rogach, klucz między nimi.' : 'Maze with start below, levers in the upper corners and key between them.'}"></canvas>
      <div class="stops" role="group" aria-label="${pl ? 'Wyróżnij cel na mapie' : 'Highlight an objective'}">${actions}</div>
      <div class="gate-panel" id="gate-panel" hidden>
        <h3>${pl ? 'Otwórz drogę po klucz' : 'Unlock the key'}</h3>
        <button type="button" data-lever="0" aria-pressed="false">${pl ? 'Lewa dźwignia' : 'Left lever'}</button>
        <button type="button" data-lever="1" aria-pressed="false">${pl ? 'Prawa dźwignia' : 'Right lever'}</button>
        <p aria-live="polite" aria-atomic="true"></p>
      </div></div>
      <figcaption>${escape(f.source[lang])}</figcaption>
    </figure>`;
  }

  function wireLevel(f, lang) {
    if (!f.map) return;
    const frame = root.querySelector('.level'), pl = lang === 'pl';
    const ctx = frame.querySelector('canvas').getContext('2d');
    const buttons = [...frame.querySelectorAll('[data-stop]')];
    const toggle = frame.querySelector('.gate-toggle');
    const panel = frame.querySelector('.gate-panel');
    const switches = [...panel.querySelectorAll('[data-lever]')];
    const colours = ['#70e1c4', '#ff9773', '#ffda73'];
    const activated = keepAnchor?.levers || [false,false];
    let gateMode = keepAnchor?.gateMode || false;
    let active = keepAnchor?.stop ?? -1;
    const position = key => f.map.markers[key].map(n => 48+n*12);
    function paint() {
      const count = activated.filter(Boolean).length;
      frame.querySelector('.stops').hidden = gateMode;
      panel.hidden = !gateMode;
      toggle.setAttribute('aria-expanded', String(gateMode));
      toggle.textContent = gateMode ? (pl ? 'Wróć do celów' : 'Show objectives') : (pl ? 'Sprawdź bramę' : 'Try the gate');
      buttons.forEach(btn => btn.setAttribute('aria-pressed',String(+btn.dataset.stop === active)));
      switches.forEach((b,i) => b.setAttribute('aria-pressed',String(activated[i])));
      const status = pl
        ? ['Brama zamknięta. Włącz obie dźwignie.', 'Jedna nie wystarczy. Brama jest zamknięta.', 'Brama otwarta. Zabierz klucz i wróć na dół.']
        : ['Gate locked. Activate both levers.', 'One is not enough. The gate is still locked.', 'Gate open. Take the key and return to the bottom.'];
      panel.querySelector('p').textContent = count + '/2 · ' + status[count];
      ctx.fillStyle = '#191927';ctx.fillRect(0,0,840,1080);
      ctx.fillStyle = '#b7a481';
      f.map.rows.forEach((row,y) => {
        for (let x=0;x<row.length;x++) if (row[x]==='1') ctx.fillRect(48+x*12,48+y*12,12,12);
      });
      const dot = (key,radius,fill,text) => {
        const [x,y] = position(key);
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);
        ctx.strokeStyle='#171526';ctx.lineWidth=10;ctx.fillStyle=fill;ctx.fill();ctx.stroke();
        if (text) {
          ctx.fillStyle='#191927';ctx.textAlign='center';ctx.textBaseline='middle';
          ctx.font='bold 56px Arial';ctx.fillText(text,x,y+3);
        }
      };
      if (gateMode) {
        f.stops[1].keys.forEach((key,i) => dot(key,49,activated[i]?colours[0]:colours[1],activated[i]?'✓':(pl?['L','P']:['L','R'])[i]));
        dot('Player',36,colours[0],count===2?'↓':'↑');
        dot('Key',count===2?42:25,count===2?colours[2]:'#a99e92','');
        if (count===2) {
          const [kx,ky]=position('Key');
          ctx.strokeStyle='#191927';ctx.lineWidth=7;ctx.beginPath();
          ctx.arc(kx-13,ky-8,11,0,Math.PI*2);ctx.stroke();
          ctx.beginPath();ctx.moveTo(kx-5,ky);ctx.lineTo(kx+17,ky+19);
          ctx.lineTo(kx+24,ky+10);ctx.stroke();
        }
        const [x,y] = position('Door');
        ctx.fillStyle='#191927';ctx.fillRect(x-54,y-17,108,38);
        ctx.fillStyle=count===2?colours[0]:'#fa7c69';
        if (count===2) {ctx.fillRect(x-49,y-12,16,28);ctx.fillRect(x+33,y-12,16,28);}
        else ctx.fillRect(x-49,y-12,98,28);
      } else {
        f.stops.forEach((stop,i)=>stop.keys.forEach(key=>{
          const on=active===-1||active===i;
          dot(key,on?(active===i?56:43):14,colours[i],on?String(i+1):'');
        }));
      }
    }
    toggle.addEventListener('click',()=>{gateMode=!gateMode;paint();});
    switches.forEach((b,i)=>b.addEventListener('click',()=>{activated[i]=!activated[i];paint();}));
    buttons.forEach(btn=>btn.addEventListener('click',()=>{
      active=active===+btn.dataset.stop?-1:+btn.dataset.stop;paint();
    }));
    paint();
  }

  function renderFilm(lang, p) {
    const h = p.heroClip;
    if (!h || h.file === p.focus.file) return '';
    const doc = h.doc ? zoomable(h.doc, lang, p) : '';
    return `<article class="how-example companion" id="project-hero">
      <div class="how-text"><h3>${escape(p.focus.secondary[lang])}</h3>
      <p>${escape(h.look ? h.look[lang] : h.caption[lang])}</p>
      ${doc ? `<div class="visual-doc"><span class="change-label">${escape(h.doc.label[lang])}</span>${doc}</div>` : ''}</div>
      <figure class="how-media">${video(h, lang, h.caption[lang])}${h.source ? `<figcaption>${escape(h.source[lang])}</figcaption>` : ''}</figure></article>`;
  }

  function renderOpening(lang, p, next, back) {
    const d = labels[lang], f = p.focus;
    const proof = f.map ? renderLevel(lang, f) : p.proof ? renderProof(lang, p) : renderChapters(lang, p);
    const jump = (id, label) => `<button type="button" data-jump="${id}">${escape(label)}</button>`;
    return `<div class="shell">
      <nav class="breadcrumb" aria-label="${escape(d.crumb)}">${back('crumb-back')}<a class="quick-next" href="${url(lang, next.slug)}">${lang === 'pl' ? 'Dalej' : 'Next'}<span> · ${escape(next.label)}</span> →</a></nav>
      <section class="project-intro${p.proof ? ' has-proof' : ''}" aria-labelledby="project-title">
        <div class="intro-text"><p class="eyebrow">${escape(p.category[lang])}</p><h1 id="project-title">${escape(p.label)}</h1>
          <p class="entry-lead">${escape(p.entry[0].text[lang])}</p>
          <dl class="entry" aria-label="${escape(d.entryAria)}">${p.entry.slice(1).map((x, i) => `<div${i ? ' class="is-others"' : ''}><dt>${escape(x.label[lang])}</dt> <dd>${escape(x.text[lang])}</dd></div>`).join('')}</dl>
          ${sourceLink(p.focus.repository,lang)}
        </div>
        ${proof}
        <nav class="section-nav" aria-label="${escape(d.sections)}">
          <a class="focus-link case-cta" href="${url(lang, p.slug)}/${escape(f.id)}">${escape(f.cta[lang])} <span aria-hidden="true">↓</span></a>
          <a class="process-link" href="${url(lang, p.slug)}/${escape(p.process.id)}">${escape(p.process.label[lang])} <span aria-hidden="true">↘</span></a>
          <div class="section-links">${jump('how-title', lang === 'pl' ? 'Przykłady' : 'Examples')}${jump('decisions-title', lang === 'pl' ? 'Decyzje' : 'Decisions')}${jump('extras-title', lang === 'pl' ? 'Dodatki' : 'Extras')}${p.scope.code?.length ? jump('code-title', lang === 'pl' ? 'Kod' : 'Code') : ''}</div>
        </nav>
      </section>
      <details class="context" id="project-context"><summary>${lang === 'pl' ? 'Więcej o projekcie i mojej roli' : 'More about the project and my role'} <span>${escape(p.role[lang])}</span></summary>
        <div class="context-body">${renderAbout(lang, p)}${renderScope(lang, p)}</div>
      </details>
      ${renderCode(lang, p.scope)}
    </div>`;
  }

  /* 02 My scope: what I was responsible for. In team projects the team's result stands apart from it; in solo projects built
     with AI tools, what the tools did. */
  function renderScope(lang, p) {
    const s = p.scope;
    if (!s) return '';
    const d = labels[lang];
    const teamTitle = s.teamLabel ? s.teamLabel[lang] : d.teamTitle;
    return `<section class="story-section scope-section" aria-labelledby="scope-title"><div class="shell"><p class="eyebrow">02</p><h2 id="scope-title">${escape(d.scopeTitle)}</h2>
      <div class="scope-grid${s.team ? '' : ' scope-solo'}"><div><p class="scope-lead">${escape(s.lead[lang])}</p><ul class="scope-list">${s.items.map((x) => `<li>${escape(x[lang])}</li>`).join('')}</ul></div>
      ${s.team ? `<aside class="team-box" aria-labelledby="team-title"><h3 id="team-title">${escape(teamTitle)}</h3><p>${escape(s.team[lang])}</p></aside>` : ''}</div>

    </div></section>`;
  }
  /* 03 How it works: two or three moments from the player's or user's side (what they want, what choice they have, what happens),
     each with one frame, clip or crop and a caption that says where to look. */

  // Keep the original data order and IDs intact for existing permalinks.
  function readingOrder(p) {
    return [p.decisions.find(x => x.id === p.process.id), ...p.decisions.filter(x => x.id !== p.process.id)];
  }

  function sceneMenu(lang, p) {
    const ids = p.how.examples.map(x => 'how-' + x.id);
    if (p.heroClip && p.heroClip.file !== p.focus.file) ids.push('project-hero');
    return `<div class="scene-menu" role="tablist" aria-labelledby="how-title">
      ${ids.map((id,i) => `<button type="button" role="tab" id="scene-${i}" aria-controls="${escape(id)}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}"><b>${pad(i + 1)}</b> ${escape(p.how.tabs[i][lang])}</button>`).join('')}
    </div>`;
  }

  // Related links, the language switch, arrow keys and pointer input share one selection.
  const sceneMemory = new Map();
  function wireScenes(p) {
    const tabs = [...root.querySelectorAll('.scene-menu button')];
    const panels = tabs.map(b => document.getElementById(b.getAttribute('aria-controls')));
    const show = (index, focus = false) => {
      tabs.forEach((tab, i) => {
        const on = i === index, panel = panels[i];
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        panel.setAttribute('role','tabpanel');
        panel.setAttribute('aria-labelledby',tab.id);
        panel.tabIndex = 0;
        panel.hidden = !on;
        if (!on) panel.querySelectorAll('video').forEach(v => {
          if (!v.paused) { v.dataset.auto = '1'; v.pause(); }
        });
      });
      sceneMemory.set(p.slug, index);
      if (focus) tabs[index].focus({preventScroll:true});
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => show(i));
      tab.addEventListener('keydown', (ev) => {
        const keys = { ArrowLeft:(i+tabs.length-1)%tabs.length, ArrowRight:(i+1)%tabs.length, Home:0, End:tabs.length-1 };
        if (Object.hasOwn(keys,ev.key)) {
          ev.preventDefault();
          show(keys[ev.key], true);
        }
      });
    });
    show(sceneMemory.get(p.slug) ?? 0);
    return (target) => {
      const index = panels.indexOf(target);
      if (index >= 0) show(index);
    };
  }

  function renderHow(lang, p) {
    const h = p.how;
    if (!h || !h.examples.length) return '';
    const d = labels[lang];
    const steps = d.howSteps[h.actor] || d.howSteps.player;
    const ordered = readingOrder(p);
    const order = new Map(ordered.map((x, n) => [x.id, n]));
    return `<section class="story-section how-section" aria-labelledby="how-title"><div class="shell"><p class="eyebrow">03</p><h2 id="how-title">${escape(d.howTitle)}</h2><p class="section-lead">${escape(h.lead ? h.lead[lang] : d.howLead)}</p>
      ${sceneMenu(lang,p)}<div class="how-list">${h.examples.map((x, n) => {
        const m = x.media;
        const body = m ? (m.type === 'video' ? video(m, lang, m.caption[lang]) : zoomable(m, lang, p)) : '';
        const source = m ? sourceOf(m, lang, p) : '';
        const shot = body ? `<figure class="how-media${m.h > m.w ? ' is-tall' : ''}">${body}<figcaption>${x.look ? `<span class="look"><b>${escape(d.look)}:</b> ${escape(x.look[lang])}</span>` : ''}<small class="media-source">${escape(withKind(kindLabel(m.kind, lang), m.caption[lang]))}${source ? ` · ${escape(source)}` : ''}</small></figcaption></figure>`
          : x.gap ? `<p class="gap-note"><b>${escape(d.gap)}:</b> ${escape(x.gap[lang])}</p>` : '';
        const see = x.seeDecision && order.has(x.seeDecision) ? `<p class="see-also"><b>${escape(d.decisionsTitle)}:</b> <a href="${url(lang, p.slug)}/${escape(x.seeDecision)}">${escape(d.openCase)} ${pad(order.get(x.seeDecision) + 1)}: ${escape(ordered[order.get(x.seeDecision)].title[lang])}</a></p>` : '';
        return `<article class="how-example" id="how-${escape(x.id)}"><div class="how-text"><span class="how-no">${escape(d.example)} ${n + 1}</span><h3>${escape(x.title[lang])}</h3>
          <dl class="how-steps"><div><dt>${escape(steps[0])}</dt><dd>${escape(x.goal[lang])}</dd></div><div><dt>${escape(steps[1])}</dt><dd>${escape(x.choice[lang])}</dd></div><div><dt>${escape(steps[2])}</dt><dd>${escape(x.result[lang])}</dd></div></dl>${see}</div>
          ${shot}</article>`;
      }).join('')}${renderFilm(lang, p)}</div>
    </div></section>`;
  }

  // A second reading path. Every source stays on the page once, in its owning decision.
  function renderFollowUp(f, lang) {
    if (!f) return '';
    return `<details class="other-trials"><summary>${escape(f.title[lang])}</summary><div class="study-pair">
      ${f.items.map((item) => `<section><h4>${escape(item.title[lang])}</h4><p>${escape(item.text[lang])}</p>
        ${item.table ? dataTable(item.table, lang) : ''}${item.note ? `<p class="trial-source">${escape(item.note[lang])}</p>` : ''}</section>`).join('')}
    </div></details>`;
  }

  // Reference the existing gallery item so there is only one entry per source.
  function proofHeading(title, decision, lang) {
    const source = decision.media.find(m => m.file === decision.primaryDocument);
    const src = source && imageUrl(fileFor(source,lang));
    const label = decision.range
      ? (lang === 'pl' ? 'GDD s. 28' : 'GDD p. 28')
      : (lang === 'pl' ? 'Arkusz prób' : 'Test sheet');
    return `<div class="proof-heading"><h4>${escape(title)}</h4>${src ? `<button type="button" class="source-preview" data-read-width="${decision.range ? 800 : 1010}" aria-haspopup="dialog" data-preview="${escape(src)}">${label}</button>` : ''}</div>`;
  }
  function truckScale(x, lang) {
    const range = x.range;
    const [min,max] = range.design;
    const steps = Array.from({length:max-min+1}, (_,i) => i+min);
    const fmt = n => (n > 0 ? '+' : '') + String(n).replace('-', '−');
    const words = lang === 'pl' ? ['Zmiana liczby tirów w fali','Panel','poza panelem','GDD przewiduje do +5. Na nagraniu ostatni przycisk to +2.']
      : ['Change in trucks per wave','Menu','outside the menu','The GDD goes up to +5. The last button in the clip is +2.'];
    const line = (label, inside) => `<div class="truck-line"><b>${label}</b>${steps.map(n => inside(n) ? `<span>${fmt(n)}</span>` : `<span class="absent" aria-label="${fmt(n)} · ${words[2]}">–</span>`).join('')}</div>`;
    return `<section class="truck-scale">${proofHeading(words[0],x,lang)}${line('GDD',()=>true)}${line(words[1],n=>range.panel.includes(n))}<small>${words[3]}</small></section>`;
  }

  function runSummary(x, lang) {
    const pl = lang === 'pl', runs = x.attempts;
    const complete = runs.filter(r=>r.finished);
    const diff = complete[0].seconds - complete[1].seconds;
    const clock = time => Math.floor(time / 60) + ':' + pad(time % 60);
    return `<section class="run-summary">${proofHeading(pl ? 'Tester 3 · ten sam poziom' : 'Tester 3 · same level',x,lang)}
      <ol>${runs.map((r,i) => `<li class="${r.finished ? 'finished' : 'incomplete'}">
        <b>${pad(i + 1)}</b><span>${escape(r.kind[lang])}<small>${escape(r.note[lang])}</small></span><strong>${clock(r.seconds)}</strong>
        ${r.finished ? `<i aria-hidden="true"><em style="width:${100*r.seconds/complete[0].seconds}%"></em></i>` : ''}</li>`).join('')}</ol>
      <p><b>−${diff} s</b> ${pl ? 'między próbami 2 i 3. Mapa się nie zmieniła.' : 'between runs 2 and 3. The map did not change.'}</p>
    </section>`;
  }

  function cameraReport(record, lang) {
    // All values and accessible text come from the same rows as the original log table.
    const headings = record.head[lang];
    return `<section class="camera-report"><h4>${escape(record.caption[lang])}</h4>
      ${record.rows[lang].map(([name,...pair]) => {
        const numbers = pair.map(v => parseFloat(v.replace(',','.')));
        const ceiling = Math.max(...numbers);
        return `<div class="measure"><h5>${escape(name)}</h5>${pair.map((v,i)=>`<div><span>${escape(headings[i+1])}</span>
          <i aria-hidden="true"><em style="width:${ceiling ? numbers[i]/ceiling*100 : 0}%"></em></i>
          <strong>${escape(v)}</strong></div>`).join('')}</div>`;
      }).join('')}
      <small>${escape(record.note[lang])}</small></section>`;
  }

  // The separate balance experiments each start at 56%. The full roster table below
  // is a different experiment that includes all changes.
  function balanceTrials(record, lang) {
    return `<section class="balance-trials"><h4>${escape(record.caption[lang])}</h4>
      ${record.rows[lang].map(([name,value,action],i) => {
        const [from,to] = value.split('→').map(x=>parseFloat(x));
        const diff = to-from;
        return `<div class="balance-option">
          <div><b>${escape(name)}</b><small>${escape(action)}</small></div>
          <strong>${escape(value)}</strong><span>${String(diff).replace('-', '−')} ${lang === 'pl' ? 'p.p.' : 'pp'}</span>
        </div>`;
      }).join('')}<small>${escape(record.note[lang])}</small></section>`;
  }

  function renderStudy(lang, p, x, result, figs, copy) {
    const clip = x.media.find((m) => m.chapters);
    const refs = (x.refs || []).map((r) => sourceLink(r,lang)).join('');
    const logs = x.excerpts ? `<details class="trial-log"><summary>${lang === 'pl' ? 'Zobacz wpisy z logów Unity' : 'Read the Unity log entries'}</summary>
       ${x.excerpts.map(([source, line]) => `<p>${escape(source)}</p><samp>${escape(line)}</samp>`).join('')}</details>` : '';
    const notes = `<div class="study-notes">${result}${x.verification ? `<p class="test-note">${escape(x.verification[lang])}</p>` : ''}${refs ? `<nav class="study-refs" aria-label="${lang === 'pl' ? 'Źródła decyzji' : 'Decision sources'}">${refs}</nav>` : ''}</div>`;
    const row = items => items.length ? `<div class="change-shots">${items.join('')}</div>` : '';
    let proof = '', extra = '';
    if (x.attempts) {
      proof = runSummary(x,lang) + figs[0];
      extra = row(figs.slice(1));
    } else if (x.range) {
      proof = truckScale(x,lang) + renderChapters(lang,p,clip);
      extra = `<h4 class="work-title">${lang === 'pl' ? 'Jak zespół opisał biuro' : 'How the team specified the office'}</h4>
        <div class="office-sources">${figs[0]}<div>${figs[1]}${figs[3]}</div></div>` + row([figs[2]]);
    } else if (x.excerpts) {
      proof = cameraReport(x.record,lang) + logs;
      extra = renderFollowUp(x.followUp,lang);
    } else if (x.record) {
      proof = balanceTrials(x.record,lang);
      extra = `<p class="sample-note">${escape(x.sampleNote[lang])}</p>` + dataTable(x.table,lang);
    } else if (clip) {
      proof = renderChapters(lang,p,clip);
      extra = row(figs);
    }
    return `<div class="study-work">
      <div class="study-proof">${proof}</div>
      <div class="study-story">${copy}${notes}</div>
    </div>${extra}`;
  }

  /* 04 How I designed it: the strongest decisions first; problem -> my decision and why -> what came of it or how it was checked,
     marked as implemented, test or design. Each file appears once; a decision that leans on material shown elsewhere
     (the clip at the top, an example in How it works, another decision) links to it instead of showing it again. */
  function renderDecisions(lang, p) {
    const d = labels[lang];
    const ordered = readingOrder(p);
    const order = new Map(ordered.map((x, n) => [x.id, n]));
    const how = new Map((p.how ? p.how.examples : []).map((x, n) => [x.id, n]));
    const seeLink = (s) => (s.to === 'focus'
      ? `<button type="button" class="see-link" data-jump="project-proof">${escape(p.focus.title[lang])}</button>`
      : s.to === 'top'
      ? `<button type="button" class="see-link" data-jump="project-hero">${escape(p.focus.secondary[lang])}</button>`
      : s.to === 'proof' ? `<button type="button" class="see-link" data-jump="project-proof">${escape(d.proofLink)}</button>`
      : s.to.startsWith('extras:') ? (() => { const g = p.extras.find((x) => x.id === s.to.slice(7)); return `<button type="button" class="see-link" data-jump="extras-${escape(g.id)}">${escape(d.extrasTitle)}: ${escape(g.title[lang])}</button>`; })()
      : s.to.startsWith('how:') ? `<button type="button" class="see-link" data-jump="how-${escape(s.to.slice(4))}">${escape(d.howTitle)}, ${escape(d.example.toLowerCase())} ${how.get(s.to.slice(4)) + 1}: ${escape(p.how.examples[how.get(s.to.slice(4))].title[lang])}</button>`
      : `<a href="${url(lang, p.slug)}/${escape(s.to)}">${escape(d.openCase)} ${pad(order.get(s.to) + 1)}: ${escape(ordered[order.get(s.to)].title[lang])}</a>`) + (s.note ? ` <small>(${escape(s.note[lang])})</small>` : '');
    return `<section class="decisions-section" aria-labelledby="decisions-title"><div class="shell"><p class="eyebrow">04</p><h2 id="decisions-title">${escape(d.decisionsTitle)}</h2>
      <div class="decision-tools"><details class="glossary decision-list"><summary>${escape(d.index)} (${p.decisions.length})</summary><ol class="decision-index">${ordered.map((x, n) => `<li><a href="${url(lang, p.slug)}/${escape(x.id)}"><span>${pad(n + 1)}</span> ${escape(x.title[lang])}</a></li>`).join('')}</ol></details>
      <details class="glossary"><summary>${escape(d.glossaryTitle)}</summary><dl>${d.glossary.map(([k, v]) => `<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl></details></div>
      ${ordered.map((x, n) => {
        /* Before / Design / After labels only where there is something to compare. */
        const labelled = x.media.some((m) => m.label || m.role !== 'after');
        /* keyMedia: the first n originals (e.g. three route sketches next to their note) get their own larger row. */
        const figs = x.media.filter((m) => m.file !== p.focus.file && !m.chapters).map((m) => mediaFigure(m, lang, p, `change-shot is-${m.role}`, labelled ? m.role : null));
        const keyRow = x.keyMedia ? figs.slice(0, x.keyMedia).filter(Boolean).join('') : '';
        /* With a table, its original goes first and the same data as text follows. */
        const lead = x.table && !x.keyMedia ? figs.slice(0, 1).filter(Boolean).join('') : '';
        const shots = figs.slice(x.keyMedia || (x.table ? 1 : 0)).filter(Boolean).join('');
        const badge = `<span class="decision-no">${pad(n + 1)}</span><b class="state state-${escape(x.state)}">${escape(d.states[x.state])}</b>`;
        const note = x.stateNote ? `<span class="state-note">${escape(x.stateNote[lang])}</span>` : '';
        const link = `<a class="decision-link" href="${url(lang, p.slug)}/${escape(x.id)}" aria-label="${escape(d.linkTo + ' ' + x.title[lang])}">#</a>`;
        const sub = x.steps || {};
        const row = (label, text) => `<div><dt>${escape(label)}</dt><dd>${escape(text[lang])}</dd></div>`;
        const copy = `<dl class="decision-steps">
          ${row(sub.problem ? sub.problem[lang] : d.problem, x.problem)}
          ${row(sub.change ? sub.change[lang] : x.state === 'test' ? d.changeTest : x.state === 'design' ? d.changePlan : d.change, x.change)}
          ${x.delivery ? row(sub.delivery[lang], x.delivery) : ''}
          ${x.alternative ? row(lang === 'pl' ? 'Rozważane warianty' : 'Alternatives considered', x.alternative) : ''}
        </dl>`;
        const result = `<div class="decision-shows"><h4>${escape(sub.result ? sub.result[lang] : x.state === 'test' ? d.resultTest : d.result)}</h4><p>${escape(x.result[lang])}</p></div>`;
        const related = x.see.length ? `<div class="see-also"><b>${escape(d.seeAlso)}</b> <ul>${x.see.map((ref) => `<li>${seeLink(ref)}</li>`).join('')}</ul></div>` : '';
        if (x.id === p.process.id) return `<article class="change decision-item study" id="decision-${escape(x.id)}" tabindex="-1">
          <header>${badge}<a class="study-project" href="${url(lang,p.slug)}">↑ ${escape(p.label)}</a>${note}
            <h3>${escape(x.title[lang])} ${link}</h3>
          </header>
          ${caseContext(p,lang)}
          ${renderStudy(lang,p,x,result,figs,copy)}${related}
        </article>`;
        const featured = x.id === p.focus.id;
        const body = `${copy}
          ${featured ? result : ''}${ruleGuide(lang,x.rule)}
          ${keyRow ? `<div class="change-shots is-key-row">${keyRow}</div>` : ''}${lead ? `<div class="change-shots">${lead}</div>` : ''}${x.table ? dataTable(x.table, lang) : ''}${shots ? `<div class="change-shots">${shots}</div>` : ''}
          ${!featured ? result : ''}
          ${x.gap ? `<p class="gap-note"><b>${escape(d.gap)}</b> ${escape(x.gap[lang])}</p>` : ''}
          ${related}`;
        if (featured) return `<article class="change decision-item featured-case" id="decision-${escape(x.id)}">
          <header>${badge}${note}<h3>${escape(x.title[lang])} ${link}</h3></header>${body}
        </article>`;
        return `<details class="change decision-item other-case" id="decision-${escape(x.id)}">
          <summary>${badge}<span class="summary-title">${escape(x.title[lang])}</span></summary>
          <div class="case-content"><div class="case-meta">${note}${link}</div>${body}</div>
        </details>`;
      }).join('')}
    </div></section>`;
  }
  /* The atlas is an optional extra: a ball whose show is already at a decision links there instead of repeating the clip. */
  function renderAtlas(lang, p) {
    if (!p.atlas) return '';
    const d = labels[lang];
    const ordered = readingOrder(p);
    const order = new Map(ordered.map((x, n) => [x.id, n]));
    return `<article class="showcase-block atlas-block" aria-labelledby="atlas-title"><p class="eyebrow">${escape(d.atlasExtra)}</p><h3 id="atlas-title">${escape(d.atlas)}</h3><p class="section-lead">${escape(p.atlas.lead[lang])}</p>
      <div class="atlas-tabs" role="group" aria-label="${escape(d.atlas)}">${p.atlas.groups.map((g, n) => `<button type="button" class="atlas-tab${n ? '' : ' is-current'}" aria-pressed="${!n}" data-group="${escape(g.id)}" style="--group:${escape(g.color)}">${escape(g.title[lang])}</button>`).join('')}</div>
      ${p.atlas.groups.map((g, n) => `<div class="atlas-group" data-group="${escape(g.id)}" style="--group:${escape(g.color)}"${n ? ' hidden' : ''}><p class="atlas-plan"><strong>${escape(g.title[lang])}.</strong> ${escape(g.plan[lang])}</p>
        <div class="atlas-grid">${g.balls.map((b) => `<article class="atlas-ball">${b.media ? video(b.media, lang, b.name[lang]) : ''}<div><h4>${b.icon && imageUrl(b.icon) ? `<img src="${escape(imageUrl(b.icon))}" alt="" width="34" height="34" loading="lazy">` : ''}${escape(b.name[lang])}</h4><span class="atlas-when">${escape(b.when[lang])}</span><p>${escape(b.text[lang])}</p>${b.seeDecision ? `<a class="atlas-see" href="${url(lang, p.slug)}/${escape(b.seeDecision)}">${escape(d.atlasSeen(pad(order.get(b.seeDecision) + 1)))}</a>` : ''}</div></article>`).join('')}</div></div>`).join('')}
    </article>`;
  }
  /* 05 Additional material: only what the page has not shown yet. Closed by default; the sources line stays visible. */
  function renderExtras(lang, p) {
    const d = labels[lang];
    const groups = [];
    const blocks = p.extras.map((g) => {
      const head = `<h3>${escape(g.title[lang])}</h3><p class="section-lead">${escape(g.lead[lang])}</p>`;
      /* Document groups ('docs', and the R15 group of text fragments moved out of the decisions) show cards with a title. */
      if (g.id === 'docs' || g.kind === 'docs') {
        const cards = g.media.map((m) => { const im = imageInfo(p, m.file); return im ? evidenceCard(m.caption ? { ...im, caption: m.caption, title: m.title || im.title } : im, lang, p) : mediaFigure(m, lang, p, 'showcase-item'); }).filter(Boolean);
        if (cards.length) groups.push(g);
        return cards.length ? `<article class="showcase-block" id="extras-${escape(g.id)}">${head}<div class="evidence-grid">${cards.join('')}</div></article>` : '';
      }
      const figures = g.media.map((m) => mediaFigure(m, lang, p, 'showcase-item')).filter(Boolean);
      if (figures.length) groups.push(g);
      return figures.length ? `<article class="showcase-block" id="extras-${escape(g.id)}">${head}<div class="showcase-row${g.media.every((m) => m.h > m.w) ? ' is-tall-row' : ''}">${figures.join('')}</div></article>` : '';
    }).join('') + renderAtlas(lang, p) + renderAuthorOnly(lang, p);
    /* Closed until the visitor asks for it; stays open after a language switch on the same project. */
    const open = extrasOpenFor === p.slug;
    const sections = groups.map(g => ['extras-' + g.id, g.title[lang]]);
    if (p.atlas) sections.push(['atlas-title', d.atlas]);
    const links = sections.map(([target, title]) =>
      `<button type="button" data-jump="${escape(target)}">${escape(title)} <span aria-hidden="true">↓</span></button>`
    ).join('');
    return `<section class="showcase-section extras-section" aria-labelledby="extras-title"><div class="shell"><p class="eyebrow">05</p><h2 id="extras-title">${escape(d.extrasTitle)}</h2>${links ? `<nav class="extras-index" aria-label="${escape(d.extrasTitle)}">${links}</nav>` : `<p class="section-lead">${escape(d.extrasEmpty)}</p>`}
      <p class="sources-line"><b>${escape(d.sources)}:</b> ${escape(p.sourceSummary[lang])}</p>
      ${blocks ? `<button type="button" class="extras-toggle" aria-expanded="${open}" aria-controls="extras-body">${escape(open ? d.extrasClose : d.extrasOpen)}</button><div id="extras-body" class="extras-body"${open ? '' : ' hidden'}>${blocks}<p class="note">${escape(d.caveat)}</p></div>` : `<p class="note">${escape(d.caveat)}</p>`}
    </div></section>`;
  }
  /* Author preview only (local dev, ?podglad=autor): originals that need separate consent. They live in the git-ignored
     portfolio-private/review.json, not in the public data, so the public page has no trace of them. */
  function renderAuthorOnly(lang, p) {
    const own = author && author.extra && author.extra[p.slug];
    if (!own || !own.length) return '';
    const d = labels[lang];
    const cards = own.map((im) => evidenceCard(im, lang, p)).filter(Boolean);
    return cards.length ? `<article class="showcase-block author-only"><h3>${escape(d.authorOnlyTitle)}</h3><p class="section-lead">${escape(d.authorOnlyLead)}</p><div class="evidence-grid">${cards.join('')}</div></article>` : '';
  }
  /* A poster attribute is never lazy by itself: posters are set about two phone screens before their clip scrolls into view,
     and the attribute is only set once the picture has arrived, so until then the clip shows a light placeholder, not a black box.
     A little after the page has settled the remaining posters load one by one in page order (also those of hidden atlas groups),
     so a fast skim on a slow link meets pictures; not when the visitor has asked to save data. */
  let posterWatcher = null; let posterRun = 0;
  function setPoster(v, now = false, then = null) {
    const src = v.dataset.poster;
    if (!src || (v.dataset.posterLoading && !now)) { if (then) then(); return; }
    const apply = () => { if (v.dataset.poster === src) { v.poster = src; delete v.dataset.poster; delete v.dataset.posterLoading; } if (then) then(); };
    if (now) { apply(); return; }
    v.dataset.posterLoading = '1';
    const im = new Image(); im.onload = apply; im.onerror = apply; im.src = src;
  }
  function watchPosters() {
    if (posterWatcher) posterWatcher.disconnect();
    const run = ++posterRun;
    const list = root.querySelectorAll('video[data-poster]');
    if (!('IntersectionObserver' in window)) { list.forEach((v) => setPoster(v)); return; }
    posterWatcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => { if (isIntersecting) { setPoster(target); posterWatcher.unobserve(target); } }), { rootMargin: '1600px 0px' });
    list.forEach((v) => posterWatcher.observe(v));
    const c = navigator.connection;
    if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return;
    const next = () => {
      if (run !== posterRun) return;  // the page changed
      const v = [...root.querySelectorAll('video[data-poster]:not([data-poster-loading])')].find((film) => film.getClientRects().length);
      if (v) setPoster(v, false, next);
    };
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    const settled = document.readyState === 'complete' ? Promise.resolve() : new Promise((ok) => addEventListener('load', ok, { once: true }));
    settled.then(() => setTimeout(() => idle(next, { timeout: 3000 }), 1500));
  }
  /* Clips play while at least 55% is on screen, starting after half a second there. A clip that leaves the screen
     completely before it has fully loaded stops downloading: its source is parked in data-later, with the time reached,
     and comes back when the clip returns or Play is pressed (otherwise every clip the reader scrolls past downloads in full).
     A clip the visitor paused is left alone. */
  let clipWatcher = null;
  const clipTimers = new Set();
  function stopClips() {
    clipTimers.forEach(clearTimeout); clipTimers.clear();
    if (clipWatcher) { clipWatcher.disconnect(); clipWatcher = null; }
  }
  function unpark(v) {
    const s = v.querySelector('source');
    if (!s || s.getAttribute('src') || !s.dataset.later) return false;
    const t = parseFloat(v.dataset.at || '0');
    s.setAttribute('src', s.dataset.later); delete s.dataset.later; delete v.dataset.at;
    if (t > 0) v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true });
    if (v.dataset.bar) { v.controls = true; v.removeAttribute('tabindex'); delete v.dataset.bar; }
    v.dataset.auto = '1'; v.load();
    return true;
  }
  function park(v) {
    const s = v.querySelector('source');
    const end = v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0;
    if (v.dataset.userPaused || !s || !s.getAttribute('src') || v.networkState !== HTMLMediaElement.NETWORK_LOADING || end >= v.duration - 0.25) return;
    v.dataset.at = String(v.currentTime || 0);
    /* Without a source the browser greys out its Play button and sends no event for it, so the player bar is hidden while
       the clip is parked; a click, Enter or Space on the clip brings it back (it stays in the Tab order). */
    if (v.controls) { v.controls = false; v.tabIndex = 0; v.dataset.bar = '1'; }
    s.dataset.later = s.getAttribute('src'); s.removeAttribute('src'); v.dataset.auto = '1'; v.load();
  }
  function wireClip(el) {
    if (el.dataset.wired) return;  // watchClips runs again on every atlas tab: listeners are added once
    el.dataset.wired = '1';
    el.addEventListener('pause', () => { if (!el.dataset.auto) { el.dataset.userPaused = '1'; clearTimeout(el.waitTimer); } delete el.dataset.auto; });
    el.addEventListener('play', () => {
      delete el.dataset.auto; delete el.dataset.userPaused;
      if (unpark(el)) el.play().catch(() => {});  // Play pressed on a parked clip
    });
    const wake = (ev) => { if (unpark(el)) { ev.preventDefault(); el.play().catch(() => {}); } };
    el.addEventListener('click', wake);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') wake(ev); });
  }
  function watchClips() {
    stopClips();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    clipWatcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting, intersectionRatio }) => {
      clearTimeout(target.waitTimer); clipTimers.delete(target.waitTimer);
      if (isIntersecting && intersectionRatio >= 0.55) {
        if (target.dataset.userPaused) return;
        const timer = setTimeout(() => {
          clipTimers.delete(timer);
          if (!target.isConnected || target.dataset.userPaused || target.closest('[hidden]')) return;  // the page changed or the visitor paused meanwhile
          unpark(target);
          /* Only a paused clip is started: play() on a playing clip sends no 'play' event, and the flag would stay
             and make the visitor's next pause look automatic. */
          if (target.paused) { target.dataset.auto = '1'; target.play().catch(() => {}); }
        }, 500);
        target.waitTimer = timer; clipTimers.add(timer);
        return;
      }
      if (!target.paused) { target.dataset.auto = '1'; target.pause(); }
      if (!isIntersecting) park(target);
    }), { threshold: [0, 0.55] });
    root.querySelectorAll('video[data-clip]').forEach((el) => { wireClip(el); clipWatcher.observe(el); });
  }

  /* The lightbox walks through every visible image of the page in reading order. */
  const zoomables = () => [...root.querySelectorAll('[data-src]')].filter((b) => b.offsetParent !== null);
  function setDocScale(scale) {
    imgLarge.style.setProperty('--doc-scale', scale);
    docZoom.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(Number(b.dataset.scale) === scale)));
    docZoom.querySelector('span').hidden = scale === 1;
    dialog.scrollTo(0,0);
  }
  function showImage(btn) {
    lastZoomButton = btn;
    dialog.scrollTo(0, 0);  // on phones the dialog scrolls: every image starts at its top left
    imgLarge.src = btn.dataset.src; imgLarge.alt = btn.dataset.alt;
    imgLarge.classList.toggle('is-diagram', btn.dataset.wide === '1');
    /* R15: a cut-out of an original document opens larger on a phone, so its text can be read. */
    imgLarge.classList.toggle('is-source', btn.dataset.wide === '1' && (btn.dataset.kind === 'source' || btn.classList.contains('kind-source')));
    imgLarge.classList.toggle('is-portrait', btn.dataset.tall === '1');
    docZoom.hidden = btn.dataset.wide !== '1';
    if (!docZoom.hidden) {
      // Fit the relevant columns of the original report on the first opening.
      const doc = root.querySelector('.source-preview');
      const target = doc?.dataset.preview === btn.dataset.src ? Number(doc.dataset.readWidth) :
        (imgLarge.classList.contains('is-source') ? 1400 : 900);
      const fitWidth = Math.max(1, innerWidth * .94 - 26);
      setDocScale(Math.min(4,Math.max(1,Math.round(target/fitWidth))));
    }
    titleLarge.textContent = btn.dataset.title; capLarge.textContent = btn.dataset.caption;
    const list = zoomables();
    document.getElementById('lightbox-count').textContent = `${list.indexOf(btn) + 1} / ${list.length}`;
  }
  function stepImage(delta) {
    const list = zoomables();
    if (!lastZoomButton || !list.length) return;
    showImage(list[(list.indexOf(lastZoomButton) + delta + list.length) % list.length]);
  }

  const expanded = new Map();
  function renderProject(lang, p) {
    const d = labels[lang];
    const index = data.projects.indexOf(p);
    const next = data.projects[(index + 1) % data.projects.length];
    /* The way back leads to the card this page was opened from. */
    const back = (cls) => `<a class="${cls}" href="${url(lang)}" data-back><span aria-hidden="true">←</span> ${escape(d.back)}</a>`;
    root.innerHTML = `<div class="project-detail" style="--project-accent:${escape(p.accent)}">
      ${renderOpening(lang, p, next, back)}
      ${renderHow(lang, p)}
      ${renderDecisions(lang, p)}
      ${renderExtras(lang, p)}
      <div class="shell next-project">${back('back-link')}<a href="${url(lang, next.slug)}"><span><small>${escape(d.next)}</small>${escape(next.label)}</span><span aria-hidden="true">↗</span></a></div>
    </div>`;
    // Selecting the current hash again does not fire hashchange. Reopen its target explicitly.
    root.querySelectorAll('a[href^="#/"]').forEach((link) => link.addEventListener('click', (ev) => {
      if (ev.ctrlKey || ev.shiftKey || ev.metaKey || ev.altKey || link.hash !== location.hash) return;
      const item = p.decisions.find((x) => x.id === route().caseId);
      if (!item) return;
      ev.preventDefault();
      const el = document.getElementById(`decision-${item.id}`);
      if (el.matches('details')) el.open = true;
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
      const focus = el.querySelector(':scope > summary') || el;
      if (focus === el) focus.tabIndex = -1;
      focus.focus({ preventScroll: true });
    }));
    wireLevel(p.focus,lang);
    const revealScene = wireScenes(p);
    wireGuide(lang,p.decisions[0].rule);
    const toggle = root.querySelector('.board-toggle');
    if (toggle) {
      const outline = (visible) => {
        toggle.setAttribute('aria-pressed', String(visible));
        toggle.closest('.proof').classList.toggle('unmarked', !visible);
      };
      outline(keepAnchor?.outline ?? true);
      toggle.addEventListener('click', () => outline(toggle.getAttribute('aria-pressed') !== 'true'));
    }
    wireChapters(lang, p.focus);
    const study = p.decisions.find((x) => x.id === p.process.id);
    const clip = study.media.find((m) => m.chapters);
    if (clip) wireChapters(lang, clip.chapters, 'case');
    const open = expanded.get(p.slug) || new Set();
    expanded.set(p.slug, open);
    root.querySelectorAll('details[id]').forEach((el) => {
      el.open = open.has(el.id);
      el.addEventListener('toggle', () => { if (el.isConnected) el.open ? open.add(el.id) : open.delete(el.id); });
    });
    root.querySelectorAll('[data-back]').forEach((a) => a.addEventListener('click', () => { returnCard = p.slug; }));
    root.querySelectorAll('.atlas-tab').forEach((btn) => btn.addEventListener('click', () => {
      root.querySelectorAll('.atlas-tab').forEach((t) => { const on = t === btn; t.classList.toggle('is-current', on); t.setAttribute('aria-pressed', String(on)); });
      root.querySelectorAll('.atlas-group').forEach((g) => { g.hidden = g.dataset.group !== btn.dataset.group; });
      watchClips(); watchPosters();
    }));
    const extrasToggle = root.querySelector('.extras-toggle');
    const setExtras = (open) => {
      const body = document.getElementById('extras-body');
      if (!extrasToggle || !body || body.hidden === !open) return;
      body.hidden = !open; extrasOpenFor = open ? p.slug : null;
      extrasToggle.setAttribute('aria-expanded', String(open)); extrasToggle.textContent = open ? d.extrasClose : d.extrasOpen;
      if (open) { watchClips(); watchPosters(); }
    };
    if (extrasToggle) extrasToggle.addEventListener('click', () => setExtras(extrasToggle.getAttribute('aria-expanded') !== 'true'));
    root.querySelectorAll('[data-jump]').forEach((btn) => btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.jump);
      if (!target) return;
      revealScene(target);
      if (target.id === 'extras-title' || target.closest('#extras-body')) setExtras(true);
      target.setAttribute('tabindex', '-1');
      target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: ['project-hero', 'project-proof'].includes(target.id) ? 'center' : 'start' });
      target.focus({ preventScroll: true });
    }));
    root.querySelectorAll('[data-src], [data-preview]').forEach((btn) => btn.addEventListener('click', () => {
      const item = btn.dataset.preview ? zoomables().find(b => b.dataset.src === btn.dataset.preview) : btn;
      if (!item) return;
      zoomTrigger = btn;
      showImage(item);
      dialog.showModal();
      dialog.scrollTo(0, 0);  // a closed dialog cannot scroll; the browser would restore the last image's offset
      document.getElementById('lightbox-close').focus();
    }));
    watchClips();
    watchPosters();
  }

  /* After an in-page route change, move focus to the new content (keyboard and screen-reader users);
     on the first load keep the natural order so Tab starts at the skip link. */
  /* Each history entry remembers its own scroll position, so Back and Forward return to where the visitor was;
     a newly opened page starts at its top at once (no smooth scroll through the whole page and its clips). */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  let entryKey = null; let entryCount = 0; let lastY = 0;
  let keepAnchor = null;  // set by the language switch: the block to keep in view
  let extrasOpenFor = null;  // slug of the project whose additional material the visitor opened
  let returnCard = null;  // set by "All projects" on a project page: the home page opens at that project's card
  const ANCHOR_BLOCKS = 'h2, h3, h4, p, li, figure, article, dt, dd, summary';
  let shown = null;       // the route on screen
  let shownHash = null;   // its address
  /* Kept for the browser tab's session, so a reload or a return from the main site also lands where the visitor was. */
  const scrollMemory = (() => { try { return JSON.parse(sessionStorage.getItem('portfolio-scroll')) || {}; } catch { return {}; } })();
  function rememberScroll() {
    if (!entryKey) return;
    scrollMemory[entryKey] = lastY;
    try { sessionStorage.setItem('portfolio-scroll', JSON.stringify(scrollMemory)); } catch { /* storage may be blocked */ }
  }
  function render(moveFocus = true) {
    const { lang, slug, caseId } = route();
    const p = slug ? projectBySlug(slug) : null;
    if (slug && !p) { location.replace(url(lang)); return; }
    if (!history.state || !history.state.k) history.replaceState({ ...(history.state || {}), k: `${Date.now()}-${++entryCount}` }, '');
    const key = entryKey = history.state.k;
    const savedY = scrollMemory[key];
    shown = { lang, slug: p ? p.slug : null }; shownHash = location.hash;
    /* Nothing from the page being left may start playing or loading after it is gone. */
    stopClips();
    stopReels.splice(0).forEach((stop) => stop());
    if (posterWatcher) { posterWatcher.disconnect(); posterWatcher = null; }
    posterRun++;
    setChrome(lang, p);
    if (p) renderProject(lang, p); else renderHome(lang);
    const decision = p && caseId ? p.decisions.find((x) => x.id === caseId) || p.decisions.find((x) => x.aliases.includes(caseId)) : null;
    const target = decision ? document.getElementById(`decision-${decision.id}`) : null;
    if (target?.matches('details')) target.open = true;
    const jump = (top) => window.scrollTo({ top, behavior: 'instant' });
    const done = () => { if (moveFocus) root.focus({ preventScroll: true }); };
    if (savedY != null) {
      jump(savedY);
      /* If the page is still too short to reach the old place, try again while it grows, until the visitor scrolls. */
      let at = scrollY; let tries = 0;
      const again = () => {
        if (entryKey !== key || scrollY !== at || Math.abs(scrollY - savedY) <= 2 || ++tries > 8) return;
        jump(savedY); at = scrollY; setTimeout(again, 150);
      };
      setTimeout(again, 100);
      done(); return;
    }
    /* After a language switch the same block stays where it was on screen, and keyboard focus moves there too
       (to the card link when the block is inside one). Near the top of a page the scroll position itself is kept. */
    const anchor = keepAnchor; keepAnchor = null;
    if (anchor) {
      const all = anchor.count ? [...root.querySelectorAll(ANCHOR_BLOCKS)] : [];
      const same = all.length === anchor.count && all[anchor.at];
      let kept = same && same.tagName === anchor.tag && same.id === anchor.id ? same : (anchor.id && document.getElementById(anchor.id));
      if (kept && !kept.getClientRects().length) kept = null;
      if (kept) {
        jump(kept.getBoundingClientRect().top + scrollY - anchor.top);
        if (moveFocus) {
          const target = kept.matches('details') ? kept.querySelector('summary') : kept.closest('a[href], button') || kept;
          if (target === kept && !kept.matches('a[href], button, input, summary, video[controls], [tabindex]')) kept.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
        }
        return;
      }
      jump(anchor.y || 0); done(); return;
    }
    jump(0);
    const cardSlug = returnCard; returnCard = null;
    const card = !p && cardSlug ? root.querySelector(`.project-card[data-slug="${cardSlug}"]`) : null;
    if (card) { requestAnimationFrame(() => { card.scrollIntoView({ behavior: 'instant', block: 'center' }); card.focus({ preventScroll: true }); }); return; }
    if (target) {
      const focus = target.querySelector(':scope > summary') || target;
      if (focus === target) target.setAttribute('tabindex', '-1');
      requestAnimationFrame(() => { target.scrollIntoView({ behavior: 'instant', block: 'start' }); focus.focus({ preventScroll: true }); });
      return;
    }
    /* An in-page address opened directly (/portfolio/#projects, #contact) shows the home page at that section. */
    const section = !p && /^#[a-z]/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
    if (section) requestAnimationFrame(() => section.scrollIntoView({ behavior: 'instant', block: 'start' }));
    done();
  }

  async function json(path) {
    /* The offline copy ships its data in data.js, because pages opened from disk cannot fetch files. */
    if (window.PORTFOLIO_INLINE && window.PORTFOLIO_INLINE[path]) return window.PORTFOLIO_INLINE[path];
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok || !(response.headers.get('content-type') || '').includes('json')) throw new Error(`${path}: ${response.status}`);
    return response.json();
  }

  async function start() {
    /* "Skip to content" moves focus into the page; as a plain #main link it would change the route to the Polish home page. */
    document.getElementById('skip-link').addEventListener('click', (ev) => { ev.preventDefault(); root.focus(); });
    /* Clip controls get a focus ring only while the keyboard is in use (a mouse click on them would show it too). */
    addEventListener('keydown', (ev) => { if (ev.key === 'Tab') document.documentElement.classList.add('kbd'); }, true);
    addEventListener('pointerdown', () => document.documentElement.classList.remove('kbd'), true);
    /* Printing from the browser: clips print as their still frames, without the player bar. */
    /* Hiding a focused player bar drops the keyboard focus, so it is put back afterwards. */
    let printFocus = null;
    addEventListener('beforeprint', () => {
      printFocus = document.activeElement;
      root.querySelectorAll('video').forEach((v) => { setPoster(v, true); v.dataset.ctl = v.controls ? '1' : ''; v.controls = false; });
    });
    addEventListener('afterprint', () => {
      root.querySelectorAll('video').forEach((v) => { if ('ctl' in v.dataset) { v.controls = v.dataset.ctl === '1'; delete v.dataset.ctl; } });
      if (printFocus && printFocus !== document.body && printFocus.isConnected && document.activeElement !== printFocus) printFocus.focus({ preventScroll: true });
      printFocus = null;
    });
    docZoom.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setDocScale(Number(b.dataset.scale))));
    document.getElementById('lightbox-close').addEventListener('click', () => dialog.close());
    document.getElementById('lightbox-prev').addEventListener('click', () => stepImage(-1));
    document.getElementById('lightbox-next').addEventListener('click', () => stepImage(1));
    dialog.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowLeft') stepImage(-1); if (ev.key === 'ArrowRight') stepImage(1); });
    dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { imgLarge.removeAttribute('src'); if (zoomTrigger?.isConnected) zoomTrigger.focus({preventScroll:true}); zoomTrigger = lastZoomButton = null; });
    wireThemes();
    wireProjectSwitch();
    langButtons.forEach((button) => button.addEventListener('click', () => {
      const { lang, slug, caseId } = route();
      if (button.dataset.lang === lang) return;
      /* Remember the first block that starts on screen under the bar (both languages build the same blocks in the same
         order), so the other language opens with that block at the same place and keyboard focus on it. */
      const bar = document.querySelector('.topbar').getBoundingClientRect().bottom;
      const all = [...root.querySelectorAll(ANCHOR_BLOCKS)];
      // A linked decision is a stable anchor. A closed disclosure above it can
      // still report child rectangles while its layout is being measured.
      const pinned = [...root.querySelectorAll('.decision-item')].find((item) => {
        const offset = item.getBoundingClientRect().top - bar;
        return offset >= -4 && offset <= 28;
      });
      const visible = (el) => !el.closest('details:not([open]) > :not(summary)') && el.getClientRects().length;
      const here = pinned || (scrollY > 0 ? all.find((el) => {
        if (!visible(el)) return false;
        const top = el.getBoundingClientRect().top;
        return top >= bar - 1 && top < innerHeight;
      }) : null);
      keepAnchor = here ? { at: all.indexOf(here), count: all.length, tag: here.tagName, id: here.id, top: Math.round(here.getBoundingClientRect().top), y: scrollY } : { y: scrollY };
      keepAnchor.rule = Number(root.querySelector('[data-rule][aria-pressed=true]')?.dataset.rule || 0);
      keepAnchor.outline = root.querySelector('.board-toggle')?.getAttribute('aria-pressed') !== 'false';
      const input = root.querySelector('.drive input');
      if (input && !root.querySelector('#project-proof[data-cue]') && !root.querySelector('#project-film').controls && !root.querySelector('#project-proof [data-frame][aria-pressed=true]')) keepAnchor.sample = input.value;
      keepAnchor.gateMode = root.querySelector('.gate-toggle')?.getAttribute('aria-expanded') === 'true';
      keepAnchor.levers = [...root.querySelectorAll('[data-lever]')].map(b => b.getAttribute('aria-pressed') === 'true');
      keepAnchor.frames = {};
      keepAnchor.reels = {};
      keepAnchor.lenses = {};
      for (const id of ['project', 'case']) {
        const frame = root.querySelector('#' + id + '-proof [data-frame][aria-pressed=true]');
        const film = root.querySelector('#' + id + '-film');
        if (film) keepAnchor.reels[id] = {
          open: film.closest('.reel').querySelector('.reel-notes').open,
          cue: film.closest('.reel').dataset.cue,
          time: !frame && film.controls ? film.currentTime : null
        };
        if (frame) {
          keepAnchor.frames[id] = Number(frame.dataset.frame);
          const lens = root.querySelector('#' + id + '-proof [data-lens][aria-pressed=true]');
          if (lens) keepAnchor.lenses[id] = Number(lens.dataset.lens);
        }
      }
      const objective = root.querySelector('.level [data-stop][aria-pressed=true]');
      if (objective) keepAnchor.stop = Number(objective.dataset.stop);
      location.hash = url(button.dataset.lang, slug) + (slug && caseId ? `/${caseId}` : '');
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
    addEventListener('scroll', () => { lastY = scrollY; }, { passive: true });
    addEventListener('pagehide', rememberScroll);  // reload, or leaving for the main site
    /* Back or Forward between two entries with the same address (see the in-page address below) sends no hashchange:
       only the scroll position of that entry changes. */
    addEventListener('popstate', () => {
      const k = history.state && history.state.k;
      if (!k || k === entryKey || location.hash !== shownHash) return;
      rememberScroll();
      entryKey = k;
      window.scrollTo({ top: scrollMemory[k] ?? 0, behavior: 'instant' });
    });
    addEventListener('hashchange', () => {
      /* An in-page address (#projects) typed on the home page only scrolls; elsewhere it opens the home page.
         Back or Forward to an entry the page already knows always renders it (e.g. an arrival at #contact). */
      const section = /^#[a-z]/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
      if (section && shown && !shown.slug && !(history.state && history.state.k)) {
        /* The address goes back to the language route (#/en/), so the language buttons and Back keep working. */
        rememberScroll();
        entryKey = `${Date.now()}-${++entryCount}`;
        history.replaceState({ k: entryKey }, '', url(shown.lang));
        shownHash = location.hash;
        section.scrollIntoView({ block: 'start' });
        return;
      }
      rememberScroll();
      /* Back or Forward with an image open: close it, it belongs to the page being left. */
      if (dialog.open) dialog.close();
      render(true);
    });
    render(false);
  }
  start();
})();
