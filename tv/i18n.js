/* My-Brand-TV languages, shared by the TV page, the phone remote and the cleaner page. The list of languages is
   tv/lang/languages.js (load it first). Each language has its own file, loaded only when that language is picked,
   so more languages cost nothing until they're used. The English text is the key, so a text with no translation
   simply stays in English. Pages translate their fixed text automatically: text nodes and a few attributes as
   written, and elements marked data-i18n as a whole, for sentences with bold words inside (data-i18n="name" names
   the key; empty, the inner HTML is the key). Text built from values goes through t() with {placeholders}. */
(function (root) {
  "use strict";
  var LIST = root.MBTV_LANGS || [{ code: "en", name: "English", rtl: false, locale: "" }];
  var BY = {};
  LIST.forEach(function (l) { BY[l.code] = l; });
  var LANGS = LIST.map(function (l) { return [l.code, l.name]; });
  var DICT = {};                      // code -> { English: translation }, filled by the language files
  var ATTRS = ["placeholder", "data-tip", "title", "aria-label"];
  var SKIP = "[data-i18n],[data-i18n-skip],script,style,code,pre,textarea";
  var lang = "en", wanted = "en", folders = [], loading = {};

  function key(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  // a language file calls this: MBTV_I18N.add("fr", { "English": "Français", ... })
  function add(code, dict) {
    if (!BY[code] || code === "en") return;
    var d = DICT[code] || (DICT[code] = {});
    for (var k in dict) d[key(k)] = dict[k];
  }
  function lookup(k) { return lang !== "en" && DICT[lang] && DICT[lang][k] || null; }
  function t(s, vars) {
    var r = lookup(key(s)) || key(s);
    if (vars) r = r.replace(/\{(\w+)\}/g, function (m, n) { return n in vars ? String(vars[n]) : m; });
    return r;
  }
  function rtl() { return !!(BY[lang] && BY[lang].rtl); }
  // for toLocale*String; English as the device has it
  function locale() { return BY[lang] && BY[lang].locale || []; }

  // ---- automatic translation of a page's own text. Each node remembers its English (__en) and what was
  // written last (__tr): when the page writes new text, that becomes the new English.
  function text(n) {
    var p = n.parentElement, v = n.nodeValue;
    if (!p || p.closest(SKIP)) return;
    if (n.__tr !== v) n.__en = v;
    var en = n.__en, k = key(en), tr = /[A-Za-z]/.test(k) ? lookup(k) : null;
    var out = tr ? en.match(/^\s*/)[0] + tr + en.match(/\s*$/)[0] : en;
    n.__tr = out;
    if (out !== v) n.nodeValue = out;
  }
  function attr(el, name) {
    var v = el.getAttribute(name);
    if (v == null) return;
    var en = el.__ena || (el.__ena = {}), tr = el.__tra || (el.__tra = {});
    if (tr[name] !== v) en[name] = v;
    var out = lookup(key(en[name])) || en[name];
    tr[name] = out;
    if (out !== v) el.setAttribute(name, out);
  }
  function html(el) {
    if (el.__trh !== el.innerHTML) el.__enh = el.innerHTML;
    var out = lookup(el.getAttribute("data-i18n") || key(el.__enh)) || el.__enh;   // data-i18n="name" names its key
    if (out !== el.innerHTML) el.innerHTML = out;
    el.__trh = el.innerHTML;          // as the browser serialises it, so the next check compares like with like
  }
  function translate(node) {
    if (!node) return;
    if (node.nodeType === 3) return text(node);
    if (node.nodeType !== 1) return;
    var marked = node.closest("[data-i18n]");
    if (marked) return html(marked);
    Array.prototype.forEach.call(node.querySelectorAll("[data-i18n]"), html);
    var sel = ATTRS.map(function (a) { return "[" + a + "]"; }).join(",");
    var withAttr = Array.prototype.slice.call(node.querySelectorAll(sel));
    if (node.matches(sel)) withAttr.push(node);
    withAttr.forEach(function (el) { ATTRS.forEach(function (a) { if (el.hasAttribute(a)) attr(el, a); }); });
    var w = document.createTreeWalker(node, 4, null, false), n;
    while ((n = w.nextNode())) text(n);
  }
  // keep translating whatever the page renders later
  function observe(rootEl) {
    if (!window.MutationObserver) return;
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === "characterData") return translate(m.target);
        if (m.type === "attributes") return attr(m.target, m.attributeName);
        var host = m.target.closest && m.target.closest("[data-i18n]");
        if (host) return html(host);
        Array.prototype.forEach.call(m.addedNodes, translate);
      });
    }).observe(rootEl, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  // ---- loading a language's files: the page says which folders hold them (from("lang/") on the TV page)
  function from(list) { folders = [].concat(list); }
  function script(src) {
    if (loading[src]) return loading[src];
    return (loading[src] = new Promise(function (done) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { done(true); };
      s.onerror = function () { delete loading[src]; done(false); };   // stays in English; a later pick tries again
      document.head.appendChild(s);
    }));
  }
  function valid(l) { return !!BY[l]; }
  // switches the page to a language once its files are in; resolves with the language in use.
  // A pick made while an earlier one is still loading wins.
  function setLang(l, rootEl) {
    wanted = valid(l) ? l : "en";
    var mine = wanted;
    var ready = mine === "en" ? Promise.resolve() : Promise.all(folders.map(function (f) { return script(f + mine + ".js"); }));
    return ready.then(function () {
      if (mine !== wanted) return lang;
      lang = mine;
      var de = document.documentElement;
      de.lang = lang;
      de.dir = rtl() ? "rtl" : "ltr";
      translate(rootEl || document.body);
      return lang;
    });
  }

  root.MBTV_I18N = { LANGS: LANGS, add: add, t: t, from: from, setLang: setLang, valid: valid, translate: translate,
                     observe: observe, rtl: rtl, locale: locale, lang: function () { return lang; } };
})(window);
