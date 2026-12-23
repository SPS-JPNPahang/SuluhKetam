/* ===== tracer.js — Tracer Guru =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */

/* ===== TRACER GURU (v2, logik 100%) ===== */
/* ================= TRACER GURU ================= */
var TR = (function () {
  var cache = null, cur = -1, q = '', jejak = [], keAnalisis = false, dariS = null, bukaMap = {};   // bukaMap: subjek analisis yang dibuka bagi setiap laporan
  function bukaS() { return bukaMap[cur] || (bukaMap[cur] = {}); }   // dariS = kedudukan skrol SULUH GURU (butang oren)   // jejak = guru sebelum (untuk butang ungu)
  function L(nm) { return RAW.lajur.indexOf(nm); }
  function V(r, j) { if (j < 0) return ''; var c = RAW.kol[j]; return c.v[c.i[r]]; }
  function v(r, nm) { return V(r, L(nm)); }
  function dash(x) { return x ? esc(x) : '<span class="nil">-</span>'; }
  function tkh(s) { var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; }
  function tempoh(a, b) {          // tempoh dari a ke b (lalai: hari ini)
    if (!a) return '';
    b = b || new Date();
    var bln = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) - (b.getDate() < a.getDate() ? 1 : 0);
    if (bln < 0) return '';
    var t = Math.floor(bln / 12), m = bln % 12;
    return ((t ? t + ' tahun ' : '') + (m || !t ? m + ' bulan' : '')).trim();
  }
  function bakiKe(d) {
    if (!d) return '';
    var n = new Date(); if (d <= n) return 'sudah bersara';
    return 'lagi ' + tempoh(n, d);
  }
  function km(x) { var n = parseFloat(x); return isNaN(n) || x === '' ? '' : (n < 10 ? n.toFixed(1) : Math.round(n)) + ' km'; }

  /* Pra-kira (sekali): sekolah, peringkat, subjek diajar & opsyen ikut keluarga subjek */
  function sedia() {
    if (cache) return cache;
    var n = RAW.n, FN = CORE.FN, jK = L('KOD SEKOLAH'), jP = L('PPD'), jJ = L('JENIS SEKOLAH'),
        jS = [L('SUBJEK AJAR1'), L('SUBJEK AJAR2'), L('SUBJEK AJAR3')], jW = [L('BIL WAKTU1'), L('BIL WAKTU2'), L('BIL WAKTU3')],
        jO = [L('OPSYEN 1'), L('OPSYEN 2'), L('OPSYEN 3')];
    var c = { kod: new Array(n), ppd: new Array(n), kat: new Uint8Array(n), ajar: new Uint32Array(n), ops: new Uint32Array(n),
              nm: new Array(n), kp: new Array(n) };
    var memo = {};
    function fam(s, kind) {           // bitmask keluarga subjek yang sepadan
      var k = kind + s; if (k in memo) return memo[k];
      var u = s.toUpperCase(), b = 0;
      if (u && u !== 'TIADA' && u !== '-') FN.forEach(function (f, i) { if (f[kind](u)) b |= (1 << i); });
      return (memo[k] = b);
    }
    var jN = L('NAMA'), jKP = L('NO. KP');
    for (var r = 0; r < n; r++) {
      c.kod[r] = V(r, jK); c.ppd[r] = V(r, jP); c.kat[r] = CORE.kat(V(r, jJ).toUpperCase());
      var a = 0, o = 0;
      for (var x = 0; x < 3; x++) { a |= fam(V(r, jS[x]), 2); o |= fam(V(r, jO[x]), 3); }
      c.ajar[r] = a; c.ops[r] = o;
      c.nm[r] = V(r, jN).toUpperCase(); c.kp[r] = V(r, jKP).replace(/\D/g, '');
    }
    c.jS = jS; c.jW = jW;
    return (cache = c);
  }
  function layakKat(f, kt) { return !((f[4] === 1 && kt === 0) || (f[4] === 2 && kt !== 0)); }
  /* Keluarga utama untuk satu subjek: utamakan yang khusus (elektif / SK) */
  function famUtama(s, kt) {
    var u = s.toUpperCase(), best = -1;
    CORE.FN.forEach(function (f, i) {
      if (!layakKat(f, kt) || !f[2](u)) return;
      if (best < 0 || (f[4] && !CORE.FN[best][4])) best = i;
    });
    return best;
  }

  /* ---------- Carian ---------- */
  function cari(t) {
    var c = sedia(), out = [], n = RAW.n;
    var dig = t.replace(/\D/g, ''), kata = t.toUpperCase().split(/\s+/).filter(Boolean);
    var ikutKP = dig.length >= 4 && dig.length >= t.replace(/[\s-]/g, '').length - 1;
    for (var r = 0; r < n && out.length < 200; r++) {
      if (ikutKP ? c.kp[r].indexOf(dig) > -1 : kata.every(function (k) { return c.nm[r].indexOf(k) > -1; })) out.push(r);
    }
    return out;
  }
  function baris(r, sub) {
    return '<button class="tres" type="button" data-r="' + r + '"><b>' + esc(v(r, 'NAMA')) + '</b><span>' + esc(v(r, 'NO. KP')) + ' · ' +
      esc(v(r, 'JAWATAN')) + '</span><span>' + esc(v(r, 'NAMA SEKOLAH')) + ' · ' + esc(v(r, 'PPD').replace('PPD ', '')) + '</span>' +
      (sub ? '<em>' + sub + '</em>' : '') + '</button>';
  }
  function kotakCari() {
    return '<section class="panel tsearch"><div class="lbl">CARI GURU</div>' +
      '<form id="tForm" autocomplete="off"><input id="tQ" type="search" placeholder="Taip nama atau No. KP" value="' + esc(q) + '" aria-label="Cari nama atau No. KP" autocomplete="off" spellcheck="false">' +
      '<button class="btn pri" type="submit">Cari</button></form></section>';
  }

  /* ---------- Paparan ---------- */
  function render() {
    var m = $('mainT');
    if (!RAW) {
      m.innerHTML = '<div class="hero"><div class="big"><svg class="ico" style="width:40px;height:40px"><use href="#i-cari"/></svg></div>' +
        '<h2>Tiada data untuk Tracer Guru</h2><p>' + (DATA ? 'Data sedia ada diproses oleh versi lama. Sila klik <b>Muat naik data baru</b> dan muat naik semula fail eOperasi.'
          : 'Muat naik fail eksport eOperasi untuk mula mencari guru.') + '</p>' +
        '<label class="btn pri" for="file"><svg class="ico"><use href="#i-up"/></svg>Muat naik data baru</label></div>';
      return;
    }
    if (cur > -1) {
      m.innerHTML = laporan(cur); ikat();
      var an = keAnalisis && m.querySelector('.tan'); keAnalisis = false;
      if (an) an.scrollIntoView(); else window.scrollTo(0, 0);
      return;
    }
    var h = kotakCari();
    if (q) {
      var res = cari(q);
      h += '<section class="sec"><h2>Hasil carian<span class="cnt">' + (res.length >= 200 ? '200+' : res.length) + '</span></h2>' +
        '<div class="hint">' + (res.length ? 'Klik nama guru untuk lihat laporan penuh.' + (res.length >= 200 ? ' Terlalu banyak padanan, taip nama dengan lebih lengkap.' : '') : '') + '</div>' +
        (res.length ? '<div class="tlist">' + res.map(function (r) { return baris(r); }).join('') + '</div>'
          : '<div class="empty">Tiada guru dijumpai untuk "' + esc(q) + '".</div>') + '</section>';
    } else {
      h += '<div class="empty">Taip sekurang-kurangnya sebahagian nama guru, atau No. KP (dengan atau tanpa "-").</div>';
    }
    m.innerHTML = h; ikat();
  }

  function dl(rows) {
    return '<dl class="tdl">' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>';
  }
  function kad(tajuk, ikon, isi, kelas) {
    return '<section class="tcard' + (kelas ? ' ' + kelas : '') + '"><h3><svg class="ico"><use href="#' + ikon + '"/></svg>' + tajuk + '</h3>' + isi + '</section>';
  }
  function alamat(r, a, p, b, ng) {
    var x = [v(r, a + ' 1'), v(r, a + ' 2'), v(r, a + ' 3')].filter(Boolean).map(esc);
    var pb = [v(r, p), v(r, b)].filter(Boolean).join(' ');
    if (pb) x.push(esc(pb));
    if (v(r, ng)) x.push(esc(v(r, ng)));
    return x.length ? x.join('<br>') : '<span class="nil">-</span>';
  }
  function tarikhT(r, nm, ext) {
    var s = v(r, nm); if (!s) return dash('');
    var d = tkh(s); return esc(s) + (d && ext ? ' <small>(' + ext(d) + ')</small>' : '');
  }

  var GUNA = {};   // lajur yang sudah dipaparkan di bahagian utama
  function g(nm) { GUNA[nm] = 1; return nm; }

  function laporan(r) {
    GUNA = { 'BIL': 1 };
    var c = sedia(), kt = c.kat[r], jaw = v(r, g('JAWATAN'));
    ['NEGERI', 'PARLIMEN', 'DUN'].forEach(g);
    var lahir = tkh(v(r, g('TARIKH LAHIR'))), umur = lahir ? Math.floor(((new Date()) - lahir) / 31557600000) : '';
    var pool = /POOL/i.test(v(r, 'KEDUDUKAN PERKHIDMATAN'));
    var tt = v(r, 'TINDAKAN TATATERTIB') === 'YA';
    var chips = '<div class="chips">' +
      '<span class="chip">' + KAT[kt] + '</span>' +
      (pool ? '<span class="chip p">POOL</span>' : '') +
      (v(r, 'GURU CEMERLANG') === 'YA' ? '<span class="chip ln">Guru Cemerlang</span>' : '') +
      (tt ? '<span class="chip red">Tindakan tatatertib: YA</span>' : '') + '</div>';

    var sb = jejak.length ? jejak[jejak.length - 1] : -1;
    var h = '<div class="tbar">' +
      (dariS ? '<button class="btn org" id="tSuluh" type="button"><svg class="ico"><use href="#i-suluh"/></svg><span class="dk">Kembali ke SULUH GURU</span><span class="mb">SULUH</span></button>' : '') +
      '<button class="btn grn" id="tBalik" type="button"><svg class="ico"><use href="#i-cari"/></svg><span class="dk">Kembali ke carian</span><span class="mb">Carian</span></button>' +
      (sb > -1 ? '<button class="btn ung" id="tUndur" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali ke ' + esc(v(sb, 'NAMA')) + '</span></button>' : '') + '</div>';
    h += '<section class="thead"><div class="av">' + esc((v(r, g('NAMA')).match(/\b\w/g) || ['?']).slice(0, 2).join('')) + '</div><div class="ti">' +
      '<h2>' + esc(v(r, 'NAMA')) + '</h2><div class="sub">' + esc(v(r, g('NO. KP'))) + ' · ' + esc(jaw) + ' · ' + esc(v(r, g('GRED PENYANDANG'))) + '</div>' +
      '<div class="sub">' + esc(v(r, g('NAMA SEKOLAH'))) + ' (' + esc(v(r, g('KOD SEKOLAH'))) + ') · ' + esc(v(r, g('PPD'))) + '</div>' + chips + '</div></section>' + kotakIsu(r);

    var tel1 = v(r, g('NO. TELEFON')), tel2 = v(r, g('NO. TELEFON (2)'));
    var peribadi = dl([
      ['Jantina', dash({ L: 'Lelaki', P: 'Perempuan' }[v(r, g('JANTINA'))] || v(r, 'JANTINA'))],
      ['Tarikh lahir', dash(v(r, 'TARIKH LAHIR')) + (umur !== '' ? ' <small>(' + umur + ' tahun)</small>' : '')],
      ['Status kahwin', dash(v(r, g('STATUSKAHWIN')))],
      ['Telefon', dash(tel1) + (tel2 && tel2 !== tel1 ? '<br>' + esc(tel2) + ' <small>(surat-menyurat)</small>' : '')],
      ['Emel', dash(v(r, g('EMEL')))]
    ]);
    ['ALAMAT SEMASA 1', 'ALAMAT SEMASA 2', 'ALAMAT SEMASA 3', 'POSKOD', 'BANDAR', 'NEGERI (2)', 'ALAMAT SURAT MENYURAT 1', 'ALAMAT SURAT MENYURAT 2',
     'ALAMAT SURAT MENYURAT 3', 'POSKOD (2)', 'BANDAR (2)', 'NEGERI (3)', 'DAERAH SEMASA', 'MUKIM SEMASA', 'DAERAH SURAT MENYURAT', 'MUKIM SURAT MENYURAT',
     'RADIUS KE SEKOLAH (ALAMAT SEMASA)', 'RADIUS KE SEKOLAH (ALAMAT SURAT MENYURAT)'].forEach(g);
    var almt = dl([
      ['Alamat semasa', alamat(r, 'ALAMAT SEMASA', 'POSKOD', 'BANDAR', 'NEGERI (2)')],
      ['Daerah / mukim', dash([v(r, 'DAERAH SEMASA'), v(r, 'MUKIM SEMASA')].filter(Boolean).join(' / '))],
      ['Jarak ke sekolah', dash(km(v(r, 'RADIUS KE SEKOLAH (ALAMAT SEMASA)')))],
      ['Alamat surat-menyurat', alamat(r, 'ALAMAT SURAT MENYURAT', 'POSKOD (2)', 'BANDAR (2)', 'NEGERI (3)')],
      ['Daerah / mukim', dash([v(r, 'DAERAH SURAT MENYURAT'), v(r, 'MUKIM SURAT MENYURAT')].filter(Boolean).join(' / '))],
      ['Jarak ke sekolah', dash(km(v(r, 'RADIUS KE SEKOLAH (ALAMAT SURAT MENYURAT)')))]
    ]);

    var tugas = [1, 2, 3, 4, 5].map(function (i) { return v(r, g('TUGAS KHAS ' + i)); }).filter(Boolean);
    var lantik = tkh(v(r, g('TARIKH LANTIKAN PERTAMA')));
    var pk = [
      ['Sekolah', esc(v(r, 'NAMA SEKOLAH')) + '<br><small>' + esc(v(r, g('JENIS SEKOLAH'))) + ' · ' + esc(v(r, g('KATEGORI INTITUSI'))) + ' · ' + esc(v(r, g('LOKASI SEKOLAH'))) + '</small>'],
      ['Telefon sekolah', dash(v(r, g('NO. TELEFON SEKOLAH')))],
      ['Parlimen / DUN', dash([v(r, 'PARLIMEN'), v(r, 'DUN')].filter(Boolean).join(' / '))],
      ['Jawatan', dash(jaw) + (v(r, g('KOD JAWATAN')) ? ' <small>(' + esc(v(r, 'KOD JAWATAN')) + ')</small>' : '')],
      ['Gred', 'Penyandang ' + dash(v(r, 'GRED PENYANDANG')) + ' · Hakiki ' + dash(v(r, g('GRED HAKIKI')))],
      ['Skim / taraf', dash([v(r, g('SKIM PERKHIDMATAN')), v(r, g('TARAF JAWATAN'))].filter(Boolean).join(' · '))],
      ['Pengisian', dash([v(r, g('PENGISIAN')), v(r, g('JENIS PENGISIAN')), v(r, g('JENIS LANTIKAN'))].filter(Boolean).join(' · '))],
      ['Kedudukan', dash(v(r, g('KEDUDUKAN PERKHIDMATAN')))],
      ['Sah perkhidmatan', dash(v(r, g('SAH PERKHIDMATAN')))],
      ['Lantikan pertama', tarikhT(r, 'TARIKH LANTIKAN PERTAMA') + (lantik ? '<br><b class="hl">' + tempoh(lantik) + ' berkhidmat</b>' : '')],
      ['Lapor pertama', tarikhT(r, g('TARIKH LAPOR PERTAMA'))],
      ['Di sekolah ini sejak', tarikhT(r, g('TARIKH KHIDMAT SEKOLAH SEMASA'), function (d) { return tempoh(d); })],
      ['Di daerah ini sejak', tarikhT(r, g('TARIKH KHIDMAT DAERAH SEMASA'), function (d) { return tempoh(d); })],
      ['Di negeri ini sejak', tarikhT(r, g('TARIKH KHIDMAT NEGERI SEMASA'), function (d) { return tempoh(d); })],
      ['Opsyen bersara', dash(v(r, g('OPSYEN BERSARA')) ? v(r, 'OPSYEN BERSARA') + ' tahun' : '')],
      ['Tarikh bersara', tarikhT(r, g('TARIKH BERSARA'), bakiKe)]
    ];
    [['TARIKH MULA MEMANGKU', 'Mula memangku'], ['TARIKH TAMAT MEMANGKU', 'Tamat memangku'], ['TARIKH MULA KONTRAK', 'Mula kontrak'],
     ['TARIKH TAMAT KONTRAK', 'Tamat kontrak']].forEach(function (x) { g(x[0]); if (v(r, x[0])) pk.push([x[1], esc(v(r, x[0]))]); });
    pk.push(['Tugas khas', tugas.length ? '<div class="chips">' + tugas.map(function (t) { return '<span class="chip d">' + esc(t) + '</span>'; }).join('') + '</div>' : dash('')]);

    // Garis masa kenaikan pangkat (yang ada tarikh sahaja)
    var tl = [];
    RAW.lajur.forEach(function (nm) {
      var m = /^TARIKH (LANTIKAN|NAIK PANGKAT|PEMANGKUAN) (DG\d+|JUSA.*)$/.exec(nm);
      if (!m) return; g(nm);
      var s = v(r, nm); if (s) tl.push({ d: tkh(s), s: s, t: (m[1] === 'PEMANGKUAN' ? 'Memangku ' : m[1] === 'LANTIKAN' ? 'Lantikan ' : 'Naik pangkat ') + m[2] });
    });
    tl.sort(function (a, b) { return (a.d || 0) - (b.d || 0); });
    var naik = (tl.length ? '<ol class="tline">' + tl.map(function (x) { return '<li><b>' + esc(x.t) + '</b><span>' + esc(x.s) + '</span></li>'; }).join('') + '</ol>'
      : '<div class="nil">Tiada rekod tarikh kenaikan pangkat.</div>') +
      dl([['Laluan kenaikan', dash(v(r, g('LALUAN KENAIKAN PANGKAT')))], ['Kenaikan pangkat semasa', dash(v(r, g('TARIKH KENAIKAN PANGKAT SEMASA')))],
          ['Lantikan jawatan semasa', dash(v(r, g('TARIKH LANTIKAN JAWATAN SEMASA')))], ['Lapor semasa', dash(v(r, g('TARIKH LAPOR SEMASA')))],
          ['Sah semasa', dash(v(r, g('TARIKH SAH SEMASA')))], ['Pengesahan pertama', dash(v(r, g('TARIKH PENGESAHAN PERTAMA')))]]);

    // Akademik, opsyen & mengajar
    var aj = [], jum = 0;
    for (var i = 0; i < 3; i++) {
      var s = V(r, c.jS[i]), w = +V(r, c.jW[i]) || 0;
      if (s) { aj.push([s, w]); jum += w; }
    }
    ['SUBJEK AJAR1', 'SUBJEK AJAR2', 'SUBJEK AJAR3', 'BIL WAKTU1', 'BIL WAKTU2', 'BIL WAKTU3'].forEach(g);
    var akad = dl([
      ['Akademik tertinggi', dash([v(r, g('AKADEMIK TERTINGGI')), v(r, g('PERINGKAT TERTINGGI'))].filter(Boolean).join(' · '))],
      ['Pengkhususan', dash([['DIP', 'PENGKHUSUSAN DIP'], ['Sarjana Muda', 'PENKGHUSUSAN ISM'], ['Sarjana', 'PENKGHUSUSAN ISL'], ['PhD', 'PENGHUSUSAN PHD']]
        .map(function (x) { g(x[1]); return v(r, x[1]) ? x[0] + ': ' + v(r, x[1]) : ''; }).filter(Boolean).join('\n')).replace(/\n/g, '<br>')],
      ['Ikhtisas', dash(v(r, g('IKHTISAS')))],
      ['Opsyen 1', dash(v(r, g('OPSYEN 1')))], ['Opsyen 2', dash(v(r, g('OPSYEN 2')))], ['Opsyen 3', dash(v(r, g('OPSYEN 3')))],
      ['Opsyen dominan', '<b>' + dash(v(r, g('OPSYEN DOMINAN'))) + '</b>'],
      ['Conversion / PITO', dash([v(r, g('IKHTISAS CONVERSION')), v(r, g('CONVERSION / PITO')), v(r, g('TARIKH CONVERSION / PITO / TAGGING'))].filter(Boolean).join(' · '))]
    ]) + '<table class="ttab"><thead><tr><th>Subjek diajar</th><th>Waktu</th></tr></thead><tbody>' +
      (aj.length ? aj.map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td>' + x[1] + '</td></tr>'; }).join('') +
        '<tr class="tot"><td>Jumlah</td><td>' + jum + '</td></tr>' : '<tr><td colspan="2" class="nil">Tiada subjek diajar direkodkan</td></tr>') + '</tbody></table>' +
      dl([
        ['Guru cemerlang', dash([v(r, g('GURU CEMERLANG')), v(r, g('BIDANG GURU CEMERLANG'))].filter(Boolean).join(' · '))],
        ['Guru Tingkatan 6', dash([v(r, g('STATUS GURU TINGKATAN 6')), v(r, g('BIDANG TINGKATAN 6'))].filter(Boolean).join(' · '))],
        ['SPM BI / BC / BT', dash(['SPM BAHASA INGGERIS', 'BAHASA CINA SPM', 'BAHASA TAMIL SPM'].map(function (x) { g(x); return v(r, x) ? x.replace(/SPM ?/, '').trim() + ': ' + v(r, x) : ''; }).filter(Boolean).join(' · '))],
        ['Sijil Kemahiran', dash(v(r, g('SIJIL KEMAHIRAN MALAYSIA')))],
        ['PPSMI / PJJ / Induksi', dash([v(r, g('PPSMI')), v(r, g('PJJ')), v(r, g('STATUS INDUKSI'))].map(function (x) { return x || '-'; }).join(' / '))]
      ]);

    // Maklumat sulit = semua lajur lain
    var lain = RAW.lajur.filter(function (nm) { return !GUNA[nm] && nm; });
    var sulit = '<details class="tcard sulitbox"><summary><h3><svg class="ico"><use href="#i-lock"/></svg>Maklumat sulit<span class="sulit">SULIT</span></h3>' +
      '<span class="tap2">Klik untuk buka</span></summary>' +
      dl(lain.map(function (nm) {
        var x = v(r, nm), hl = nm === 'TINDAKAN TATATERTIB' && x === 'YA';
        return [esc(nm.replace(/\s*\((\d)\)$/, ' ($1)')), hl ? '<b class="bad">YA</b>' : dash(x)];
      })) + '</details>';

    h += '<div class="tgrid2">' + kad('Peribadi', 'i-user', peribadi) + kad('Alamat', 'i-home', almt) +
      kad('Perkhidmatan', 'i-brief', dl(pk)) + kad('Akademik, opsyen &amp; mengajar', 'i-book', akad) +
      kad('Kenaikan pangkat', 'i-up', naik) + '</div>' + sejarah(r) + pasangan(r) + sulit;
    h += analisis(r, aj);
    return h;
  }

  /* ---------- Semakan data (isu bagi seorang guru) ---------- */
  var PEL_R = /^(T6 |KV |KBT |KBD |KAA |MPEI |SSEM )|^GEOGRAFI$|^KESUSASTERAAN|\(MENENGAH\)|^KHAS \(SKM\)/,
      PEL_M = /^(PRASEKOLAH|PEMULIHAN|TASMIK|KHAS - ASAS 3M)$/;
  function posPahang(p) { var n = +p; return /^\d{5}$/.test(p) && ((n >= 25000 && n <= 28999) || (n >= 39000 && n <= 39299) || /^(49|69)/.test(p)); }
  /* Rekod sejarah: susun ikut tarikh mula, tanda tarikh terbalik & bertindih */
  function rekodSejarah(r) {
    var c = sedia(); if (!SEJ) return [];
    var S = SEJ.str, rows = (SEJ.m[c.kp[r]] || []).map(function (a) {
      // a: [TEMPAT, NAMA JAWATAN, JAWATAN, PENGISIAN, GRED, MULA, AKHIR, PERGERAKAN, AGENSI]
      var x = a.map(function (i) { return S[i]; }); return { x: x, m: tkh(x[5]), a: tkh(x[6]), isu: [] };
    });
    rows.sort(function (p, q) { return (p.m || 0) - (q.m || 0); });
    rows.forEach(function (o, i) {
      if (o.m && o.a && o.a < o.m) o.isu.push({ id: 'sjT', t: 'Tarikh akhir lebih awal daripada tarikh mula', v: o.x[5] + '>' + o.x[6] });
      var n = rows[i + 1];
      var tp = function (t) { return (t || '').toUpperCase().split(',')[0].replace(/\s+/g, ' ').trim(); };
      if (n && o.a && n.m && o.a - n.m > 31 * 864e5 && !(o.m && o.a < o.m) &&      // bertindih > 1 bulan,
          tp(o.x[0]) && tp(n.x[0]) && tp(o.x[0]) !== tp(n.x[0]) && /PERTUKARAN|PENEMPATAN/i.test(n.x[7]))   // di tempat lain, kerana pertukaran
        o.isu.push({ id: 'sjB', t: 'Bertindih dengan rekod selepasnya (' + (n.x[0] || '-') + ', mula ' + n.x[5] + ')', v: o.x[5] + '~' + o.x[6] + '~' + n.x[5] });
    });
    return rows;
  }
  function isuGuru(r) {
    var c = sedia(), kt = c.kat[r], L = [], kini = new Date();
    function tb(id, t, d, val) { L.push({ id: id, t: t, d: d || '', v: val == null ? (d || '') : String(val) }); }
    var S = [0, 1, 2].map(function (i) { return V(r, c.jS[i]); }), W = [0, 1, 2].map(function (i) { return V(r, c.jW[i]); });
    var ss = S.filter(Boolean), jum = W.reduce(function (a, w) { return a + (+w || 0); }, 0);
    var sara = tkh(v(r, 'TARIKH BERSARA'));
    if (sara && sara < kini) tb('bersara', 'Tarikh bersara sudah lepas', v(r, 'TARIKH BERSARA'));
    if (!ss.length && /GURU AKADEMIK BIASA/i.test(v(r, 'JAWATAN'))) tb('tiadaSubjek', 'Guru akademik tanpa subjek ajar');
    S.forEach(function (x, i) { if (!x && W[i] && W[i] !== '0') tb('waktuTanpaSubjek', 'Bil. waktu diisi tetapi subjek kosong', 'Subjek Ajar ' + (i + 1) + ': ' + W[i] + ' waktu', i + ':' + W[i]); });
    S.forEach(function (x, i) { if (x && (!W[i] || W[i] === '0')) tb('subjekTanpaWaktu', 'Subjek diisi tetapi waktu 0', x, i + ':' + x); });
    var pel = ss.filter(function (x) { return kt === 0 ? PEL_R.test(x) : kt === 1 ? PEL_M.test(x) : false; });
    if (pel.length) tb('subjekPeringkat', kt === 0 ? 'Subjek ajar bukan subjek sekolah rendah' : 'Subjek ajar subjek sekolah rendah', pel.join(', '));
    if (jum > 40) tb('waktuLebih', 'Waktu mengajar melebihi 40', jum + ' waktu');
    if (ss.length !== new Set(ss).size) tb('subjekUlang', 'Subjek ajar berulang', ss.join(', '));
    if (!v(r, 'OPSYEN 1')) tb('opsyen1', 'Opsyen 1 kosong');
    if (!v(r, 'OPSYEN DOMINAN')) tb('opsyenDom', 'Opsyen dominan kosong');
    var kp = c.kp[r], j = v(r, 'JANTINA');
    if (kp.length === 12 && ((j === 'L' && +kp[11] % 2 === 0) || (j === 'P' && +kp[11] % 2 === 1)))
      tb('jantina', 'Jantina tidak sepadan dengan No. KP', 'Jantina ' + j + ', No. KP berakhir ' + kp[11]);
    var tel = v(r, 'NO. TELEFON'), tD = tel.replace(/\D/g, '');
    if (!tD) tb('telKosong', 'Telefon kosong');
    else if (!/^0?1\d{8,9}$|^0\d{8,9}$/.test(tD)) tb('telPelik', 'Format telefon pelik', tel);
    var em = v(r, 'EMEL');
    if (em && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em)) tb('emel', 'Format emel salah', em);
    var pos = v(r, 'POSKOD'), ng = v(r, 'NEGERI (2)');
    if (pos && !/^\d{5}$/.test(pos)) tb('poskod', 'Poskod tidak sah', pos);
    else if (pos && /PAHANG/i.test(ng) && !posPahang(pos)) tb('poskod', 'Negeri Pahang tetapi poskod bukan poskod Pahang', pos);
    var rad = v(r, 'RADIUS KE SEKOLAH (ALAMAT SEMASA)'), rn = parseFloat(rad);
    if (rad !== '' && !isNaN(rn)) {
      if (rn === 0) tb('jarak0', 'Jarak ke sekolah 0 km', 'Mungkin sah jika tinggal di kuarters', '0');
      else if (rn > 300) tb('jarakJauh', 'Jarak ke sekolah melebihi 300 km', km(rad) + (ng ? ', ' + ng : ''), Math.round(rn));
    }
    if (PAS && PAS.m[kp]) PAS.m[kp].forEach(function (a) {
      var d = a[0].replace(/\D/g, '');
      if (a[0] && !/[A-Za-z]/.test(a[0]) && d.length >= 9 && d.length <= 13 && d.length !== 12) tb('kpPasangan', 'No. KP pasangan tidak lengkap atau salah', a[1] + ': ' + a[0], a[0]);
    });
    if (PAS && PAS.m[kp]) {                // alamat guru lwn alamat pasangan & status berasingan
      var nA = function (x) { return x.toUpperCase().replace(/JALAN/g, 'JLN').replace(/LORONG/g, 'LRG').replace(/KAMPUNG/g, 'KG').replace(/TAMAN/g, 'TMN').replace(/[^A-Z0-9]/g, ''); };
      var nN = function (x) { return (x || '').toUpperCase().replace(/\s+/g, ''); };
      var ta = nA([v(r, 'ALAMAT SEMASA 1'), v(r, 'ALAMAT SEMASA 2'), v(r, 'ALAMAT SEMASA 3')].join(' '));
      PAS.m[kp].forEach(function (a) {
        // a: [KP, NAMA, NEGERI LAHIR, PEKERJAAN, TARIKH BERASINGAN, TEMPOH, ALAMAT1-3, NEGERI ALAMAT, DAERAH ALAMAT, ...]
        var sa = nA([a[6], a[7], a[8]].join(' ')), ber = !!a[4];
        var sama = ta && sa && (ta === sa || (sa.length > 8 && (ta.indexOf(sa) > -1 || sa.indexOf(ta) > -1)));
        if (ber && sama) tb('pasBerasingSama', 'Direkod berasingan, tetapi alamat sama dengan pasangan',
          (a[1] || 'Pasangan') + ' · berasingan sejak ' + a[4], a[0] + ':' + a[4] + ':' + sa);
        else if (!ber && a[9] && ng && nN(a[9]) !== nN(ng)) tb('pasNegeriLain', 'Tidak direkod berasingan, tetapi pasangan beralamat di negeri lain (' + a[9] + ')',
          (a[1] || 'Pasangan') + ': ' + a[9] + ' · Guru: ' + ng, a[0] + ':' + nN(a[9]) + ':' + nN(ng));
      });
    }
    rekodSejarah(r).forEach(function (o) { o.isu.forEach(function (x) { tb(x.id, 'Sejarah perkhidmatan: ' + x.t, (o.x[0] || '-') + ' (' + o.x[5] + ' – ' + (o.x[6] || '-') + ')', x.v); }); });
    L.forEach(function (x) { x.key = kp + '|' + x.id + '|' + x.v; x.sah = !!SAH[x.key]; });
    return L;
  }
  var isuBuka = false;
  function kotakIsu(r) {
    var L = isuGuru(r), aktif = L.filter(function (x) { return !x.sah; }), sah = L.filter(function (x) { return x.sah; });
    if (!L.length) return '<div class="isu ok"><svg class="ico"><use href="#i-ok"/></svg>Semakan data: tiada isu dikesan</div>';
    var baris = function (x, ok) {
      return '<li class="' + (ok ? 'sahd' : '') + '"><div><b>' + esc(x.t) + '</b>' + (x.d ? '<small>' + esc(x.d) + '</small>' : '') + '</div>' +
        '<button type="button" class="btn ' + (ok ? 'ghost' : 'grn') + ' sm" data-sah="' + esc(x.key) + '">' + (ok ? 'Batal tanda' : '✓ Tanda sebagai betul') + '</button></li>';
    };
    return '<details class="isu' + (aktif.length ? '' : ' ok') + '"' + (isuBuka ? ' open' : '') + '><summary>' +
      (aktif.length ? '⚠️ Semakan data: <b>' + aktif.length + ' isu</b>' : '<svg class="ico"><use href="#i-ok"/></svg>Semakan data: tiada isu aktif') +
      (sah.length ? ' <span class="sahc">· ' + sah.length + ' ditanda betul</span>' : '') + '<span class="tap2">Klik untuk lihat</span></summary>' +
      (aktif.length ? '<ul>' + aktif.map(function (x) { return baris(x, false); }).join('') + '</ul>' : '') +
      (sah.length ? '<div class="lbl">DITANDA BETUL</div><ul>' + sah.map(function (x) { return baris(x, true); }).join('') + '</ul>' : '') +
      '<p class="nota">Ralat sebenar perlu dibetulkan di eOperasi; tanda ⚠️ akan hilang sendiri selepas data baru dimuat naik. "Tanda sebagai betul" hanya disimpan dalam peranti ini.</p></details>';
  }

  /* ---------- Sejarah perkhidmatan (fail Sejarah Perkhidmatan) ---------- */
  function kelasPg(p) {
    p = (p || '').toUpperCase();
    return /NAIK PANGKAT/.test(p) ? 'naik' : /PERTUKARAN/.test(p) ? 'pert' : /PENEMPATAN/.test(p) ? 'mula' : /GRED/.test(p) ? 'gred'
      : /CUTI|DIPINJAM/.test(p) ? 'cuti' : 'lain';
  }
  function sejarah(r) {
    var c = sedia(), head = '<section class="tcard sejbox"><h3><svg class="ico"><use href="#i-sej"/></svg>Sejarah perkhidmatan';
    if (!SEJ) return head + '</h3><div class="nil">Data sejarah perkhidmatan belum dimuat naik. Muat naik fail Sepadu Maklumat Sejarah Perkhidmatan melalui butang Muat naik data baru.</div></section>';
    var rows = rekodSejarah(r);
    if (!rows.length) return head + '</h3><div class="nil">Tiada rekod sejarah perkhidmatan untuk guru ini.</div></section>';
    rows.sort(function (p, q) { return (q.m || 0) - (p.m || 0); });          // terkini dahulu
    var kini = new Date(), tempat = {}, iv = {}, nPert = 0, nNaik = 0;
    rows.forEach(function (o, i) {
      o.hingga = o.a || (i === 0 ? kini : (rows[i - 1].m || null));            // tiada tarikh akhir: guna tarikh mula rekod selepasnya
      o.kini = i === 0 && !o.a;
      var pg = (o.x[7] || '').toUpperCase();
      if (/PERTUKARAN SETARA/.test(pg)) nPert++;
      if (/NAIK PANGKAT/.test(pg)) nNaik++;
      var t = o.x[0]; if (t && o.m && o.hingga) (iv[t] = iv[t] || []).push([+o.m, Math.min(+o.hingga, +kini)]);
    });
    Object.keys(iv).forEach(function (t) {   // gabung tempoh bertindih (naik pangkat / pertukaran jawatan di tempat sama) supaya setiap hari dikira sekali
      var a = iv[t].sort(function (p, q) { return p[0] - q[0]; }), jum = 0, s0 = a[0][0], e0 = a[0][1];
      for (var i = 1; i < a.length; i++) {
        if (a[i][0] <= e0) e0 = Math.max(e0, a[i][1]);
        else { jum += Math.max(0, e0 - s0); s0 = a[i][0]; e0 = a[i][1]; }
      }
      tempat[t] = jum + Math.max(0, e0 - s0);
    });
    var lama = Object.keys(tempat).sort(function (p, q) { return tempat[q] - tempat[p]; })[0];
    var sum = '<div class="sjsum">' +
      '<div><span>TEMPAT BERTUGAS</span><b>' + Object.keys(tempat).length + '</b></div>' +
      '<div><span>PERTUKARAN</span><b>' + nPert + '</b></div>' +
      '<div><span>NAIK PANGKAT</span><b>' + nNaik + '</b></div>' +
      '<div><span>PALING LAMA</span><b>' + (lama ? tempoh(new Date(0), new Date(tempat[lama])).replace(/ bulan/, ' bln') : '-') + '</b>' +
        (lama ? '<small title="' + esc(lama) + '">' + esc(lama) + '</small>' : '') + '</div></div>';
    var list = '<ol class="sjl">' + rows.map(function (o) {
      var x = o.x, tp = o.m && o.hingga && o.hingga >= o.m ? tempoh(o.m, o.hingga) : '';
      var isu = o.isu.filter(function (i) { return !SAH[c.kp[r] + '|' + i.id + '|' + i.v]; });
      return '<li class="' + (o.kini ? 'now' : '') + (isu.length ? ' bad' : '') + '"><div class="tk">' + esc(x[5] || '?') + ' – ' + (o.kini ? 'kini' : esc(x[6] || '-')) + (tp ? ' · ' + tp : '') + '</div>' +
        '<div class="tm">' + (x[0] ? esc(x[0]) : '<span class="nil">Tempat tidak direkodkan</span>') + (x[7] ? '<span class="pg ' + kelasPg(x[7]) + '">' + esc(x[7]) + '</span>' : '') + '</div>' +
        '<div class="ds">' + [x[1], x[4], x[3], x[8]].filter(Boolean).map(esc).join(' · ') + '</div>' +
        isu.map(function (i) { return '<div class="sjw">⚠️ ' + esc(i.t) + '</div>'; }).join('') + '</li>';
    }).join('') + '</ol>';
    return head + '<span class="cnt">' + rows.length + '</span></h3>' + sum + list + '</section>';
  }

  /* ---------- Maklumat pasangan (fail Pasangan Guru) ---------- */
  var kpPeta = null;
  function kpSet() {
    if (kpPeta) return kpPeta;
    var c = sedia(); kpPeta = {};
    for (var r = 0; r < RAW.n; r++) if (c.kp[r]) kpPeta[c.kp[r]] = r;
    return kpPeta;
  }
  /* Tukar daerah kerja pasangan (dalam Pahang) kepada nama PPD, cth "Kuala Lipis" -> "PPD LIPIS" */
  var PPD11 = ['BENTONG', 'BERA', 'CAMERON HIGHLANDS', 'JERANTUT', 'KUANTAN', 'LIPIS', 'MARAN', 'PEKAN', 'RAUB', 'ROMPIN', 'TEMERLOH'];
  function ppdKerja(negeri, daerah) {
    if (!/PAHANG/i.test(negeri || '') || !daerah) return '';
    var d = daerah.toUpperCase().replace(/\s+/g, ' ').trim();
    if (PPD11.indexOf(d) < 0) d = d.replace(/^KUALA /, '');
    return PPD11.indexOf(d) > -1 ? 'PPD ' + d : '';
  }
  var ppdSet = null;
  function ppdAda() {                 // PPD yang datanya ada dalam peranti ini
    if (ppdSet) return ppdSet;
    var c = sedia(); ppdSet = {};
    for (var r = 0; r < RAW.n; r++) if (c.ppd[r]) ppdSet[c.ppd[r].toUpperCase()] = 1;
    return ppdSet;
  }
  var balik = null;                   // No. KP pasangan -> guru yang merekodkannya (untuk semakan dua hala)
  function petaBalik() {
    if (balik) return balik;
    balik = {};
    Object.keys(PAS.m).forEach(function (k) {
      PAS.m[k].forEach(function (a) { var p = a[0].replace(/\D/g, ''); if (p) (balik[p] = balik[p] || []).push(k); });
    });
    return balik;
  }
  function pasangan(r) {
    var c = sedia(), ps = PAS ? PAS.m[c.kp[r]] : null, isi;
    if (!PAS) isi = '<div class="nil">Data pasangan belum dimuat naik. Muat naik fail Sepadu Maklumat Pasangan Guru melalui butang Muat naik data baru.</div>';
    else if (!ps || !ps.length) isi = '<div class="nil">Tiada rekod pasangan untuk guru ini' + (v(r, 'STATUSKAHWIN') ? ' (status: ' + esc(v(r, 'STATUSKAHWIN')) + ')' : '') + '.</div>';
    else {
      var peta = kpSet();
      isi = ps.map(function (a, i) {
        // a: [KP, NAMA, NEGERI LAHIR, PEKERJAAN, TARIKH BERASINGAN, TEMPOH, ALAMAT1-3, NEGERI ALAMAT, DAERAH ALAMAT, SEKTOR, NEGERI KERJA, DAERAH KERJA]
        var kp = a[0].replace(/\D/g, ''), t = kp ? peta[kp] : null, pk = ppdKerja(a[12], a[13]), amaran = '';
        if (t == null) {                                        // semakan dua hala: siapa yang merekodkan guru ini sebagai pasangan?
          var calon = (petaBalik()[c.kp[r]] || []).filter(function (k) { return peta[k] != null; });
          var nm = (a[1] || '').toUpperCase().replace(/\s+/g, ' ').trim();
          var sama = calon.filter(function (k) { return c.nm[peta[k]].replace(/\s+/g, ' ').trim() === nm; });
          var pilih = sama.length === 1 ? sama[0] : (calon.length === 1 && ps.length === 1 ? calon[0] : null);
          if (pilih) {
            t = peta[pilih];
            amaran = '<div class="pwarn">⚠️ No. KP pasangan dalam rekod ini (' + esc(a[0] || 'kosong') + ') tidak sama dengan No. KP sebenar (' +
              esc(v(t, 'NO. KP')) + '). Sila semak di eOperasi.</div>';
          }
        }
        var jejak = t != null                                   // (1) ada dalam data: boleh dibuka
          ? '<button class="btn trc" type="button" data-r="' + t + '"><svg class="ico"><use href="#i-cari"/></svg>Buka di TRACER</button>' +
            '<div class="pinfo ok">Pasangan ini ada dalam data: ' + esc(v(t, 'NAMA SEKOLAH')) + ' · ' + esc(v(t, 'PPD')) + '</div>' + amaran
          : pk && !ppdAda()[pk]                                 // (2) bekerja di daerah Pahang yang datanya tiada dalam peranti
            ? '<div class="pinfo">Data ' + esc(pk) + ' tiada dalam peranti ini. Jika pasangan ini guru, maklumatnya boleh dirujuk di ' + esc(pk) + ' atau JPN.</div>'
            : '';                                               // (3) data daerah ada tetapi tiada padanan / (4) luar Pahang
        var almt = [a[6], a[7], a[8]].filter(Boolean).map(esc).join('<br>');
        return '<div class="pas">' + (ps.length > 1 ? '<div class="lbl">PASANGAN ' + (i + 1) + '</div>' : '') + dl([
          ['Nama', '<b>' + dash(a[1]) + '</b>'], ['No. KP', dash(a[0])], ['Negeri lahir', dash(a[2])],
          ['Pekerjaan', dash(a[3])], ['Sektor kerja', dash(a[11])],
          ['Tempat kerja', dash([a[13], a[12]].filter(Boolean).join(', '))],
          ['Alamat', (almt || '<span class="nil">-</span>') + ([a[10], a[9]].filter(Boolean).length ? '<br><small>' + esc([a[10], a[9]].filter(Boolean).join(', ')) + '</small>' : '')],
          ['Tarikh berasingan', a[4] ? '<b class="bad">' + esc(a[4]) + '</b>' + (a[5] ? ' <small>(' + esc(a[5]) + ' bulan)</small>' : '') : dash('')]
        ]) + jejak + '</div>';
      }).join('');
    }
    return '<details class="tcard sulitbox pasbox"><summary><h3><svg class="ico"><use href="#i-pas"/></svg>Maklumat pasangan' +
      (ps && ps.length ? '<span class="cnt">' + ps.length + '</span>' : '') + '<span class="sulit">SULIT</span></h3>' +
      '<span class="tap2">Klik untuk buka</span></summary>' + isi + '</details>';
  }

  /* ---------- Analisis jika berpindah ---------- */
  function namaList(arr, max) {
    if (!arr.length) return '<div class="nil">Tiada</div>';
    var x = arr.slice(0, max).map(function (o) {
      return '<button class="tlink" type="button" data-r="' + o.r + '">' + esc(v(o.r, 'NAMA')) + '<small>' + esc(o.k) + '</small></button>';
    }).join('');
    return '<div class="tnames">' + x + (arr.length > max ? '<div class="nil">… dan ' + fmt(arr.length - max) + ' lagi</div>' : '') + '</div>';
  }
  function analisis(r, aj) {
    var c = sedia(), kt = c.kat[r], kod = c.kod[r], ppd = c.ppd[r], n = RAW.n;
    var h = '<section class="sec tan"><h2>Analisis jika guru ini berpindah</h2><div class="hint">Berdasarkan subjek yang diajar. ' +
      '<b>Backup</b> = guru ' + KAT[kt].toLowerCase() + ' yang ada opsyen subjek itu (Opsyen 1–3) tetapi tidak mengajarnya. Klik subjek untuk lihat nama guru, dan klik nama untuk lihat laporan guru tersebut.</div>';
    if (!aj.length) return h + '<div class="empty">Guru ini tiada subjek diajar direkodkan, jadi tiada subjek terjejas.</div></section>';
    var dilihat = {};
    aj.forEach(function (x) {
      var s = x[0], fi = famUtama(s, kt), key = fi > -1 ? 'f' + fi : 's' + s;
      if (dilihat[key]) { dilihat[key].w += x[1]; return; }
      dilihat[key] = { s: s, fi: fi, w: x[1] };
    });
    Object.keys(dilihat).forEach(function (key) {
      var o = dilihat[key], fi = o.fi, bit = fi > -1 ? (1 << fi) : 0, nmS = fi > -1 ? CORE.FN[fi][0] : o.s;
      var rakan = [], bS = [], bP = [], bN = 0, perPpd = {};
      for (var t = 0; t < n; t++) {
        if (t === r) continue;
        if (c.kod[t] === kod) {
          var ajar = bit ? (c.ajar[t] & bit) : [0, 1, 2].some(function (i) { return V(t, c.jS[i]) === o.s; });
          if (ajar) {
            var w = 0;
            for (var i = 0; i < 3; i++) { var st2 = V(t, c.jS[i]); if (st2 && (bit ? CORE.FN[fi][2](st2.toUpperCase()) : st2 === o.s)) w += +V(t, c.jW[i]) || 0; }
            rakan.push({ r: t, k: w + ' waktu', w: w });
          }
        }
        if (!bit || c.kat[t] !== kt || !(c.ops[t] & bit) || (c.ajar[t] & bit)) continue;
        bN++; perPpd[c.ppd[t]] = (perPpd[c.ppd[t]] || 0) + 1;
        if (c.ppd[t] === ppd) {
          var sek = v(t, 'NAMA SEKOLAH');
          (c.kod[t] === kod ? bS : bP).push({ r: t, k: c.kod[t] === kod ? v(t, 'JAWATAN') : sek });
        }
      }
      rakan.sort(function (a, b) { return b.w - a.w; });
      var tahap = !rakan.length ? ['hi', 'Kesan tinggi', 'Tiada guru lain mengajar subjek ini di sekolah.']
        : rakan.length < 2 ? ['md', 'Kesan sederhana', 'Hanya seorang guru lain mengajar subjek ini di sekolah.']
        : ['lo', 'Kesan rendah', rakan.length + ' guru lain mengajar subjek ini di sekolah.'];
      var ppdL = Object.keys(perPpd).sort(function (a, b) { return perPpd[b] - perPpd[a]; });
      var neg = bit && DATA && DATA.ppd.length > 1;
      var ring = '<div class="tan-r"><span>Guru lain mengajar: <b>' + rakan.length + '</b></span>' +
        (bit ? '<span>Backup sekolah: <b>' + bS.length + '</b></span><span>Backup PPD: <b>' + fmt(bP.length) + '</b></span>' +
          (neg ? '<span>Backup negeri: <b>' + fmt(bN) + '</b></span>' : '') : '<span>Backup: tidak dapat dikira</span>') + '</div>';
      h += '<details class="tan-c" data-s="' + esc(key) + '"' + (bukaS()[key] ? ' open' : '') + '><summary><div class="tan-h"><div><h3>' + esc(nmS) + '</h3><div class="sub">Diajar: ' + esc(o.s) + ' · <b>' + o.w + ' waktu</b> akan kosong</div></div>' +
        '<span class="lvl ' + tahap[0] + '">' + tahap[1] + '</span></div><p class="lvl-t">' + tahap[2] + '</p>' + ring +
        '<span class="tap3"><span class="b">Klik untuk lihat nama</span><span class="t">Klik untuk tutup</span></span></summary>' +
        '<div class="tan-g"><div class="tan-b"><h4>Guru lain mengajar di sekolah ini<span class="cnt">' + rakan.length + '</span></h4>' + namaList(rakan, 12) + '</div>' +
        (bit ? '<div class="tan-b"><h4>Backup di sekolah ini<span class="cnt">' + bS.length + '</span></h4>' + namaList(bS, 12) + '</div>' +
          '<div class="tan-b"><h4>Backup di ' + esc(ppd) + '<span class="cnt">' + bP.length + '</span></h4>' + namaList(bP, 10) + '</div>' +
          (DATA && DATA.ppd.length > 1 ? '<div class="tan-b"><h4>Backup di seluruh negeri<span class="cnt">' + fmt(bN) + '</span></h4>' +
            (ppdL.length ? '<div class="chips">' + ppdL.map(function (p) { return '<span class="chip d">' + esc(p.replace('PPD ', '')) + ' ' + perPpd[p] + '</span>'; }).join('') + '</div>' : '<div class="nil">Tiada</div>') + '</div>' : '')
          : '<div class="tan-b"><h4>Backup</h4><div class="nil">Subjek ini tiada padanan opsyen dalam senarai SULUH GURU, jadi backup tidak dapat dikira.</div></div>') +
        '</div></details>';
    });
    return h + '</section>';
  }

  function ikat() {
    var f = $('tForm');
    if (f) f.onsubmit = function (e) { e.preventDefault(); q = $('tQ').value.trim(); cur = -1; render(); };
    Array.prototype.forEach.call(document.querySelectorAll('#mainT [data-r]'), function (b) {
      b.onclick = function () {
        var r = +b.dataset.r;
        if (cur > -1) { if (r === cur) return; jejak.push(cur); } else { jejak = []; bukaMap = {}; }   // dari laporan: simpan jejak; dari carian: mula baru
        cur = r; isuBuka = false; render();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#mainT details.tan-c'), function (d) {
      d.addEventListener('toggle', function () { var o = bukaS(); if (d.open) o[d.dataset.s] = 1; else delete o[d.dataset.s]; });
    });
    var ib = document.querySelector('#mainT details.isu'); if (ib) ib.addEventListener('toggle', function () { isuBuka = ib.open; });
    Array.prototype.forEach.call(document.querySelectorAll('#mainT [data-sah]'), function (b) {
      b.onclick = function () {
        var k = b.dataset.sah, y = window.scrollY;
        if (SAH[k]) delete SAH[k]; else SAH[k] = new Date().toISOString().slice(0, 10);
        isuBuka = true; simpanSah(); render(); window.scrollTo(0, y);
      };
    });
    var bk = $('tBalik'); if (bk) bk.onclick = function () { cur = -1; jejak = []; bukaMap = {}; render(); };
    var ud = $('tUndur'); if (ud) ud.onclick = function () { cur = jejak.pop(); keAnalisis = true; render(); };
    var su = $('tSuluh'); if (su) su.onclick = function () { var y = dariS.y; dariS = null; tukarTab('S'); window.scrollTo(0, y); };
  }
  function buka(r) {                 // dibuka dari SULUH GURU
    dariS = { y: window.scrollY }; jejak = []; cur = r; q = v(r, 'NAMA'); tukarTab('T');
  }
  function info(kp) {   // untuk eGTukar: cari guru Pahang ikut No. KP → taraf, jenis lantikan, tarikh lantikan pertama
    var r = kpSet()[String(kp || '').replace(/\D/g, '')];
    if (r == null) return null;
    return { r: r, taraf: v(r, 'TARAF JAWATAN'), lantikan: v(r, 'JENIS LANTIKAN'), tarikhLantik: v(r, 'TARIKH LANTIKAN PERTAMA'), ppd: v(r, 'PPD'), sekolah: v(r, 'NAMA SEKOLAH') };
  }
  return { render: render, buka: buka, kpSet: kpSet, info: info, pasBaru: function () { balik = null; }, lupaSuluh: function () { dariS = null; },
           baru: function () { cache = null; kpPeta = null; ppdSet = null; balik = null; cur = -1; q = ''; jejak = []; dariS = null; } };
})();

/* Tukar tab */
var TAB = 'S';
