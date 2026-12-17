/* Jutar Bazar admin photo editor (from Mithu Vhai v5.4): crop, zoom, move, rotate, brightness/contrast, many photos per product */
(function () {
  'use strict';
  var css = '.mvc{position:fixed;inset:0;z-index:100;background:rgba(10,14,12,.82);display:flex;align-items:center;justify-content:center;padding:12px}'
    + '.mvc-b{background:#fff;border-radius:18px;width:min(560px,100%);max-height:100%;overflow:auto;padding:14px 16px 16px;box-shadow:0 30px 80px rgba(0,0,0,.4)}'
    + '.mvc-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.mvc-h b{font-size:17px}.mvc-h small{color:#6c6863}'
    + '.mvc-st{position:relative;background:repeating-conic-gradient(#eee 0 25%,#fafafa 0 50%) 0 0/20px 20px;border-radius:12px;overflow:hidden;touch-action:none;cursor:grab;user-select:none}'
    + '.mvc-st canvas{display:block;width:100%;height:auto}.mvc-st:active{cursor:grabbing}'
    + '.mvc-r{display:grid;grid-template-columns:92px 1fr;align-items:center;gap:10px;margin-top:10px;font-size:14px}.mvc-r input[type=range]{width:100%;accent-color:#e5131d}'
    + '.mvc-t{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.mvc-t button,.mvc-f button{border:1px solid #e3ded6;background:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}'
    + '.mvc-t button.on{background:#e5131d;color:#fff;border-color:#e5131d}'
    + '.mvc-f{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:8px;margin-top:14px}.mvc-f .ok{background:#e5131d;color:#fff;border-color:#e5131d}.mvc-f .x{color:#b3261e}'
    + '.mvc-hint{font-size:12.5px;color:#6c6863;margin:8px 0 0}'
    + '.pm-it{position:relative}.pm-it .pm-a{display:flex;gap:4px;padding:6px;background:#fff;flex-wrap:wrap}.pm-a button,.pm-a label{border:1px solid #e3ded6;background:#fff;border-radius:8px;padding:3px 8px;font:inherit;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:3px}'
    + '.pm-a .pm-x{color:#b3261e}.pm-it.off{opacity:.35}.pm-it.off .pm-x{opacity:1}.pm-new{position:absolute;top:6px;left:6px;background:#e5131d;color:#fff;font-size:11px;font-weight:700;border-radius:6px;padding:1px 7px}'
    + '.pm-main{position:absolute;top:6px;right:6px;background:#111;color:#fff;font-size:11px;font-weight:700;border-radius:6px;padding:1px 7px;display:none}.pm-it.is-main .pm-main{display:block}'
    + '.cp-prev{max-width:220px;max-height:160px;border-radius:10px;display:block;margin:8px 0;border:1px solid #e3ded6}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function loadImg(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }

  // open the editor; resolves with a Blob, 'orig' (use as it is) or null (cancel)
  function edit(src, opt) {
    opt = opt || {};
    return loadImg(src).then(function (img) {
      return new Promise(function (resolve) {
        var ratio = opt.ratio || img.naturalWidth / img.naturalHeight;
        var OW = opt.ratio ? 1200 : Math.min(1600, img.naturalWidth), OH = Math.round(OW / ratio);
        var keepAlpha = !!opt.png;
        var m = document.createElement('div'); m.className = 'mvc';
        m.innerHTML = '<div class="mvc-b"><div class="mvc-h"><b>ছবি ঠিক করুন</b><small>' + (opt.ratio ? 'মাপ ১:১ (সাইটের ছবির মাপ)' : 'মাপ আগের মতো') + '</small></div>'
          + '<div class="mvc-st"><canvas></canvas></div>'
          + '<p class="mvc-hint">আঙুল / মাউস দিয়ে টেনে সরান, দুই আঙুলে বা স্লাইডারে ছোট-বড় করুন।</p>'
          + '<div class="mvc-r"><span>জুম</span><input type="range" min="20" max="400" value="100" data-z></div>'
          + '<div class="mvc-r"><span>উজ্জ্বলতা</span><input type="range" min="60" max="150" value="100" data-br></div>'
          + '<div class="mvc-r"><span>কনট্রাস্ট</span><input type="range" min="60" max="150" value="100" data-ct></div>'
          + '<div class="mvc-t"><button type="button" data-fit>পুরো জুতা দেখান</button><button type="button" data-fill>ঘর ভরাট</button><button type="button" data-rot>↻ ঘোরান</button>'
          + (keepAlpha ? '' : '<button type="button" data-bg="#ffffff" class="on">সাদা ব্যাকগ্রাউন্ড</button><button type="button" data-bg="#efebe5">স্টুডিও ব্যাকগ্রাউন্ড</button>') + '<button type="button" data-reset>আগের মতো</button></div>'
          + '<div class="mvc-f"><button type="button" class="x" data-cancel>বাতিল</button><button type="button" data-orig>যেমন আছে</button><button type="button" class="ok" data-ok>✓ ঠিক আছে</button></div></div>';
        document.body.appendChild(m);
        var cv = m.querySelector('canvas'), ctx = cv.getContext('2d'), stg = m.querySelector('.mvc-st');
        var PW = 600, PH = Math.round(PW / ratio); cv.width = PW; cv.height = PH;
        var rot = 0, bg = '#ffffff', br = 100, ct = 100, sc = 1, x = 0, y = 0, base = 1;
        function dims() { var r = rot % 180 !== 0; return [r ? img.naturalHeight : img.naturalWidth, r ? img.naturalWidth : img.naturalHeight]; }
        function fit(fill) { var d = dims(); base = (fill ? Math.max : Math.min)(PW / d[0], PH / d[1]); sc = 1; x = 0; y = 0; zr.value = 100; draw(); }
        function paint(c, W, H, k) {
          var d = dims(), s = base * sc * k;
          c.save(); c.clearRect(0, 0, W, H);
          if (!keepAlpha) { c.fillStyle = bg; c.fillRect(0, 0, W, H); }
          c.translate(W / 2 + x * k, H / 2 + y * k); c.rotate(rot * Math.PI / 180);
          c.filter = 'brightness(' + br + '%) contrast(' + ct + '%)';
          c.drawImage(img, -img.naturalWidth * s / 2, -img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s);
          c.restore(); void d;
        }
        function draw() { paint(ctx, PW, PH, 1); }
        var zr = m.querySelector('[data-z]');
        zr.oninput = function () { sc = zr.value / 100; draw(); };
        m.querySelector('[data-br]').oninput = function () { br = +this.value; draw(); };
        m.querySelector('[data-ct]').oninput = function () { ct = +this.value; draw(); };
        m.querySelector('[data-fit]').onclick = function () { fit(false); };
        m.querySelector('[data-fill]').onclick = function () { fit(true); };
        m.querySelector('[data-rot]').onclick = function () { rot = (rot + 90) % 360; fit(false); };
        m.querySelector('[data-reset]').onclick = function () { rot = 0; br = ct = 100; m.querySelector('[data-br]').value = m.querySelector('[data-ct]').value = 100; fit(false); };
        m.querySelectorAll('[data-bg]').forEach(function (b) { b.onclick = function () { bg = b.dataset.bg; m.querySelectorAll('[data-bg]').forEach(function (z) { z.classList.toggle('on', z === b); }); draw(); }; });
        // drag + pinch
        var pts = {}, last = null, pd = 0;
        function k() { return PW / stg.getBoundingClientRect().width; }
        stg.addEventListener('pointerdown', function (e) { stg.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; last = [e.clientX, e.clientY]; pd = 0; });
        stg.addEventListener('pointermove', function (e) {
          if (!pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY];
          var ids = Object.keys(pts);
          if (ids.length >= 2) { var a = pts[ids[0]], b = pts[ids[1]], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) { sc = Math.max(.2, Math.min(4, sc * dd / pd)); zr.value = Math.round(sc * 100); draw(); } pd = dd; return; }
          if (last) { x += (e.clientX - last[0]) * k(); y += (e.clientY - last[1]) * k(); last = [e.clientX, e.clientY]; draw(); }
        });
        function up(e) { delete pts[e.pointerId]; last = null; pd = 0; }
        stg.addEventListener('pointerup', up); stg.addEventListener('pointercancel', up);
        stg.addEventListener('wheel', function (e) { e.preventDefault(); sc = Math.max(.2, Math.min(4, sc * (e.deltaY < 0 ? 1.08 : .92))); zr.value = Math.round(sc * 100); draw(); }, { passive: false });
        function close(v) { m.remove(); resolve(v); }
        m.querySelector('[data-cancel]').onclick = function () { close(null); };
        m.querySelector('[data-orig]').onclick = function () { close('orig'); };
        m.querySelector('[data-ok]').onclick = function () {
          var oc = document.createElement('canvas'); oc.width = OW; oc.height = OH; paint(oc.getContext('2d'), OW, OH, OW / PW);
          oc.toBlob(function (b) { close(b); }, keepAlpha ? 'image/png' : 'image/jpeg', .9);
        };
        fit(false);
      });
    });
  }
  window.JBPhoto = { edit: edit };
})();
