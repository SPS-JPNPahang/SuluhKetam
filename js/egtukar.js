/* ===== egtukar.js — Modul eGTukar (3 modul: KELUAR / MASUK / ANTARA DAERAH) =====
   PENGURUSAN GURU PAHANG (PGP) · skop global, muat ikut turutan di index.html
   - Kategori rendah/menengah dikesan di muatnaik.js (parseEgt → rec.kategori 'r'/'m')
   - Keputusan SPS: setuju / tidak / kiv  (disimpan di medan 'keputusan' backend)
   - Justifikasi + pautan jual beli disimpan DALAM medan 'nota' (tiada ubah backend)
   - Semak silang jual beli KELUAR ↔ MASUK dibuat dalam memori dari senarai penuh */
var EGT = (function () {
  var cache = null, cur = null, modul = 'keluar', lvl = 'r';
  var MODUL = [['keluar', 'KELUAR'], ['masuk', 'MASUK'], ['antara daerah', 'ANTARA DAERAH']];
  var KEP = { setuju: ['SETUJU', 'ok'], tidak: ['TIDAK SETUJU', 'bad'], kiv: ['KIV', 'gold'] };

  function muat() { return apiCall('egtukar', {}).then(function (r) { cache = (r.ok ? r.senarai : []) || []; return cache; }); }
  function reset() { cache = null; }

  /* ---- kategori (jika backend/rekod lama tiada, agak dari data) ---- */
  function katOf(x) {
    if (x.kategori === 'r' || x.kategori === 'm') return x.kategori;
    var kod = String((x.data && x.data.kod_sekolah) || '').toUpperCase();
    if (/^CB/.test(kod)) return 'r'; if (/^CE/.test(kod)) return 'm';
    return 'r';
  }

  /* ---- nota: bungkus justifikasi + pautan modal (jual beli) tanpa ubah backend ---- */
  function notaUnpack(nota) {
    var s = String(nota || ''), m = s.match(/\s*\|\|JB=([A-Za-z0-9]+)\s*$/);
    return { teks: m ? s.slice(0, m.index) : s, jb: m ? m[1] : '' };
  }
  function notaPack(teks, jb) { return String(teks || '') + (jb ? ' ||JB=' + jb : ''); }

  /* ---- keputusan semasa sesuatu rekod ---- */
  function kepOf(x) {
    var k = x.keputusan ? String(x.keputusan.keputusan || '').toLowerCase() : '';
    if (k === 'lepas') k = 'setuju'; if (k === 'tahan') k = 'tidak'; if (k === 'bersyarat') k = 'kiv';   // peta rekod lama
    return (k === 'setuju' || k === 'tidak' || k === 'kiv') ? k : '';
  }
  function notaOf(x) { return notaUnpack(x.keputusan ? x.keputusan.nota : ''); }

  /* ---- opsyen & PPD ternormal (untuk padan jual beli) ---- */
  function opsOf(x) { return String((x.data && (x.data.opsyen || x.data.subjek)) || '').toUpperCase().trim(); }
  function ppdOf(x) { return String((x.data && x.data.ppd_asal) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }

  /* ---- JUAL BELI ----
     Calon modal untuk satu permohonan MASUK = guru KELUAR (kategori sama, opsyen sama)
     yang kita TAHAN (keputusan 'tidak'); utamakan PPD sama, kemudian PPD lain. */
  function modalCalon(mRec) {
    var op = opsOf(mRec), pp = ppdOf(mRec), kt = katOf(mRec);
    if (!op) return [];
    return (cache || []).filter(function (x) {
      return x.jenis === 'keluar' && katOf(x) === kt && opsOf(x) === op && kepOf(x) === 'tidak';
    }).sort(function (a, b) { return (ppdOf(b) === pp) - (ppdOf(a) === pp); });   // PPD sama dahulu
  }
  /* Guru KELUAR ini berpotensi modal? = ada permohonan MASUK (kategori sama, opsyen sama) */
  function modalUntuk(kRec) {
    var op = opsOf(kRec), kt = katOf(kRec);
    if (!op) return [];
    return (cache || []).filter(function (x) {
      return x.jenis === 'masuk' && katOf(x) === kt && opsOf(x) === op;
    });
  }

  /* ---- impak BSKG ringkas ---- */
  function impak(d) {
    try {
      var cb = BSKG.cbPPD((d && (d.opsyen || d.subjek)) || '', d && d.ppd_asal);
      if (cb != null && cb < 0) return ['bad', 'KRITIKAL di ' + (d.ppd_asal || 'PPD') + ' (C−B = ' + cb + ') — lepas berhati-hati.'];
      if (cb != null && cb >= 0) return ['ok', 'Mencukupi di ' + (d.ppd_asal || 'PPD') + ' (C−B = +' + cb + ').'];
    } catch (e) {}
    return null;
  }

  /* ---- ambil nilai status rasmi ikut potongan nama lajur ---- */
  function sval(st) {
    if (!st) return '';
    var keys = Array.prototype.slice.call(arguments, 1).map(function (s) { return s.toUpperCase(); });
    for (var k in st) { var ku = k.toUpperCase(); if (keys.every(function (s) { return ku.indexOf(s) > -1; })) return st[k]; }
    return '';
  }

  function kepBadge(k) { if (!k) return '<span class="chip d">Belum diputus</span>'; var l = KEP[k]; return '<span class="chip ' + l[1] + '">' + l[0] + '</span>'; }

  /* ===================== PAPARAN SENARAI ===================== */
  function render() {
    var m = $('mainE');
    if (!USER || USER.peranan !== 'admin') { m.innerHTML = '<div class="empty">Tiada akses.</div>'; return; }
    if (!cache) { m.innerHTML = '<div class="hero"><div class="spin"></div><h2>Memuat eGTukar…</h2></div>'; muat().then(render); return; }

    var list = (cache || []).filter(function (x) { return x.jenis === modul && katOf(x) === lvl; });
    var kira = {}; MODUL.forEach(function (mm) { kira[mm[0]] = (cache || []).filter(function (x) { return x.jenis === mm[0] && katOf(x) === lvl; }).length; });

    var h = '<section class="panel tsearch">' +
      '<div class="lbl">eGTUKAR</div>' +
      '<div class="chips" style="margin-bottom:8px">' + MODUL.map(function (mm) {
        return '<button class="chip' + (mm[0] === modul ? ' ln' : ' d') + '" data-mod="' + mm[0] + '" type="button">' + mm[1] + ' (' + (kira[mm[0]] || 0) + ')</button>';
      }).join('') + '</div>' +
      '<div class="chips"><span class="sub" style="align-self:center;margin-right:4px">Kategori:</span>' +
      '<button class="chip' + (lvl === 'r' ? ' ln' : ' d') + '" data-lvl="r" type="button">Rendah</button>' +
      '<button class="chip' + (lvl === 'm' ? ' ln' : ' d') + '" data-lvl="m" type="button">Menengah</button></div>' +
      '</section>';

    if (!cache.length) h += '<div class="hero"><h2>Tiada permohonan eGTukar</h2><p>Muat naik fail eGTukar (.xls) di TETAPAN.</p></div>';
    else if (!list.length) h += '<div class="empty">Tiada permohonan ' + modul + ' (' + (lvl === 'r' ? 'Rendah' : 'Menengah') + ').</div>';
    else h += '<div class="tlist">' + list.map(function (x) {
      var d = x.data || {}, k = kepOf(x), tag = '';
      if (modul === 'keluar' && k !== 'tidak' && modalUntuk(x).length) tag = '<span class="chip gold">⚠ Modal</span>';
      if (modul === 'masuk' && notaOf(x).jb) tag = '<span class="chip ln">🔗 Modal diset</span>';
      return '<button class="tres" type="button" data-eno="' + esc(x.no_permohonan) + '"><b>' + esc(d.nama || x.no_permohonan) + '</b>' +
        '<span>' + esc(x.no_permohonan) + ' · ' + esc(d.opsyen || d.subjek || '') + '</span>' +
        '<span>' + esc(d.sekolah_asal || '') + ' · ' + esc(d.ppd_asal || '') + '</span>' +
        '<em>' + kepBadge(k) + ' ' + tag + '</em></button>';
    }).join('') + '</div>';

    m.innerHTML = h;
    m.querySelectorAll('[data-mod]').forEach(function (b) { b.onclick = function () { modul = b.dataset.mod; cur = null; render(); }; });
    m.querySelectorAll('[data-lvl]').forEach(function (b) { b.onclick = function () { lvl = b.dataset.lvl; cur = null; try { localStorage.setItem('pgp_egt_lvl_' + ((USER && USER.emel) || ''), lvl); } catch (e) {} render(); }; });
    m.querySelectorAll('[data-eno]').forEach(function (b) { b.onclick = function () { cur = b.dataset.eno; panel(); }; });
  }

  /* ===================== PANEL KEPUTUSAN ===================== */
  function panel() {
    var x = (cache || []).filter(function (y) { return y.no_permohonan === cur; })[0]; if (!x) { render(); return; }
    var d = x.data || {}, st = x.status || {}, m = $('mainE'), k = kepOf(x), no = notaOf(x);
    var jenis = x.jenis;

    var h = '<div class="tbar"><button class="btn grn" id="eBack" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali</span></button></div>' +
      '<section class="thead"><div class="av">' + esc((String(d.nama || '?').match(/\b\w/g) || ['?']).slice(0, 2).join('')) + '</div><div class="ti">' +
      '<h2>' + esc(d.nama || x.no_permohonan) + '</h2>' +
      '<div class="sub">' + esc(x.no_permohonan) + ' · ' + esc(jenis).toUpperCase() + ' · ' + (katOf(x) === 'r' ? 'Rendah' : 'Menengah') + '</div>' +
      '<div class="sub">' + esc(d.sekolah_asal || '') + ' · ' + esc(d.ppd_asal || '') + '</div></div></section>';

    /* Butiran + impak BSKG */
    var imp = impak(d);
    h += '<div class="tgrid2"><section class="tcard"><h3><svg class="ico"><use href="#i-brief"/></svg>Butiran</h3>' +
      '<dl class="tdl"><dt>Opsyen</dt><dd>' + esc(d.opsyen || '-') + '</dd><dt>Subjek</dt><dd>' + esc(d.subjek || '-') + '</dd></dl>' +
      (imp ? '<div class="why ' + imp[0] + '"><svg class="ico"><use href="#i-warn"/></svg><span>' + esc(imp[1]) + '</span></div>' : '') + '</section>';

    /* Pemantauan status rasmi — ikut jenis */
    var pant = '';
    if (jenis === 'keluar') pant =
      row('Negeri penerima', sval(st, 'PELULUS MASUK')) + row('KPM 1', sval(st, 'PENGESAH KPM 1'));
    else if (jenis === 'masuk') pant =
      row('Negeri asal', sval(st, 'PELULUS KELUAR')) + row('KPM 1', sval(st, 'PENGESAH KPM 1'));
    else pant =
      row('PPD asal', sval(st, 'PENGESAH') ) + row('PPD penerima', sval(st, 'PPD PENERIMA')) + row('Penyemak AD', sval(st, 'PENYEMAK ANTARA DAERAH'));
    h += '<section class="tcard"><h3><svg class="ico"><use href="#i-lock"/></svg>Status rasmi (pantau)</h3><dl class="tdl">' + (pant || '<dt>-</dt><dd>-</dd>') + '</dl></section></div>';

    /* Jual beli */
    if (jenis === 'keluar') {
      var mu = modalUntuk(x);
      if (mu.length && k !== 'tidak') h += '<div class="why gold"><svg class="ico"><use href="#i-warn"/></svg><span><b>Berpotensi modal jual beli.</b> ' + mu.length + ' permohonan MASUK perlukan opsyen sama (' + esc(d.opsyen || d.subjek) + '). Pertimbang <b>TAHAN/KIV</b> dahulu sebelum lepas.' +
        '<br>' + mu.slice(0, 5).map(function (y) { return esc((y.data && y.data.nama) || y.no_permohonan) + ' — ' + esc((y.data && y.data.ppd_asal) || ''); }).join('<br>') + '</span></div>';
    } else if (jenis === 'masuk') {
      var cal = modalCalon(x);
      h += '<section class="tcard"><h3><svg class="ico"><use href="#i-brief"/></svg>Jual beli (tawar modal)</h3>' +
        '<div class="fld"><label>Guru keluar ditahan untuk ditawar (opsyen sama)</label><select id="eJB"><option value="">— Tiada —</option>' +
        cal.map(function (y) { return '<option value="' + esc(y.no_permohonan) + '"' + (no.jb === y.no_permohonan ? ' selected' : '') + '>' + esc((y.data && y.data.nama) || y.no_permohonan) + ' · ' + esc((y.data && y.data.ppd_asal) || '') + (ppdOf(y) === ppdOf(x) ? ' (PPD sama)' : '') + '</option>'; }).join('') +
        '</select></div>' + (cal.length ? '' : '<div class="sub">Tiada guru keluar ditahan dengan opsyen sama buat masa ini.</div>') + '</section>';
    }

    /* Keputusan SPS */
    var labelNota = (jenis === 'masuk') ? 'Justifikasi / nota' : 'Nota (pilihan)';
    h += '<section class="tcard"><h3>Keputusan SPS</h3>' +
      '<div class="fld"><label>' + labelNota + '</label><input id="eNota" type="text" value="' + esc(no.teks) + '" placeholder="Catatan ringkas"></div>' +
      '<div class="acts" style="margin-top:12px">' +
      '<button class="btn ' + (k === 'setuju' ? 'grn' : 'ghost') + '" data-ek="setuju" type="button">SETUJU</button>' +
      '<button class="btn ' + (k === 'kiv' ? 'gold' : 'ghost') + '" data-ek="kiv" type="button">KIV</button>' +
      '<button class="btn ' + (k === 'tidak' ? 'red' : 'ghost') + '" data-ek="tidak" type="button">TIDAK SETUJU</button></div></section>';

    m.innerHTML = h;
    $('eBack').onclick = function () { cur = null; render(); };
    m.querySelectorAll('[data-ek]').forEach(function (b) {
      b.onclick = function () {
        var teks = ($('eNota') || {}).value || '', jb = ($('eJB') || {}).value || '';
        apiCall('keputusan', { no_permohonan: x.no_permohonan, jenis: x.jenis, keputusan: b.dataset.ek, nota: notaPack(teks, jb) }).then(function (r) {
          if (!r || !r.ok) { alert((r && r.msg) || 'Gagal simpan keputusan'); return; }
          reset(); muat().then(function () { cur = x.no_permohonan; panel(); });
        });
      };
    });
  }
  function row(label, val) { return '<dt>' + esc(label) + '</dt><dd>' + esc(val || '-') + '</dd>'; }

  try { var sv = localStorage.getItem('pgp_egt_lvl_' + ((USER && USER.emel) || '')); if (sv === 'r' || sv === 'm') lvl = sv; } catch (e) {}
  return { render: render, reset: reset };
})();