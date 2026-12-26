(() => {
  const layer = document.querySelector(".ambient");
  if (!layer) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const palettes = [
    [[65,88,255],[147,76,255],[255,176,32]],
    [[112,70,245],[238,86,157],[65,139,255]],
    [[27,168,159],[80,108,255],[171,87,244]],
    [[245,153,48],[224,88,119],[55,137,245]],
    [[65,88,255],[147,76,255],[255,176,32]]
  ];
  const clamp = n => Math.max(0, Math.min(1, n));
  const progress = () => {
    const range = document.documentElement.scrollHeight - window.innerHeight;
    return range > 0 ? clamp(window.scrollY / range) : 0;
  };
  const mix = (a,b,t) => a.map((v,i) => Math.round(v + (b[i]-v)*t)).join(" ");
  const unit = (n,u) => n.toFixed(2) + u;
  let current = progress();
  let target = current;
  let frame = 0;

  function paint(p) {
    const index = Math.min(palettes.length-2, Math.floor(p*(palettes.length-1)));
    const fraction = p*(palettes.length-1)-index;
    const a = palettes[index], b = palettes[index+1];
    const set = (name,value) => layer.style.setProperty("--ambient-"+name,value);
    set("a",mix(a[0],b[0],fraction));
    set("b",mix(a[1],b[1],fraction));
    set("c",mix(a[2],b[2],fraction));
    set("ax",unit(26*Math.sin(p*5.2),"vw"));
    set("ay",unit(44*p,"vh"));
    set("bx",unit(-22*Math.sin(p*4.1),"vw"));
    set("by",unit(-35*p,"vh"));
    set("cx",unit(24*Math.cos(p*5)-24,"vw"));
    set("cy",unit(-42*p,"vh"));
    set("grid-y",unit(-10*p,"vh"));
    set("grid-r",unit(7*p,"deg"));
    set("rx",unit(-28*p,"vw"));
    set("ry",unit(22*Math.sin(p*5.5),"vh"));
    set("r",unit(120*p,"deg"));
    set("scale",(1+.16*Math.sin(p*6)).toFixed(3));
  }
  function tick() {
    frame = 0;
    if (reduced.matches) { current = 0; paint(0); return; }
    current += (target-current)*.085;
    if (Math.abs(target-current)<.00015) current=target;
    paint(current);
    if (current!==target && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function update() {
    target=progress();
    if (reduced.matches) { current=0; paint(0); return; }
    if (!frame && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function motionChanged() {
    if (frame) cancelAnimationFrame(frame);
    frame=0;
    current=reduced.matches ? 0 : progress();
    target=current;
    paint(current);
  }
  window.addEventListener("scroll",update,{passive:true});
  window.addEventListener("resize",update,{passive:true});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)update()});
  reduced.addEventListener("change",motionChanged);
  if ("ResizeObserver" in window) new ResizeObserver(update).observe(document.body);
  motionChanged();
})();
