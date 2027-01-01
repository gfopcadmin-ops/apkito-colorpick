(function(){
  const L = CFG.labels || {};
  const m = boot();
  m.innerHTML = `
  <div class="card">
    <div class="drop" id="drop"><b>🎨 ${esc(L.pick||'')}</b>${esc(L.pickHint||'')}</div>
    <div class="note" id="name"></div>
  </div>
  <div class="card">
    <h2>${esc(L.t2||'')}</h2>
    <div class="preview" style="background:#141c2b;padding:6px;min-height:140px"><canvas id="pv" style="width:100%;height:auto;max-height:none;border-radius:10px;touch-action:none"></canvas></div>
    <div style="display:flex;gap:12px;align-items:center;margin-top:12px">
      <div id="sw" style="width:64px;height:64px;border-radius:14px;background:#e4e7ec;border:1px solid #e4e7ec;flex:none"></div>
      <div style="flex:1;min-width:0">
        <div style="font-size:11px;font-weight:700;color:#98a2b3;letter-spacing:.6px">HEX</div>
        <div id="hex" style="font-size:22px;font-weight:800;letter-spacing:.4px">—</div>
        <div id="rgb" style="font-size:12px;color:#475467"></div>
        <div id="hsl" style="font-size:12px;color:#475467"></div>
      </div>
    </div>
    <button class="btn ghost" id="cp" style="margin-top:11px">${esc(L.copy||'')}</button>
    <div class="note" style="margin-top:8px">${esc(L.tap||'')}</div>
    <div class="note" id="pos"></div>
  </div>
  <div class="card">
    <h2 style="font-size:14px">${esc(L.recent||'')}</h2>
    <div id="rec" style="display:flex;gap:7px;flex-wrap:wrap;min-height:34px"></div>
    <div class="note" id="recempty">${esc(L.empty||'')}</div>
  </div>`;
  let img = null, imgW = 0, imgH = 0, work = null, PW = 0, PH = 0;
  let cur = null, recent = [];
  let px = -1, py = -1;

  function hex2(n){ n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16); }
  function toHex(c){ return '#' + hex2(c.r) + hex2(c.g) + hex2(c.b); }
  function rgb2hsl(r, g, b){
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0, l = (mx + mn) / 2;
    if(mx !== mn){
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if(mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if(mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return Math.round(h * 360) + '°, ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%';
  }
  function sampleAt(ix, iy){
    if(!work) return null;
    ix = Math.max(0, Math.min(imgW - 1, ix)); iy = Math.max(0, Math.min(imgH - 1, iy));
    try{
      const d = work.getContext('2d').getImageData(ix, iy, 1, 1).data;
      return {r: d[0], g: d[1], b: d[2], a: d[3]};
    }catch(e){ return null; }
  }
  function paint(){
    if(!work) return;
    const cv = $('#pv'), x = cv.getContext('2d');
    cv.width = PW; cv.height = PH;
    x.clearRect(0, 0, PW, PH);
    x.drawImage(work, 0, 0, PW, PH);
    if(px >= 0 && py >= 0){
      const sx = (px + 0.5) * PW / imgW, sy = (py + 0.5) * PH / imgH;
      x.lineWidth = 2; x.strokeStyle = 'rgba(0,0,0,.55)';
      x.beginPath(); x.arc(sx, sy, 12, 0, Math.PI * 2); x.stroke();
      x.lineWidth = 1.5; x.strokeStyle = '#ffffff';
      x.beginPath(); x.arc(sx, sy, 12, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.moveTo(sx - 18, sy); x.lineTo(sx - 6, sy); x.moveTo(sx + 6, sy); x.lineTo(sx + 18, sy);
      x.moveTo(sx, sy - 18); x.lineTo(sx, sy - 6); x.moveTo(sx, sy + 6); x.lineTo(sx, sy + 18); x.stroke();
    }
  }
  function show(){
    if(!cur) return;
    const hx = toHex(cur);
    $('#sw').style.background = hx;
    $('#hex').textContent = hx.toUpperCase();
    $('#rgb').textContent = 'rgb(' + cur.r + ', ' + cur.g + ', ' + cur.b + ')';
    $('#hsl').textContent = 'hsl(' + rgb2hsl(cur.r, cur.g, cur.b) + ')';
    $('#pos').textContent = 'x ' + px + ' · y ' + py + (cur.a < 255 ? ' · α ' + Math.round(cur.a / 2.55) + '%' : '');
  }
  function pushRecent(hx){
    recent = [hx].concat(recent.filter(function(h){ return h !== hx; })).slice(0, 10);
    renderRecent();
  }
  function renderRecent(){
    const box = $('#rec');
    box.innerHTML = recent.map(function(h){
      return '<button data-h="' + esc(h) + '" title="' + esc(h) + '" style="width:34px;height:34px;border-radius:10px;border:1px solid rgba(16,24,40,.12);background:' + esc(h) + ';cursor:pointer"></button>';
    }).join('');
    $$('button', box).forEach(function(b){
      b.onclick = function(){ copyText(b.dataset.h.toUpperCase()); };
    });
    $('#recempty').style.display = recent.length ? 'none' : 'block';
  }
  function pick(ix, iy, addRecent){
    const c = sampleAt(ix, iy);
    if(!c) return;
    px = ix; py = iy; cur = c;
    paint(); show();
    if(addRecent !== false) pushRecent(toHex(c));
  }
  function fromEvent(ev){
    const cv = $('#pv'), r = cv.getBoundingClientRect();
    const fx = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
    const fy = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
    return {x: Math.floor(fx * imgW), y: Math.floor(fy * imgH)};
  }
  const pv = $('#pv');
  let down = false;
  pv.addEventListener('pointerdown', function(ev){
    if(!work) return;
    down = true;
    try{ pv.setPointerCapture(ev.pointerId); }catch(e){}
    const p = fromEvent(ev); pick(p.x, p.y, true);
    ev.preventDefault();
  });
  pv.addEventListener('pointermove', function(ev){
    if(!work || !down) return;
    const p = fromEvent(ev); pick(p.x, p.y, false);
    ev.preventDefault();
  });
  function up(){ if(down){ down = false; if(cur) pushRecent(toHex(cur)); } }
  pv.addEventListener('pointerup', up);
  pv.addEventListener('pointercancel', up);
  function setSource(st){
    img = st; imgW = st.naturalWidth || st.width; imgH = st.naturalHeight || st.height;
    work = document.createElement('canvas'); work.width = imgW; work.height = imgH;
    work.getContext('2d').drawImage(st, 0, 0, imgW, imgH);
    const k = Math.min(1, 720 / Math.max(imgW, imgH));
    PW = Math.max(1, Math.round(imgW * k)); PH = Math.max(1, Math.round(imgH * k));
    px = -1; py = -1; cur = null; recent = [];
    $('#name').textContent = imgW + ' × ' + imgH + ' px · ' + (L.ready || '');
    $('#hex').textContent = '—'; $('#rgb').textContent = ''; $('#hsl').textContent = ''; $('#pos').textContent = '';
    $('#sw').style.background = '#e4e7ec';
    renderRecent();
    paint();
  }
  $('#drop').onclick = function(){
    pickFiles('image/*', false).then(function(fs){
      if(!fs.length) return;
      const f = fs[0];
      readImage(f).then(function(im){
        setSource(im);
        // start from the centre of the photo so the readout is never blank
        pick(Math.floor(imgW / 2), Math.floor(imgH / 2), true);
      }).catch(function(){ toast(T('err')); });
    });
  };
  $('#cp').onclick = function(){ if(cur) copyText(toHex(cur).toUpperCase()); };
  const D = CFG.demo || {};
  if(isDemo()){
    const st = sampleCanvas(1200, 800, D.label || 'APK');
    setSource(st);
    const pts = D.points || [[0.72, 0.3], [0.3, 0.62], [0.56, 0.78], [0.12, 0.22], [0.86, 0.55]];
    let i = 0;
    pts.forEach(function(p, idx){
      const c = sampleAt(Math.floor(p[0] * imgW), Math.floor(p[1] * imgH));
      if(c) recent.push(toHex(c));
    });
    recent = recent.filter(function(h, idx, a){ return a.indexOf(h) === idx; });
    if(pts[0]) pick(Math.floor(pts[0][0] * imgW), Math.floor(pts[0][1] * imgH), false);
    renderRecent();
  } else {
    $('#name').textContent = L.noimg || '';
    renderRecent();
  }
})();
