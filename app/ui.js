(function () {
  'use strict';
  var api = 'http://localhost:8080/api/';
  var mode = 0, selection = 0, rows = [], signal, timer, expiry, generation = 0, busy = false;
  var timeout = 120, lastPort;
  function el(id) { return document.getElementById(id); }
  function write(id, value) { el(id).textContent = value; }
  function resetClock() {
    clearTimeout(expiry);
    expiry = setTimeout(closePanel, timeout * 1000);
  }
  function closePanel() {
    generation++;
    clearTimeout(timer);
    clearTimeout(expiry);
    window.close();
  }
  function get(path, callback) {
    var req = new XMLHttpRequest(), token = generation, done = false;
    function finish() {
      if (done || token !== generation) return;
      done = true;
      var data;
      if (req.status === 200) {
        try { data = JSON.parse(req.responseText); } catch (ignore) {}
      }
      callback(data, req.status);
    }
    req.open('GET', api + path, true);
    req.timeout = 4200;
    req.onload = req.onerror = req.ontimeout = finish;
    req.send();
  }
  function detail() {
    var r = rows[selection];
    if (!r) return;
    var items = el('rows').children;
    for (var i = 0; i < items.length; i++) {
      items[i].className = rows[i].status + (i === selection ? ' active' : '');
    }
    write('heading', r.name + (r.target ? '  ·  Target ' + r.target : ''));
    write('tip', r.help);
  }
  function addRow(r, i) {
    var button = document.createElement('button'), value = document.createElement('span');
    var icon = document.createElement('i');
    value.textContent = r.value;
    icon.textContent = { pass: '✓', check: '!', info: '·', unknown: '?' }[r.status];
    button.appendChild(value);
    button.appendChild(icon);
    button.appendChild(document.createTextNode(r.name));
    button.onclick = function () { selection = i; detail(); resetClock(); };
    el('rows').appendChild(button);
  }
  function show(status) {
    var s = signal;
    write('rows', '');
    rows = [];
    write('label', doctor.labels[mode]);
    write('source', s && s.hdmi ? 'HDMI ' + s.hdmi + (s.input && !/^hdmi *\d$/i.test(s.input) ? '  ·  ' + s.input : '') : '');
    if (s && s.hdmi) rows = doctor.assess(s, doctor.profiles[mode]);
    if (!rows.length) {
      lastPort = null;
      var waiting = status === 'loading';
      write('summary', s ? s.input || 'No active HDMI input' : '');
      el('rows').innerHTML = '<div class="empty"><h2 id="message"></h2><div id="body"></div></div>';
      if (s && s.hdmi) {
        write('summary', 'Waiting for video timing');
        write('message', 'HDMI signal unverified');
        write('body', 'The TV is reporting neither a full resolution nor a refresh rate. Checks are paused until a reading is available.');
        write('heading', 'Check the source');
        write('tip', 'Make sure the device is awake and sending video. Check the receiver input and cable. Retrying every 5 seconds.');
        return;
      }
      write('message', s ? 'Choose an HDMI input' : waiting ? 'Reading signal…' : 'Signal unavailable');
      write('body', s ? 'Press Back and switch to your HDMI input. On the Glasshouse dashboard, go to Apps → Add-ons → HDMI Doctor and select Open. You can also use a remote shortcut.' :
        waiting ? '' : status === 404 ? 'This check needs Glasshouse add-on API 2.' : 'Check that Glasshouse is running on port 8080. This panel retries automatically.');
      write('heading', 'Read-only checks');
      write('tip', 'Use Left or Right to choose a target. HDMI Doctor leaves your TV settings and input unchanged.');
      return;
    }
    var ok = 0, unknown = 0, check = 0, reported = 0;
    rows.forEach(function (r, i) {
      addRow(r, i);
      if (r.status !== 'unknown') reported++;
      if (r.status === 'pass') ok++;
      if (r.status === 'check') check++;
      if (r.target && r.status === 'unknown') unknown++;
    });
    write('summary', mode ? ok + ' matched     ·     ' + check + ' to check     ·     ' + unknown + ' unknown' :
      reported + ' of ' + rows.length + ' readings available');
    if (lastPort !== s.hdmi) {
      selection = 0;
      for (var j = 0; j < rows.length; j++) {
        if (rows[j].status === 'check') { selection = j; break; }
      }
      lastPort = s.hdmi;
    }
    detail();
  }
  function refresh() {
    if (busy) return;
    busy = true;
    clearTimeout(timer);
    get('signal', function (data, status) {
      var next = data && data.ok && data.signal || null;
      function display() {
        busy = false;
        signal = next;
        show(status);
        timer = setTimeout(refresh, 5000);
      }
      if (!next || !next.hdmi || next.pictureMode || !doctor.hasTiming(next)) {
        display();
        return;
      }
      // Some CX models omit the per-input preset. Only trust the active
      // preset if the TV still reports the same HDMI port.
      get('stats', function (stats) {
        var modeName = stats && stats.ok && stats.picture && stats.picture.mode;
        if (typeof modeName === 'string' && modeName.trim() &&
            stats.app_id === 'com.webos.app.hdmi' + next.hdmi) {
          next.pictureMode = modeName.trim();
        }
        display();
      });
    });
  }
  function change(step) {
    mode = (mode + step + doctor.profiles.length) % doctor.profiles.length;
    lastPort = null;
    show();
    resetClock();
  }
  function start() {
    generation++;
    clearTimeout(timer);
    busy = false;
    lastPort = null;
    signal = null;
    show('loading');
    resetClock();
    var params = {};
    try { params = JSON.parse(window.PalmSystem.launchParams || '{}') || {}; } catch (ignore) {}
    get('addons/settings?id=hdmi-doctor', function (data) {
      var cfg = data && data.values || {};
      mode = Math.max(0, doctor.profiles.indexOf(params.action || cfg.profile));
      el('panel').className = cfg.side === 'left' ? 'left' : '';
      timeout = Math.max(30, Math.min(600, Number(cfg.timeout) || 120));
      resetClock();
      show('loading');
      refresh();
    });
  }
  el('mode').onclick = function (e) {
    var rect = this.getBoundingClientRect();
    change(e.clientX < rect.left + rect.width / 2 ? -1 : 1);
  };
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === 461 || k === 27 || k === 8) closePanel();
    else if (k === 37 || k === 39) change(k === 37 ? -1 : 1);
    else if (k === 13) refresh();
    else if (k === 38 || k === 40) {
      if (rows.length) selection = (selection + (k === 38 ? -1 : 1) + rows.length) % rows.length;
      detail();
    } else return;
    e.preventDefault();
    if (k !== 461 && k !== 27 && k !== 8) resetClock();
  });
  document.addEventListener('webOSRelaunch', start);
  start();
})();
