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
    const scenes = ['Snow', 'Starfield'];
    const bar = document.createElement('div');
    bar.className = 'scene-picker';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Preview background');
    const style = document.createElement('style');
    style.textContent = `
        .scene-picker {position:absolute;bottom:6%;left:50%;transform:translateX(-50%);
            display:flex;gap:2px;border:1px solid #ffffff30;border-radius:26px;
            padding:4px;background:#070a10bd;backdrop-filter:blur(14px);white-space:nowrap}
        .scene-picker button {cursor:pointer;font:500 clamp(10px,2.7vw,13px) system-ui;
            padding:9px clamp(6px,2vw,16px);border:0;border-radius:22px;background:none;color:#b9c3cf}
        .scene-picker button:hover {color:white}
        .scene-picker [aria-pressed=true],.scene-picker [aria-pressed=true]:hover {background:#e8faff;color:#08121b}
        .scene-picker button:focus-visible {outline:2px solid cyan}
    `;
    document.head.append(style);
    host.after(bar);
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
        [...bar.children].forEach((button,i)=>button.setAttribute('aria-pressed',i===scene));
        resize();
    }

    scenes.forEach((name,i)=>{
        const button=document.createElement('button');
        button.textContent=name;
        button.onclick=()=>select(i);
        bar.append(button);
    });
    select(0);
    new ResizeObserver(resize).observe(host);
    new IntersectionObserver(([entry])=>{
        visible=entry.isIntersecting;
        restart();
    }).observe(host);
    document.addEventListener('visibilitychange',restart);
    motion.addEventListener('change',restart);

    function scribble(c) {
        const scale=Math.min(innerWidth/1050,innerHeight/700);
        c.translate(innerWidth/2,innerHeight/2);
        c.scale(scale,scale);
        c.lineJoin='round';
        function scratch(path, color, width=4) {
            c.strokeStyle=color;
            c.shadowColor=color;
            c.shadowBlur=6;
            for (let i=0;i<4;i++) {
                c.beginPath();
                c.lineWidth=i ? random()*2 : width;
                const shake=i ? 17 : 3;
                for (const [x,y] of path) c.lineTo(x+(random()-.5)*shake,y+(random()-.5)*shake);
                c.stroke();
            }
        }
        const pink='#ff2594', blue='#42edff';
        for(const side of [-1,1]) {
            c.save();
            c.scale(side,1);
            scratch([[42,-36],[85,-128],[175,-166],[315,-164],[242,-65],[163,-32],[79,-49],[43,-92]],pink);
            scratch([[112,-156],[212,-26],[195,-64],[122,-184]],blue);
            scratch([[95,-17],[202,-180],[121,-83],[77,-36]],blue);
            scratch([[0,-115],[85,-185],[363,-229],[242,-201],[424,-270]],pink);
            scratch([[248,95],[404,16],[296,100],[505,45],[394,105]],blue);
            scratch([[306,-118],[443,-165],[350,-117]],pink);
            scratch([[296,-81],[457,-83],[322,-62]],pink);
            c.restore();
        }
        const teeth=[];
        for (let i=-10;i<=10;i++) teeth.push([i*27,148-i*i*.96+(i%2 ? 67:0)]);
        scratch(teeth,pink);
        scratch([[-307,20],[-217,122],[-113,175],[29,203],[163,159],[304,19]],pink);
        scratch([[-217,211],[-16,272],[216,188],[68,267]],blue,2);
    }

    function flash(word) {
        const layer=document.createElement('canvas');
        layer.width=innerWidth;
        layer.height=innerHeight;
        layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9999';
        const c=layer.getContext('2d');
        document.body.append(layer);
        if (word==='jinx') {
            c.fillStyle='#10031bbc';
            c.fillRect(0,0,innerWidth,innerHeight);
            scribble(c);
        } else {
            // Displace horizontal strips of the rendered page, including its text.
            const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
            svg.style.cssText='position:absolute;width:0;height:0';
            svg.innerHTML=`<filter id="tear" color-interpolation-filters="sRGB">
                <feTurbulence baseFrequency="0 .045" numOctaves="1" seed="41" result="noise"/>
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="115" xChannelSelector="R" yChannelSelector="G"/>
            </filter>`;
            document.body.append(svg);
            document.body.animate([{filter:'url(#tear) hue-rotate(95deg)'},{filter:'url(#tear) hue-rotate(95deg)'}],
                {duration:125}).finished.finally(()=>svg.remove());
            for(let i=0;i<85;i++) {
                c.fillStyle=i%2 ? '#f3007544':'#00eaff66';
                c.fillRect(random()*innerWidth,random()*innerHeight,random()*innerWidth*.7,1+random()**6*18);
            }
        }
        layer.animate([{opacity:1},{opacity:.95,offset:.7},{opacity:0}],word==='jinx'?210:135)
            .finished.finally(()=>layer.remove());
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
