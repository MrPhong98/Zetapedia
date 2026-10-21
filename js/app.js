(function () {
    'use strict';
    var T = window.Tera, CATS = T.CATS, OFF = T.OFFLINE;
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var app = $('#app'), lang = 'en', curCat = 'all', stopGraph = null, onScroll = function () {};

    /* ---------- Helpers ---------- */
    function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
    function attr(s) { return esc(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
    function wikiUrl(t) { return 'https://' + lang + '.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_')); }

    /* ---------- Wikipedia API (10s timeout) ---------- */
    function api(p) {
        var u = new URL('https://' + lang + '.wikipedia.org/w/api.php');
        p.format = 'json'; p.formatversion = '2'; p.origin = '*';
        Object.keys(p).forEach(function (k) { u.searchParams.set(k, p[k]); });
        var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 10000);
        return fetch(u, {signal: c.signal})
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (d) { if (d.error) throw new Error(d.error.info); return d; })
            .finally(function () { clearTimeout(t); });
    }

    /* ---------- Built-in data (used when the API fails) ---------- */
    function off(e) { return {cat: e[0], title: e[1], extract: e[2]}; }
    function offList(cat, q) {
        var nq = q ? norm(q) : '';
        return OFF.map(off).filter(function (x) {
            return (!cat || cat === 'all' || x.cat === cat) && (!nq || norm(x.title + ' ' + x.extract).indexOf(nq) > -1);
        });
    }

    /* ---------- Light / dark theme ---------- */
    $('#themeBtn').addEventListener('click', function () {
        var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = t;
        try { localStorage.setItem('tp-theme', t); } catch (e) {}
    });

    /* ---------- Total article count ---------- */
    var statsP = null;
    function stats() {
        if (!statsP) statsP = api({action: 'query', meta: 'siteinfo', siprop: 'statistics'}).then(function (d) {
            var n = d.query.statistics.articles;
            try { localStorage.setItem('tp-count', n); } catch (e) {}
            return {n: n};
        }).catch(function () {
            statsP = null;
            var n = 0; try { n = +localStorage.getItem('tp-count') || 0; } catch (e) {}
            return n ? {n: n} : {n: OFF.length, builtin: true};
        });
        return statsP;
    }
    function fmt(n) { return n.toLocaleString('en-US'); }
    function countUp(el, n) {
        var t0 = null, dur = 1400;
        if (n < 100 || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(n); return; }
        function step(t) {
            if (!document.body.contains(el)) return;
            t0 = t0 || t;
            var p = Math.min((t - t0) / dur, 1);
            el.textContent = fmt(Math.round(n * (1 - Math.pow(1 - p, 3))));
            if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }
    function showCounts() {
        stats().then(function (s) {
            var label = s.builtin ? 'built-in articles' : 'articles', h = $('#heroNum');
            if (h) { countUp(h, s.n); $('#heroLabel').textContent = label; }
            $('#footNum').textContent = fmt(s.n); $('#footLabel').textContent = label;
        });
    }

    /* ---------- Navigation ---------- */
    function goSearch(q) { q = q.trim(); if (q) location.hash = '#/search/' + encodeURIComponent(q); }
    function openArticle(t) { location.hash = '#/wiki/' + encodeURIComponent(t); }
    function randomArticle() {
        api({action: 'query', list: 'random', rnnamespace: 0, rnlimit: 1})
            .then(function (d) { openArticle(d.query.random[0].title); })
            .catch(function () { var l = offList(); openArticle(l[Math.floor(Math.random() * l.length)].title); });
    }

    /* ---------- Article suggestions while typing ---------- */
    function suggest(input, box) {
        var items = [], sel = -1, timer, tok = 0;

        function hl(t, q) {
            var i = q ? norm(t).indexOf(norm(q)) : -1;
            if (i < 0) return esc(t);
            return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
        }
        function close() { box.classList.remove('on'); sel = -1; }
        function show(list, q, head) {
            items = list; sel = -1;
            box.innerHTML = (head ? '<div class="sg-h">' + esc(head) + '</div>' : '') + list.map(function (s, i) {
                return '<button type="button" role="option" data-i="' + i + '"><span class="th" data-l="' + attr(s.title.charAt(0)) + '">' + (s.img ? '<img src="' + attr(s.img) + '" alt="" loading="lazy">' : esc(s.title.charAt(0))) +
                    '</span><span class="tx"><b>' + hl(s.title, q) + '</b><small>' + esc(s.desc || '') + '</small></span></button>';
            }).join('');
            box.classList.toggle('on', list.length > 0);
        }
        function local(q) {
            return offList(null, q).slice(0, 7).map(function (x) { return {title: x.title, desc: x.extract}; });
        }
        function fetchSug(q) {
            var base = {action: 'query', prop: 'pageimages|description', piprop: 'thumbnail', pithumbsize: 120, pilimit: 7, pilicense: 'any'};
            function map(d) {
                var p = (d.query && d.query.pages) || [];
                p.sort(function (a, b) { return a.index - b.index; });
                return p.map(function (x) { return {title: x.title, desc: x.description, img: x.thumbnail && x.thumbnail.source}; });
            }
            return api(Object.assign({generator: 'prefixsearch', gpssearch: q, gpslimit: 7}, base)).then(function (d) {
                var r = map(d);
                if (r.length) return r;
                return api(Object.assign({generator: 'search', gsrsearch: q, gsrlimit: 7, gsrnamespace: 0}, base)).then(map);
            });
        }
        function run() {
            var q = input.value.trim(), my = ++tok;
            if (!q) {
                show(offList().filter(function (_, i) { return i % 2 === 0; }).map(function (x) { return {title: x.title, desc: x.extract}; }), '', 'Suggested articles');
                return;
            }
            fetchSug(q).then(function (r) {
                if (my !== tok) return;
                if (r.length) show(r, q, ''); else show(local(q), q, 'Built-in suggestions');
            }).catch(function () {
                if (my === tok) show(local(q), q, 'Offline · built-in suggestions');
            });
        }
        function pick(i) {
            if (!items[i]) return;
            var t = items[i].title; input.value = ''; close(); input.blur(); openArticle(t);
        }

        input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 200); });
        input.addEventListener('focus', run);
        input.addEventListener('keydown', function (e) {
            var bs = box.querySelectorAll('button');
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                if (!bs.length) return;
                e.preventDefault();
                sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length;
                bs.forEach(function (b, k) { b.classList.toggle('sel', k === sel); });
                if (bs[sel]) bs[sel].scrollIntoView({block: 'nearest'});
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (sel >= 0) pick(sel); else { close(); goSearch(input.value); }
            } else if (e.key === 'Escape') { close(); }
        });
        box.addEventListener('mousedown', function (e) { e.preventDefault(); });
        box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
        document.addEventListener('click', function (e) {
            if (document.body.contains(box) && !box.parentNode.contains(e.target)) close();
        });
    }
    suggest($('#navQ'), $('#navSug'));

    /* ---------- "Special Articles" menu ---------- */
    var spBtn = $('#spBtn'), spMenu = $('#spMenu');
    spMenu.innerHTML = T.SPECIAL.map(function (x) {
        var href = x.article ? '#/wiki/' + encodeURIComponent(x.article) : '#/search/' + encodeURIComponent(x.search);
        return '<a role="menuitem" href="' + attr(href) + '">' + esc(x.label) + '</a>';
    }).join('');
    function spOpen(on) { spMenu.classList.toggle('on', on); spBtn.setAttribute('aria-expanded', on); }
    spBtn.addEventListener('click', function () { spOpen(!spMenu.classList.contains('on')); });
    spMenu.addEventListener('click', function () { spOpen(false); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.special')) spOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') spOpen(false); });

    /* ---------- Article cards ---------- */
    function cardsHTML(list) {
        return list.map(function (p) {
            var l = attr(p.title.charAt(0));
            var img = '<div class="img" data-l="' + l + '">' + (p.img ? '<img src="' + attr(p.img) + '" alt="" loading="lazy" decoding="async">' : l) + '</div>';
            return '<a class="card" href="#/wiki/' + encodeURIComponent(p.title) + '">' + img +
                '<div class="txt"><h3>' + esc(p.title) + '</h3><p>' + esc(p.extract || '') + '</p></div></a>';
        }).join('');
    }
    function loadCards(host, q, offset, cat) {
        host.innerHTML = new Array(8).fill('<div class="skel"></div>').join('');
        return api({
            action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 12, gsroffset: offset || 0, gsrnamespace: 0,
            prop: 'pageimages|extracts', piprop: 'thumbnail', pithumbsize: 500, pilimit: 12, pilicense: 'any',
            exintro: 1, explaintext: 1, exlimit: 12, exchars: 200
        }).then(function (d) {
            var pages = ((d.query && d.query.pages) || []).sort(function (a, b) { return a.index - b.index; })
                .map(function (p) { return {title: p.title, extract: p.extract, img: p.thumbnail && p.thumbnail.source}; });
            host.innerHTML = pages.length ? cardsHTML(pages)
                : '<div class="msg wide">' + 'No articles found. Try another keyword.' + '</div>';
        }).catch(function () {
            var l = offList(cat, cat ? null : q);
            host.innerHTML = '<div class="note wide"><span>' + 'Can’t reach Wikipedia, showing built-in articles.' +
                '</span><button id="retry">' + 'Retry' + '</button></div>' +
                (l.length ? cardsHTML(l) : '<div class="msg wide">' + 'No built-in article matches this keyword.' + '</div>');
            $('#retry').onclick = function () { loadCards(host, q, offset, cat); };
        });
    }

    /* ---------- Views ---------- */
    function setView(html) {
        if (stopGraph) { stopGraph(); stopGraph = null; }
        window.removeEventListener('scroll', onScroll);
        $('#progress').style.width = '0';
        app.innerHTML = html;
    }
    function backLink() {
        return '<a class="back" href="#/"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg><span>Home</span></a>';
    }

    function viewHome() {
        var words = ['science', 'mathematics', 'the universe', 'history', 'philosophy', 'art', 'life'];
        setView(
            '<section class="hero"><canvas id="graph" aria-hidden="true"></canvas><div class="hero-in">' +
            '<h1 aria-label="Zetapedia">' + 'Zetapedia'.split('').map(function (c, i) { return '<span style="--i:' + i + '" aria-hidden="true">' + c + '</span>'; }).join('') + '</h1>' +
            '<p class="tag">' + 'Read about ' + '<b id="word">' + words[0] + '</b></p>' +
            '<div class="hero-box sbox"><form class="hero-search" id="heroForm"><input id="heroQ" type="search" autocomplete="off" placeholder="' + 'What do you want to learn?' + '" aria-label="' + 'Search' + '">' +
            '<button class="btn" type="submit" aria-label="Search"><span class="btn-t">Search</span></button></form><div class="suggest" id="heroSug" role="listbox"></div></div>' +
            '<p class="count"><b id="heroNum">…</b> <span id="heroLabel">articles</span> to explore</p></div>' +
            '<div class="scroll-hint"></div></section>' +
            '<section class="explore"><div class="wrap"><div class="head"><h2>' + 'Explore' + '</h2><button class="btn ghost" id="shuffle">' + 'Shuffle' + '</button></div>' +
            '<div class="chips" id="chips">' + CATS.map(function (c) { return '<button class="chip" data-id="' + c.id + '" aria-pressed="' + (c.id === curCat) + '">' + c.label + '</button>'; }).join('') + '</div>' +
            '<div class="grid" id="grid"></div></div></section>'
        );
        $('#heroForm').addEventListener('submit', function (e) { e.preventDefault(); goSearch($('#heroQ').value); });
        suggest($('#heroQ'), $('#heroSug'));
        var mq = matchMedia('(max-width:480px)');
        function ph() { $('#heroQ').placeholder = mq.matches ? 'Search any topic' : 'What do you want to learn?'; }
        ph(); mq.addEventListener('change', function () { if ($('#heroQ')) ph(); });

        var i = 0, w = $('#word'), iv = setInterval(function () {
            if (!document.body.contains(w)) { clearInterval(iv); return; }
            i = (i + 1) % words.length;
            var n = w.cloneNode(); n.textContent = words[i]; w.replaceWith(n); w = n;
        }, 2200);

        function fill(shuffle) {
            var c = CATS.filter(function (x) { return x.id === curCat; })[0];
            loadCards($('#grid'), c.q, shuffle ? Math.floor(Math.random() * 60) : 0, curCat);
        }
        $('#chips').addEventListener('click', function (e) {
            var b = e.target.closest('.chip'); if (!b) return;
            curCat = b.dataset.id;
            document.querySelectorAll('.chip').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
            fill(false);
        });
        $('#shuffle').addEventListener('click', function () { fill(true); });
        fill(false);
        showCounts();
        stopGraph = T.startGraph($('#graph'));
    }

    function viewSearch(q) {
        setView('<section class="explore"><div class="wrap">' + backLink() + '<div class="head"><h2>' +
            'Results for “' + esc(q) + '”</h2></div><div class="grid" id="grid"></div></div></section>');
        window.scrollTo(0, 0);
        loadCards($('#grid'), q, 0, null);
    }

    function cleanHTML(html, takeLead) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('script,style,iframe,object,embed,link,form').forEach(function (n) { n.remove(); });
        doc.querySelectorAll('*').forEach(function (n) {
            Array.from(n.attributes).forEach(function (a) { if (/^on/i.test(a.name)) n.removeAttribute(a.name); });
        });
        doc.querySelectorAll('a').forEach(function (a) { a.removeAttribute('href'); });
        var words = doc.body.textContent.trim().split(/\s+/).length, lead = '';
        if (takeLead) { /* move the opening paragraph next to a portrait image */
            var fp = Array.from(doc.body.children).filter(function (n) { return n.tagName === 'P' && n.textContent.trim().length > 40; })[0];
            var h = doc.querySelector('h2');
            if (fp && (!h || (fp.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING))) { lead = fp.innerHTML; fp.remove(); }
        }
        var secs = [];
        doc.querySelectorAll('h2').forEach(function (h2, i) { h2.id = 's' + i; secs.push({id: h2.id, t: h2.textContent.trim()}); });
        return {html: doc.body.innerHTML, secs: secs, words: words, lead: lead};
    }

    /* o: {title, desc, img:{src,w,h}, body, src, secs, summary, facts:[[label, html]]} */
    function articleShell(o) {
        var toc = o.secs && o.secs.length
            ? '<nav class="toc" aria-label="Contents"><strong>Contents</strong>' +
            o.secs.map(function (s) { return '<a href="#" data-s="' + s.id + '">' + esc(s.t) + '</a>'; }).join('') + '</nav>'
            : '<span></span>';
        var portrait = o.img && o.img.h / o.img.w > 0.8; /* tall image: put info beside it */
        var facts = o.facts && o.facts.length
            ? '<dl class="facts' + (portrait ? '' : ' row') + '">' + o.facts.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + f[1] + '</dd></div>'; }).join('') + '</dl>'
            : '';
        var img = o.img ? '<img src="' + attr(o.img.src) + '" alt="' + attr(o.title) + '" width="' + o.img.w + '" height="' + o.img.h + '">' : '';
        var top = portrait
            ? '<div class="lead"><figure>' + img + '</figure><div class="lead-info">' + (o.summary ? '<p class="summary">' + o.summary + '</p>' : '') + facts + '</div></div>'
            : (o.img ? '<figure>' + img + '</figure>' : '') + facts;
        return '<div class="wrap"><div class="art"><article>' + backLink() + '<h1>' + esc(o.title) + '</h1>' +
            (o.desc ? '<p class="desc">' + esc(o.desc) + '</p>' : '<div style="height:24px"></div>') + top +
            '<div class="body">' + o.body + '</div><div class="src">' + o.src + '</div></article>' + toc + '</div></div>';
    }

    function viewArticle(title) {
        setView('<div class="wrap"><div class="art"><article>' + backLink() +
            '<div class="skel" style="height:56px;width:70%;margin-bottom:24px"></div><div class="skel" style="height:360px"></div></article></div></div>');
        window.scrollTo(0, 0);
        api({action: 'query', titles: title, redirects: 1, prop: 'extracts|pageimages|info|description',
            inprop: 'url', piprop: 'thumbnail', pithumbsize: 960, pilicense: 'any'})
            .then(function (d) {
                var p = d.query.pages[0];
                if (!p || p.missing) throw new Error('missing');
                var th = p.thumbnail, portrait = th && th.height / th.width > 0.8;
                var c = cleanHTML(p.extract || '', portrait);
                var facts = [['Reading time', esc(Math.max(1, Math.round(c.words / 200)) + ' min')]];
                if (c.secs.length) facts.push(['Sections', esc(String(c.secs.length))]);
                if (p.touched) facts.push(['Last edited', esc(new Date(p.touched).toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric'}))]);
                facts.push(['Source', '<a href="' + attr(p.fullurl) + '" target="_blank" rel="noopener">Wikipedia</a>']);
                app.innerHTML = articleShell({
                    title: p.title, desc: p.description, img: th && {src: th.source, w: th.width, h: th.height},
                    body: c.html, secs: c.secs, summary: c.lead, facts: facts,
                    src: 'Source: <a href="' + attr(p.fullurl) + '" target="_blank" rel="noopener">Wikipedia</a> (CC BY-SA 4.0). Read the full article with tables and references on the original page.' +
                        '<br><button class="btn ghost rand" id="rand2">Another random article</button>'
                });
                $('#rand2').onclick = randomArticle;
                var links = Array.from(document.querySelectorAll('.toc a')), heads = Array.from(document.querySelectorAll('.body h2'));
                onScroll = function () {
                    var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
                    $('#progress').style.width = (max > 0 ? h.scrollTop / max * 100 : 0) + '%';
                    var cur = null;
                    heads.forEach(function (x) { if (x.getBoundingClientRect().top < 120) cur = x.id; });
                    links.forEach(function (a) { a.classList.toggle('on', a.dataset.s === cur); });
                };
                window.addEventListener('scroll', onScroll, {passive: true}); onScroll();
            })
            .catch(function () {
                var e = OFF.filter(function (x) { return x[1] === title; })[0];
                var o = e ? off(e) : null, t = o ? o.title : title;
                app.innerHTML = articleShell({
                    title: t, body: o ? '<p>' + esc(o.extract) + '</p>' : '<p>This article could not be loaded.</p>',
                    src: 'Wikipedia is unreachable, so only a built-in summary is shown. <a href="' + attr(wikiUrl(t)) + '" target="_blank" rel="noopener">Open on Wikipedia</a>' +
                        '<br><button class="btn ghost rand" id="retry">Retry</button>'
                });
                $('#retry').onclick = function () { viewArticle(title); };
            });
    }

    /* Broken image: fall back to a letter tile (cards, suggestions) or drop the figure (article) */
    document.addEventListener('error', function (e) {
        var im = e.target;
        if (!im || im.tagName !== 'IMG') return;
        var box = im.closest('.img,.th');
        if (box) { box.textContent = box.dataset.l || ''; return; }
        var fig = im.closest('figure');
        if (fig) { var lead = fig.closest('.lead'); fig.remove(); if (lead) lead.classList.add('noimg'); }
    }, true);

    /* Contents: smooth scroll, no route change */
    document.addEventListener('click', function (e) {
        var a = e.target.closest('.toc a'); if (!a) return;
        e.preventDefault();
        var t = document.getElementById(a.dataset.s); if (t) t.scrollIntoView({behavior: 'smooth'});
    });

    /* ---------- Router ---------- */
    function route() {
        var h = location.hash || '#/';
        /* navbar search is only shown inside articles / results, never on the home screen */
        document.body.classList.toggle('is-home', h.indexOf('#/wiki/') !== 0 && h.indexOf('#/search/') !== 0);
        if (h.indexOf('#/wiki/') === 0) viewArticle(decodeURIComponent(h.slice(7)));
        else if (h.indexOf('#/search/') === 0) viewSearch(decodeURIComponent(h.slice(9)));
        else { viewHome(); window.scrollTo(0, 0); }
    }
    window.addEventListener('hashchange', route);
    route();
    showCounts();
})();