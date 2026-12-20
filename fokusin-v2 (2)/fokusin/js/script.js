/* Fokusin · script.js · v2
   Modul: Util, Storage, Turunan (XP/lencana), Efek, Shell (tema/palet), Parser,
   Menara 3D, Dashboard, Tugas, Pomodoro (+Zen, suara), Statistik */
(function () {
  'use strict';
  /* ===== Util ===== */
  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }
  function iso(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function addDays(n) {
    var d = new Date();
    d.setDate(d.getDate() + n);
    return d;
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  var TODAY = iso(new Date());
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STATUS = ['baru', 'dikerjakan', 'ditinjau', 'selesai'];
  var LBL = { baru: 'Baru', dikerjakan: 'Dikerjakan', ditinjau: 'Ditinjau', selesai: 'Selesai' };
  var PCLS = { Tinggi: 'hi', Sedang: 'md', Rendah: 'lo' };
  var PCOL = { Tinggi: '#D2450C', Sedang: '#FFB629', Rendah: '#6F7D2E' };
  var PRANK = { Tinggi: 0, Sedang: 1, Rendah: 2 };
  var CATS = ['Kuliah', 'Proyek', 'Pribadi', 'Istirahat'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  /* ===== Storage ===== */
  var KEY = {
    tasks: 'fokusin_tasks',
    sessions: 'fokusin_sessions',
    settings: 'fokusin_settings',
    timer: 'fokusin_timer',
    theme: 'fokusin_theme',
  };
  function load(k, f) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : f;
    } catch (e) {
      return f;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  function mk(title, desc, pr, cat, off, st, est, done, steps) {
    return {
      id: uid(),
      title: title,
      desc: desc,
      priority: pr,
      category: cat,
      due: iso(addDays(off)),
      status: st,
      est: est,
      done: done,
      steps: (steps || []).map(function (s) {
        return { t: s[0], d: !!s[1] };
      }),
    };
  }
  var HOURS = [9, 10, 14, 16, 20, 8, 19, 11, 15, 21];
  function seedTasks() {
    return [
      mk(
        'Laporan praktikum',
        'Selesaikan bab 1 sampai 3 dan lampiran.',
        'Tinggi',
        'Kuliah',
        1,
        'baru',
        4,
        0,
        [
          ['Kumpulkan data', 0],
          ['Tulis draf', 0],
          ['Periksa ulang', 0],
        ],
      ),
      mk(
        'Belanja bulanan',
        'Daftar kebutuhan dapur dan kos.',
        'Rendah',
        'Pribadi',
        6,
        'baru',
        1,
        0,
      ),
      mk(
        'Kode halaman tugas',
        'HTML semantik dan CSS responsif.',
        'Tinggi',
        'Proyek',
        0,
        'dikerjakan',
        5,
        2,
        [
          ['Struktur HTML semantik', 1],
          ['Layout responsif', 1],
          ['Validasi form', 0],
          ['Uji di HP', 0],
        ],
      ),
      mk(
        'Baca jurnal pemodelan',
        'Ringkas dua jurnal untuk skripsi.',
        'Sedang',
        'Kuliah',
        1,
        'dikerjakan',
        3,
        1,
      ),
      mk(
        'Wireframe Fokusin',
        'Cek ulang tata letak versi mobile.',
        'Sedang',
        'Proyek',
        0,
        'ditinjau',
        3,
        3,
      ),
      mk('Kuis aljabar linear', 'Nilai sudah keluar.', 'Rendah', 'Kuliah', -1, 'selesai', 2, 2),
      mk(
        'Rapikan catatan',
        'Satu folder per mata kuliah.',
        'Rendah',
        'Pribadi',
        -3,
        'selesai',
        1,
        1,
      ),
    ];
  }
  function seedSessions(ts) {
    var out = [];
    [2, 4, 3, 5, 2, 4, 2].forEach(function (n, i) {
      var date = iso(addDays(i - 6));
      for (var k = 0; k < n; k++) {
        out.push({
          id: uid(),
          taskId: ts[(i + k) % 5].id,
          type: 'fokus',
          minutes: 25,
          date: date,
          hour: HOURS[(i + k) % 10],
          note: '',
        });
        out.push({
          id: uid(),
          taskId: '',
          type: 'istirahat',
          minutes: 5,
          date: date,
          hour: HOURS[(i + k) % 10],
          note: '',
        });
      }
    });
    return out;
  }
  var tasks = load(KEY.tasks, null);
  if (!tasks) {
    tasks = seedTasks();
    save(KEY.tasks, tasks);
  }
  var sessions = load(KEY.sessions, null);
  if (!sessions) {
    sessions = seedSessions(tasks);
    save(KEY.sessions, sessions);
  }
  tasks.forEach(function (t) {
    if (!t.steps) t.steps = [];
  });
  sessions.forEach(function (s, i) {
    if (s.hour == null) s.hour = HOURS[i % 10];
  });
  var cfg = Object.assign(
    {
      focus: 25,
      short: 5,
      long: 15,
      view: 'kanban',
      task: '',
      goal: 4,
      sort: 'baru',
      sch: { energy: 'Sedang', start: '09:00', hours: 3 },
    },
    load(KEY.settings, {}),
  );
  function taskById(id) {
    return tasks.filter(function (t) {
      return t.id === id;
    })[0];
  }
  function persist() {
    save(KEY.tasks, tasks);
    save(KEY.sessions, sessions);
    save(KEY.settings, cfg);
  }

  /* ===== Turunan: XP, level, lencana, statistik ===== */
  function fs() {
    return sessions.filter(function (s) {
      return s.type === 'fokus';
    });
  }
  var XPT = { Tinggi: 60, Sedang: 40, Rendah: 25 };
  function lvlInfo() {
    var xp =
      fs().length * 25 +
      tasks
        .filter(function (t) {
          return t.status === 'selesai';
        })
        .reduce(function (a, t) {
          return a + XPT[t.priority];
        }, 0);
    var L = Math.floor(Math.sqrt(xp / 40)) + 1,
      base = 40 * (L - 1) * (L - 1),
      next = 40 * L * L;
    return { xp: xp, L: L, base: base, next: next, pct: ((xp - base) / (next - base)) * 100 };
  }
  var TITLES = [
    'Pemula',
    'Pejuang Fokus',
    'Penjaga Waktu',
    'Pengatur Alur',
    'Ahli Konsentrasi',
    'Maestro Waktu',
    'Legenda Fokus',
  ];
  function lastDates(n) {
    var a = [];
    for (var i = n - 1; i >= 0; i--) a.push(iso(addDays(-i)));
    return a;
  }
  function focusMin(d) {
    return fs()
      .filter(function (s) {
        return s.date === d;
      })
      .reduce(function (a, s) {
        return a + s.minutes;
      }, 0);
  }
  function focusCount(d) {
    return fs().filter(function (s) {
      return s.date === d;
    }).length;
  }
  function hm(m) {
    return Math.floor(m / 60) + 'j ' + (m % 60) + 'm';
  }
  function streak() {
    var n = 0,
      i = focusMin(TODAY) > 0 ? 0 : 1;
    while (focusMin(iso(addDays(-i))) > 0 && i < 400) {
      n++;
      i++;
    }
    return n;
  }
  function catMinutes(dates) {
    var r = { Kuliah: 0, Proyek: 0, Pribadi: 0, Istirahat: 0 };
    sessions.forEach(function (s) {
      if (dates.indexOf(s.date) < 0) return;
      if (s.type === 'istirahat') {
        r.Istirahat += s.minutes;
        return;
      }
      var t = taskById(s.taskId);
      r[t ? t.category : 'Pribadi'] += s.minutes;
    });
    return r;
  }
  function badgeList() {
    var f = fs(),
      daily = {};
    f.forEach(function (s) {
      daily[s.date] = (daily[s.date] || 0) + s.minutes;
    });
    var maxDay = Math.max.apply(
      null,
      [0].concat(
        Object.keys(daily).map(function (k) {
          return daily[k];
        }),
      ),
    );
    var done = tasks.filter(function (t) {
        return t.status === 'selesai';
      }).length,
      st = streak();
    return [
      {
        id: 'first',
        n: 'Langkah Pertama',
        ic: 'bx-rocket',
        d: 'Selesaikan 1 sesi fokus',
        v: f.length,
        g: 1,
      },
      { id: 'ten', n: 'Sepuluh Sesi', ic: 'bx-timer', d: 'Selesaikan 10 sesi', v: f.length, g: 10 },
      {
        id: 'fifty',
        n: 'Setengah Abad',
        ic: 'bx-trophy',
        d: 'Selesaikan 50 sesi',
        v: f.length,
        g: 50,
      },
      {
        id: 's3',
        n: 'Rantai 3 Hari',
        ic: 'bx-link',
        d: 'Fokus 3 hari berturut-turut',
        v: st,
        g: 3,
      },
      {
        id: 's7',
        n: 'Rantai 7 Hari',
        ic: 'bxs-flame',
        d: 'Fokus 7 hari berturut-turut',
        v: st,
        g: 7,
      },
      {
        id: 'mar',
        n: 'Maraton Fokus',
        ic: 'bx-run',
        d: '240 menit fokus dalam sehari',
        v: maxDay,
        g: 240,
      },
      { id: 'd5', n: 'Penuntas', ic: 'bx-check-double', d: 'Selesaikan 5 tugas', v: done, g: 5 },
      {
        id: 'plan',
        n: 'Perencana',
        ic: 'bx-calendar-check',
        d: 'Buat 8 tugas',
        v: tasks.length,
        g: 8,
      },
      {
        id: 'early',
        n: 'Pagi Produktif',
        ic: 'bx-sun',
        d: 'Fokus sebelum jam 9',
        v: f.filter(function (s) {
          return s.hour < 9;
        }).length,
        g: 1,
      },
      {
        id: 'owl',
        n: 'Burung Hantu',
        ic: 'bx-moon',
        d: 'Fokus setelah jam 21',
        v: f.filter(function (s) {
          return s.hour >= 21;
        }).length,
        g: 1,
      },
    ].map(function (b) {
      b.ok = b.v >= b.g;
      return b;
    });
  }

  /* ===== Efek: toast, konfeti, XP, ripple, reveal, hitung naik, tilt ===== */
  function toast(msg) {
    var w = $('.toast-wrap');
    if (!w) {
      w = document.createElement('div');
      w.className = 'toast-wrap';
      w.setAttribute('role', 'status');
      document.body.appendChild(w);
    }
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    w.appendChild(t);
    setTimeout(function () {
      t.remove();
    }, 3000);
  }
  var fxc,
    fxx,
    parts = [],
    raf = 0;
  function confetti(n, ox, oy) {
    if (REDUCED) return;
    if (!fxc) {
      fxc = document.createElement('canvas');
      fxc.id = 'fx';
      fxc.setAttribute('aria-hidden', 'true');
      document.body.appendChild(fxc);
      fxx = fxc.getContext('2d');
    }
    fxc.width = innerWidth;
    fxc.height = innerHeight;
    var cols = ['#FF6B2C', '#FFB629', '#F28B72', '#2A3042', '#FFD27A'];
    for (var i = 0; i < n; i++)
      parts.push({
        x: ox == null ? innerWidth / 2 : ox,
        y: oy == null ? innerHeight / 3 : oy,
        vx: (Math.random() - 0.5) * 15,
        vy: -Math.random() * 13 - 4,
        r: Math.random() * 7 + 5,
        c: cols[i % 5],
        a: Math.random() * 6.28,
        va: (Math.random() - 0.5) * 0.4,
        life: 0,
      });
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function loop() {
    fxx.clearRect(0, 0, fxc.width, fxc.height);
    parts.forEach(function (p) {
      p.vy += 0.35;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.99;
      p.a += p.va;
      p.life++;
      fxx.save();
      fxx.translate(p.x, p.y);
      fxx.rotate(p.a);
      fxx.fillStyle = p.c;
      fxx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      fxx.restore();
    });
    parts = parts.filter(function (p) {
      return p.y < fxc.height + 20 && p.life < 170;
    });
    if (parts.length) raf = requestAnimationFrame(loop);
    else {
      raf = 0;
      fxx.clearRect(0, 0, fxc.width, fxc.height);
    }
  }
  function xpPop(txt, el) {
    var r = el
      ? el.getBoundingClientRect()
      : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
    var d = document.createElement('div');
    d.className = 'xp-pop';
    d.textContent = txt;
    d.style.left = r.left + r.width / 2 - 20 + 'px';
    d.style.top = r.top - 10 + 'px';
    document.body.appendChild(d);
    setTimeout(function () {
      d.remove();
    }, 1300);
  }
  function countTo(el, to, fmt) {
    fmt =
      fmt ||
      function (v) {
        return String(v);
      };
    if (REDUCED || !to) {
      el.textContent = fmt(to);
      return;
    }
    var t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / 800);
      el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('.btn');
    if (!b || REDUCED) return;
    var r = b.getBoundingClientRect(),
      s = document.createElement('span'),
      z = Math.max(r.width, r.height);
    s.className = 'ripple';
    s.style.cssText =
      'width:' +
      z +
      'px;height:' +
      z +
      'px;left:' +
      (e.clientX - r.left - z / 2) +
      'px;top:' +
      (e.clientY - r.top - z / 2) +
      'px';
    b.appendChild(s);
    setTimeout(function () {
      s.remove();
    }, 600);
  });
  document.addEventListener('mousemove', function (e) {
    var t = e.target.closest && e.target.closest('.task,.badge');
    if (!t || REDUCED) return;
    var r = t.getBoundingClientRect();
    t.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 7 + 'deg');
    t.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 7 + 'deg');
  });
  document.addEventListener('mouseout', function (e) {
    var t = e.target.closest && e.target.closest('.task,.badge');
    if (t && !t.contains(e.relatedTarget)) {
      t.style.setProperty('--rx', '0deg');
      t.style.setProperty('--ry', '0deg');
    }
  });
  (function reveal() {
    var els = $$('.reveal');
    els.forEach(function (el, i) {
      el.style.setProperty('--d', (i % 5) * 0.07 + 's');
    });
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (e) {
        e.classList.add('in');
      });
      return;
    }
    var io = new IntersectionObserver(
      function (en) {
        en.forEach(function (x) {
          if (x.isIntersecting) {
            x.target.classList.add('in');
            io.unobserve(x.target);
          }
        });
      },
      { threshold: 0.08 },
    );
    els.forEach(function (e) {
      io.observe(e);
    });
  })();

  /* ===== Shell: tema, level di bilah atas, palet perintah ===== */
  var root = document.documentElement;
  var savedTheme = load(KEY.theme, null);
  if (savedTheme) root.setAttribute('data-theme', savedTheme);
  function themeIcon() {
    var b = $('#themeToggle');
    if (b)
      b.firstElementChild.className =
        'bx ' + (root.getAttribute('data-theme') === 'dark' ? 'bx-sun' : 'bx-moon');
  }
  function toggleTheme() {
    var n = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', n);
    save(KEY.theme, n);
    themeIcon();
  }
  themeIcon();
  if ($('#themeToggle')) $('#themeToggle').addEventListener('click', toggleTheme);

  function exportData() {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ v: 2, tasks: tasks, sessions: sessions, cfg: cfg }, null, 2)], {
        type: 'application/json',
      }),
    );
    a.download = 'fokusin-data-' + TODAY + '.json';
    a.click();
    toast('Data diekspor');
  }
  function fillLevel(silent) {
    var l = lvlInfo();
    var n = $('#lvlNum');
    if (n) {
      n.textContent = 'Lv ' + l.L;
      $('#xpFill').style.setProperty('--x', l.pct + '%');
    }
    $$('[data-lv]').forEach(function (el) {
      var k = el.dataset.lv;
      if (k === 'num') el.textContent = l.L;
      else if (k === 'title') el.textContent = TITLES[Math.min(l.L - 1, TITLES.length - 1)];
      else if (k === 'xp') el.textContent = l.xp + ' / ' + l.next + ' XP';
      else if (k === 'fill') el.style.setProperty('--x', l.pct + '%');
      else if (k === 'sesi') el.textContent = fs().length;
      else if (k === 'tugas')
        el.textContent = tasks.filter(function (t) {
          return t.status === 'selesai';
        }).length;
      else if (k === 'lencana')
        el.textContent =
          badgeList().filter(function (b) {
            return b.ok;
          }).length + '/10';
      else if (k === 'next') el.textContent = l.next - l.xp + ' XP lagi menuju Level ' + (l.L + 1);
    });
    if (!silent) {
      if (cfg.lvl != null && l.L > cfg.lvl) {
        toast('Naik ke Level ' + l.L + ': ' + TITLES[Math.min(l.L - 1, TITLES.length - 1)]);
        confetti(140);
      }
      var ok = badgeList()
        .filter(function (b) {
          return b.ok;
        })
        .map(function (b) {
          return b.id;
        });
      if (cfg.badges)
        ok.filter(function (id) {
          return cfg.badges.indexOf(id) < 0;
        }).forEach(function (id) {
          var b = badgeList().filter(function (x) {
            return x.id === id;
          })[0];
          toast('Lencana baru: ' + b.n);
          confetti(90);
        });
      cfg.badges = ok;
    }
    cfg.lvl = l.L;
    save(KEY.settings, cfg);
  }

  /* ===== Parser tambah cepat ===== */
  function capWord(s) {
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }
  function parseCapture(s) {
    var o = { title: '', priority: 'Sedang', category: 'Kuliah', due: TODAY, est: 2, hit: {} },
      m;
    if ((m = s.match(/!(tinggi|sedang|rendah)/i))) {
      o.priority = capWord(m[1]);
      o.hit.p = 1;
      s = s.replace(m[0], ' ');
    }
    if ((m = s.match(/#(kuliah|proyek|pribadi)/i))) {
      o.category = capWord(m[1]);
      o.hit.c = 1;
      s = s.replace(m[0], ' ');
    }
    if ((m = s.match(/(^|\s)(\d{1,2})\s?p(\s|$)/i))) {
      o.est = Math.min(12, Math.max(1, +m[2]));
      o.hit.e = 1;
      s = s.replace(m[0], ' ');
    }
    if ((m = s.match(/\b(hari ini|besok|lusa)\b/i))) {
      o.due = iso(addDays({ 'hari ini': 0, besok: 1, lusa: 2 }[m[1].toLowerCase()]));
      o.hit.d = 1;
      s = s.replace(m[0], ' ');
    } else if ((m = s.match(/\b(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/i))) {
      var want = HARI.map(function (h) {
          return h.toLowerCase();
        }).indexOf(m[1].toLowerCase()),
        diff = (want - new Date().getDay() + 7) % 7 || 7;
      o.due = iso(addDays(diff));
      o.hit.d = 1;
      s = s.replace(m[0], ' ');
    } else if ((m = s.match(/\b(\d{1,2})\/(\d{1,2})\b/))) {
      var y = new Date().getFullYear(),
        d = new Date(y, +m[2] - 1, +m[1]);
      if (iso(d) < TODAY) d = new Date(y + 1, +m[2] - 1, +m[1]);
      o.due = iso(d);
      o.hit.d = 1;
      s = s.replace(m[0], ' ');
    }
    o.title = s.replace(/\s+/g, ' ').trim();
    return o;
  }
  function dueText(d) {
    if (!d) return 'Tanpa tenggat';
    var diff = Math.round((new Date(d + 'T00:00') - new Date(TODAY + 'T00:00')) / 864e5);
    if (diff === 0) return 'Hari ini';
    if (diff === 1) return 'Besok';
    if (diff === -1) return 'Kemarin';
    var p = d.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  function addFromText(text) {
    var o = parseCapture(text);
    if (o.title.length < 3) {
      toast('Judul terlalu pendek, minimal 3 karakter.');
      return false;
    }
    tasks.unshift({
      id: uid(),
      title: o.title,
      desc: '',
      priority: o.priority,
      category: o.category,
      due: o.due,
      status: 'baru',
      est: o.est,
      done: 0,
      steps: [],
    });
    commit('Ditambahkan: ' + o.title + ' · ' + dueText(o.due));
    return true;
  }
  function initCapture() {
    var f = $('#capture');
    if (!f) return;
    var inp = $('#capInput'),
      pv = $('#capPreview'),
      hint =
        pv.innerHTML.trim() ||
        '<span>Ketik bebas: besok, jumat, 25/12 · !tinggi · #proyek · 3p = 3 sesi</span>';
    pv.innerHTML = hint;
    inp.addEventListener('input', function () {
      if (!inp.value.trim()) {
        pv.innerHTML = hint;
        return;
      }
      var o = parseCapture(inp.value);
      pv.innerHTML =
        '<span class="chip ' +
        PCLS[o.priority] +
        '"><i class="bx bx-flag"></i>' +
        o.priority +
        '</span><span class="chip"><i class="bx bx-folder"></i>' +
        o.category +
        '</span><span class="chip"><i class="bx bx-calendar"></i>' +
        dueText(o.due) +
        '</span><span class="chip"><i class="bx bx-timer"></i>' +
        o.est +
        ' sesi</span><span>' +
        (o.title ? '“' + esc(o.title) + '”' : 'tulis judulnya…') +
        '</span>';
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (addFromText(inp.value)) {
        inp.value = '';
        pv.innerHTML = hint;
        confetti(40, innerWidth / 2, innerHeight / 2);
      }
    });
  }

  /* ===== Menara 3D dari sesi fokus ===== */
  var ORDER = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 0],
      [0, -1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ],
    CC = { Kuliah: 'c', Proyek: 'o', Pribadi: 'y' };
  function renderTower(el, o) {
    if (!el) return;
    o = o || {};
    var f = fs(),
      n = Math.min(f.length, 28),
      h = '<div class="plat"></div>';
    for (var i = 0; i < n; i++) {
      var s = f[f.length - n + i],
        layer = Math.floor(i / 9),
        p = layer > 2 ? [0, 3, 0] : [ORDER[i % 9][0], layer, ORDER[i % 9][1]],
        t = taskById(s.taskId);
      h +=
        '<b class="cube cb-' +
        (t ? CC[t.category] : 'p') +
        (o.pop ? ' pop' : '') +
        (o.drop && i === n - 1 ? ' drop' : '') +
        '" style="--x:' +
        p[0] +
        ';--y:' +
        p[1] +
        ';--z:' +
        p[2] +
        ';--n:' +
        i +
        '" title="' +
        esc(s.date + (t ? ' · ' + t.title : '')) +
        '"><i class="t"></i><i class="f"></i><i class="r"></i></b>';
    }
    el.innerHTML = h;
  }

  /* ===== Data: komit & render ulang ===== */
  var rerender = [];
  function commit(msg) {
    persist();
    rerender.forEach(function (fn) {
      fn();
    });
    fillLevel();
    if (msg) toast(msg);
  }
  function setStatus(id, st, srcEl) {
    var t = taskById(id);
    if (!t || t.status === st) return;
    t.status = st;
    if (st === 'selesai') {
      var r = srcEl ? srcEl.getBoundingClientRect() : null;
      xpPop('+' + XPT[t.priority] + ' XP', srcEl);
      confetti(70, r ? r.left + r.width / 2 : null, r ? r.top : null);
      commit('Tugas selesai. Kerja bagus!');
    } else commit('Dipindah ke ' + LBL[st]);
  }

  /* ===== Kalender ===== */
  var calState = { m: new Date().getMonth(), y: new Date().getFullYear(), sel: '', pick: null };
  function renderCal() {
    var el = $('#cal');
    if (!el) return;
    var first = new Date(calState.y, calState.m, 1),
      days = new Date(calState.y, calState.m + 1, 0).getDate(),
      off = first.getDay();
    $('#calTitle').textContent = first.toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });
    var h = ['M', 'S', 'S', 'R', 'K', 'J', 'S']
      .map(function (d) {
        return '<span class="dow">' + d + '</span>';
      })
      .join('');
    for (var i = 0; i < off; i++) h += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var ds = calState.y + '-' + pad(calState.m + 1) + '-' + pad(d);
      var ts = tasks.filter(function (t) {
        return t.due === ds && t.status !== 'selesai';
      });
      var top = ts.length
        ? ts.sort(function (a, b) {
            return PRANK[a.priority] - PRANK[b.priority];
          })[0].priority
        : '';
      h +=
        '<button type="button" data-d="' +
        ds +
        '" class="' +
        (ds === TODAY ? 'today ' : '') +
        (ts.length ? 'has ' : '') +
        (ds === calState.sel ? 'sel' : '') +
        '"' +
        (top ? ' style="--dc:' + PCOL[top] + '"' : '') +
        ' aria-label="' +
        d +
        (ts.length ? ', ' + ts.length + ' tugas' : '') +
        '">' +
        d +
        '</button>';
    }
    el.innerHTML = h;
  }
  function initCal(pick) {
    if (!$('#cal')) return;
    calState.pick = pick;
    $('#calPrev').addEventListener('click', function () {
      calState.m--;
      if (calState.m < 0) {
        calState.m = 11;
        calState.y--;
      }
      renderCal();
    });
    $('#calNext').addEventListener('click', function () {
      calState.m++;
      if (calState.m > 11) {
        calState.m = 0;
        calState.y++;
      }
      renderCal();
    });
    $('#cal').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-d]');
      if (b) calState.pick(b.dataset.d);
    });
    rerender.push(renderCal);
    renderCal();
  }

  /* ===== Dashboard ===== */
  function buildSchedule(sch) {
    var urg = function (t) {
      var d = Math.round((new Date(t.due + 'T00:00') - new Date(TODAY + 'T00:00')) / 864e5);
      return d < 0 ? 5 : d === 0 ? 4 : d === 1 ? 3 : d <= 3 ? 2 : 1;
    };
    var c = tasks
      .filter(function (t) {
        return t.status !== 'selesai';
      })
      .map(function (t) {
        return {
          t: t,
          s: (3 - PRANK[t.priority]) * 3 + urg(t) + (t.status === 'dikerjakan' ? 1 : 0),
          r: Math.max(1, t.est - t.done),
        };
      });
    c.sort(function (a, b) {
      return b.s - a.s || (sch.energy === 'Rendah' ? a.r - b.r : b.r - a.r);
    });
    var cap = sch.energy === 'Tinggi' ? 4 : sch.energy === 'Sedang' ? 3 : 2,
      p = sch.start.split(':'),
      cur = +p[0] * 60 + +p[1],
      lim = cur + sch.hours * 60,
      out = [],
      n = 0,
      fin = false;
    c.forEach(function (x) {
      var k = Math.min(x.r, cap);
      for (var i = 0; i < k && !fin; i++) {
        if (cur + cfg.focus > lim) {
          fin = true;
          break;
        }
        out.push({ type: 'fokus', at: cur, task: x.t, i: i + 1, k: k });
        cur += cfg.focus;
        n++;
        var b = n % 4 === 0 ? cfg.long : cfg.short;
        if (cur + b <= lim) {
          out.push({ type: 'istirahat', at: cur, m: b });
          cur += b;
        }
      }
    });
    while (out.length && out[out.length - 1].type === 'istirahat') out.pop();
    return out;
  }
  function tm(m) {
    return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  }
  function renderAgenda() {
    var el = $('#agenda');
    if (!el) return;
    var s = buildSchedule(cfg.sch),
      nf = s.filter(function (x) {
        return x.type === 'fokus';
      }).length;
    var shown = s.slice(0, 7);
    el.innerHTML = s.length
      ? shown
          .map(function (x, i) {
            return x.type === 'fokus'
              ? '<div class="ag-i" style="--i:' +
                  i +
                  ';--pc:' +
                  PCOL[x.task.priority] +
                  '"><time>' +
                  tm(x.at) +
                  '</time><div><b>' +
                  esc(x.task.title) +
                  '</b><small>Sesi ' +
                  x.i +
                  ' dari ' +
                  x.k +
                  ' · ' +
                  cfg.focus +
                  ' menit · ' +
                  x.task.category +
                  '</small></div><button class="go" type="button" data-start="' +
                  x.task.id +
                  '" aria-label="Mulai fokus: ' +
                  esc(x.task.title) +
                  '"><i class="bx bx-play"></i></button></div>'
              : '<div class="ag-i brk" style="--i:' +
                  i +
                  '"><time>' +
                  tm(x.at) +
                  '</time><div><b>Istirahat</b><small>' +
                  x.m +
                  ' menit · regangkan badan, minum air</small></div><i class="bx bx-coffee" style="font-size:1.4rem;color:var(--mu)"></i></div>';
          })
          .join('')
      : '<p class="empty-big">Belum ada tugas aktif untuk dijadwalkan. Tambahkan lewat kolom di atas.</p>';
    $('#agSum').textContent = nf
      ? nf +
        ' sesi fokus · ' +
        hm(nf * cfg.focus) +
        ' dari ' +
        cfg.sch.hours +
        ' jam yang tersedia' +
        (s.length > 7 ? ' · +' + (s.length - 7) + ' blok lagi' : '')
      : '';
  }
  function insights() {
    var f = fs();
    if (!f.length)
      return [
        {
          ic: 'bx-bulb',
          h: 'Belum ada data',
          p: 'Selesaikan sesi fokus pertamamu untuk melihat pola.',
        },
      ];
    var hr = [],
      dw = [0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < 24; i++) hr.push(0);
    f.forEach(function (s) {
      hr[s.hour] += s.minutes;
      dw[new Date(s.date + 'T00:00').getDay()] += s.minutes;
    });
    var bh = hr.indexOf(Math.max.apply(null, hr)),
      bd = dw.indexOf(Math.max.apply(null, dw)),
      cm = catMinutes(lastDates(30)),
      bc = 'Kuliah';
    ['Kuliah', 'Proyek', 'Pribadi'].forEach(function (c) {
      if (cm[c] > cm[bc]) bc = c;
    });
    var act = lastDates(14).filter(function (d) {
      return focusMin(d) > 0;
    }).length;
    return [
      {
        ic: 'bx-sun',
        h: 'Jam emas ' + pad(bh) + '.00',
        p: 'Waktu paling produktifmu. Taruh tugas tersulit di jam ini.',
      },
      {
        ic: 'bx-calendar-star',
        h: HARI[bd] + ' terbaik',
        p: 'Hari dengan total fokus tertinggi sepanjang riwayatmu.',
      },
      {
        ic: 'bx-pie-chart-alt',
        h: bc + ' mendominasi',
        p:
          'Aktif ' +
          act +
          ' dari 14 hari terakhir. Fokus 30 hari paling banyak ke ' +
          bc.toLowerCase() +
          '.',
      },
    ];
  }
  function renderDashboard() {
    if (!$('#greet')) return;
    var h = new Date().getHours();
    $('#greet').textContent =
      h < 11
        ? 'Selamat pagi'
        : h < 15
          ? 'Selamat siang'
          : h < 18
            ? 'Selamat sore'
            : 'Selamat malam';
    $('#tgl').textContent = new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    var l = lvlInfo(),
      st = streak(),
      tc = focusCount(TODAY),
      tmn = focusMin(TODAY);
    $('#fLv').textContent = l.L;
    $('#fXp').textContent = l.xp + ' XP';
    $('#fStreak').textContent = st;
    $('#fToday').textContent = tc;
    var nx = tasks
      .filter(function (t) {
        return t.status !== 'selesai';
      })
      .sort(function (a, b) {
        return a.due < b.due ? -1 : 1;
      })[0];
    $('#fNext').textContent = nx ? nx.title.slice(0, 22) + ' · ' + dueText(nx.due) : 'Tidak ada';
    var dl = $('#dueList');
    if (dl) {
      var nd = tasks
        .filter(function (t) {
          return t.status !== 'selesai';
        })
        .sort(function (a, b) {
          return a.due < b.due ? -1 : 1;
        })
        .slice(0, 4);
      dl.innerHTML = nd.length
        ? nd
            .map(function (t) {
              return '<li><span>' + esc(t.title) + '</span><b>' + dueText(t.due) + '</b></li>';
            })
            .join('')
        : '<li><span>Tidak ada tenggat</span><b>–</b></li>';
    }
    $('#towerCap').textContent =
      fs().length + ' balok = ' + fs().length + ' sesi fokus. Setiap sesi menambah satu balok.';
    $('#trkVal').textContent = pad(Math.floor(tmn / 60)) + ':' + pad(tmn % 60);
    $('#trkRing').style.setProperty('--p', Math.min(100, (tc / cfg.goal) * 100));
    $('#goalTxt').textContent = tc + ' / ' + cfg.goal + ' sesi hari ini';
    $('#goalFill').style.setProperty('--v', Math.min(100, (tc / cfg.goal) * 100) + '%');
    countTo($('#stkNum'), st);
    $('#stkWeek').innerHTML = lastDates(7)
      .map(function (d) {
        return (
          '<li class="' +
          (focusMin(d) > 0 ? 'on ' : '') +
          (d === TODAY ? 'today' : '') +
          '" title="' +
          d +
          '">' +
          HARI[new Date(d + 'T00:00').getDay()].slice(0, 1) +
          '</li>'
        );
      })
      .join('');
    var todo = tasks
      .filter(function (t) {
        return t.status !== 'selesai' && (t.due <= TODAY || t.status === 'dikerjakan');
      })
      .sort(function (a, b) {
        return PRANK[a.priority] - PRANK[b.priority];
      })
      .slice(0, 6);
    $('#todoList').innerHTML = todo.length
      ? todo
          .map(function (t) {
            return (
              '<li data-id="' +
              t.id +
              '"><button class="ck" type="button" aria-label="Selesaikan: ' +
              esc(t.title) +
              '"><i class="bx bx-check"></i></button><div class="t">' +
              esc(t.title) +
              '<small>' +
              t.category +
              ' · ' +
              dueText(t.due) +
              ' · ' +
              t.done +
              '/' +
              t.est +
              ' sesi</small></div><span class="chip ' +
              PCLS[t.priority] +
              '">' +
              t.priority +
              '</span></li>'
            );
          })
          .join('')
      : '<li class="empty-big">Semua beres. Nikmati istirahatmu atau rencanakan yang berikutnya.</li>';
    var bl = badgeList().sort(function (a, b) {
      return b.ok - a.ok || b.v / b.g - a.v / a.g;
    });
    var pick = bl
      .filter(function (b) {
        return b.ok;
      })
      .slice(0, 2)
      .concat(
        bl
          .filter(function (b) {
            return !b.ok;
          })
          .slice(0, 2),
      );
    $('#badgesMini').innerHTML = pick.map(badgeHTML).join('');
    $('#insights').innerHTML = insights()
      .map(function (i) {
        return (
          '<div class="ins"><span class="ic"><i class="bx ' +
          i.ic +
          '"></i></span><div><b>' +
          i.h +
          '</b><span>' +
          i.p +
          '</span></div></div>'
        );
      })
      .join('');
  }
  function badgeHTML(b) {
    return (
      '<div class="badge' +
      (b.ok ? '' : ' lock') +
      '"><span class="ic"><i class="bx ' +
      b.ic +
      '"></i></span><b>' +
      b.n +
      '</b><small>' +
      b.d +
      '</small><div class="meter"><i style="--v:' +
      Math.min(100, (b.v / b.g) * 100) +
      '%"></i></div></div>'
    );
  }
  function initDashboard() {
    if (!$('#greet')) return;
    renderTower($('#tower'), { pop: true });
    var wrap = $('#isoWrap'),
      sc = $('#tower');
    wrap.addEventListener('mousemove', function (e) {
      if (REDUCED) return;
      var r = wrap.getBoundingClientRect();
      sc.style.transform =
        'rotateX(' +
        (-30 - ((e.clientY - r.top) / r.height - 0.5) * 16) +
        'deg) rotateY(' +
        (-45 + ((e.clientX - r.left) / r.width - 0.5) * 30) +
        'deg)';
    });
    wrap.addEventListener('mouseleave', function () {
      sc.style.transform = '';
    });
    $('#todoList').addEventListener('click', function (e) {
      var b = e.target.closest('.ck');
      if (!b) return;
      var li = b.closest('li');
      li.classList.add('done');
      var id = li.dataset.id;
      setTimeout(function () {
        setStatus(id, 'selesai', b);
      }, 450);
    });
    $('#schStart').value = cfg.sch.start;
    $('#schHours').value = String(cfg.sch.hours);
    function sync() {
      $$('#energy button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.v === cfg.sch.energy));
      });
    }
    $$('#energy button').forEach(function (b) {
      b.addEventListener('click', function () {
        cfg.sch.energy = b.dataset.v;
        sync();
        save(KEY.settings, cfg);
        renderAgenda();
      });
    });
    $('#schStart').addEventListener('change', function (e) {
      cfg.sch.start = e.target.value;
      save(KEY.settings, cfg);
      renderAgenda();
    });
    $('#schHours').addEventListener('change', function (e) {
      cfg.sch.hours = +e.target.value;
      save(KEY.settings, cfg);
      renderAgenda();
    });
    $('#schGo').addEventListener('click', function () {
      renderAgenda();
      toast('Jadwal disusun ulang');
    });
    $('#agenda').addEventListener('click', function (e) {
      var b = e.target.closest('[data-start]');
      if (b) {
        cfg.task = b.dataset.start;
        save(KEY.settings, cfg);
        location.href = 'pomodoro.html#mulai';
      }
    });
    sync();
    renderAgenda();
    initCal(function (d) {
      location.href = 'tugas.html?due=' + d;
    });
    rerender.push(renderDashboard, renderAgenda);
    renderDashboard();
  }

  /* ===== Tugas ===== */
  var board = $('#board'),
    ui = { q: '', p: '', c: '', due: '' };
  function visible() {
    var q = ui.q.trim().toLowerCase();
    var l = tasks.filter(function (t) {
      return (
        (!q || (t.title + ' ' + t.desc).toLowerCase().indexOf(q) > -1) &&
        (!ui.p || t.priority === ui.p) &&
        (!ui.c || t.category === ui.c) &&
        (!ui.due || t.due === ui.due)
      );
    });
    if (cfg.sort === 'tenggat')
      l.sort(function (a, b) {
        return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
      });
    else if (cfg.sort === 'prioritas')
      l.sort(function (a, b) {
        return PRANK[a.priority] - PRANK[b.priority];
      });
    return l;
  }
  function cardHTML(t) {
    var late = t.due && t.due < TODAY && t.status !== 'selesai',
      sd = t.steps.filter(function (s) {
        return s.d;
      }).length;
    var opts = STATUS.map(function (s) {
      return (
        '<option value="' +
        s +
        '"' +
        (s === t.status ? ' selected' : '') +
        '>' +
        LBL[s] +
        '</option>'
      );
    }).join('');
    return (
      '<article class="task' +
      (t.status === 'selesai' ? ' done' : '') +
      '" draggable="true" data-id="' +
      t.id +
      '" style="--pc:' +
      PCOL[t.priority] +
      '">' +
      '<div class="tags"><span class="chip">' +
      esc(t.category) +
      '</span><span class="chip ' +
      PCLS[t.priority] +
      '">' +
      t.priority +
      '</span>' +
      (late ? '<span class="chip late">Terlambat</span>' : '') +
      '</div>' +
      '<h4>' +
      esc(t.title) +
      '</h4>' +
      (t.desc ? '<p>' + esc(t.desc) + '</p>' : '') +
      (t.steps.length
        ? '<div class="steps" aria-label="Langkah, ' +
          sd +
          ' dari ' +
          t.steps.length +
          ' selesai">' +
          t.steps
            .map(function (s, i) {
              return (
                '<label><input type="checkbox" data-step="' +
                i +
                '"' +
                (s.d ? ' checked' : '') +
                '><span class="' +
                (s.d ? 'dn' : '') +
                '">' +
                esc(s.t) +
                '</span></label>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '<div class="pbar" role="img" aria-label="Sesi ' +
      t.done +
      ' dari ' +
      t.est +
      '"><i style="--v:' +
      Math.min(100, (t.done / t.est) * 100) +
      '%"></i></div>' +
      '<div class="meta"><span><i class="bx bx-timer"></i>' +
      t.done +
      '/' +
      t.est +
      ' sesi</span><span><i class="bx bx-calendar"></i>' +
      dueText(t.due) +
      '</span></div>' +
      '<div class="acts"><label class="vh" for="mv-' +
      t.id +
      '">Pindahkan ke</label><select class="mv" id="mv-' +
      t.id +
      '" data-act="move">' +
      opts +
      '</select>' +
      '<button class="ib" type="button" data-act="play" aria-label="Fokus pada tugas ini"><i class="bx bx-play"></i></button>' +
      '<button class="ib" type="button" data-act="edit" aria-label="Ubah tugas"><i class="bx bx-edit"></i></button>' +
      '<button class="ib del" type="button" data-act="del" aria-label="Hapus tugas"><i class="bx bx-trash"></i></button></div></article>'
    );
  }
  function renderBoard() {
    if (!board) return;
    var list = visible(),
      empty =
        '<p class="empty">' +
        (tasks.length
          ? 'Tidak ada tugas di sini.'
          : 'Belum ada tugas. Tambahkan lewat kolom cepat.') +
        '</p>';
    board.className =
      'board' + (cfg.view === 'list' ? ' list' : cfg.view === 'matrix' ? ' matrix' : '');
    if (cfg.view === 'matrix') {
      var Q = [
          ['Kerjakan sekarang', '#FF6B2C'],
          ['Jadwalkan', '#FFB629'],
          ['Selesaikan cepat', '#F28B72'],
          ['Nanti atau lepaskan', '#2A3042'],
        ],
        lim = iso(addDays(1));
      board.innerHTML = Q.map(function (q, i) {
        var it = list.filter(function (t) {
          var imp = t.priority !== 'Rendah',
            urg = t.due <= lim;
          return t.status !== 'selesai' && (imp && urg ? 0 : imp ? 1 : urg ? 2 : 3) === i;
        });
        return (
          '<section class="col" data-q="' +
          i +
          '" style="--qc:' +
          q[1] +
          '" aria-label="' +
          q[0] +
          '"><header><h3>' +
          q[0] +
          '</h3><span class="count">' +
          it.length +
          '</span></header>' +
          (it.length ? it.map(cardHTML).join('') : empty) +
          '</section>'
        );
      }).join('');
    } else {
      board.innerHTML = STATUS.map(function (s) {
        var it = list.filter(function (t) {
          return t.status === s;
        });
        return (
          '<section class="col" data-status="' +
          s +
          '" aria-label="Kolom ' +
          LBL[s] +
          '"><header><h3>' +
          LBL[s] +
          '</h3><span class="count">' +
          it.length +
          '</span></header>' +
          (it.length ? it.map(cardHTML).join('') : empty) +
          '</section>'
        );
      }).join('');
    }
    $$('#viewSeg button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.v === cfg.view));
    });
    var c = $('#dueChip');
    c.hidden = !ui.due;
    if (ui.due) c.textContent = 'Tenggat ' + dueText(ui.due) + ' ✕';
    var act = tasks.filter(function (t) {
        return t.status !== 'selesai';
      }),
      late = act.filter(function (t) {
        return t.due < TODAY;
      }).length;
    var rk = [
      act.length,
      act.filter(function (t) {
        return t.due === TODAY;
      }).length,
      late,
      tasks.length - act.length,
    ];
    rk.forEach(function (v, i) {
      var e = $('#rk' + (i + 1));
      if (e) e.textContent = v;
    });
    var pg = $$('.pgs strong');
    if (pg.length === 3) {
      pg[0].textContent = rk[3];
      pg[1].textContent = tasks.filter(function (t) {
        return t.status === 'dikerjakan' || t.status === 'ditinjau';
      }).length;
      pg[2].textContent = late;
    }
  }
  var form = $('#taskForm'),
    dlg = $('#taskDialog'),
    editId = null,
    tried = false;
  function setErr(id, msg) {
    var e = $('#err-' + id),
      i = $('#' + id);
    if (!e) return;
    e.hidden = !msg;
    if (msg) e.textContent = msg;
    i.classList.toggle('invalid', !!msg);
    i.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function validate() {
    var t = $('#judul').value.trim(),
      d = $('#tenggat').value,
      n = $('#estimasi').value,
      ok = true,
      orig = editId ? taskById(editId) : null;
    if (t.length < 3) {
      setErr('judul', 'Judul wajib diisi, minimal 3 karakter.');
      ok = false;
    } else setErr('judul', '');
    if (!d) {
      setErr('tenggat', 'Pilih tanggal tenggat.');
      ok = false;
    } else if (d < TODAY && !(orig && orig.due === d)) {
      setErr('tenggat', 'Tenggat tidak boleh di masa lalu.');
      ok = false;
    } else setErr('tenggat', '');
    if (!/^\d+$/.test(n) || +n < 1 || +n > 12) {
      setErr('estimasi', 'Isi angka bulat 1 sampai 12.');
      ok = false;
    } else setErr('estimasi', '');
    return ok;
  }
  function openDrawer(t) {
    form.reset();
    editId = t ? t.id : null;
    tried = false;
    ['judul', 'tenggat', 'estimasi'].forEach(function (i) {
      setErr(i, '');
    });
    $('#tenggat').value = t ? t.due : TODAY;
    $('#estimasi').value = t ? t.est : 2;
    if (t) {
      $('#judul').value = t.title;
      $('#deskripsi').value = t.desc;
      $('#prioritas').value = t.priority;
      $('#kategori').value = t.category;
      $('#langkah').value = t.steps
        .map(function (s) {
          return s.t;
        })
        .join('\n');
    }
    $('#h-form').textContent = t ? 'Ubah tugas' : 'Tambah tugas';
    $('button[type=submit]', form).lastChild.textContent = t ? 'Simpan perubahan' : 'Simpan tugas';
    if (!dlg.open) dlg.showModal();
    $('#judul').focus();
  }
  function initTasks() {
    if (!board) return;
    $('#tenggat').min = TODAY;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      tried = true;
      if (!validate()) {
        var bad = $('.invalid', form);
        if (bad) bad.focus();
        return;
      }
      var old = editId ? taskById(editId) : null;
      var steps = $('#langkah')
        .value.split('\n')
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean)
        .slice(0, 12)
        .map(function (s) {
          var m =
            old &&
            old.steps.filter(function (x) {
              return x.t === s;
            })[0];
          return { t: s, d: m ? m.d : false };
        });
      var data = {
        title: $('#judul').value.trim(),
        desc: $('#deskripsi').value.trim(),
        priority: $('#prioritas').value,
        category: $('#kategori').value,
        due: $('#tenggat').value,
        est: +$('#estimasi').value,
        steps: steps,
      };
      if (old) {
        for (var k in data) old[k] = data[k];
        commit('Perubahan disimpan');
      } else {
        data.id = uid();
        data.status = 'baru';
        data.done = 0;
        tasks.unshift(data);
        commit('Tugas ditambahkan');
        confetti(50, innerWidth - 200, 200);
      }
      dlg.close();
    });
    form.addEventListener('input', function () {
      if (tried) validate();
    });
    $('#closeDrawer').addEventListener('click', function () {
      dlg.close();
    });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) dlg.close();
    });
    dlg.addEventListener('close', function () {
      if (location.hash === '#baru')
        history.replaceState(null, '', location.pathname + location.search);
    });
    function hash() {
      if (location.hash === '#baru') openDrawer(null);
    }
    window.addEventListener('hashchange', hash);
    hash();
    $('#openForm').addEventListener('click', function (e) {
      e.preventDefault();
      openDrawer(null);
    });
    var P = new URLSearchParams(location.search);
    if (P.get('q')) ui.q = P.get('q');
    if (P.get('due')) ui.due = P.get('due');
    function sync(v, src) {
      ui.q = v;
      ['#cariTugas', '#globalSearch'].forEach(function (s) {
        var el = $(s);
        if (el && el !== src) el.value = v;
      });
      renderBoard();
    }
    ['#cariTugas', '#globalSearch'].forEach(function (s) {
      var el = $(s);
      if (el) {
        el.value = ui.q;
        el.addEventListener('input', function () {
          sync(el.value, el);
        });
      }
    });
    $('.topbar .search').addEventListener('submit', function (e) {
      e.preventDefault();
    });
    $('#fPrioritas').addEventListener('change', function (e) {
      ui.p = e.target.selectedIndex ? e.target.value : '';
      renderBoard();
    });
    $('#fKategori').addEventListener('change', function (e) {
      ui.c = e.target.selectedIndex ? e.target.value : '';
      renderBoard();
    });
    $('#sortTugas').value = cfg.sort;
    $('#sortTugas').addEventListener('change', function (e) {
      cfg.sort = e.target.value;
      save(KEY.settings, cfg);
      renderBoard();
    });
    $$('#viewSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        cfg.view = b.dataset.v;
        save(KEY.settings, cfg);
        renderBoard();
      });
    });
    $('#dueChip').addEventListener('click', function () {
      ui.due = '';
      calState.sel = '';
      renderBoard();
      renderCal();
    });
    initCal(function (d) {
      ui.due = ui.due === d ? '' : d;
      calState.sel = ui.due;
      renderBoard();
      renderCal();
    });
    calState.sel = ui.due;
    board.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]');
      if (!b) return;
      var id = b.closest('.task').dataset.id,
        t = taskById(id);
      if (b.dataset.act === 'del') {
        if (confirm('Hapus tugas "' + t.title + '"?')) {
          tasks = tasks.filter(function (x) {
            return x.id !== id;
          });
          commit('Tugas dihapus');
        }
      } else if (b.dataset.act === 'play') {
        cfg.task = id;
        save(KEY.settings, cfg);
        location.href = 'pomodoro.html#mulai';
      } else openDrawer(t);
    });
    board.addEventListener('change', function (e) {
      var tk = e.target.closest('.task');
      if (!tk) return;
      if (e.target.dataset.act === 'move') setStatus(tk.dataset.id, e.target.value, e.target);
      else if (e.target.dataset.step != null) {
        var t = taskById(tk.dataset.id);
        t.steps[+e.target.dataset.step].d = e.target.checked;
        var all = t.steps.every(function (s) {
          return s.d;
        });
        commit(all ? 'Semua langkah selesai. Pindahkan tugasnya ke Selesai.' : '');
        if (e.target.checked) xpPop('+5', e.target);
      }
    });
    var dragId = null;
    board.addEventListener('dragstart', function (e) {
      var c = e.target.closest('.task');
      if (!c) return;
      dragId = c.dataset.id;
      c.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', dragId);
      } catch (x) {}
    });
    board.addEventListener('dragend', function () {
      dragId = null;
      $$('.dragging,.over', board).forEach(function (n) {
        n.classList.remove('dragging', 'over');
      });
    });
    board.addEventListener('dragover', function (e) {
      var c = e.target.closest('.col[data-status]');
      if (c && dragId) {
        e.preventDefault();
        $$('.over', board).forEach(function (n) {
          n.classList.remove('over');
        });
        c.classList.add('over');
      }
    });
    board.addEventListener('drop', function (e) {
      var c = e.target.closest('.col[data-status]');
      if (c && dragId) {
        e.preventDefault();
        setStatus(dragId, c.dataset.status);
      }
    });
    rerender.push(renderBoard);
    renderBoard();
  }

  /* ===== Suara latar (Web Audio) ===== */
  var Amb = (function () {
    var ctx, src, lfo;
    function noise(c, brown) {
      var n = c.sampleRate * 3,
        b = c.createBuffer(1, n, c.sampleRate),
        d = b.getChannelData(0),
        last = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        if (brown) {
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.5;
        } else d[i] = w * 0.5;
      }
      return b;
    }
    function stop() {
      [src, lfo].forEach(function (x) {
        if (x) {
          try {
            x.stop();
          } catch (e) {}
        }
      });
      src = lfo = null;
    }
    function play(k, vol) {
      stop();
      if (k === 'hening') return;
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        src = ctx.createBufferSource();
        src.buffer = noise(ctx, k !== 'hujan');
        src.loop = true;
        var f = ctx.createBiquadFilter(),
          g = ctx.createGain(),
          lg;
        if (k === 'hujan') {
          f.type = 'highpass';
          f.frequency.value = 1000;
          g.gain.value = vol * 0.45;
        } else if (k === 'ombak') {
          f.type = 'lowpass';
          f.frequency.value = 700;
          g.gain.value = vol * 0.55;
          lfo = ctx.createOscillator();
          lfo.frequency.value = 0.11;
          lg = ctx.createGain();
          lg.gain.value = vol * 0.45;
          lfo.connect(lg);
          lg.connect(g.gain);
        } else {
          f.type = 'bandpass';
          f.frequency.value = 450;
          f.Q.value = 0.9;
          g.gain.value = vol * 0.9;
          lfo = ctx.createOscillator();
          lfo.frequency.value = 0.07;
          lg = ctx.createGain();
          lg.gain.value = 260;
          lfo.connect(lg);
          lg.connect(f.frequency);
        }
        src.connect(f);
        f.connect(g);
        g.connect(ctx.destination);
        src.start();
        if (lfo) lfo.start();
      } catch (e) {}
    }
    return { play: play, stop: stop };
  })();

  /* ===== Mesin timer (dipakai semua halaman) ===== */
  var MODES = ['fokus', 'pendek', 'panjang'],
    NAMA = ['Fokus', 'Istirahat pendek', 'Istirahat panjang'];
  var TM = load(KEY.timer, { mode: 'fokus', count: 0, remaining: null, endAt: 0, running: false });
  function dur(m) {
    return (m === 'fokus' ? cfg.focus : m === 'pendek' ? cfg.short : cfg.long) * 60;
  }
  if (TM.remaining == null) TM.remaining = dur(TM.mode);
  var onTimer = [],
    TM_HOOKS = [],
    baseTitle = document.title,
    worker = null,
    iv = 0;
  function savT() {
    save(KEY.timer, TM);
  }
  function fmtT(s) {
    return pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  }
  function emit() {
    onTimer.forEach(function (f) {
      f();
    });
  }
  function syncT() {
    var v = load(KEY.timer, null);
    if (v) {
      TM = v;
      if (TM.remaining == null) TM.remaining = dur(TM.mode);
    }
  }
  function beep() {
    try {
      var C = window.AudioContext || window.webkitAudioContext,
        a = new C(),
        o = a.createOscillator(),
        g = a.createGain();
      o.connect(g);
      g.connect(a.destination);
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.2, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.8);
      o.start();
      o.stop(a.currentTime + 0.8);
    } catch (e) {}
  }
  function notify(t, b) {
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(t, { body: b });
      } catch (e) {}
    }
  }
  function nextMode() {
    return TM.mode === 'fokus'
      ? TM.count % 4 === 0 && TM.count > 0
        ? 'panjang'
        : 'pendek'
      : 'fokus';
  }
  function finishTimer(auto) {
    var wasFocus = TM.mode === 'fokus';
    if (auto) {
      var ni = $('#niat');
      sessions.push({
        id: uid(),
        taskId: wasFocus ? cfg.task : '',
        type: wasFocus ? 'fokus' : 'istirahat',
        minutes: dur(TM.mode) / 60,
        date: TODAY,
        hour: new Date().getHours(),
        note: wasFocus && ni ? ni.value.trim() : '',
      });
      if (wasFocus) {
        TM.count++;
        var t = taskById(cfg.task);
        if (t) {
          t.done++;
          if (t.status === 'baru') t.status = 'dikerjakan';
        }
      }
      beep();
      notify(
        wasFocus ? 'Sesi fokus selesai' : 'Istirahat selesai',
        wasFocus
          ? 'Satu balok baru di Menara Fokus. Saatnya istirahat.'
          : 'Ayo mulai sesi fokus berikutnya.',
      );
      toast(
        wasFocus
          ? 'Sesi fokus selesai. Satu balok baru di menaramu!'
          : 'Istirahat selesai. Ayo fokus lagi.',
      );
    }
    TM.mode = nextMode();
    TM.running = false;
    TM.remaining = dur(TM.mode);
    savT();
    commit();
    emit();
    TM_HOOKS.forEach(function (f) {
      f(wasFocus && auto);
    });
  }
  function tickT() {
    if (!TM.running) return;
    syncT();
    if (!TM.running) {
      emit();
      return;
    }
    TM.remaining = Math.max(0, Math.round((TM.endAt - Date.now()) / 1000));
    if (TM.remaining <= 0) finishTimer(true);
    else emit();
  }
  function ensureTicker() {
    if (TM.running) {
      if (!worker && !iv) {
        try {
          worker = new Worker(
            URL.createObjectURL(
              new Blob(['setInterval(function(){postMessage(1)},500)'], {
                type: 'text/javascript',
              }),
            ),
          );
          worker.onmessage = tickT;
        } catch (e) {
          worker = null;
          iv = setInterval(tickT, 500);
        }
      }
    } else {
      if (worker) {
        worker.terminate();
        worker = null;
      }
      if (iv) {
        clearInterval(iv);
        iv = 0;
      }
    }
  }
  onTimer.push(ensureTicker);
  onTimer.push(function () {
    document.title = TM.running
      ? fmtT(TM.remaining) + ' · ' + NAMA[MODES.indexOf(TM.mode)] + ' · Fokusin'
      : baseTitle;
  });
  function startT() {
    if (TM.running) return;
    TM.running = true;
    TM.endAt = Date.now() + TM.remaining * 1000;
    savT();
    emit();
    try {
      if ('Notification' in window && Notification.permission === 'default')
        Notification.requestPermission();
    } catch (e) {}
  }
  function pauseT() {
    if (!TM.running) return;
    TM.remaining = Math.max(0, Math.round((TM.endAt - Date.now()) / 1000));
    TM.running = false;
    savT();
    emit();
  }
  function toggleT() {
    if (TM.running) pauseT();
    else startT();
  }
  function resetT() {
    TM.running = false;
    TM.remaining = dur(TM.mode);
    savT();
    emit();
  }
  function setModeT(m) {
    TM.mode = m;
    resetT();
  }
  document.addEventListener('visibilitychange', tickT);
  window.addEventListener('storage', function (e) {
    if (e.key === KEY.timer) {
      syncT();
      emit();
    } else if (e.key === KEY.tasks) {
      tasks = load(KEY.tasks, tasks);
      rerender.forEach(function (f) {
        f();
      });
    } else if (e.key === KEY.sessions) {
      sessions = load(KEY.sessions, sessions);
      rerender.forEach(function (f) {
        f();
      });
      fillLevel(true);
    }
  });

  /* Jendela mini (Picture-in-Picture) */
  var pip = null;
  function drawPip() {
    if (!pip) return;
    var c = pip.c,
      x = c.getContext('2d'),
      w = c.width,
      h = c.height,
      g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#FF8A3D');
    g.addColorStop(1, '#FF5A18');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    var p = 1 - TM.remaining / dur(TM.mode);
    x.fillStyle = 'rgba(255,255,255,.3)';
    x.fillRect(28, h - 36, w - 56, 10);
    x.fillStyle = '#fff';
    x.fillRect(28, h - 36, (w - 56) * p, 10);
    x.textAlign = 'center';
    x.font = '700 20px system-ui,sans-serif';
    x.fillText(NAMA[MODES.indexOf(TM.mode)] + (TM.running ? '' : ' (jeda)'), w / 2, 46);
    x.font = '800 80px "Bricolage Grotesque",system-ui,sans-serif';
    x.fillText(fmtT(TM.remaining), w / 2, h / 2 + 24);
  }
  onTimer.push(drawPip);
  function togglePip() {
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture();
      return;
    }
    if (!document.pictureInPictureEnabled) {
      toast('Peramban ini belum mendukung jendela mini. Coba Chrome, Edge, atau Safari.');
      return;
    }
    if (!pip) {
      var c = document.createElement('canvas'),
        v = document.createElement('video');
      c.width = 360;
      c.height = 200;
      v.muted = true;
      v.playsInline = true;
      v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0;pointer-events:none';
      v.srcObject = c.captureStream(15);
      document.body.appendChild(v);
      pip = { c: c, v: v };
    }
    drawPip();
    pip.v
      .play()
      .then(function () {
        return pip.v.requestPictureInPicture();
      })
      .catch(function () {
        toast('Jendela mini tidak bisa dibuka di peramban ini.');
      });
  }
  /* Pil timer melayang di halaman selain Pomodoro */
  function initMini() {
    if ($('#waktu')) return;
    var a = document.createElement('a');
    a.href = 'pomodoro.html';
    a.className = 'mini-timer';
    a.setAttribute('aria-label', 'Buka timer Pomodoro');
    document.body.appendChild(a);
    function paintM() {
      var show = TM.running || TM.remaining < dur(TM.mode);
      a.hidden = !show;
      if (show)
        a.innerHTML =
          '<i class="bx ' +
          (TM.running ? 'bx-timer' : 'bx-pause') +
          '"></i><b>' +
          fmtT(TM.remaining) +
          '</b><span>' +
          NAMA[MODES.indexOf(TM.mode)] +
          '</span>';
    }
    onTimer.push(paintM);
    paintM();
  }

  /* ===== Pomodoro (halaman) ===== */
  function initPomodoro() {
    var wt = $('#waktu');
    if (!wt) return;
    var stage = $('.stage'),
      ring = $('.stage .ring'),
      small = $('small', ring),
      tabs = $$('.tabs button'),
      dots = $$('.dots i'),
      ctl = $$('.stage .ctrl .rb'),
      selT = $('#pilihTugas');
    function paint() {
      wt.textContent = fmtT(TM.remaining);
      ring.style.setProperty('--p', (1 - TM.remaining / dur(TM.mode)) * 100);
      small.textContent =
        TM.mode === 'fokus' ? 'Sesi fokus ke-' + (TM.count + 1) : NAMA[MODES.indexOf(TM.mode)];
      stage.dataset.mode = TM.mode;
      stage.dataset.run = TM.running ? '1' : '0';
      tabs.forEach(function (b, i) {
        b.setAttribute('aria-selected', String(MODES[i] === TM.mode));
      });
      var c = TM.count % 4;
      if (c === 0 && TM.count > 0 && TM.mode === 'panjang') c = 4;
      dots.forEach(function (d, i) {
        d.classList.toggle('on', i < c);
      });
      $('.dots').setAttribute('aria-label', c + ' dari 4 sesi selesai');
      ctl[1].setAttribute('aria-label', TM.running ? 'Jeda' : 'Mulai');
      ctl[1].firstElementChild.className = 'bx ' + (TM.running ? 'bx-pause' : 'bx-play');
    }
    function renderSes() {
      var rows = sessions
        .filter(function (s) {
          return s.date === TODAY;
        })
        .slice(-5)
        .reverse();
      $('.rows').innerHTML = rows.length
        ? rows
            .map(function (s) {
              var t = taskById(s.taskId);
              return (
                '<li><span>' +
                (s.type === 'fokus'
                  ? 'Fokus' + (s.note ? ' · ' + esc(s.note) : t ? ' · ' + esc(t.title) : '')
                  : 'Istirahat') +
                '</span><b>' +
                s.minutes +
                ' mnt</b></li>'
              );
            })
            .join('')
        : '<li><span>Belum ada sesi hari ini</span><b>–</b></li>';
    }
    function fillSel() {
      var act = tasks.filter(function (t) {
        return t.status !== 'selesai';
      });
      if (
        !act.some(function (t) {
          return t.id === cfg.task;
        })
      )
        cfg.task = '';
      selT.innerHTML =
        '<option value="">Tanpa tugas</option>' +
        act
          .map(function (t) {
            return (
              '<option value="' +
              t.id +
              '"' +
              (t.id === cfg.task ? ' selected' : '') +
              '>' +
              esc(t.title) +
              '</option>'
            );
          })
          .join('');
    }
    function towerCap() {
      $('#mnCap').textContent = fs().length + ' sesi = ' + fs().length + ' balok';
    }
    TM_HOOKS.push(function (focusDone) {
      if (focusDone) {
        xpPop('+25 XP', ctl[1]);
        confetti(110);
        renderTower($('#towerMini'), { drop: true });
        $('#niat').value = '';
      }
      renderSes();
      fillSel();
      towerCap();
    });
    onTimer.push(paint);
    selT.addEventListener('change', function () {
      cfg.task = selT.value;
      save(KEY.settings, cfg);
    });
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () {
        setModeT(MODES[i]);
      });
    });
    ctl[1].addEventListener('click', toggleT);
    ctl[0].addEventListener('click', resetT);
    ctl[2].addEventListener('click', function () {
      finishTimer(false);
    });
    $('#pipBtn').addEventListener('click', togglePip);
    var sf = $('#setForm');
    sf.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = $('#dFokus').value,
        s = $('#dPendek').value,
        l = $('#dPanjang').value;
      var ok =
        /^\d+$/.test(f) &&
        +f >= 1 &&
        +f <= 90 &&
        /^\d+$/.test(s) &&
        +s >= 1 &&
        +s <= 30 &&
        /^\d+$/.test(l) &&
        +l >= 1 &&
        +l <= 60;
      $('#err-set').hidden = ok;
      if (!ok) return;
      cfg.focus = +f;
      cfg.short = +s;
      cfg.long = +l;
      save(KEY.settings, cfg);
      if (!TM.running) resetT();
      toast('Durasi disimpan');
    });
    $('#dFokus').value = cfg.focus;
    $('#dPendek').value = cfg.short;
    $('#dPanjang').value = cfg.long;
    function zen(on) {
      document.body.classList.toggle('zen', on);
      var b = $('#zenBtn');
      b.lastChild.textContent = on ? 'Keluar Zen' : 'Mode Zen';
      b.firstElementChild.className = 'bx ' + (on ? 'bx-exit-fullscreen' : 'bx-fullscreen');
    }
    $('#zenBtn').addEventListener('click', function () {
      zen(!document.body.classList.contains('zen'));
    });
    var snd = 'hening';
    $$('.sounds button').forEach(function (b) {
      b.addEventListener('click', function () {
        snd = b.dataset.s;
        $$('.sounds button').forEach(function (x) {
          x.setAttribute('aria-pressed', String(x === b));
        });
        Amb.play(snd, $('#vol').value / 100);
      });
    });
    $('#vol').addEventListener('input', function () {
      if (snd !== 'hening') Amb.play(snd, $('#vol').value / 100);
    });
    var inh = true;
    setInterval(function () {
      if (stage.dataset.mode !== 'fokus') {
        $('#breatheTxt').textContent = inh ? 'Tarik napas…' : 'Hembuskan…';
        inh = !inh;
      }
    }, 4000);
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggleT();
      } else if (e.key === 'r') resetT();
      else if (e.key === 's') finishTimer(false);
      else if (e.key === 'z') zen(!document.body.classList.contains('zen'));
      else if (e.key === 'Escape') zen(false);
    });
    fillSel();
    renderSes();
    renderTower($('#towerMini'), { pop: true });
    towerCap();
    if (TM.running && Date.now() >= TM.endAt) {
      TM.remaining = 0;
      finishTimer(true);
    } else emit();
    if (location.hash === '#mulai' && !TM.running) startT();
    if (location.hash === '#zen') zen(true);
  }

  /* ===== Statistik ===== */
  function initStats() {
    var bars = $('.bars');
    if (!bars) return;
    var tiles = $$('.tile b'),
      all = fs();
    countTo(
      tiles[0],
      all.reduce(function (a, s) {
        return a + s.minutes;
      }, 0),
      function (v) {
        return v.toLocaleString('id-ID');
      },
    );
    countTo(tiles[1], all.length);
    countTo(
      tiles[2],
      tasks.filter(function (t) {
        return t.status === 'selesai';
      }).length,
    );
    countTo(tiles[3], streak(), function (v) {
      return v + ' hari';
    });
    var HR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    bars.innerHTML = lastDates(7)
      .map(function (d) {
        var m = focusMin(d);
        return (
          '<div title="' +
          m +
          ' menit"><i style="--h:' +
          Math.max(4, Math.min(100, (m / 120) * 100)) +
          '%"></i>' +
          HR[new Date(d + 'T00:00').getDay()] +
          '</div>'
        );
      })
      .join('');
    $('#h-g1').parentNode.querySelector('p').textContent = 'Menit fokus per hari, target 120 menit';
    var cm = catMinutes(lastDates(30)),
      sum =
        CATS.reduce(function (a, c) {
          return a + cm[c];
        }, 0) || 1,
      col = ['var(--ac)', 'var(--ye)', 'var(--co)', 'var(--nv)'],
      acc = 0,
      stops = [];
    CATS.forEach(function (c, i) {
      acc += (cm[c] / sum) * 100;
      stops.push(col[i] + ' 0 ' + acc.toFixed(2) + '%');
    });
    $('.donut').style.background = 'conic-gradient(' + stops.join(',') + ')';
    $('.donut').setAttribute(
      'aria-label',
      CATS.map(function (c) {
        return c + ' ' + Math.round((cm[c] / sum) * 100) + ' persen';
      }).join(', '),
    );
    $('.s4 .legend').innerHTML = CATS.map(function (c, i) {
      return (
        '<li><i style="background:' +
        col[i] +
        '"></i>' +
        c +
        ' ' +
        Math.round((cm[c] / sum) * 100) +
        '%</li>'
      );
    }).join('');
    $('#h-g2').textContent = 'Pembagian waktu 30 hari';
    var hr = [];
    for (var i = 0; i < 24; i++) hr.push(0);
    all.forEach(function (s) {
      hr[s.hour] += s.minutes;
    });
    var mx = Math.max.apply(null, hr) || 1,
      bh = hr.indexOf(mx);
    $('#hours').innerHTML = hr
      .map(function (m, i) {
        return (
          '<i class="' +
          (i === bh && m ? 'top' : '') +
          '" style="--h:' +
          Math.max(3, (m / mx) * 100) +
          '%" title="' +
          pad(i) +
          '.00: ' +
          m +
          ' menit"></i>'
        );
      })
      .join('');
    $('#jamTxt').textContent = all.length
      ? 'Paling produktif sekitar ' + pad(bh) + '.00. Taruh tugas tersulit di jam ini.'
      : 'Selesaikan sesi untuk melihat jam emasmu.';
    $('.heat').innerHTML = lastDates(42)
      .map(function (d) {
        var n = focusCount(d),
          l = n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 5 ? 3 : 4;
        return '<i' + (l ? ' class="l' + l + '"' : '') + ' title="' + d + ': ' + n + ' sesi"></i>';
      })
      .join('');
    var bl = badgeList();
    $('#badges').innerHTML = bl.map(badgeHTML).join('');
    $('#bdSum').textContent =
      bl.filter(function (b) {
        return b.ok;
      }).length +
      ' dari ' +
      bl.length +
      ' lencana terbuka';
    $('#btnExport').addEventListener('click', exportData);
    $('#fileImport').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var d = JSON.parse(r.result);
          if (!Array.isArray(d.tasks) || !Array.isArray(d.sessions)) throw 0;
          save(KEY.tasks, d.tasks);
          save(KEY.sessions, d.sessions);
          if (d.cfg) save(KEY.settings, d.cfg);
          location.reload();
        } catch (x) {
          toast('Berkas tidak valid. Gunakan hasil ekspor Fokusin.');
        }
      };
      r.readAsText(f);
    });
    $('#btnDemo').addEventListener('click', function () {
      if (confirm('Ganti semua data dengan data contoh?')) {
        var t = seedTasks();
        save(KEY.tasks, t);
        save(KEY.sessions, seedSessions(t));
        localStorage.removeItem(KEY.timer);
        location.reload();
      }
    });
    $('#btnWipe').addEventListener('click', function () {
      if (confirm('Hapus semua tugas dan riwayat sesi? Tindakan ini tidak bisa dibatalkan.')) {
        save(KEY.tasks, []);
        save(KEY.sessions, []);
        localStorage.removeItem(KEY.timer);
        location.reload();
      }
    });
  }

  /* ===== Palet perintah ===== */
  function initPalette() {
    var p = document.createElement('dialog');
    p.className = 'pal';
    p.setAttribute('aria-label', 'Palet perintah');
    p.innerHTML =
      '<input id="palIn" type="text" placeholder="Ketik perintah, atau + lalu tugas baru…" aria-label="Perintah" autocomplete="off"><ul id="palList" role="listbox"></ul><p class="pal-hint">↑ ↓ pilih · Enter jalankan · Esc tutup · awali dengan + untuk menambah tugas</p>';
    document.body.appendChild(p);
    var inp = $('#palIn'),
      ul = $('#palList'),
      sel = 0,
      items = [];
    function go(u) {
      return function () {
        location.href = u;
      };
    }
    var cmds = [
      { n: 'Buka Dashboard', ic: 'bx-home-alt-2', k: 'beranda', run: go('index.html') },
      { n: 'Buka Tugas', ic: 'bx-task', k: 'kanban papan', run: go('tugas.html') },
      { n: 'Buka Pomodoro', ic: 'bx-timer', k: 'timer', run: go('pomodoro.html') },
      { n: 'Buka Statistik', ic: 'bx-bar-chart-alt-2', k: 'grafik', run: go('statistik.html') },
      {
        n: 'Mulai fokus sekarang',
        ic: 'bx-play',
        k: 'start timer',
        run: go('pomodoro.html#mulai'),
      },
      { n: 'Tugas baru (formulir)', ic: 'bx-plus', k: 'tambah', run: go('tugas.html#baru') },
      { n: 'Mode Zen', ic: 'bx-fullscreen', k: 'layar penuh', run: go('pomodoro.html#zen') },
      {
        n: 'Lihat pencapaian',
        ic: 'bx-trophy',
        k: 'lencana level',
        run: go('statistik.html#pencapaian'),
      },
      { n: 'Ganti tema terang atau gelap', ic: 'bx-adjust', k: 'dark mode', run: toggleTheme },
      { n: 'Ekspor data (JSON)', ic: 'bx-download', k: 'cadangan backup', run: exportData },
    ];
    function build() {
      var q = inp.value.trim(),
        lq = q.toLowerCase();
      if (q.charAt(0) === '+') {
        var o = parseCapture(q.slice(1));
        items = [
          {
            n:
              o.title.length >= 3
                ? 'Tambah: ' + o.title + ' · ' + o.priority + ' · ' + dueText(o.due)
                : 'Ketik judul tugas…',
            ic: 'bx-bolt-circle',
            run: function () {
              addFromText(q.slice(1));
            },
          },
        ];
      } else {
        items = cmds.filter(function (c) {
          return !lq || (c.n + ' ' + c.k).toLowerCase().indexOf(lq) > -1;
        });
        if (lq)
          tasks
            .filter(function (t) {
              return t.title.toLowerCase().indexOf(lq) > -1;
            })
            .slice(0, 4)
            .forEach(function (t) {
              items.push({
                n: 'Cari tugas: ' + t.title,
                ic: 'bx-search',
                run: go('tugas.html?q=' + encodeURIComponent(t.title)),
              });
            });
      }
      sel = 0;
      draw();
    }
    function draw() {
      ul.innerHTML = items.length
        ? items
            .map(function (c, i) {
              return (
                '<li role="option" data-i="' +
                i +
                '" aria-selected="' +
                (i === sel) +
                '"><i class="bx ' +
                c.ic +
                '"></i>' +
                esc(c.n) +
                '</li>'
              );
            })
            .join('')
        : '<li>Tidak ada hasil</li>';
    }
    function run(i) {
      var c = items[i];
      if (!c) return;
      p.close();
      c.run();
    }
    function open() {
      inp.value = '';
      build();
      if (!p.open) p.showModal();
      inp.focus();
    }
    inp.addEventListener('input', build);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        sel = (sel + 1) % Math.max(1, items.length);
        draw();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        sel = (sel - 1 + items.length) % Math.max(1, items.length);
        draw();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        run(sel);
      }
    });
    ul.addEventListener('click', function (e) {
      var li = e.target.closest('li[data-i]');
      if (li) run(+li.dataset.i);
    });
    p.addEventListener('click', function (e) {
      if (e.target === p) p.close();
    });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      } else if (e.key === '/' && !/input|textarea|select/i.test(e.target.tagName)) {
        e.preventDefault();
        open();
      }
    });
    var b = $('#openPalette');
    if (b) b.addEventListener('click', open);
  }

  /* ===== Init ===== */
  fillLevel(true);
  cfg.badges =
    cfg.badges ||
    badgeList()
      .filter(function (b) {
        return b.ok;
      })
      .map(function (b) {
        return b.id;
      });
  save(KEY.settings, cfg);
  initCapture();
  initTasks();
  initDashboard();
  initPomodoro();
  initStats();
  initPalette();
  initMini();
  if (TM.running && Date.now() >= TM.endAt && !$('#waktu')) {
    TM.remaining = 0;
    finishTimer(true);
  } else emit();
})();
