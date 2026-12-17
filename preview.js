(() => {
    const host = document.getElementById('particles-js');
    const canvas = document.createElement('canvas');
    canvas.className = 'bounce-canvas';
    host.replaceChildren(canvas);
    const ctx = canvas.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const { random, sin, cos, PI } = Math;
    const tau = PI * 2;
    const sample = n => Array.from({length: n}, random);
    let w, h, scene, frame, last, visible = true, time = 0;
    let sky;
    const points = Array.from({length: 2400}, () => sample(6));

    function glow(c, x, y, radius, color, strength) {
        const g = c.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, color);
        g.addColorStop(1, 'transparent');
        c.globalAlpha = strength;
        c.fillStyle = g;
        c.fillRect(x-radius, y-radius, radius*2, radius*2);
        c.globalAlpha = 1;
    }

    function dot(c, x, y, radius, color, alpha) {
        c.globalAlpha = alpha;
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, radius, 0, tau);
        c.fill();
        c.globalAlpha = 1;
    }

    function makeSky() {
        sky = document.createElement('canvas');
        sky.width = canvas.width;
        sky.height = canvas.height;
        const c = sky.getContext('2d');
        c.scale(sky.width/w, sky.height/h);
        c.fillStyle = '#010207';
        c.fillRect(0, 0, w, h);
        if (!scene) {
            glow(c, w*.35, 0, Math.max(w,h)*.85, '#234161', .55);
            return;
        }
        // A diffuse band of dust behind the brighter moving stars.
        c.globalCompositeOperation = 'lighter';
        for (let i=0; i<18000; i++) {
            const x = random()*w;
            const y = h*(.93 - x/w*.88 + (random()+random()+random()-1.5)*.33);
            const color = x < w*.45 ? '#7764cf' : '#489cca';
            if (i<350) glow(c, x, y, h*(.02+random()*.2), color, .009);
            else dot(c, x, y, random()*.7, '#c2daff', random()*.42);
        }
        for (const [x,y,z] of points) dot(c,x*w,y*h,z*.7,'#cee5ff',z*.5);
    }

    // Build the six arms once. Distant crystals are too small to resolve.
    const crystal = new Path2D();
    for (let i = 0; i < 6; i++) {
        const angle = i * tau / 6;
        const x = cos(angle), y = sin(angle);
        crystal.moveTo(0, 0);
        crystal.lineTo(x, y);
        for (const side of [-1, 1]) {
            crystal.moveTo(.48*x, .48*y);
            crystal.lineTo(.72*x - side*.26*y, .72*y + side*.26*x);
        }
    }

    function snow(t) {
        const count = Math.min(points.length, 260 + w*h/850);
        ctx.strokeStyle = '#e6f5ff';
        ctx.lineCap = 'round';
        for (let i = 0; i < count; i++) {
            const [a,b,z,d,e,spin] = points[i];
            const depth = z*z;
            const y = (b*(h+20) + t*(15+depth*67))%(h+20)-10;
            const x = (a*(w+160)+80+t*(4+depth*16))%(w+160)-80
                + (5+depth*30)*sin(t*.72+d*tau) + depth*30*sin(t*.4);
            const light = (.35+e*.55)*(.9+.1*sin(t*2+a*tau));
            if (z < .74) {
                dot(ctx, x, y, .38+depth*1.1, '#eefaff', light);
                continue;
            }
            const radius = 1.45 + (z-.74)*5;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(d*tau + t*(spin-.5)*1.6);
            ctx.scale(radius, radius);
            ctx.lineWidth = .65/radius;
            ctx.globalAlpha = light;
            ctx.stroke(crystal);
            ctx.restore();
        }
    }

    function stars(t) {
        for (let i = 0; i < 380; i++) {
            const [a,b,z,d,e] = points[i];
            const depth = 1-(z+t*.018)%1;
            const x = w*(.5+(a-.5)/depth);
            const y = h*(.5+(b-.5)/depth);
            if (x<0 || y<0 || x>w || y>h) continue;
            const light = (.7+.3*sin(t*(.6+e)+a*500)) * Math.min(1,(1-depth)*7,depth*8);
            const size = Math.min(1.45, (.3+d**5*.72)/Math.max(.5,depth));
            const color = e>.85 ? '#ffddb1' : '#cbeaff';
            if (size>1) glow(ctx,x,y,size*4,color,light*.4);
            dot(ctx,x,y,size,color,light);
        }
    }

    function draw(now) {
        if (last) time += Math.max(0, Math.min(.05,(now-last)/1000));
        last = now;
        ctx.drawImage(sky,0,0,w,h);
        if (scene===0) snow(time);
        else stars(time);
        if (visible && !document.hidden && !motion.matches) frame=requestAnimationFrame(draw);
    }

    function restart() {
        cancelAnimationFrame(frame);
        last=0;
        draw(performance.now());
    }

    function resize() {
        w=host.clientWidth;
        h=host.clientHeight;
        const scale=Math.min(devicePixelRatio,2);
        canvas.width=w*scale;
        canvas.height=h*scale;
        ctx.setTransform(scale,0,0,scale,0,0);
        makeSky();
        restart();
    }

    function select(index) {
        scene=index;
        time=0;
        resize();
    }

    select(0);
    new ResizeObserver(resize).observe(host);
    new IntersectionObserver(([entry])=>{
        visible=entry.isIntersecting;
        restart();
    }).observe(host);
    document.addEventListener('visibilitychange',restart);
    motion.addEventListener('change',restart);

    function scribble(c, t) {
        const pink = '#ff348e', blue = '#43eaff', white = '#ffe3f8';
        c.fillStyle = '#10021783';
        c.fillRect(0,0,innerWidth,innerHeight);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        const scale = Math.min(innerWidth/940, innerHeight/640);
        function sketch(x, y, angle, size, delay, draw) {
            if (t < delay) return;
            c.save();
            c.translate(x*innerWidth, y*innerHeight);
            c.rotate(angle + (random()-.5)*.07);
            const zoom = scale*size*(.84+.3*(t-delay));
            c.scale(zoom,zoom);
            function ink(path, color=pink, width=4) {
                const line = new Path2D(path);
                c.setLineDash([Math.min(1,(t-delay+.05)*6)*1200, 2000]);
                for (let i=0; i<3; i++) {
                    c.save();
                    c.translate((random()-.5)*9,(random()-.5)*9);
                    c.rotate((random()-.5)*.06);
                    c.strokeStyle = color;
                    c.lineWidth = i ? width*.36 : width;
                    c.stroke(line);
                    c.restore();
                }
            }
            draw(ink);
            c.restore();
        }
        function eye(ink) {
            ink('M-144 19 Q-36 -102 126 -15 Q16 86 -110 15 L-75 34 M-125 2 Q-39 -126 160 -10');
            ink('M-41 -45 C-89 66 64 66 39 -44 C29 -76 -44 -55 -32 0 Q-17 46 18 2 Q42 -41 -6 -37 Q-35 -13 -3 2 L7 -29',blue,6);
            ink('M-113 -22 L-151 -53 M-77 -49 L-105 -100 M-14 -65 L-27 -118 M57 -55 L90 -109 M95 -39 L151 -81',white,2);
            ink('M-75 33 L-99 83 M36 32 L55 105 L51 46 M86 9 L107 53',pink,3);
        }
        sketch(.14,.29,.26,1.35,0,eye);
        sketch(.82,.22,-.32,.93,.06,eye);
        sketch(.91,.42,-.45,.54,.15,eye);
        sketch(.23,.82,-.24,1.03,.12,ink=>{
            ink('M-213 -113 Q-140 -65 -124 -18 L-105 -92 L-61 16 L-39 -67 L-9 24 L28 -53 L65 5 L106 -80 L94 -13 L187 -132',blue,6);
            ink('M-206 -94 Q-31 216 202 -153 M-166 3 Q-59 115 96 17',pink);
            ink('M-167 -94 L-91 -191 M-170 -169 L-96 -114 M29 -100 L155 -208 M51 -203 L122 -104',white);
        });
        sketch(.84,.81,.19,1.26,.2,ink=>{
            ink('M-63 153 L-120 -11 Q-144 -159 -1 -131 L52 -164 L42 -137 Q151 -142 111 -18 L159 -55 L69 114 L62 39 L37 121 L10 54 L-11 149 L-24 75 Z',blue);
            ink('M-114 -22 L-17 -98 M-108 -87 L-24 -7 M36 -68 Q116 -118 72 -14 Q21 6 36 -70',pink,8);
            ink('M44 -42 L73 -72 L53 -28 M-35 33 L-6 15 L44 22',white);
        });
        sketch(.51,.52,-.1,1.2,.27,ink=>{
            ink('M-326 58 L197 -29 L-255 4 L238 -51 L-155 44 L307 -23',pink,5);
            ink('M-242 -95 L200 102 M-148 124 L189 -119',blue,3);
        });
    }


    function startGlitch() {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.style.cssText = 'position:absolute;width:0;height:0';
        svg.innerHTML = `<filter id="tear" color-interpolation-filters="sRGB">
            <feTurbulence baseFrequency="0 .035" seed="41" result="noise"/>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="80"
                xChannelSelector="R" yChannelSelector="G" result="torn"/>
            <feColorMatrix in="torn" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/>
            <feOffset dx="6" result="red"/>
            <feColorMatrix in="torn" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"/>
            <feBlend in2="red" mode="screen"/>
        </filter>`;
        document.body.append(svg);
        const effect = document.body.animate([{filter:'url(#tear)'}, {filter:'url(#tear)'}], 500);
        const noise = svg.querySelector('feTurbulence');
        const displacement = svg.querySelector('feDisplacementMap');
        const offset = svg.querySelector('feOffset');
        effect.finished.then(() => svg.remove());
        return (c, t) => {
            const strength = (1-t) * (.5 + random());
            noise.setAttribute('seed', Math.floor(t*100));
            displacement.setAttribute('scale', 135*strength);
            offset.setAttribute('dx', Math.round((random()-.5)*35*strength));
            for (let i=0; i<40; i++) {
                c.fillStyle = i%2 ? '#f3007544' : '#00eaff66';
                c.fillRect(random()*innerWidth, random()*innerHeight, random()*innerWidth*.7, 1+random()**6*16);
            }
            c.fillStyle = '#9bfcff1c';
            for (let y=0; y<innerHeight; y+=4) c.fillRect(0,y,innerWidth,1);
        };
    }

    function flash(word) {
        const layer = document.createElement('canvas');
        layer.width = innerWidth;
        layer.height = innerHeight;
        layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999';
        layer.setAttribute('aria-hidden', 'true');
        const c = layer.getContext('2d');
        document.body.append(layer);
        const paint = word === 'jinx' ? scribble : startGlitch();
        const start = performance.now();
        let previous = -1;
        function tick() {
            const t = (performance.now()-start)/500;
            if (t >= 1) return layer.remove();
            // Hold each drawing for a few frames like hand-drawn animation.
            const step = Math.floor(t*10);
            if (step !== previous) {
                previous = step;
                c.clearRect(0,0,layer.width,layer.height);
                c.save();
                paint(c,t);
                c.restore();
            }
            requestAnimationFrame(tick);
        }
        layer.animate([{opacity:1,offset:0},{opacity:1,offset:.7},{opacity:0}], 500);
        tick();
    }

    const remaining=new Set(['glitch','jinx']);
    let typed='';
    document.addEventListener('keydown',event=>{
        if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing ||
            event.target.isContentEditable || event.target.matches('input,textarea,select') || motion.matches) return;
        typed=event.key.length===1 ? (typed+event.key.toLowerCase()).slice(-6) : '';
        if (/^[12]$/.test(event.key)) select(Number(event.key)-1);
        for (const word of remaining) {
            if (!typed.endsWith(word)) continue;
            remaining.delete(word);
            flash(word);
            typed='';
        }
    });
})();
