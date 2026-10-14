/* BoothOps client helpers: flash dismissal, confirmations, assignment grid, and the offline queue. */
(function () {
  'use strict';

  // ── flashes ──
  document.querySelectorAll('.flash').forEach(function (el) {
    var btn = el.querySelector('button');
    if (btn) btn.addEventListener('click', function () { el.remove(); });
    if (!el.classList.contains('info')) setTimeout(function () { el.style.opacity = 0; setTimeout(function () { el.remove(); }, 300); }, 4000);
  });

  // ── confirm before destructive actions ──
  document.addEventListener('submit', function (e) {
    var msg = e.target.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) e.preventDefault();
  }, true);

  // ── assignment screen: preload a person's booths, quick-select helpers ──
  var personSel = document.getElementById('asn-person');
  if (personSel) {
    var map = JSON.parse(document.getElementById('person-booths').textContent);
    var boxes = function () { return document.querySelectorAll('input[name=booth_ids]'); };
    var newFields = document.getElementById('asn-new');
    var count = document.getElementById('asn-count');
    var paint = function () {
      var picked = Array.prototype.filter.call(boxes(), function (b) { return b.checked; })
        .map(function (b) { return +b.dataset.number; }).sort(function (a, b) { return a - b; });
      count.textContent = picked.length ? '— ' + picked.length + ' selected: ' + picked.join(', ') : '— none selected';
    };
    personSel.addEventListener('change', function () {
      var ids = map[personSel.value] || [];
      boxes().forEach(function (b) { b.checked = ids.indexOf(+b.value) !== -1; });
      newFields.classList.toggle('hide', personSel.value !== '');
      paint();
    });
    document.getElementById('asn-uncovered').addEventListener('click', function () {
      boxes().forEach(function (b) { if (b.closest('.uncov')) b.checked = true; }); paint();
    });
    document.getElementById('asn-clear').addEventListener('click', function () {
      boxes().forEach(function (b) { b.checked = false; }); paint();
    });
    document.addEventListener('change', function (e) { if (e.target.name === 'booth_ids') paint(); });
    newFields.classList.toggle('hide', personSel.value !== '');
    paint();
  }

  // ── task form: limit "assign to" to people at the chosen booth ──
  var taskBooth = document.getElementById('task-booth');
  if (taskBooth) {
    var people = JSON.parse(document.getElementById('people-by-booth').textContent);
    var who = document.getElementById('task-assignee');
    var initial = who.dataset.initial;
    var fill = function () {
      var list = people[taskBooth.value] || [];
      who.innerHTML = '<option value="">— nobody yet —</option>' + list.map(function (p) {
        return '<option value="' + p.id + '"' + (String(p.id) === initial ? ' selected' : '') + '>' +
          p.name.replace(/</g, '&lt;') + '</option>';
      }).join('');
      initial = null;
    };
    taskBooth.addEventListener('change', fill); fill();
  }

  // ── messages: show the right recipient picker ──
  var toPick = document.querySelectorAll('input[name=to]');
  if (toPick.length) {
    var sync = function () {
      var v = document.querySelector('input[name=to]:checked').value;
      document.querySelectorAll('[data-to]').forEach(function (el) {
        var off = el.dataset.to.split(' ').indexOf(v) === -1;
        el.classList.toggle('hide', off);
        // hidden pickers must not submit their values
        el.querySelectorAll('input,select').forEach(function (i) { i.disabled = off; });
      });
    };
    toPick.forEach(function (r) { r.addEventListener('change', sync); }); sync();
  }
  var audPick = document.querySelectorAll('input[name=audience]');
  if (audPick.length) {
    var syncA = function () {
      var v = document.querySelector('input[name=audience]:checked').value;
      document.getElementById('aud-booths').classList.toggle('hide', v !== 'selected');
    };
    audPick.forEach(function (r) { r.addEventListener('change', syncA); }); syncA();
  }

  // ── location capture ──
  document.querySelectorAll('[data-geo]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!navigator.geolocation) { btn.textContent = 'Location unavailable'; return; }
      btn.textContent = 'Locating…';
      navigator.geolocation.getCurrentPosition(function (p) {
        var f = btn.closest('form');
        f.querySelector('[name=latitude]').value = p.coords.latitude.toFixed(6);
        f.querySelector('[name=longitude]').value = p.coords.longitude.toFixed(6);
        btn.textContent = '📍 Location added';
      }, function () { btn.textContent = 'Location blocked'; }, { timeout: 10000 });
    });
  });
  document.querySelectorAll('.filebtn input').forEach(function (inp) {
    inp.addEventListener('change', function () {
      var label = inp.parentElement.querySelector('.fname');
      if (label) label.textContent = inp.files.length ? '✓ ' + inp.files[0].name : '';
    });
  });

  // ── offline queue (worker app) ──
  // Forms marked data-offline are saved on the phone when there is no signal and sent when it returns.
  var KEY = 'boothops-queue';
  var load = function () { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  var save = function (q) { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch (e) { } };
  var showCount = function () {
    var n = load().length;
    document.querySelectorAll('[data-queue-count]').forEach(function (el) {
      el.textContent = n ? n + ' item' + (n > 1 ? 's' : '') + ' waiting to send' : 'Nothing waiting';
      el.className = 'pill ' + (n ? 'p-amb' : 'p-grn');
    });
  };
  var toast = function (msg) {
    var box = document.querySelector('.flashes');
    if (!box) return;
    var d = document.createElement('div'); d.className = 'flash'; d.textContent = msg;
    box.appendChild(d); setTimeout(function () { d.remove(); }, 4000);
  };
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form.hasAttribute('data-offline') || navigator.onLine || e.defaultPrevented) return;
    e.preventDefault();
    var fields = [], dropped = false;
    new FormData(form).forEach(function (v, k) {
      if (typeof v === 'string') fields.push([k, v]); else if (v && v.size) dropped = true;
    });
    var q = load(); q.push({ action: form.getAttribute('action'), fields: fields, at: Date.now() }); save(q);
    showCount();
    toast('No signal — saved on your phone. It will send automatically.' + (dropped ? ' Photos/voice need signal.' : ''));
    form.reset();
  });
  var flushing = false;
  var flush = function () {
    if (flushing || !navigator.onLine) return;
    var q = load(); if (!q.length) return;
    flushing = true;
    var item = q[0];
    fetch(item.action, { method: 'POST', credentials: 'same-origin', body: new URLSearchParams(item.fields) })
      .then(function (r) {
        if (r.ok || r.status === 400 || r.status === 403 || r.status === 404) {
          // sent, or permanently rejected — either way it should not block the queue
          var rest = load(); rest.shift(); save(rest);
        }
        flushing = false; showCount();
        if (r.ok) { if (load().length) flush(); else toast('Saved items sent'); }
      })
      .catch(function () { flushing = false; });
  };
  var setOnline = function () { document.body.classList.toggle('is-offline', !navigator.onLine); if (navigator.onLine) flush(); };
  window.addEventListener('online', setOnline);
  window.addEventListener('offline', setOnline);
  setOnline(); showCount();

  if ('serviceWorker' in navigator && document.body.classList.contains('m-body')) {
    navigator.serviceWorker.register('/sw.js').catch(function () { });
  }
})();
