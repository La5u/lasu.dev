document.addEventListener('DOMContentLoaded', () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = navigator.connection && navigator.connection.saveData;

    const animationContainer = document.getElementById('particles-js');
    const nav = document.querySelector('.portfolio-nav');
    function updateNav() {
        nav.classList.toggle('concealed', animationContainer.getBoundingClientRect().bottom > 0);
    }
    nav.addEventListener('focusin', () => {
        if (animationContainer.getBoundingClientRect().bottom > 0) {
            nav.scrollIntoView({ block: 'start' });
            updateNav();
        }
    });
    updateNav();
    window.addEventListener('scroll', updateNav, { passive: true });
    window.addEventListener('resize', updateNav);

    const animate = !prefersReducedMotion && !saveData;

    if (animate) {
        const titles = [
            ['lasu', 40], ['data', 30], ['hi!', 22],
            ['absolutesolver', 2], ['jinx', 2], ['pow', 2],
            [':3', 1], ['<3', 1]
        ];

        function nextTitle(current) {
            const choices = titles.filter(([word]) => word !== current);
            let roll = Math.random() * choices.reduce((sum, [, weight]) => sum + weight, 0);
            return choices.find(([, weight]) => (roll -= weight) < 0)[0];
        }

        const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
        async function typeTitles() {
            for (let word = 'lasu'; ; word = nextTitle(word)) {
                for (let i = 1; i < word.length; i++) {
                    document.title = word.slice(0, i) + '_';
                    await wait(700);
                }
                document.title = word;
                await wait(2400);
                for (let i = word.length - 1; i >= 0; i--) {
                    document.title = word.slice(0, i) + '_';
                    await wait(425);
                }
            }
        }
        typeTitles();
    }

    if (animate) window.enableSecretEffects();
    const roll = Math.random();
    if (!animate) {
        animationContainer.classList.add('static-sky');
    } else if (roll < 0.2) {
        window.startSky(animationContainer, roll < 0.1 ? 'snow' : 'starfield');
    } else if (roll < 0.6 && window.startBounceAnimation) {
        window.startBounceAnimation(animationContainer);
    } else if (window.particlesConfig) {
        const script = document.createElement('script');
        script.src = 'assets/vendor/particles.min.js';
        script.onload = () => {
            window.particlesConfig.particles.number.value = window.innerWidth < 768 ? 40 : 70;
            particlesJS('particles-js', window.particlesConfig);
            if ('IntersectionObserver' in window) {
                const { fn } = window.pJSDom[0].pJS;
                let active = true;
                new IntersectionObserver(([entry]) => {
                    if (entry.isIntersecting === active) return;
                    active = entry.isIntersecting;
                    if (active) fn.vendors.draw();
                    else cancelAnimationFrame(fn.drawAnimFrame);
                }).observe(animationContainer);
            }
        };
        document.head.append(script);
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

        function animateName() {
            const sweep = Math.random() < 0.5;
            const delay = sweep ? 150 : 1600;
            let tick = 0;
            function changeFont() {
                if (!sweep) {
                    const index = pickFont(letters[0].dataset.font);
                    letters.forEach(span => setFont(span, index));
                    return;
                }
                const span = letters[tick++ % letters.length];
                setFont(span, pickFont(span.dataset.font));
            }

            if (sweep) letters.forEach(span => setFont(span, pickFont()));
            else changeFont();

            let timer = setInterval(changeFont, delay);
            if ('IntersectionObserver' in window) {
                new IntersectionObserver(([entry]) => {
                    clearInterval(timer);
                    if (entry.isIntersecting) timer = setInterval(changeFont, delay);
                }).observe(nameElement);
            }
        }

        // Glyphs can only be measured once their fonts have loaded.
        const fontsLoaded = document.fonts
            ? Promise.all(fonts.map(font => document.fonts.load(`bold 100px ${font}`, 'LasuShin')))
            : Promise.resolve();
        fontsLoaded.catch(() => {}).then(animateName);
    }

    if (animate && 'IntersectionObserver' in window) {
        const reveal = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.classList.replace('reveal-pending', 'revealed');
                reveal.unobserve(entry.target);
            }
        });
        document.querySelectorAll('.project-card').forEach(card => {
            // The observer runs after paint. Hide offscreen cards before they enter.
            if (card.getBoundingClientRect().top < innerHeight) return;
            card.classList.add('reveal-pending');
            reveal.observe(card);
        });
    }

    document.querySelectorAll('[data-current-year]').forEach(element => {
        element.textContent = new Date().getFullYear();
    });
});
