document.addEventListener('DOMContentLoaded', () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = navigator.connection && navigator.connection.saveData;

    const motion = document.getElementById('motion');
    const animationContainer = document.getElementById('particles-js');
    const nav = document.querySelector('.portfolio-nav');
    function updateNav() {
        nav.classList.toggle('revealed', animationContainer.getBoundingClientRect().bottom <= 0);
    }
    updateNav();
    window.addEventListener('scroll', updateNav, { passive: true });
    window.addEventListener('resize', updateNav);

    const animate = !prefersReducedMotion && !saveData;
    let paused = false;
    let finishName = () => {};

    if (animate && motion && animationContainer) {
        let setRunning;
        let visible = true;
        const update = () => setRunning?.(visible && !paused);
        motion.addEventListener('click', () => {
            paused = !paused;
            motion.textContent = paused ? 'Resume motion' : 'Pause motion';
            finishName();
            update();
        });
        if (Math.random() < 0.5 && window.startBounceAnimation) {
            let stop = window.startBounceAnimation(animationContainer);
            setRunning = running => {
                if (running && !stop) stop = window.startBounceAnimation(animationContainer);
                if (!running && stop) {
                    stop();
                    stop = null;
                }
            };
            motion.hidden = false;
        } else if (window.particlesConfig) {
            const script = document.createElement('script');
            script.src = 'assets/vendor/particles.min.js';
            script.onload = () => {
                window.particlesConfig.particles.number.value = window.innerWidth < 768 ? 40 : 70;
                particlesJS('particles-js', window.particlesConfig);
                const { fn } = window.pJSDom[0].pJS;
                let active = true;
                setRunning = running => {
                    if (running === active) return;
                    active = running;
                    if (running) fn.vendors.draw();
                    else cancelAnimationFrame(fn.drawAnimFrame);
                };
                motion.hidden = false;
                update();
            };
            document.head.append(script);
        }
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([entry]) => {
                visible = entry.isIntersecting;
                if (!visible) finishName();
                update();
            }).observe(animationContainer);
        }
    }

    // Self-hosted fonts (assets/fonts) so every device sees the same distinct set.
    const fonts = [
        '"Title Bebas Neue", sans-serif',
        '"Title Pacifico", sans-serif',
        '"Title Press Start 2P", sans-serif',
        '"Title UnifrakturMaguntia", sans-serif',
        '"Title Lobster", sans-serif',
        '"Title Space Mono", sans-serif',
        '"Title Playfair Display", sans-serif',
        '"Title Bungee", sans-serif',
        '"Title Caveat", sans-serif',
        '"Title Abril Fatface", sans-serif',
        '"Title Orbitron", sans-serif',
        '"Title Special Elite", sans-serif',
        '"Title Cinzel", sans-serif',
        '"Title Creepster", sans-serif',
        '"Title Fredoka", sans-serif',
        '"Title Major Mono Display", sans-serif',
        '"Times New Roman", Times, serif',
        '"Courier New", Courier, monospace',
        'Arial, Helvetica, sans-serif'
    ];
    const nameElement = document.getElementById('name');

    if (animate && nameElement) {
        const text = nameElement.textContent;
        nameElement.setAttribute('aria-label', text);
        nameElement.textContent = '';
        const letters = [];
        for (const char of text) {
            const span = document.createElement('span');
            span.setAttribute('aria-hidden', 'true');
            span.textContent = char;
            nameElement.append(span);
            if (char.trim()) letters.push(span);
        }

        function pickFont(previous) {
            let index;
            do index = Math.floor(Math.random() * fonts.length);
            while (String(index) === previous && fonts.length > 1);
            return index;
        }

        // Each font draws a glyph at its own size and height, so scale and shift every
        // glyph to match how Arial draws it. Keeps the letters' shapes but not their jumps.
        const referenceFont = 'Arial, Helvetica, sans-serif';
        const maxWidthRatio = 1.25;
        const minWidthLimit = 60; // at 100px, so narrow glyphs like i aren't squashed
        const measureContext = document.createElement('canvas').getContext('2d');
        const glyphBoxes = new Map();

        function glyphBox(char, font) {
            const key = `${char}|${font}`;
            if (!glyphBoxes.has(key)) {
                measureContext.font = `bold 100px ${font}`;
                const metrics = measureContext.measureText(char);
                glyphBoxes.set(key, {
                    height: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
                    descent: metrics.actualBoundingBoxDescent,
                    width: metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight
                });
            }
            return glyphBoxes.get(key);
        }

        function setFont(span, index) {
            const font = fonts[index];
            const target = glyphBox(span.textContent, referenceFont);
            const box = glyphBox(span.textContent, font);
            const scale = Math.min(target.height / box.height, Math.max(target.width * maxWidthRatio, minWidthLimit) / box.width);
            const shift = (target.descent - box.descent * scale) / 100 / scale;
            span.dataset.font = index;
            span.style.fontFamily = font;
            span.style.fontSize = `${scale}em`;
            span.style.transform = `translateY(${shift}em)`;
        }

        let timer;
        let finished = false;
        finishName = () => {
            finished = true;
            clearInterval(timer);
            nameElement.textContent = text;
            nameElement.removeAttribute('aria-label');
        };

        function animateName() {
            if (finished) return;
            let tick = 0;
            timer = setInterval(() => {
                if (tick === letters.length * 2) {
                    finishName();
                    return;
                }
                const span = letters[tick++ % letters.length];
                setFont(span, pickFont(span.dataset.font));
            }, 150);
        }

        // Glyphs can only be measured once their fonts have loaded.
        const fontsLoaded = document.fonts
            ? Promise.all(fonts.map(font => document.fonts.load(`bold 100px ${font}`, 'LasuShin')))
            : Promise.resolve();
        fontsLoaded.catch(() => {}).then(animateName);
    }

    document.querySelectorAll('[data-current-year]').forEach(element => {
        element.textContent = new Date().getFullYear();
    });
});
