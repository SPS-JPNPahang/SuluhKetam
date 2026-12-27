/* ============================================================
   laportukar.js — Laporan pivot eGTukar (modul LAPTUKAR)
   Baris tetap = PPD (+ PAHANG jumlah). "Pecah ikut" boleh pilih:
     Keputusan | Opsyen | PJJ | Fasa rasmi
   Klik nombor dalam sel -> senarai guru (drill-down).
   Data diberi oleh EGT (egtukar.js) melalui LAPTUKAR.render().
   R/M, modul & sesi ikut bar atas eGTukar.
   ============================================================ */
var LAPTUKAR = (function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var KEPKOL = [['setuju', 'Lulus'], ['kiv', 'KIV'], ['tidak', 'Tidak'], ['belum', 'Belum']];
  /* fasa rasmi ikut modul: [key, label, header dalam kolum status] */
  var FASA = {
    'keluar': [
      ['sps', 'SPS lulus', 'STATUS KELULUSAN PELULUS KELUAR'],
      ['negeri', 'Negeri terima', 'STATUS KELULUSAN PELULUS MASUK'],
      ['kpm', 'KPM lulus', 'STATUS KELULUSAN PENGESAH KPM 1']
    ],
    'masuk': [
      ['sps', 'SPS lulus (terima)', 'STATUS KELULUSAN PELULUS MASUK'],
      ['asal', 'Negeri asal lepas', 'STATUS SOKONGAN PELULUS KELUAR'],
      ['kpm', 'KPM lulus', 'STATUS KELULUSAN PENGESAH KPM 1']
    ],
    'antara daerah': [
      ['sps', 'SPS lulus', 'STATUS KELULUSAN PELULUS ANTARA DAERAH'],
      ['terima', 'PPD terima', 'STATUS KELULUSAN PPD PENERIMA']
    ]
  };
  var TAJUK = { kep: 'Keputusan', ops: 'Opsyen', pjj: 'PJJ', fasa: 'Fasa rasmi' };

  function isLulus(v) {
    v = String(v || '');
    return /lulus|sokong|terima|setuju/i.test(v) && !/tidak|tolak|belum/i.test(v);
  }

  var ctx = null, pecah = 'kep';

  function fasaDef() { return FASA[ctx.modul] || []; }
  function baris() { return (ctx.rows || []).filter(function (r) { return r.kat === ctx.lvl; }); }

  /* lajur ikut pecah: [[key,label], ...] */
  function kolum(rs) {
    if (pecah === 'kep') return KEPKOL.slice();
    if (pecah === 'pjj') return [['ya', 'PJJ: Ya'], ['tidak', 'PJJ: Tidak']];
    if (pecah === 'fasa') return fasaDef().map(function (f) { return [f[0], f[1]]; });
    var s = {}; rs.forEach(function (r) { s[r.ops] = 1; });
    return Object.keys(s).sort().map(function (o) { return [o, o]; });
  }

  /* adakah rekod r masuk lajur key? (fasa = status rasmi lulus) */
  function match(r, key) {
    if (pecah === 'kep') return (r.kep || 'belum') === key;
    if (pecah === 'pjj') return (r.pjj ? 'ya' : 'tidak') === key;
    if (pecah === 'ops') return r.ops === key;
    if (pecah === 'fasa') {
      var f = fasaDef().filter(function (x) { return x[0] === key; })[0];
      return f ? isLulus(r.status[f[2]]) : false;
    }
    return false;
  }

  function render(host, context) {
    if (context) ctx = context;
    if (!ctx) return;
    var rs = baris(), kol = kolum(rs), ppds = ctx.PPD11 || [];
    var fasaMode = pecah === 'fasa';

    var h = '<style>'
      + '.lapctl{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:10px 0}'
      + '.lapcl-lbl{font-size:11px;font-weight:800;letter-spacing:.04em;color:var(--mut3)}'
      + '.ttab td.lapnum{text-align:center}'
      + '.ttab td.lapclk{cursor:pointer;text-decoration:underline;text-underline-offset:2px}'
      + '.ttab tr.laptot td{font-weight:800;border-top:2px solid var(--ln4)}'
      + '</style>';

    h += '<div class="tbar"><button class="btn grn" id="lapBack2" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali</span></button>'
      + '<h2 style="margin:0 0 0 4px;font-size:16px">Laporan — ' + esc(ctx.modul).toUpperCase()
      + ' · ' + (ctx.lvl === 'r' ? 'Rendah' : 'Menengah')
      + (ctx.sesi ? ' · ' + esc(ctx.sesi) : '') + '</h2></div>';

    h += '<div class="lapctl"><span class="lapcl-lbl">Pecah ikut</span><div class="seg">'
      + [['kep', 'Keputusan'], ['ops', 'Opsyen'], ['pjj', 'PJJ'], ['fasa', 'Fasa rasmi']].map(function (p) {
        return '<button class="sgb' + (p[0] === pecah ? ' on' : '') + '" data-pcah="' + p[0] + '" type="button">' + p[1] + '</button>';
      }).join('')
      + '</div><span class="lapcl-lbl" style="margin-left:6px">R/M &amp; sesi: guna bar atas</span></div>';

    h += '<section class="tcard egc-blue wide"><h3>PPD × ' + TAJUK[pecah] + ' (klik nombor → senarai guru)</h3>'
      + '<div style="overflow-x:auto"><table class="ttab"><thead><tr><th>PPD</th>'
      + kol.map(function (k) { return '<th>' + esc(k[1]) + '</th>'; }).join('')
      + '<th>' + (fasaMode ? 'Jumlah mohon' : 'Jumlah') + '</th></tr></thead><tbody>';

    var totKol = {}; kol.forEach(function (k) { totKol[k[0]] = 0; }); var totJum = 0;
    ppds.forEach(function (p) {
      var pr = rs.filter(function (r) { return r.ppd === p; });
      if (!pr.length) return;
      h += '<tr><td style="text-align:left">' + esc(p) + '</td>';
      kol.forEach(function (k) {
        var c = pr.filter(function (r) { return match(r, k[0]); }).length;
        totKol[k[0]] += c;
        h += '<td class="lapnum' + (c ? ' lapclk' : '') + '"'
          + (c ? ' data-ppd="' + esc(p) + '" data-kol="' + esc(k[0]) + '"' : '') + '>'
          + (c || '·') + '</td>';
      });
      h += '<td class="lapnum">' + pr.length + '</td></tr>';
      totJum += pr.length;
    });
    h += '<tr class="laptot"><td style="text-align:left">PAHANG (jumlah)</td>'
      + kol.map(function (k) { return '<td class="lapnum">' + totKol[k[0]] + '</td>'; }).join('')
      + '<td class="lapnum">' + totJum + '</td></tr>';
    h += '</tbody></table></div>';
    if (fasaMode) {
      var urut = fasaDef().map(function (f) { return f[1]; }).join(' → ');
      h += '<p class="sub" style="margin-top:8px">Dari kolum status rasmi eGTukar: ' + esc(urut)
        + '. Sel = bilangan yang LULUS pada fasa itu (Jumlah mohon = semua permohonan).</p>';
    }
    h += '</section><div id="lapDrill"></div>';

    host.innerHTML = h;
    $('lapBack2').onclick = function () { ctx.kembali(); };
    Array.prototype.forEach.call(host.querySelectorAll('[data-pcah]'), function (b) {
      b.onclick = function () { pecah = this.getAttribute('data-pcah'); render(host); };
    });
    Array.prototype.forEach.call(host.querySelectorAll('.lapclk'), function (td) {
      td.onclick = function () { drill(host, this.getAttribute('data-ppd'), this.getAttribute('data-kol')); };
    });
  }

  function drill(host, ppd, key) {
    var rs = baris().filter(function (r) { return r.ppd === ppd && match(r, key); });
    var lbl = (kolum(baris()).filter(function (k) { return k[0] === key; })[0] || [key, key])[1];
    var h = '<section class="tcard egc-amber wide"><h3>' + esc(ppd) + ' · ' + esc(lbl) + ' — ' + rs.length + ' guru</h3>'
      + '<div style="overflow-x:auto"><table class="ttab"><thead><tr><th>Nama</th><th>KP</th><th>Opsyen</th></tr></thead><tbody>'
      + (rs.length ? rs.map(function (r) {
          return '<tr><td style="text-align:left">' + esc(r.nama) + '</td><td>' + esc(r.kp)
            + '</td><td style="text-align:left">' + esc(r.ops) + '</td></tr>';
        }).join('') : '<tr><td colspan="3">Tiada rekod.</td></tr>')
      + '</tbody></table></div>'
      + '<div class="acts" style="margin-top:8px"><button class="btn ghost" id="drillTutup" type="button">Tutup</button></div></section>';
    $('lapDrill').innerHTML = h;
    $('drillTutup').onclick = function () { $('lapDrill').innerHTML = ''; };
    $('lapDrill').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return { render: render };
})();