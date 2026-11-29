(() => {
  if (window.__adsterraEditorialObserver) return;
  const NATIVE_KEY = "ee40eacbb9e453c7778b8a616c4a477c";
  const UNITS = {
    wide: {key: "c28cd42f99bee569995c742639222090", width: 728, height: 90},
    rect: {key: "41fd364430090f4e142dd24f1dc040fd", width: 300, height: 250}
  };
  const mountAds = () => {
    const main = document.querySelector("main");
    if (!main || main.querySelector("[data-adsterra-slot]")) return false;
    const paragraphs = [...main.querySelectorAll("article p, main p")]
      .filter(p => p.textContent.trim().length > 45 && !p.closest("nav, footer, header, aside, [aria-label='Advertisement']"));
    if (!paragraphs.length) return false;
    const makeSlot = (kind) => {
      const slot = document.createElement("section");
      slot.dataset.adsterraSlot = kind;
      slot.setAttribute("aria-label", "Advertisement");
      slot.style.cssText = "box-sizing:border-box;width:100%;padding:20px 12px;margin:24px auto;text-align:center;clear:both;";
      const label = document.createElement("p");
      label.textContent = "ADVERTISEMENT";
      label.style.cssText = "font-size:11px;font-weight:600;letter-spacing:.12em;margin:0 0 10px;color:#777;";
      slot.append(label);
      return slot;
    };
    const makeBanner = () => {
      // 728x90 on desktop-width screens, 300x250 otherwise. Own frame avoids atOptions collisions.
      const u = window.matchMedia("(min-width: 820px)").matches ? UNITS.wide : UNITS.rect;
      const slot = makeSlot("banner");
      const frame = document.createElement("div");
      frame.style.cssText = "width:" + u.width + "px;max-width:100%;min-height:" + u.height + "px;margin:0 auto;display:flex;align-items:center;justify-content:center;overflow:hidden;";
      const f = document.createElement("iframe");
      f.title = "Advertisement";
      f.loading = "lazy";
      f.width = String(u.width);
      f.height = String(u.height);
      f.style.cssText = "display:block;border:0;max-width:100%;margin:0 auto;";
      f.setAttribute("scrolling", "no");
      f.srcdoc = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><script>var atOptions={key:\'' + u.key + '\',format:\'iframe\',height:' + u.height + ',width:' + u.width + ',params:{}};<\/script><script src="https://bauval.org/22/' + u.key + '"><\/script></body></html>';
      frame.append(f);
      slot.append(frame);
      return slot;
    };
    const makeNative = () => {
      const slot = makeSlot("native");
      const box = document.createElement("div");
      box.id = "container-" + NATIVE_KEY;
      const s = document.createElement("script");
      s.async = true;
      s.setAttribute("data-cfasync", "false");
      s.setAttribute("fetchpriority", "high");
      s.src = "https://bauval.org/21/" + NATIVE_KEY;
      slot.append(box);
      return {slot, script: s};
    };
    // Banner after the second paragraph.
    paragraphs[paragraphs.length >= 3 ? 1 : 0].insertAdjacentElement("afterend", makeBanner());
    // Native banner near the end of the article body, before the closing section.
    const article = main.querySelector("article") || main;
    const n = makeNative();
    const heads = [...article.querySelectorAll("h2")];
    const last = heads.length > 1 ? heads[heads.length - 1] : null;
    if (last) last.insertAdjacentElement("beforebegin", n.slot); else article.appendChild(n.slot);
    n.slot.appendChild(n.script);
    return true;
  };
  if (mountAds()) return;
  const observer = new MutationObserver(() => {
    if (mountAds()) {
      observer.disconnect();
      window.__adsterraEditorialObserver = null;
    }
  });
  window.__adsterraEditorialObserver = observer;
  observer.observe(document.documentElement, {childList:true,subtree:true});
  window.setTimeout(() => { observer.disconnect(); window.__adsterraEditorialObserver = null; }, 15000);
})();
