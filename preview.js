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
    const scenes = ['Snow', 'Starfield', 'Meteor shower', 'Solar eclipse'];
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
    let sky, corona;
    const points = Array.from({length: 1700}, () => sample(6));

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
        if (scene !== 3) {
            // A diffuse band of dust behind the brighter moving stars.
            c.globalCompositeOperation = 'lighter';
            for (let i=0; i<18000; i++) {
                const x = random()*w;
                const y = h*(.93 - x/w*.88 + (random()+random()+random()-1.5)*.33);
                const color = x < w*.45 ? '#7764cf' : '#489cca';
                if (i<350) glow(c, x, y, h*(.02+random()*.2), color, .009);
                else dot(c, x, y, random()*.7, '#c2daff', random()*.42);
            }
        }
        for (const [x,y,z] of points) dot(c,x*w,y*h,z*.7,'#cee5ff',z*.5);
    }

    function snow(t) {
        for (const [a,b,z,d,e] of points.slice(0, Math.min(800, 140+w*h/2300))) {
            const depth = z**3;
            const y = (b*(h+40) + t*(15+depth*85))%(h+40)-20;
            const x = (a*(w+160)+80+t*(4+depth*16))%(w+160)-80
                + (5+depth*30)*sin(t*.72+d*tau) + depth*30*sin(t*.4);
            const r = .55+depth*2.7;
            if (z>.96) glow(ctx,x,y,r*3.5,'#e4faff',.55);
            else dot(ctx,x,y,r,'#eefaff',(.28+e*.6)*(.9+.1*sin(t*2+a*tau)));
        }
    }

    function stars(t) {
        for (const [a,b,z,d,e] of points.slice(0, scene===1 ? 920 : 340)) {
            const depth = scene===1 ? 1-(z+t*.048)%1 : 1;
            const x = w*(.5+(a-.5)/depth);
            const y = h*(.5+(b-.5)/depth);
            if (x<0 || y<0 || x>w || y>h) continue;
            const light = (.7+.3*sin(t*(.6+e)+a*500)) * (scene===1 ? Math.min(1,(1-depth)*7) : 1);
            const size = (.3+d**5*1.25)/Math.max(.4,depth);
            const color = e>.85 ? '#ffddb1' : '#cbeaff';
            if (size>1.3) glow(ctx,x,y,size*6,color,light*.55);
            dot(ctx,x,y,size,color,light);
        }
    }

    function meteor(t) {
        for (let i=0; i<9; i++) {
            const phase = (t+.3+i*.69)/(3.6+i*.35);
            const progress = phase%1 * 4;
            if (progress>=1) continue;
            const [a,b,z] = i===0 && phase<1 ? [.85,.38,.9] : points[(Math.floor(phase)*13+i)%points.length];
            ctx.save();
            ctx.translate(w*(.12+a*.96)-progress*h*.46,h*(b*.68-.15+progress*.38));
            ctx.rotate(-.69);
            ctx.globalAlpha = sin(progress*PI);
            const len = h*(.11+z*.29);
            const trail = ctx.createLinearGradient(0,0,len,0);
            trail.addColorStop(0,'#fff');
            trail.addColorStop(.16,'#a0eaff');
            trail.addColorStop(1,'#3664ff00');
            ctx.fillStyle=trail;
            ctx.beginPath();
            ctx.moveTo(0,-1.6); ctx.lineTo(len,0); ctx.lineTo(0,1.6);
            ctx.fill();
            glow(ctx,0,0,19,'#83deff',sin(progress*PI)*.8);
            dot(ctx,0,0,2,'white',sin(progress*PI));
            ctx.restore();
        }
    }

    function makeCorona() {
        corona = document.createElement('canvas');
        corona.width = corona.height = 1600;
        const c = corona.getContext('2d');
        c.translate(800,800);
        c.globalCompositeOperation='lighter';
        glow(c,0,0,790,'#e6470b',.36);
        glow(c,0,0,530,'#ff9944',.55);
        for (let i=0; i<22000; i++) {
            const a = random()*tau;
            const length = 20 + random()**3*(210+95*cos(2*a)+60*sin(9*a)+38*cos(21*a));
            c.save();
            c.rotate(a);
            c.beginPath();
            c.moveTo(280,0);
            c.quadraticCurveTo(300+length*.4,0,300+length,length*.22*sin(6*a));
            c.strokeStyle = i%3 ? '#ffb47409' : '#fff1cc0b';
            c.lineWidth = random()*2;
            c.stroke();
            c.restore();
        }
        for (let i=0;i<420;i++) {
            const a=random()*tau;
            glow(c,300*cos(a),300*sin(a),15+random()*54,'#ff6817',.23);
        }
    }

    function eclipse(t) {
        const r = Math.min(w*.38,h*.285);
        ctx.save();
        ctx.translate(w/2,h/2);
        ctx.scale(r/300,r/300);
        ctx.rotate(.035*t);
        ctx.drawImage(corona,-800,-800);
        dot(ctx,0,0,303,'#ffda99',1);
        dot(ctx,0,0,301,'white',1);
        dot(ctx,1.5*cos(t*.33),1.5*sin(t*.33),299,'#010104',1);
        ctx.rotate(-.8+.11*sin(t*.48));
        ctx.globalCompositeOperation='lighter';
        glow(ctx,300,0,125,'#ff9b48',.65+.25*sin(t));
        glow(ctx,300,0,46,'#fff6ca',1);
        glow(ctx,300,0,20,'white',1);
        ctx.restore();
    }

    function draw(now) {
        if (last) time += Math.max(0, Math.min(.05,(now-last)/1000));
        last = now;
        ctx.drawImage(sky,0,0,w,h);
        if (scene===0) snow(time);
        else if (scene===3) eclipse(time);
        else {
            stars(time);
            if (scene===2) meteor(time);
        }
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
        if (scene===3 && !corona) makeCorona();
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
        if (/^[1-4]$/.test(event.key)) select(Number(event.key)-1);
        for (const word of remaining) {
            if (!typed.endsWith(word)) continue;
            remaining.delete(word);
            flash(word);
            typed='';
        }
    });
})();
