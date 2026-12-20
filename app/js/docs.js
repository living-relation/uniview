/* UniView document viewers: PDF, Word, JSON, text, CSV, images. Read-only. */
(function (G) {
  'use strict';
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const mk = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const TEXT = ['txt', 'md', 'log', 'xml', 'yaml', 'yml', 'ini', 'cfg', 'py', 'js', 'ts', 'html', 'css', 'gcode', 'nc', 'tap', 'dxf', 'svgtxt', 'c', 'h', 'cpp', 'toml', 'bat', 'ps1', 'sh'];
  const IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };
  const kinds = ext => ext === 'pdf' ? 'pdf' : ext === 'docx' ? 'docx' : ext === 'json' ? 'json' : ext === 'csv' || ext === 'tsv' ? 'csv' : IMG[ext] ? 'img' : TEXT.includes(ext) ? 'text' : null;

  function sanitize(html) {
    const d = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
    d.querySelectorAll('script,style,iframe,object,embed,link,meta,form,input,button').forEach(n => n.remove());
    d.querySelectorAll('*').forEach(n => { for (const a of Array.from(n.attributes)) { const v = a.value.trim().toLowerCase(); if (a.name.startsWith('on') || a.name === 'style' || ((a.name === 'href' || a.name === 'src') && !(v.startsWith('data:image/') || v.startsWith('http') || v.startsWith('#') || v.startsWith('mailto:')))) n.removeAttribute(a.name); } });
    return d.body.firstChild;
  }
  function jsonHtml(txt) {
    return esc(txt).replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g, (m, s, colon, b, n) => s ? (colon ? '<span class="jk">' + s + '</span>' + colon : '<span class="js">' + s + '</span>') : b ? '<span class="jb">' + b + '</span>' : '<span class="jn">' + n + '</span>');
  }

  /* returns {el, zoom(factor|'fit')} */
  async function open(name, ext, buf, need) {
    const kind = kinds(ext), el = mk('div'); let scale = 1, apply = () => { };
    const text = () => new TextDecoder().decode(buf);
    if (kind === 'pdf') {
      await need('pdf.worker.min.js'); await need('pdf.min.js');
      const pdfjs = G.pdfjsLib; pdfjs.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
      const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise, pages = [];
      const p1 = await pdf.getPage(1), v1 = p1.getViewport({ scale: 1 }); let base = 0;
      const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) render(en.target._i); }), { root: document.getElementById('doc'), rootMargin: '600px' });
      for (let i = 1; i <= pdf.numPages; i++) { const c = mk('canvas', 'page'); c._i = i; pages.push({ c, w: v1.width, h: v1.height, done: 0 }); el.appendChild(c); io.observe(c); }
      const size = () => pages.forEach(p => { p.c.style.width = p.w * base * scale + 'px'; p.c.style.height = p.h * base * scale + 'px'; });
      async function render(i) {
        const p = pages[i - 1], want = base * scale; if (p.done === want || p.busy) return; p.busy = true;
        try { const pg = await pdf.getPage(i), dpr = Math.min(2, G.devicePixelRatio || 1), vw = pg.getViewport({ scale: want * dpr }); p.w = vw.width / (want * dpr); p.h = vw.height / (want * dpr); const c = p.c; c.width = vw.width; c.height = vw.height; c.style.width = p.w * want + 'px'; c.style.height = p.h * want + 'px'; await pg.render({ canvasContext: c.getContext('2d'), viewport: vw }).promise; p.done = want; }
        finally { p.busy = false; if (p.done !== base * scale) render(i); }
      }
      apply = () => {
        if (!base) base = Math.min(1.6, (document.getElementById('doc').clientWidth - 40) / v1.width); size();
        const box = document.getElementById('doc').getBoundingClientRect();
        pages.forEach((p, i) => { const r = p.c.getBoundingClientRect(); if (r.bottom > box.top - 600 && r.top < box.bottom + 600) render(i + 1); });
      };
      el._info = pdf.numPages + ' page' + (pdf.numPages > 1 ? 's' : '');
    } else if (kind === 'docx') {
      await need('mammoth.browser.min.js');
      const r = await G.mammoth.convertToHtml({ arrayBuffer: buf }), s = mk('div', 'sheet'); s.appendChild(sanitize(r.value)); el.appendChild(s);
      apply = () => { s.style.zoom = scale; };
    } else if (kind === 'img') {
      const img = mk('img', 'page'); img.src = URL.createObjectURL(new Blob([buf], { type: IMG[ext] })); img.alt = name; el.appendChild(img);
      let nat = 0; img.onload = () => { nat = img.naturalWidth || 800; apply(); };
      apply = () => { if (nat) img.style.width = Math.min(nat, document.getElementById('doc').clientWidth - 40) * scale + 'px'; };
    } else if (kind === 'csv') {
      const rows = text().split(/\r?\n/).filter(Boolean).slice(0, 3000), sep = ext === 'tsv' ? '\t' : ',', s = mk('div', 'sheet'), t = mk('table');
      rows.forEach((ln, i) => { const tr = mk('tr'); (ln.match(sep === ',' ? /("([^"]|"")*"|[^,]*)(,|$)/g : /[^\t]*(\t|$)/g) || []).slice(0, -1).forEach(cell => { const td = mk(i ? 'td' : 'th'); td.textContent = cell.replace(/[,\t]$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'); tr.appendChild(td); }); t.appendChild(tr); });
      s.style.maxWidth = 'none'; s.appendChild(t); el.appendChild(s); apply = () => { s.style.zoom = scale; };
    } else {
      let txt = text(); const s = mk('div', 'sheet'), pre = mk('pre');
      if (kind === 'json') { try { txt = JSON.stringify(JSON.parse(txt), null, 2); } catch (e) { } if (txt.length < 1500000) pre.innerHTML = jsonHtml(txt); else pre.textContent = txt; }
      else pre.textContent = txt.length > 4000000 ? txt.slice(0, 4000000) + '\n… (file cut here: too long to show)' : txt;
      s.style.maxWidth = '1100px'; s.appendChild(pre); el.appendChild(s); apply = () => { pre.style.fontSize = 12.5 * scale + 'px'; };
    }
    return { el, info: el._info || '', zoom(f) { scale = f === 'fit' ? 1 : Math.max(0.2, Math.min(6, scale * f)); apply(); }, show() { apply(); } };
  }
  G.Docs = { open, kinds };
})(window);
