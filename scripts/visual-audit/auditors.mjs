/**
 * Self-contained DOM & layout audit function executed inside the target page via CDP Runtime.evaluate.
 * Returns structured findings with severities: 'error' | 'warn'.
 */
export function getBrowserAuditExpression(isMobile) {
  return `(() => {
    const isMobile = ${isMobile ? 'true' : 'false'};
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const issues = [];

    const labelOf = (el) => {
      const t = (el.textContent || '').replace(/\\s+/g, ' ').trim();
      const aria = el.getAttribute('aria-label') || el.getAttribute('title') || '';
      const cls = typeof el.className === 'string' ? el.className.split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : '';
      return (t ? t.slice(0, 32) : aria ? aria.slice(0, 32) : el.tagName.toLowerCase()) + (cls ? ' (.' + cls + ')' : '');
    };

    const isVisible = (el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.05) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    const isClippedByAncestor = (el) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let p = el.parentElement;
      while (p && p !== document.body) {
        const st = window.getComputedStyle(p);
        if (st.overflowX !== 'visible' || st.overflowY !== 'visible') {
          const pr = p.getBoundingClientRect();
          if (cx < pr.left + 1 || cx > pr.right - 1 || cy < pr.top + 1 || cy > pr.bottom - 1) {
            return true;
          }
        }
        p = p.parentElement;
      }
      return false;
    };

    const isInsideScrollContainer = (el) => {
      let p = el.parentElement;
      while (p && p !== document.body) {
        const st = window.getComputedStyle(p);
        if ((st.overflowX === 'auto' || st.overflowX === 'scroll' || st.overflowY === 'auto' || st.overflowY === 'scroll') &&
            (p.scrollWidth > p.clientWidth + 2 || p.scrollHeight > p.clientHeight + 2)) {
          return true;
        }
        p = p.parentElement;
      }
      return false;
    };

    // 1. Horizontal document overflow
    const docOverflow = document.documentElement.scrollWidth - vw;
    if (docOverflow > 2) {
      issues.push({
        type: 'overflow-x',
        severity: 'error',
        message: 'Document horizontal overflow of ' + Math.round(docOverflow) + 'px (scrollWidth=' + document.documentElement.scrollWidth + ', viewport=' + vw + ')',
      });
    }

    // Collect visible interactive elements
    const candidates = [...document.querySelectorAll('button, a[href], [role="button"], [role="tab"]')].filter(isVisible);

    // 2. Off-screen / clipped buttons (outside horizontal scroll carousels)
    const rects = [];
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      if (r.top >= vh || r.bottom <= 0) continue; // vertically scrolled out of fold
      if (isClippedByAncestor(el)) continue; // scrolled off inside overflow container
      rects.push({ el, r, label: labelOf(el) });

      if (!isInsideScrollContainer(el)) {
        if (r.left < -2 || r.right > vw + 2) {
          issues.push({
            type: 'clipped-x',
            severity: 'error',
            element: labelOf(el),
            message: 'Interactive element clipped horizontally (left=' + Math.round(r.left) + ', right=' + Math.round(r.right) + ', vw=' + vw + ')',
          });
        }
      }

      // 3. Mobile touch target check (< 28px flagged)
      if (isMobile && (r.width < 26 || r.height < 26)) {
        issues.push({
          type: 'small-target',
          severity: 'warn',
          element: labelOf(el),
          message: 'Small mobile touch target: ' + Math.round(r.width) + '×' + Math.round(r.height) + 'px',
        });
      }

      // 4. Short button text wrapping awkwardly onto multiple lines (text nodes only, ignores icon+label layouts)
      const txt = (el.textContent || '').replace(/\\s+/g, ' ').trim();
      if (txt.length > 0 && txt.length <= 18 && !el.querySelector('div, br')) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let wrapped = false;
        let node;
        while ((node = walker.nextNode())) {
          if (!(node.nodeValue || '').trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const lineRects = [...range.getClientRects()].filter((lr) => lr.width > 2 && lr.height > 4);
          const distinctTops = new Set(lineRects.map((lr) => Math.round(lr.top / 8)));
          if (distinctTops.size > 1) {
            wrapped = true;
            break;
          }
        }
        if (wrapped && el.tagName === 'BUTTON') {
          issues.push({
            type: 'text-wrap',
            severity: 'warn',
            element: labelOf(el),
            message: 'Short button text wrapped onto multiple lines (' + Math.round(r.width) + '×' + Math.round(r.height) + 'px)',
          });
        }
      }

      // 5. Clickability / pointer-events obstruction check (catches TRIK-39-type bugs)
      const cx = Math.min(vw - 1, Math.max(0, r.left + r.width / 2));
      const cy = Math.min(vh - 1, Math.max(0, r.top + r.height / 2));
      if (r.width >= 16 && r.height >= 16 && cx > 0 && cy > 0 && cx < vw && cy < vh) {
        const hit = document.elementFromPoint(cx, cy);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
          const elStyle = window.getComputedStyle(el);
          const msg = elStyle.pointerEvents === 'none'
            ? 'Element has pointer-events: none (unclickable!)'
            : 'Center point occluded by ' + labelOf(hit);
          issues.push({
            type: 'unclickable',
            severity: 'error',
            element: labelOf(el),
            message: msg,
          });
        }
      }
    }

    // 6. Pairwise overlap between sibling/unrelated visible interactive controls
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const ix = Math.max(0, Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left));
        const iy = Math.max(0, Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top));
        const area = ix * iy;
        if (area > 40) {
          issues.push({
            type: 'overlap',
            severity: 'error',
            element: a.label + ' × ' + b.label,
            message: 'Controls overlap by ' + Math.round(ix) + '×' + Math.round(iy) + 'px',
          });
        }
      }
    }

    // Deduplicate identical messages
    const seen = new Set();
    const deduped = [];
    for (const iss of issues) {
      const k = iss.type + '|' + (iss.element || '') + '|' + iss.message;
      if (!seen.has(k)) {
        seen.add(k);
        deduped.push(iss);
      }
    }

    return {
      url: location.href,
      viewport: { width: vw, height: vh, isMobile },
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      interactiveCount: rects.length,
      issues: deduped.slice(0, 40),
    };
  })()`;
}
