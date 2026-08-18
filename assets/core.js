/* ============================================================
   《替》 — 核心逻辑：进度、线索本、密码闸门
   纯前端，进度存 localStorage。
   ============================================================ */
(function (w) {
  'use strict';

  var KEY = 'ti.save.v1';

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
    catch (e) { return {}; }
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }

  var S = load();
  S.flags  = S.flags  || {};
  S.clues  = S.clues  || [];
  S.visits = S.visits || 0;
  S.first  = S.first  || Date.now();

  var CY = {

    /* ---------- 进度 ---------- */
    has:    function (k) { return !!S.flags[k]; },
    unlock: function (k) { if (!S.flags[k]) { S.flags[k] = Date.now(); save(S); } },
    all:    function ()  { return S; },
    reset:  function ()  { localStorage.removeItem(KEY); location.reload(); },

    /* 需要某个 flag 才能进这一页，否则退回去 */
    gate: function (flag, back) {
      if (!this.has(flag)) { location.replace(back || 'index.html'); }
    },

    /* ---------- 线索本 ---------- */
    note: function (id, title, text) {
      for (var i = 0; i < S.clues.length; i++) if (S.clues[i].id === id) return false;
      S.clues.push({ id: id, t: title, x: text, at: Date.now() });
      save(S);
      paintBtn(true);
      toast('线索已记下 · ' + title);
      return true;
    },
    clues: function () { return S.clues.slice(); },

    /* ---------- 密码闸门 ----------
       opt: { mount, answer|check, placeholder, len, label,
              hint:[{after:2,text:'…'}], onPass, msgWrong }        */
    lock: function (opt) {
      var host = typeof opt.mount === 'string' ? document.querySelector(opt.mount) : opt.mount;
      if (!host) return;
      var tries = 0;

      host.classList.add('gate');
      host.innerHTML =
        '<div class="gate__row">' +
          '<input type="text" autocomplete="off" spellcheck="false"' +
            (opt.len ? ' maxlength="' + opt.len + '"' : '') +
            ' placeholder="' + (opt.placeholder || '') + '">' +
          '<button type="button">' + (opt.label || '确定') + '</button>' +
        '</div>' +
        '<div class="gate__msg"></div>';

      var inp = host.querySelector('input');
      var btn = host.querySelector('button');
      var msg = host.querySelector('.gate__msg');

      function fail() {
        tries++;
        host.classList.remove('shake'); void host.offsetWidth; host.classList.add('shake');
        msg.className = 'gate__msg err';
        msg.textContent = (typeof opt.msgWrong === 'function')
          ? opt.msgWrong(tries, inp.value.trim())
          : (opt.msgWrong || '密码不正确。');
        if (opt.hint) {
          for (var i = 0; i < opt.hint.length; i++) {
            if (tries === opt.hint[i].after) {
              setTimeout(function (t) { return function () {
                msg.className = 'gate__msg hint'; msg.textContent = t;
              }; }(opt.hint[i].text), 1400);
            }
          }
        }
      }

      function go() {
        var v = inp.value.trim();
        if (!v) return;
        var ok = opt.check ? opt.check(v, tries)
                           : (v.toLowerCase() === String(opt.answer).toLowerCase());
        if (ok) {
          msg.className = 'gate__msg ok';
          msg.textContent = opt.msgPass || '正在打开…';
          inp.disabled = btn.disabled = true;
          setTimeout(function () { opt.onPass && opt.onPass(v); }, 700);
        } else { fail(); }
      }

      btn.addEventListener('click', go);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      setTimeout(function () { inp.focus(); }, 260);
    },

    /* ---------- 逐字打出（录音逐字稿、回忆片段） ---------- */
    type: function (el, text, speed, done) {
      el = typeof el === 'string' ? document.querySelector(el) : el;
      var i = 0; speed = speed || 46;
      (function step() {
        if (i > text.length) { done && done(); return; }
        el.textContent = text.slice(0, i++);
        setTimeout(step, text[i - 1] === '\n' ? speed * 6 : speed);
      })();
    },

    /* ---------- 访问计数（结局用） ---------- */
    visit: function () { S.visits++; save(S); return S.visits; },
    visitCount: function () { return S.visits; },
    daysSince: function () { return Math.floor((Date.now() - S.first) / 86400000); }
  };

  /* ---------- 线索本 UI ---------- */
  var btnEl, panelEl, toastEl;

  function paintBtn(isNew) {
    if (!btnEl) return;
    if (isNew) {
      btnEl.classList.add('has-new');
    }
  }

  function toast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  function buildUI() {
    if (document.getElementById('cluebtn')) return;

    btnEl = document.createElement('button');
    btnEl.id = 'cluebtn';
    btnEl.type = 'button';
    btnEl.title = '线索本';
    btnEl.innerHTML = '录<span class="dot"></span>';
    document.body.appendChild(btnEl);

    toastEl = document.createElement('div');
    toastEl.id = 'cluetoast';
    document.body.appendChild(toastEl);

    panelEl = document.createElement('div');
    panelEl.id = 'cluepanel';
    document.body.appendChild(panelEl);

    btnEl.addEventListener('click', function () {
      render();
      panelEl.classList.add('open');
      btnEl.classList.remove('has-new');
    });
    panelEl.addEventListener('click', function (e) {
      if (e.target === panelEl || e.target.classList.contains('close')) {
        panelEl.classList.remove('open');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') panelEl.classList.remove('open');
    });
  }

  function render() {
    var c = CY.clues();
    var body = c.length
      ? c.map(function (o) {
          return '<div class="item"><b>' + o.t + '</b><p>' + o.x + '</p></div>';
        }).join('')
      : '<div class="empty">还没有记下任何东西。<br>看到觉得不对劲的地方，多停一会儿。</div>';

    panelEl.innerHTML =
      '<button class="close" type="button">关闭</button>' +
      '<div class="sheet"><h3>线 索 本</h3>' +
      '<div class="sub">共 ' + c.length + ' 条 · 你替她记着</div>' + body +
      '<div style="margin-top:34px;padding-top:18px;border-top:1px solid rgba(0,0,0,.13)">' +
        '<button type="button" id="cy-reset" style="background:none;border:1px solid rgba(0,0,0,.2);' +
        'color:#6b6459;font-size:11.5px;padding:6px 14px;border-radius:2px;font-family:inherit">' +
        '清空进度，从头开始</button></div>' +
      '</div>';
    var rb = panelEl.querySelector('#cy-reset');
    rb.addEventListener('click', function () {
      if (rb.dataset.sure) { CY.reset(); return; }
      rb.dataset.sure = '1';
      rb.textContent = '确定？所有解开的东西都会关回去。';
    });
  }


  /* 玩家自己圈重点：任何带 data-clue 的元素，点一下入账 */
  function wireMarks() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-clue]') : null;
      if (!t) return;
      var id = t.getAttribute('data-clue');
      var ok = CY.note(id, t.getAttribute('data-t') || '一处细节',
                           t.getAttribute('data-x') || t.textContent.trim());
      t.classList.add('marked');
      if (!ok) toast('这条已经记过了');
    });
    // 已记过的，进页面时就点亮
    var ids = {}; CY.clues().forEach(function (c) { ids[c.id] = 1; });
    document.querySelectorAll('[data-clue]').forEach(function (el) {
      if (ids[el.getAttribute('data-clue')]) el.classList.add('marked');
    });
  }

  /* 被涂黑的字：点一下擦出来 */
  function wireRedact() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t.classList && t.classList.contains('redact')) t.classList.toggle('open');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { buildUI(); wireRedact(); wireMarks(); });
  } else { buildUI(); wireRedact(); wireMarks(); }

  w.CY = CY;
})(window);
