(function initLandingFlow() {
  const enabled = matchMedia("(prefers-reduced-motion: no-preference)");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1";
  const art = document.querySelector(".premium-visual");
  if (!art || art.querySelector("#edge-light")) return;
  if (!enabled.matches) {
    enabled.addEventListener("change", initLandingFlow, { once: true });
    return;
  }
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return;

  // All simulation distances are fractions of viewport height.
  const artwork = [...document.querySelectorAll(
    "#doodles > g, #wordmark, #infinity, #person, #books, #laptop, #mug, " +
    ".hero-description, .hero-session, .hero-credit, .landing button, .landing a"
  )];
  const zones = new Float32Array(artwork.length * 4);
  // Light a soft copy of the existing strokes without changing drag targets.
  art.insertAdjacentHTML("beforeend", `
    <defs>
      <radialGradient id="edge-falloff">
        <stop stop-color="white"/>
        <stop offset="1" stop-color="white" stop-opacity="0"/>
      </radialGradient>
      <mask id="pointer-light" maskUnits="userSpaceOnUse" x="0" y="0" width="860" height="500">
        <circle id="light-center" cx="-200" r="118" fill="url(#edge-falloff)" stroke="none"/>
      </mask>
    </defs>
    <g id="edge-light" pointer-events="none" aria-hidden="true" mask="url(#pointer-light)"
       style="mix-blend-mode:screen;display:none">
      <g style="filter:drop-shadow(0 0 4px #73ffdf)">
        <use href="#doodles"/><use href="#wordmark"/><use href="#infinity"/>
        <use href="#person"/><use href="#books"/><use href="#laptop"/><use href="#mug"/>
      </g>
    </g>`);
  const light = art.querySelector("#light-center");
  const edge = art.querySelector("#edge-light");
  let inverse, hero;
  let updateZones = true;
  function measureArtwork() {
    const rect = art.getBoundingClientRect();
    hero = [(rect.left+rect.width*.5)/innerWidth, 1-(rect.top+rect.height*.5)/innerHeight,
            rect.width/innerWidth, rect.height/innerHeight];
    inverse = art.getScreenCTM().inverse();
    artwork.forEach((element, i) => {
      const {left, top, width, height} = element.getBoundingClientRect();
      zones.set([left + width/2, innerHeight - top - height/2, width/2, height/2], i*4);
    });
    updateZones = false;
  }

  const header = `#version 300 es
    precision highp float;
    precision highp sampler2D;
    uniform sampler2D field, particles;
    uniform vec2 size, cursor, previous;
    uniform vec2 orbit;
    uniform float spin, releaseAge;
    float fallSpeed(){return .21*(1.-exp(-3.6*releaseAge));}
    uniform vec4 hero;
    uniform vec4 zones[${artwork.length}];
    uniform float dt, time, scale;
    vec2 aspect() { return vec2(size.x/size.y, 1.); }
    vec2 attraction(vec2 pos){
      vec2 d=(cursor-pos)*aspect();
      return d*exp(-dot(d,d)*36.-releaseAge*9.);
    }
    vec3 random3(vec2 p) {
      vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
      v += dot(v,v.yxz+33.33);
      return fract((v.xxy+v.yzz)*v.zyx);
    }
  `;
  const screen = `
    out vec2 uv;
    void main(){
      uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
      gl_Position = vec4(uv*2.-1.,0.,1.);
    }`;
  function program(fragment, vertex = screen) {
    const id = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, header + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
    const uniforms = {};
    for (const name of ["hero","field","particles","size","cursor","previous","zones[0]","dt","time","scale","orbit","spin","releaseAge"]) {
      uniforms[name] = gl.getUniformLocation(id, name);
    }
    return { id, uniforms };
  }

  // RG stores velocity, B stores a fading wake and A stores pressure.
  const transport = program(`
    in vec2 uv;
    out vec4 result;
    void main(){
      vec2 delta = (cursor-previous)*aspect();
      vec2 offset = (uv-previous)*aspect();
      float t = clamp(dot(offset,delta)/max(dot(delta,delta),1e-8),0.,1.);
      vec2 r = offset-t*delta;
      float speed = min(length(delta)/dt, 3.);
      float radius = .062+.016*speed;
      float influence = exp(-dot(r,r)/(radius*radius))*smoothstep(.01,.22,speed);
      vec2 velocity = texture(field,uv).xy;
      velocity.y-=fallSpeed();
      vec4 flow = texture(field,uv-velocity*dt/aspect());
      flow.xy *= exp(-2.65*dt);
      flow.xy += delta * (13.*influence/(1.+speed*.5));
      vec2 radial=(uv-orbit)*aspect();
      vec2 swirl=vec2(-radial.y,radial.x)*exp(-dot(radial,radial)*25.);
      flow.xy += dt*(15.*attraction(uv)+spin*24.*swirl);
      flow.z = min(1.,flow.z*exp(-2.05*dt)+length(delta)*8.*influence);
      result = flow;
    }`);
  const neighbors = `
    in vec2 uv;
    out vec4 result;
    void main(){
      vec4 l=textureOffset(field,uv,ivec2(-1,0)), r=textureOffset(field,uv,ivec2(1,0));
      vec4 b=textureOffset(field,uv,ivec2(0,-1)), t=textureOffset(field,uv,ivec2(0,1));
      result=texture(field,uv);
  `;
  // Temporarily store curl in alpha. Restore small eddies lost to grid smoothing.
  const curl = program(neighbors + `
      result.w=.5*(r.y-l.y-t.x+b.x);
    }`);
  const confine = program(neighbors + `
      vec2 gradient=vec2(abs(t.w)-abs(b.w),abs(l.w)-abs(r.w));
      result.xy+=dt*22.*result.w*gradient/(length(gradient)+.0001);
      result.w=0.;
    }`);
  const pressure = program(neighbors + `
      float divergence=.5*(r.x-l.x+t.y-b.y);
      result.w=(l.w+r.w+b.w+t.w-divergence)*.25;
    }`);
  const project = program(neighbors + `
      result.xy -= .5*vec2(r.w-l.w,t.w-b.w);
    }`);

  // Motes stay invisible until the pointer stirs the fluid.
  const advance = program(`
    in vec2 uv;
    out vec4 result;
    void main(){
      vec3 seed=random3(gl_FragCoord.xy);
      vec3 noise=random3(gl_FragCoord.yx+17.);
      // A loose shell around the hero supplies the plume. Clear space carries mostly light.
      float theta=seed.x*6.283185;
      vec2 ring=vec2(cos(theta),sin(theta)) * vec2(.475,.455);
      vec2 home=hero.xy+hero.zw*ring*(1.+.31*(seed.y+noise.y-1.));
      if(seed.z<.42) home=seed.xy;
      float depth=.1+.9*noise.z*noise.z;
      vec4 state=texture(particles,uv);
      vec2 pos=state.w==0.?home:state.xy;
      vec3 flow=texture(field,pos).xyz;
      float speed=length(flow.xy);
      float pickup=smoothstep(.015,.42,flow.z+.65*speed)*smoothstep(.06,.32,speed);
      float energy=max(pickup,state.z*exp(-dt*(1.35+.65*depth)));
      vec2 drift=vec2(sin(22.*pos.y+time+noise.x*5.),cos(25.*pos.x-time+seed.x*4.));
      vec2 velocity=flow.xy*mix(.54,1.33,depth)+drift*energy*.056;
      velocity+=attraction(pos)*3.8;
      velocity.y-=fallSpeed()*(.8+.6*depth);
      pos+=dt*velocity/aspect();
      if(energy<.035) pos=home;
      result=vec4(pos,energy,depth);
    }`);
  const glow = program(`
    in vec2 uv;
    out vec4 color;
    void main(){
      vec2 d=(uv-cursor)*aspect();
      vec3 flow=texture(field,uv).xyz;
      vec2 bend=d+.033*flow.xy;
      float core=exp(-dot(bend,bend)*128.);
      float halo=exp(-dot(d,d)*24.);
      float wake=flow.z;
      float sheen=smoothstep(.02,.7,length(flow.xy));
      float a=(.065*halo+.075*core)*exp(-5.*releaseAge)+.185*wake+.037*sheen;
      vec3 mint=mix(vec3(.08,.68,.68),vec3(.68,1.,.77),min(1.,.62*core+.56*wake));
      color=vec4(mint*a,a);
    }`);
  const sparkle = program(`
    in vec4 tint;
    out vec4 color;
    void main(){
      vec2 d=gl_PointCoord*2.-1.;
      float a=max(0.,1.-dot(d,d))*tint.a;
      color=vec4(tint.rgb*a,a);
    }`,`
    out vec4 tint;
    void main(){
      int width=textureSize(particles,0).x;
      ivec2 address=ivec2(gl_VertexID%width,gl_VertexID/width);
      vec4 p=texelFetch(particles,address,0);
      vec3 seed=random3(vec2(address)+91.);
      // Feather the edge so the trail disappears gently around the line art.
      vec2 pixel=p.xy*size/scale;
      float gap=1000.;
      for(int i=0; i<${artwork.length}; ++i){
        vec2 outside=max(abs(pixel-zones[i].xy)-zones[i].zw,0.);
        gap=min(gap,length(outside));
      }
      bool outer=random3(vec2(address)+.5).z<.42;
      float strength=p.z*smoothstep(.04,.32,p.z)*smoothstep(8.,34.,gap);
      strength*=mix(.42,1.,p.w)*(outer ? .21 : 1.);
      float pulse=.76+.24*sin(time*(2.+seed.y*3.)+seed.x*55.);
      tint=vec4(mix(vec3(.56,1.,.91),vec3(1.,.94,.78),smoothstep(.42,.94,seed.z)),
                strength*pulse*(.24+.76*seed.x));
      gl_Position=vec4(p.xy*2.-1.,0.,1.);
      gl_PointSize=max(1.,.85*scale*(1.1+1.52*seed.x*seed.x+1.1*p.w));
    }`);

  function buffer(width, height, exact) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, exact ? gl.RGBA32F : gl.RGBA16F, width, height);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, key, exact ? gl.NEAREST : gl.LINEAR);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, target, width, height };
  }
  const particleCount = 1843; // 5% of the original 192 x 192 particle grid.
  const side = Math.ceil(Math.sqrt(particleCount));
  const particles = [buffer(side,side,true), buffer(side,side,true)];
  let field = [], scale, quality = 1;
  function resize() {
    scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(3000000/(innerWidth*innerHeight))) * quality;
    canvas.width = Math.round(innerWidth*scale);
    canvas.height = Math.round(innerHeight*scale);
    updateZones = true;
    for (const item of field) {
      gl.deleteTexture(item.texture);
      gl.deleteFramebuffer(item.target);
    }
    const h = Math.round(176*quality);
    const width = Math.max(1, Math.round(h*innerWidth/Math.max(1,innerHeight)));
    field = [0,1].map(() => buffer(width, h, false));
  }
  let cursor = [-2,-2], previous = cursor, target = cursor;
  let time = 0, dt = 0, last = 0, slow = 0, frame = null;
  let movedAt = 0, idle = 0, lightLevel = 0;
  let orbit, spin = 0, velocity = [0,0];
  function moveLight(){
    previous = cursor;
    // Small integration steps keep the spring stable during slow frames.
    const steps = Math.ceil(dt*160), h = dt/steps;
    cursor = cursor.slice();
    for(let step=0; step<steps; step++){
      for(let i=0;i<2;i++){
        velocity[i] += h*(850*(target[i]-cursor[i])-35*velocity[i]);
        cursor[i] += h*velocity[i];
      }
    }
    // Signed angular motion around a trailing center distinguishes circles from flicks.
    orbit ??= previous;
    const ratio = innerWidth/innerHeight;
    const x=(cursor[0]-orbit[0])*ratio, y=cursor[1]-orbit[1];
    const turn=(x*velocity[1]-y*velocity[0]*ratio)/(x*x+y*y+.003);
    spin += (Math.tanh(turn*.19)-spin)*(1-Math.exp(-7*dt));
    orbit = orbit.map((v,i)=>v+(cursor[i]-v)*(1-Math.exp(-4*dt)));
  }
  function draw({id, uniforms:u}, pair) {
    const output = pair?.[1] || canvas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, output.target || null);
    gl.viewport(0,0,output.width,output.height);
    gl.useProgram(id);
    gl.uniform4fv(u.hero,hero);
    gl.uniform1i(u.particles,1);
    gl.uniform2f(u.size,canvas.width,canvas.height);
    gl.uniform2fv(u.cursor,cursor);
    gl.uniform2fv(u.previous,previous);
    gl.uniform2fv(u.orbit,orbit);
    gl.uniform1f(u.spin,spin);
    gl.uniform1f(u.releaseAge,Math.max(0,idle-.09));
    if (id === sparkle.id) gl.uniform4fv(u["zones[0]"],zones);
    gl.uniform1f(u.dt,dt);
    gl.uniform1f(u.time,time);
    gl.uniform1f(u.scale,scale);
    if (id === sparkle.id) gl.drawArrays(gl.POINTS,0,particleCount);
    else gl.drawArrays(gl.TRIANGLES,0,3);
    if (pair) {
      pair.reverse();
      gl.activeTexture(pair === field ? gl.TEXTURE0 : gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,pair[0].texture);
    }
  }
  function render(now) {
    idle = Math.max(0,(now-movedAt)/1000);
    if (idle >= 2) return stop();
    dt = last ? Math.max(.001, Math.min(.04,(now-last)/1000)) : 1/60;
    last = now;
    time += dt;
    slow = Math.max(0,slow+dt-.019);
    if (slow>.095 && quality===1) {
      quality=.68;
      edge.style.display="none";
      // Change output resolution without clearing the fluid mid-gesture.
      scale*=quality;
      canvas.width=Math.round(innerWidth*scale);
      canvas.height=Math.round(innerHeight*scale);
    }
    if (updateZones) measureArtwork();
    moveLight();
    const fade = Math.max(0,(idle-.15)/1.85);
    lightLevel = Math.min(1-fade*fade*(3-2*fade),lightLevel+(1-lightLevel)*(1-Math.exp(-12*dt)));
    edge.style.opacity = .36*lightLevel;
    canvas.style.opacity = lightLevel;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,particles[0].texture);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,field[0].texture);
    gl.disable(gl.BLEND);
    draw(transport,field);
    draw(curl,field);
    draw(confine,field);
    for (let i=0;i<(quality===1?8:4);i++) draw(pressure,field);
    draw(project,field);
    draw(advance,particles);
    draw(glow);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    if (quality===1 && (Math.abs(cursor[0]-previous[0])+Math.abs(cursor[1]-previous[1])>.00001 || lightDirty)) {
      const point = new DOMPoint(cursor[0]*innerWidth,(1-cursor[1])*innerHeight).matrixTransform(inverse);
      light.setAttribute("cx",point.x);
      light.setAttribute("cy",point.y);
      lightDirty = false;
    }
    draw(sparkle);
    frame = requestAnimationFrame(render);
  }
  document.body.style.isolation = "isolate";
  document.body.prepend(canvas);
  resize();
  window.addEventListener("resize",resize);
  let lightDirty = true;
  const invalidate = () => { updateZones = lightDirty = true; };
  const observer = new ResizeObserver(invalidate);
  artwork.forEach(element => observer.observe(element));
  window.addEventListener("scroll", invalidate, {passive:true});
  document.fonts.ready.then(invalidate);
  const dragObserver = new MutationObserver(invalidate);
  for (const icon of art.querySelectorAll("#doodles > g")) {
    dragObserver.observe(icon, {attributes:true, attributeFilter:["transform"]});
  }
  function follow({clientX, clientY}) {
    if (!enabled.matches || document.hidden) return;
    target = [clientX/innerWidth,1-clientY/innerHeight];
    movedAt = performance.now();
    if (cursor[0]===-2) { cursor=target; lightDirty=true; }
    if (frame === null) {
      canvas.hidden = false;
      edge.style.display = quality===1 ? "" : "none";
      invalidate();
      frame = requestAnimationFrame(render);
    }
  }
  window.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") follow(event);
  });
  // Passive touch events keep tracking during native scrolling.
  function followTouch(event) {
    if (event.touches.length === 1) follow(event.touches[0]);
  }
  window.addEventListener("touchstart", followTouch, {passive:true});
  window.addEventListener("touchmove", followTouch, {passive:true});
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    last = lightLevel = 0;
    cursor = target = [-2,-2];
    orbit = null;
    spin = 0;
    velocity = [0,0];
    canvas.hidden = true;
    edge.style.display = "none";
    // Resume with a clean field so an old trail cannot flash back into view.
    for (const buffer of [...field,...particles]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer.target);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  document.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") stop();
  });
  enabled.addEventListener("change",stop);
  document.addEventListener("visibilitychange",stop);
  stop();
})();
