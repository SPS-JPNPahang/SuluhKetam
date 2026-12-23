/* ===== egtukar.js — Modul eGTukar (3 modul: KELUAR / MASUK / ANTARA DAERAH) =====
   PENGURUSAN GURU PAHANG (PGP) · skop global, muat ikut turutan di index.html
   - Kategori rendah/menengah dikesan di muatnaik.js (rec.kategori 'r'/'m')
   - Keputusan SPS papar Setuju/KIV/Tidak; DISIMPAN sbg nilai backend lama (lepas/bersyarat/tahan)
   - Justifikasi + pautan jual beli + tanda TOKEN disimpan DALAM medan 'nota' (tiada ubah backend)
   - TOKEN: SPS tetapkan "subjek layak token" di Tetapan; tanda guru keluar individu sbg token
   - Status/taraf + tarikh lantikan guru Pahang (keluar/antara) dari data eOperasi via TR.info */
var EGT = (function () {
  var cache = null, cur = null, modul = 'keluar', lvl = 'r', fPpd = '';
  var MODUL = [['keluar', 'KELUAR'], ['masuk', 'MASUK'], ['antara daerah', 'ANTARA DAERAH']];
  var KEP = { setuju: ['SETUJU', 'ok'], tidak: ['TIDAK SETUJU', 'bad'], kiv: ['KIV', 'gold'] };
  var KEP2BE = { setuju: 'lepas', kiv: 'bersyarat', tidak: 'tahan' };   // peta ke nilai backend lama

  function muat() { return apiCall('egtukar', {}).then(function (r) { cache = (r.ok ? r.senarai : []) || []; return cache; }); }
  function reset() { cache = null; }

  function katOf(x) {
    if (x.kategori === 'r' || x.kategori === 'm') return x.kategori;
    var kod = String((x.data && x.data.kod_sekolah) || '').toUpperCase();
    if (/^CB/.test(kod)) return 'r'; if (/^CE/.test(kod)) return 'm'; return 'r';
  }

  /* ---- nota: justifikasi + pautan jual beli (JB) + tanda token (TOKEN) ---- */
  function notaUnpack(nota) {
    var s = String(nota || ''), jb = '', tok = false, m;
    m = s.match(/\s*\|\|JB=([A-Za-z0-9]+)/); if (m) { jb = m[1]; s = s.replace(m[0], ''); }
    if (/\|\|TOKEN=1/.test(s)) { tok = true; s = s.replace(/\s*\|\|TOKEN=1/, ''); }
    return { teks: s, jb: jb, token: tok };
  }
  function notaPack(teks, jb, token) { return String(teks || '') + (jb ? ' ||JB=' + jb : '') + (token ? ' ||TOKEN=1' : ''); }

  function kepOf(x) {
    var k = x.keputusan ? String(x.keputusan.keputusan || '').toLowerCase() : '';
    if (k === 'lepas') k = 'setuju'; if (k === 'tahan') k = 'tidak'; if (k === 'bersyarat') k = 'kiv';
    return (k === 'setuju' || k === 'tidak' || k === 'kiv') ? k : '';
  }
  function notaOf(x) { return notaUnpack(x.keputusan ? x.keputusan.nota : ''); }

  function opsOf(x) { return String((x.data && (x.data.opsyen || x.data.subjek)) || '').toUpperCase().trim(); }
  function ppdOf(x) { return String((x.data && x.data.ppd_asal) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function ppdDipohonOf(x) { return String((x.data && x.data.ppd_dipohon) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }

  /* ---- TOKEN: subjek layak (Tetapan, localStorage) ---- */
  function tokenSubjek() {
    try { return (localStorage.getItem('pgp_egt_token_subj') || '').split('\n').map(function (s) { return s.toUpperCase().trim(); }).filter(Boolean); } catch (e) { return []; }
  }
  function layakToken(ops) { var o = String(ops || '').toUpperCase(); return tokenSubjek().some(function (s) { return o.indexOf(s) > -1 || s.indexOf(o) > -1; }); }
  function isToken(x) { return x.jenis === 'keluar' && notaOf(x).token; }

  /* ---- JUAL BELI: tawaran = guru keluar DITANDA TOKEN + Tidak Setuju, opsyen sama ---- */
  function modalCalon(mRec) {
    var op = opsOf(mRec), pp = ppdDipohonOf(mRec), kt = katOf(mRec); if (!op) return [];
    return (cache || []).filter(function (x) {
      return x.jenis === 'keluar' && katOf(x) === kt && opsOf(x) === op && kepOf(x) === 'tidak' && notaOf(x).token;
    }).sort(function (a, b) { return (ppdOf(b) === pp) - (ppdOf(a) === pp); });
  }

  /* ---- status / taraf / tarikh lantikan dari data eOperasi (guru Pahang sahaja) ---- */
  function trInfo(kp) { try { return (typeof TR !== 'undefined' && TR.info) ? TR.info(kp) : null; } catch (e) { return null; } }
  function lantikOf(x) { if (x.jenis === 'masuk') return (x.data && x.data.tarikh_lantik) || ''; var i = trInfo(x.data && x.data.kp); return (i && i.tarikhLantik) || (x.data && x.data.tarikh_lantik) || ''; }
  function statusOf(x) { if (x.jenis === 'masuk') return ''; var i = trInfo(x.data && x.data.kp); return i ? [i.taraf, i.lantikan].filter(Boolean).join(' · ') : ''; }
  function tahunKhidmat(dmy) { var m = String(dmy || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m) return null; return (Date.now() - new Date(+m[3], +m[2] - 1, +m[1]).getTime()) / (365.25 * 864e5); }
  function kurang2Tahun(x) { var t = tahunKhidmat(lantikOf(x)); return t != null && t < 2; }

  /* ---- pasangan: permohonan bersama jika KP pasangan juga ada dlm senarai ---- */
  function pasanganBersama(x) {
    var pk = x.data && x.data.pasangan_kp; if (!pk) return null;
    return (cache || []).filter(function (y) { return y.data && y.data.kp && y.data.kp.replace(/\D/g, '') === pk; })[0] || null;
  }

  function f2(n) { return (Math.round((+n || 0) * 100) / 100).toFixed(2); }
  function impak(d) {
    try { var cb = BSKG.cbPPD((d && (d.opsyen || d.subjek)) || '', d && d.ppd_asal);
      if (cb != null && cb < 0) return ['bad', 'KRITIKAL di ' + (d.ppd_asal || 'PPD') + ' (C−B = ' + f2(cb) + ') — lepas berhati-hati.'];
      if (cb != null && cb >= 0) return ['ok', 'Mencukupi di ' + (d.ppd_asal || 'PPD') + ' (C−B = +' + f2(cb) + ').'];
    } catch (e) {} return null;
  }
  function sval(st) { if (!st) return ''; var keys = Array.prototype.slice.call(arguments, 1).map(function (s) { return s.toUpperCase(); });
    for (var k in st) { var ku = k.toUpperCase(); if (keys.every(function (s) { return ku.indexOf(s) > -1; })) return st[k]; } return ''; }
  function kepBadge(k) { if (!k) return '<span class="chip d">Belum diputus</span>'; var l = KEP[k]; return '<span class="chip ' + l[1] + '">' + l[0] + '</span>'; }
  function row(label, val) { return '<dt>' + esc(label) + '</dt><dd>' + esc(val || '-') + '</dd>'; }
  function sv(x, name) { var s = x.semua; if (!s) return ''; var u = name.toUpperCase(), kk; for (kk in s) if (kk.toUpperCase() === u && s[kk]) return s[kk]; for (kk in s) if (kk.toUpperCase().indexOf(u) > -1 && s[kk]) return s[kk]; return ''; }
  function r2(label, val) { return val ? '<dt>' + esc(label) + '</dt><dd>' + esc(val) + '</dd>' : ''; }
  function sec(cls, title, inner) { return inner ? '<section class="egsec ' + cls + '"><h4>' + esc(title) + '</h4><div class="egbody"><dl class="tdl">' + inner + '</dl></div></section>' : ''; }
  function trOpen(kp) { try { var r = TR.kpSet()[String(kp || '').replace(/\D/g, '')]; if (r != null) TR.buka(r); else alert('Guru ini tiada dalam data eOperasi (mungkin dari luar Pahang).'); } catch (e) { alert('Tracer tidak tersedia.'); } }

  /* ---- senarai PPD untuk tapis (keluar/antara = asal; masuk = dipohon) ---- */
  function ppdSenarai(list) {
    var set = {}, f = (modul === 'masuk') ? ppdDipohonOf : ppdOf;
    list.forEach(function (x) { var p = f(x); if (p) set[p] = 1; });
    return Object.keys(set).sort();
  }

  /* ===================== PAPARAN SENARAI ===================== */
  function render() {
    var m = $('mainE');
    if (!USER || USER.peranan !== 'admin') { m.innerHTML = '<div class="empty">Tiada akses.</div>'; return; }
    if (!cache) { m.innerHTML = '<div class="hero"><div class="spin"></div><h2>Memuat eGTukar…</h2></div>'; muat().then(render); return; }

    var baseList = (cache || []).filter(function (x) { return x.jenis === modul && katOf(x) === lvl; });
    var ppds = ppdSenarai(baseList);
    var ff = (modul === 'masuk') ? ppdDipohonOf : ppdOf;
    var list = fPpd ? baseList.filter(function (x) { return ff(x) === fPpd; }) : baseList;
    var kira = {}; MODUL.forEach(function (mm) { kira[mm[0]] = (cache || []).filter(function (x) { return x.jenis === mm[0] && katOf(x) === lvl; }).length; });

    var h = '<section class="panel tsearch"><div class="lbl">eGTUKAR</div>' +
      '<div class="chips" style="margin-bottom:8px">' + MODUL.map(function (mm) {
        return '<button class="chip' + (mm[0] === modul ? ' ln' : ' d') + '" data-mod="' + mm[0] + '" type="button">' + mm[1] + ' (' + (kira[mm[0]] || 0) + ')</button>';
      }).join('') + '</div>' +
      '<div class="chips" style="margin-bottom:8px"><span class="sub" style="align-self:center;margin-right:4px">Kategori:</span>' +
      '<button class="chip' + (lvl === 'r' ? ' ln' : ' d') + '" data-lvl="r" type="button">Rendah</button>' +
      '<button class="chip' + (lvl === 'm' ? ' ln' : ' d') + '" data-lvl="m" type="button">Menengah</button></div>' +
      '<div class="fld"><label>Tapis PPD (' + (modul === 'masuk' ? 'dipohon' : 'asal') + ')</label><select id="eFppd"><option value="">Semua PPD</option>' +
      ppds.map(function (p) { return '<option value="' + esc(p) + '"' + (p === fPpd ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></div></section>';

    if (!cache.length) h += '<div class="hero"><h2>Tiada permohonan eGTukar</h2><p>Muat naik fail eGTukar (.xls) di TETAPAN.</p></div>';
    else if (!list.length) h += '<div class="empty">Tiada permohonan ' + modul + ' (' + (lvl === 'r' ? 'Rendah' : 'Menengah') + ')' + (fPpd ? ' di ' + esc(fPpd) : '') + '.</div>';
    else h += '<div class="tlist">' + list.map(function (x) {
      var d = x.data || {}, k = kepOf(x), tag = '';
      if (isToken(x)) tag += '<span class="chip gold">TOKEN</span> ';
      if (modul === 'masuk' && notaOf(x).jb) tag += '<span class="chip ln">🔗 Token</span> ';
      if (pasanganBersama(x)) tag += '<span class="chip p">👫 Bersama</span> ';
      if (kurang2Tahun(x)) tag += '<span class="chip red">&lt;2 thn</span> ';
      return '<button class="tres' + (k ? ' st-' + k : '') + '" type="button" data-eno="' + esc(x.no_permohonan) + '"><b>' + esc(d.nama || x.no_permohonan) + '</b>' +
        '<span>' + esc(x.no_permohonan) + ' · ' + esc(d.opsyen || d.subjek || '') + '</span>' +
        '<span>' + esc(d.sekolah_asal || '') + ' · ' + esc(d.ppd_asal || '') + (modul !== 'antara daerah' ? '' : ' → ' + esc(d.ppd_dipohon || '')) + '</span>' +
        '<em>' + kepBadge(k) + ' ' + tag + '</em></button>';
    }).join('') + '</div>';

    m.innerHTML = h;
    m.querySelectorAll('[data-mod]').forEach(function (b) { b.onclick = function () { modul = b.dataset.mod; cur = null; fPpd = ''; render(); }; });
    m.querySelectorAll('[data-lvl]').forEach(function (b) { b.onclick = function () { lvl = b.dataset.lvl; cur = null; fPpd = ''; try { localStorage.setItem('pgp_egt_lvl_' + ((USER && USER.emel) || ''), lvl); } catch (e) {} render(); }; });
    var sel = $('eFppd'); if (sel) sel.onchange = function () { fPpd = sel.value; render(); };
    m.querySelectorAll('[data-eno]').forEach(function (b) { b.onclick = function () { cur = b.dataset.eno; panel(); }; });
  }

  /* ===================== PANEL KEPUTUSAN ===================== */
  function panel() {
    var x = (cache || []).filter(function (y) { return y.no_permohonan === cur; })[0]; if (!x) { render(); return; }
    var d = x.data || {}, st = x.status || {}, m = $('mainE'), k = kepOf(x), no = notaOf(x), jenis = x.jenis;
    var pas = pasanganBersama(x), stat = statusOf(x), tl = lantikOf(x), k2 = kurang2Tahun(x);

    var h = '<div class="tbar"><button class="btn grn" id="eBack" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali</span></button>' +
      (jenis !== 'masuk' ? '<button class="btn ghost" id="eTracer" type="button"><svg class="ico"><use href="#i-user"/></svg><span>Buka Tracer</span></button>' : '') + '</div>' +
      '<section class="thead"><div class="av">' + esc((String(d.nama || '?').match(/\b\w/g) || ['?']).slice(0, 2).join('')) + '</div><div class="ti">' +
      '<h2>' + esc(d.nama || x.no_permohonan) + '</h2>' +
      '<div class="sub">' + esc(x.no_permohonan) + ' · ' + esc(jenis).toUpperCase() + ' · ' + (katOf(x) === 'r' ? 'Rendah' : 'Menengah') + '</div>' +
      '<div class="sub">' + esc(d.sekolah_asal || '') + ' · ' + esc(d.ppd_asal || '') + '</div>' +
      '<div style="margin-top:6px">' + (isToken(x) ? '<span class="chip gold">TOKEN</span> ' : '') + (pas ? '<span class="chip p">👫 Permohonan bersama: ' + esc(pas.data.nama || pas.no_permohonan) + '</span> ' : '') + (k2 ? '<span class="chip red">Khidmat &lt; 2 tahun</span>' : '') + '</div></div></section>';

    var imp = impak(d); function g(n) { return sv(x, n); }
    h += sec('c-blue', 'Maklumat guru',
      r2('Nama', d.nama) + r2('No. KP', d.kp) + r2('Jantina', g('JANTINA')) + r2('Bangsa', g('BANGSA')) + r2('Agama', g('AGAMA')) + r2('Gred jawatan', g('GRED JAWATAN') || g('GRED HAKIKI')) + r2('Jenis guru', d.jenis_guru || g('JENIS GURU')));
    h += sec('c-purple', 'Opsyen & akademik',
      r2('Opsyen dominan', d.opsyen) + r2('Opsyen akademik 1', g('OPSYEN AKADEMIK I')) + r2('Opsyen akademik 2', g('OPSYEN AKADEMIK 2')) + r2('Pengkhususan', g('PENGKHUSUSAN ISM')) + r2('Kelulusan ikhtisas', g('KELULUSAN IKHTISAS')) + r2('Subjek diajar', [g('MATA PELAJARAN AKADEMIK 1'), g('MATA PELAJARAN AKADEMIK 2'), g('MATA PELAJARAN AKADEMIK 3')].filter(Boolean).join(', ')));
    var permo = (jenis === 'antara daerah')
      ? r2('Dari PPD', d.ppd_asal) + r2('Ke PPD', g('KE PPD') || d.ppd_dipohon) + r2('Ke PPD 2', g('KE PPD 2'))
      : r2('Dari negeri', g('DARI NEGERI')) + r2('Ke negeri', d.ke_negeri || g('KE NEGERI')) + r2('PPD dipohon', d.ppd_dipohon || g('PPD DIPOHON')) + r2('PPD dipohon 2', g('PPD DIPOHON 2')) + r2('PPD dipohon 3', g('PPD DIPOHON 3')) + r2('Persetujuan tukar PPD', d.persetujuan_ppd || g('PERSETUJUAN TUKAR PPD'));
    h += sec('c-teal', 'Permohonan & destinasi', r2('No. permohonan', x.no_permohonan) + r2('Jenis', jenis.toUpperCase()) + r2('Kategori', katOf(x) === 'r' ? 'Rendah' : 'Menengah') + permo + r2('Sesi', g('SESI LULUS') || g('SESI PERTUKARAN')));
    h += sec('c-amber', 'Perkhidmatan & status', r2('Tarikh lantikan pertama', tl) + r2('Lama bertugas negeri', g('LAMA BERTUGAS NEGERI') || g('LAMA BERTUGAS DINEGERI SEKARANG')) + r2('Lama bertugas daerah', g('LAMA BERTUGAS DAERAH') || g('LAMA BERTUGAS DIDAERAH SEKARANG')) + r2('Taraf / status', stat) + (k2 ? '<dt>Amaran</dt><dd style="color:#C92A2A">Khidmat &lt; 2 tahun</dd>' : ''));
    h += sec('c-coral', 'Sebab & wajaran', r2('Alasan mohon', d.alasan || g('ALASAN 1')) + r2('Wajaran', g('WAJARAN')) + r2('Catatan', g('CATATAN')));
    if (pas || d.pasangan_kp || g('NAMA PASANGAN')) h += sec('c-pink', 'Pasangan', r2('Nama pasangan', d.pasangan_nama || g('NAMA PASANGAN')) + r2('No. KP pasangan', d.pasangan_kp) + (pas ? '<dt>Permohonan bersama</dt><dd>' + esc(pas.data.nama || pas.no_permohonan) + ' (' + esc(pas.jenis) + ')</dd>' : ''));
    var pant = (jenis === 'keluar') ? r2('Negeri penerima', sval(st, 'PELULUS MASUK')) + r2('KPM 1', sval(st, 'PENGESAH KPM 1'))
      : (jenis === 'masuk') ? r2('Negeri asal', sval(st, 'PELULUS KELUAR')) + r2('KPM 1', sval(st, 'PENGESAH KPM 1'))
      : r2('PPD asal', sval(st, 'PENGESAH')) + r2('PPD penerima', sval(st, 'PPD PENERIMA')) + r2('Penyemak AD', sval(st, 'PENYEMAK ANTARA DAERAH'));
    h += sec('c-gray', 'Status rasmi (pantau)', pant || '<dt>-</dt><dd>-</dd>');
    h += '<section class="egsec c-green"><h4>Impak BSKG</h4><div class="egbody">' +
      (imp ? '<div class="why ' + imp[0] + '"><svg class="ico"><use href="#i-warn"/></svg><span>' + esc(imp[1]) + '</span></div>' : '<div class="sub">Tiada padanan BSKG untuk opsyen ini.</div>') +
      (k2 ? '<div class="why bad" style="margin-top:8px"><svg class="ico"><use href="#i-warn"/></svg><span>Tempoh perkhidmatan kurang 2 tahun — semak kelayakan.</span></div>' : '') + '</div></section>';

    /* Jual beli */
    if (jenis === 'masuk') {
      var cal = modalCalon(x);
      h += '<section class="tcard"><h3><svg class="ico"><use href="#i-brief"/></svg>Jual beli (tawar TOKEN)</h3>' +
        '<div class="fld"><label>Guru keluar (TOKEN) untuk ditawar — opsyen sama</label><select id="eJB"><option value="">— Tiada —</option>' +
        cal.map(function (y) { return '<option value="' + esc(y.no_permohonan) + '"' + (no.jb === y.no_permohonan ? ' selected' : '') + '>' + esc((y.data && y.data.nama) || y.no_permohonan) + ' · ' + esc((y.data && y.data.ppd_asal) || '') + (ppdOf(y) === ppdDipohonOf(x) ? ' (PPD sama)' : '') + '</option>'; }).join('') +
        '</select></div>' + (cal.length ? '' : '<div class="sub">Belum ada guru keluar ditanda TOKEN (opsyen sama). Tanda guru keluar sebagai TOKEN dahulu.</div>') + '</section>';
    }

    /* Keputusan SPS */
    var labelNota = (jenis === 'masuk') ? 'Justifikasi / nota' : 'Nota (pilihan)';
    h += '<section class="tcard"><h3>Keputusan SPS</h3>';
    if (jenis === 'keluar' && layakToken(d.opsyen || d.subjek))
      h += '<label class="egchk"><input type="checkbox" id="eTok"' + (no.token ? ' checked' : '') + '> Tanda sebagai <b>TOKEN</b> (tahan untuk jual beli — opsyen ini dalam senarai subjek token)</label>';
    h += '<div class="fld"><label>' + labelNota + '</label><input id="eNota" type="text" value="' + esc(no.teks) + '" placeholder="Catatan ringkas"></div>' +
      '<div class="acts" style="margin-top:12px">' +
      '<button class="btn ' + (k === 'setuju' ? 'grn' : 'ghost') + '" data-ek="setuju" type="button">SETUJU</button>' +
      '<button class="btn ' + (k === 'kiv' ? 'gold' : 'ghost') + '" data-ek="kiv" type="button">KIV</button>' +
      '<button class="btn ' + (k === 'tidak' ? 'red' : 'ghost') + '" data-ek="tidak" type="button">TIDAK SETUJU</button></div></section>';

    m.innerHTML = h;
    $('eBack').onclick = function () { cur = null; render(); };
    if ($('eTracer')) $('eTracer').onclick = function () { trOpen(d.kp); };
    m.querySelectorAll('[data-ek]').forEach(function (b) {
      b.onclick = function () {
        var teks = ($('eNota') || {}).value || '', jb = ($('eJB') || {}).value || '', tok = $('eTok') ? $('eTok').checked : notaOf(x).token;
        apiCall('keputusan', { no_permohonan: x.no_permohonan, jenis: x.jenis, keputusan: KEP2BE[b.dataset.ek], nota: notaPack(teks, jb, tok) }).then(function (r) {
          if (!r || !r.ok) { alert((r && r.msg) || 'Gagal simpan keputusan'); return; }
          reset(); muat().then(function () { cur = x.no_permohonan; panel(); });
        });
      };
    });
  }

  try { var svLvl = localStorage.getItem('pgp_egt_lvl_' + ((USER && USER.emel) || '')); if (svLvl === 'r' || svLvl === 'm') lvl = svLvl; } catch (e) {}
  return { render: render, reset: reset };
})();
