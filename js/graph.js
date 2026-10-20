/* Hero animation: a drifting knowledge graph that reacts to the pointer (black and white only) */
window.Tera.startGraph = function (cv) {
    'use strict';
    var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W, H, nodes = [], mouse = {x: -999, y: -999}, raf, run = true;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var labels = ['π','∑','E=mc²','DNA','∞','∫','H₂O','φ','ℏ','√2','Δ','λ','e','Ω','C₆H₆','atom','prime','gen','quark','sin x','ψ','i','τ'];
    var R = 150;

    function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }

    function size() {
        var r = cv.getBoundingClientRect();
        W = r.width; H = r.height;
        cv.width = W * dpr; cv.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        var n = Math.round(Math.min(46, Math.max(18, W * H / 26000)));
        nodes = [];
        for (var i = 0; i < n; i++) nodes.push({
            x: Math.random() * W, y: Math.random() * H,
            vx: (Math.random() - .5) * .28, vy: (Math.random() - .5) * .28,
            r: 1.6 + Math.random() * 1.8, z: .5 + Math.random() * .5,
            l: i % 3 === 0 ? labels[(i / 3 | 0) % labels.length] : null
        });
    }

    function frame() {
        if (!run) return;
        var ink = css('--ink'), mut = css('--muted'), font = css('--wiki');
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < nodes.length; i++) {
            var a = nodes[i];
            if (!reduce) {
                a.x += a.vx; a.y += a.vy;
                if (a.x < -20) a.x = W + 20; if (a.x > W + 20) a.x = -20;
                if (a.y < -20) a.y = H + 20; if (a.y > H + 20) a.y = -20;
                var dx = a.x - mouse.x, dy = a.y - mouse.y, d = Math.hypot(dx, dy);
                if (d < R && d > 0) { var f = (R - d) / R * .9; a.x += dx / d * f; a.y += dy / d * f; }
            }
            for (var j = i + 1; j < nodes.length; j++) {
                var b = nodes[j], dd = Math.hypot(a.x - b.x, a.y - b.y);
                if (dd < R) {
                    ctx.globalAlpha = (1 - dd / R) * .4; ctx.strokeStyle = mut; ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
                }
            }
            var near = Math.hypot(a.x - mouse.x, a.y - mouse.y) < R;
            ctx.globalAlpha = near ? 1 : .6 * a.z; ctx.fillStyle = ink;
            ctx.beginPath(); ctx.arc(a.x, a.y, a.r * (near ? 1.7 : 1), 0, 6.283); ctx.fill();
            if (a.l) {
                ctx.globalAlpha = near ? 1 : .5 * a.z; ctx.fillStyle = near ? ink : mut;
                ctx.font = 'italic ' + (14 + a.z * 6) + 'px ' + font;
                ctx.fillText(a.l, a.x + 9, a.y - 7);
            }
        }
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(frame);
    }

    function move(e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }
    function leave() { mouse.x = mouse.y = -999; }
    var hero = cv.parentElement;
    hero.addEventListener('pointermove', move);
    hero.addEventListener('pointerleave', leave);
    window.addEventListener('resize', size);
    size(); frame();

    return function stop() { run = false; cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
};