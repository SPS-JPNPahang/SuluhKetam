/* ===== egtukar.js — Modul eGTukar (KELUAR / MASUK=Runding / ANTARA DAERAH) =====
   PENGURUSAN GURU PAHANG (PGP) · skop global, muat ikut turutan di index.html
   Navigasi: 11 kad PPD → senarai pemohon (tapis tindakan) → panel detail (gaya Tracer)
   TOKEN = aset KELUAR (guru kita tahan utk runding). RUNDING = guna token utk guru MASUK.
   Padanan ikut OPSYEN SAMA (PPD sama = bonus). Keputusan papar Setuju/KIV/Tidak;
   SIMPAN nilai backend lama (lepas/bersyarat/tahan). Justifikasi+JB+TOKEN dalam 'nota'.
   BSKG: daerah + negeri (keluar/antara). Laporan: pivot + nilai sebelum/selepas (BSKG). */
var EGT = (function () {
  var cache = null, cur = null, modul = 'keluar', lvl = 'r', fPpd = '', fAksi = '', vw = 'ppd';
  var MODUL = [['keluar', 'KELUAR'], ['masuk', 'RUNDING (MASUK)'], ['antara daerah', 'ANTARA DAERAH']];
  var PPD11 = ['BENTONG', 'BERA', 'CAMERON HIGHLANDS', 'JERANTUT', 'KUANTAN', 'LIPIS', 'MARAN', 'PEKAN', 'RAUB', 'ROMPIN', 'TEMERLOH'];
  var KEP = { setuju: ['SETUJU', 'ok'], tidak: ['TIDAK SETUJU', 'bad'], kiv: ['KIV', 'gold'] };
  var KEP2BE = { setuju: 'lepas', kiv: 'bersyarat', tidak: 'tahan' };
  var AKSI = [['', 'Semua'], ['belum', 'Belum'], ['setuju', 'Setuju'], ['kiv', 'KIV'], ['tidak', 'Tidak']];

  function muat() { return apiCall('egtukar', {}).then(function (r) { cache = (r.ok ? r.senarai : []) || []; return cache; }); }
  function reset() { cache = null; }

  function katOf(x) { if (x.kategori === 'r' || x.kategori === 'm') return x.kategori; var kod = String((x.data && x.data.kod_sekolah) || '').toUpperCase(); if (/^CB/.test(kod)) return 'r'; if (/^CE/.test(kod)) return 'm'; return 'r'; }
  function notaUnpack(nota) { var s = String(nota || ''), jb = '', tok = false, m; m = s.match(/\s*\|\|JB=([A-Za-z0-9]+)/); if (m) { jb = m[1]; s = s.replace(m[0], ''); } if (/\|\|TOKEN=1/.test(s)) { tok = true; s = s.replace(/\s*\|\|TOKEN=1/, ''); } return { teks: s, jb: jb, token: tok }; }
  function notaPack(teks, jb, token) { return String(teks || '') + (jb ? ' ||JB=' + jb : '') + (token ? ' ||TOKEN=1' : ''); }
  function kepOf(x) { var k = x.keputusan ? String(x.keputusan.keputusan || '').toLowerCase() : ''; if (k === 'lepas') k = 'setuju'; if (k === 'tahan') k = 'tidak'; if (k === 'bersyarat') k = 'kiv'; return (k === 'setuju' || k === 'tidak' || k === 'kiv') ? k : ''; }
  function notaOf(x) { return notaUnpack(x.keputusan ? x.keputusan.nota : ''); }
  function opsOf(x) { return String((x.data && (x.data.opsyen || x.data.subjek)) || '').toUpperCase().trim(); }
  function ppdOf(x) { return String((x.data && x.data.ppd_asal) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function ppdDipohonOf(x) { return String((x.data && x.data.ppd_dipohon) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function ppdField(x) { return x.jenis === 'masuk' ? ppdDipohonOf(x) : ppdOf(x); }   // PPD Pahang berkaitan

  function isToken(x) { return x.jenis === 'keluar' && notaOf(x).token; }
  function tokenSubjek(kt) { try { return (localStorage.getItem('pgp_egt_token_subj_' + kt) || '').split('\n').map(function (s) { return s.toUpperCase().trim(); }).filter(Boolean); } catch (e) { return []; } }
  function layakToken(x) { var l = tokenSubjek(katOf(x)); if (!l.length) return true; var o = opsOf(x); return l.some(function (s) { return o.indexOf(s) > -1 || s.indexOf(o) > -1; }); }
  /* padanan RUNDING utk guru keluar: permohonan MASUK opsyen sama (bonus: PPD dipohon = PPD asal keluar) */
  function padananMasuk(kRec) { var op = opsOf(kRec), kt = katOf(kRec), pp = ppdOf(kRec); if (!op) return []; return (cache || []).filter(function (x) { return x.jenis === 'masuk' && katOf(x) === kt && opsOf(x) === op; }).sort(function (a, b) { return (ppdDipohonOf(b) === pp) - (ppdDipohonOf(a) === pp); }); }
  /* token boleh dirunding utk guru masuk: guru KELUAR ditanda TOKEN, opsyen sama (bonus PPD) */
  function tokenCalon(mRec) { var op = opsOf(mRec), kt = katOf(mRec), pp = ppdDipohonOf(mRec); if (!op) return []; return (cache || []).filter(function (x) { return x.jenis === 'keluar' && katOf(x) === kt && opsOf(x) === op && notaOf(x).token; }).sort(function (a, b) { return (ppdOf(b) === pp) - (ppdOf(a) === pp); }); }

  function trInfo(kp) { try { return (typeof TR !== 'undefined' && TR.info) ? TR.info(kp) : null; } catch (e) { return null; } }
  function lantikOf(x) { if (x.jenis === 'masuk') return (x.data && x.data.tarikh_lantik) || ''; var i = trInfo(x.data && x.data.kp); return (i && i.tarikhLantik) || (x.data && x.data.tarikh_lantik) || ''; }
  function statusOf(x) { if (x.jenis === 'masuk') return ''; var i = trInfo(x.data && x.data.kp); return i ? [i.taraf, i.lantikan].filter(Boolean).join(' · ') : ''; }
  function thn(dmy) { var m = String(dmy || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m) return null; return (Date.now() - new Date(+m[3], +m[2] - 1, +m[1]).getTime()) / (365.25 * 864e5); }
  function kurang2(x) { var t = thn(lantikOf(x)); return t != null && t < 2; }
  function pasangan(x) { var pk = x.data && x.data.pasangan_kp; if (!pk) return null; return (cache || []).filter(function (y) { return y.data && y.data.kp && y.data.kp.replace(/\D/g, '') === pk; })[0] || null; }

  function f2(n) { return (Math.round((+n || 0) * 100) / 100).toFixed(2); }
  function cbRaw(ops, ppd) { try { return BSKG.cbPPD(ops, ppd); } catch (e) { return null; } }
  function bcRaw(ops, ppd) { try { return BSKG.bcPPD(ops, ppd); } catch (e) { return null; } }
  function sval(st) { if (!st) return ''; var keys = Array.prototype.slice.call(arguments, 1).map(function (s) { return s.toUpperCase(); }); for (var k in st) { var ku = k.toUpperCase(); if (keys.every(function (s) { return ku.indexOf(s) > -1; })) return st[k]; } return ''; }
  function sv(x, name) { var s = x.semua; if (!s) return ''; var u = name.toUpperCase(), kk; for (kk in s) if (kk.toUpperCase() === u && s[kk]) return s[kk]; for (kk in s) if (kk.toUpperCase().indexOf(u) > -1 && s[kk]) return s[kk]; return ''; }
  function r2(label, val) { return val ? '<dt>' + esc(label) + '</dt><dd>' + esc(val) + '</dd>' : ''; }
  function kad(tajuk, ikon, cls, isi) { return isi ? '<section class="tcard ' + cls + '"><h3><svg class="ico"><use href="#' + ikon + '"/></svg>' + tajuk + '</h3><dl class="tdl">' + isi + '</dl></section>' : ''; }
  function kepBadge(k) { if (!k) return '<span class="chip d">Belum diputus</span>'; var l = KEP[k]; return '<span class="chip ' + l[1] + '">' + l[0] + '</span>'; }
  function trOpen(kp) { try { var r = TR.kpSet()[String(kp || '').replace(/\D/g, '')]; if (r != null) TR.buka(r); else alert('Guru ini tiada dalam data eOperasi (mungkin dari luar Pahang).'); } catch (e) { alert('Tracer tidak tersedia.'); } }

  function savingOn() { if (document.getElementById('egSaving')) return; var o = document.createElement('div'); o.id = 'egSaving'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:9999'; o.innerHTML = '<div style="background:#fff;color:#1c2330;padding:16px 22px;border-radius:12px;font-weight:700;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.3)"><span class="spin"></span>Sedang kemaskini keputusan…</div>'; document.body.appendChild(o); }
  function savingOff() { var o = document.getElementById('egSaving'); if (o) o.parentNode.removeChild(o); }

  function tapisKat(x) { return x.jenis === modul && katOf(x) === lvl; }
  function kepFilt(x) { var k = kepOf(x); return fAksi === '' || (fAksi === 'belum' ? !k : k === fAksi); }

  /* ===================== PAPARAN ===================== */
  function render() {
    var m = $('mainE');
    if (!USER || USER.peranan !== 'admin') { m.innerHTML = '<div class="empty">Tiada akses.</div>'; return; }
    if (!cache) { m.innerHTML = '<div class="hero"><div class="spin"></div><h2>Memuat eGTukar…</h2></div>'; muat().then(render); return; }
    if (vw === 'lap') { laporan(); return; }

    var kira = {}; MODUL.forEach(function (mm) { kira[mm[0]] = (cache || []).filter(function (x) { return x.jenis === mm[0] && katOf(x) === lvl; }).length; });
    var h = '<section class="panel tsearch"><div class="lbl">eGTUKAR</div>' +
      '<div class="chips" style="margin-bottom:8px">' + MODUL.map(function (mm) { return '<button class="chip' + (mm[0] === modul ? ' ln' : ' d') + '" data-mod="' + mm[0] + '" type="button">' + mm[1] + ' (' + (kira[mm[0]] || 0) + ')</button>'; }).join('') + '</div>' +
      '<div class="chips"><span class="sub" style="align-self:center;margin-right:4px">Kategori:</span>' +
      '<button class="chip' + (lvl === 'r' ? ' ln' : ' d') + '" data-lvl="r" type="button">Rendah</button>' +
      '<button class="chip' + (lvl === 'm' ? ' ln' : ' d') + '" data-lvl="m" type="button">Menengah</button>' +
      '<button class="chip d" data-lap="1" type="button" style="margin-left:auto"><svg class="ico" style="width:14px;height:14px;vertical-align:-2px"><use href="#i-book"/></svg> Laporan</button></div></section>';

    var base = (cache || []).filter(tapisKat);
    if (!fPpd) h += gridPPD(base);
    else h += senarai(base.filter(function (x) { return ppdField(x) === fPpd; }));

    m.innerHTML = h;
    m.querySelectorAll('[data-mod]').forEach(function (b) { b.onclick = function () { modul = b.dataset.mod; cur = null; fPpd = ''; fAksi = ''; vw = 'ppd'; render(); }; });
    m.querySelectorAll('[data-lvl]').forEach(function (b) { b.onclick = function () { lvl = b.dataset.lvl; cur = null; fPpd = ''; fAksi = ''; try { localStorage.setItem('pgp_egt_lvl_' + ((USER && USER.emel) || ''), lvl); } catch (e) {} render(); }; });
    var lp = m.querySelector('[data-lap]'); if (lp) lp.onclick = function () { vw = 'lap'; render(); };
    m.querySelectorAll('[data-ppd]').forEach(function (b) { b.onclick = function () { fPpd = b.dataset.ppd; fAksi = ''; render(); }; });
    m.querySelectorAll('[data-aksi]').forEach(function (b) { b.onclick = function () { fAksi = b.dataset.aksi; render(); }; });
    var bk = m.querySelector('[data-back-ppd]'); if (bk) bk.onclick = function () { fPpd = ''; render(); };
    m.querySelectorAll('[data-eno]').forEach(function (b) { b.onclick = function () { cur = b.dataset.eno; panel(); }; });
  }

  function gridPPD(base) {
    var h = '<div class="ppdgrid">';
    PPD11.forEach(function (p) {
      var rows = base.filter(function (x) { return ppdField(x) === p; });
      if (!rows.length) { h += '<div class="ppdcard ppd-kosong"><b>' + esc(p) + '</b><span>0 permohonan</span></div>'; return; }
      var belum = rows.filter(function (x) { return !kepOf(x); }).length;
      h += '<button class="ppdcard ' + (belum ? 'ppd-red' : 'ppd-blue') + '" type="button" data-ppd="' + esc(p) + '"><b>' + esc(p) + '</b>' +
        '<span>' + rows.length + ' permohonan</span><em>' + (belum ? belum + ' belum tindakan' : 'Semua selesai') + '</em></button>';
    });
    return h + '</div>';
  }

  function senarai(list) {
    var kira = {}; AKSI.forEach(function (a) { kira[a[0]] = list.filter(function (x) { return a[0] === '' ? true : (a[0] === 'belum' ? !kepOf(x) : kepOf(x) === a[0]); }).length; });
    var h = '<div class="tbar"><button class="btn grn" data-back-ppd="1" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kad PPD</span></button><h2 style="margin:0 0 0 4px;font-size:16px">' + esc(fPpd) + '</h2></div>' +
      '<div class="chips" style="margin-bottom:10px">' + AKSI.map(function (a) { return '<button class="chip' + (a[0] === fAksi ? ' ln' : ' d') + '" data-aksi="' + a[0] + '" type="button">' + a[1] + ' (' + (kira[a[0]] || 0) + ')</button>'; }).join('') + '</div>';
    var f = list.filter(kepFilt);
    if (!f.length) { h += '<div class="empty">Tiada permohonan.</div>'; return h; }
    h += '<div class="tlist">' + f.map(function (x) {
      var d = x.data || {}, k = kepOf(x), tag = '';
      if (isToken(x)) tag += '<span class="chip gold">TOKEN</span> ';
      if (modul === 'keluar' && padananMasuk(x).length) tag += '<span class="chip ln">↔ padanan masuk</span> ';
      if (modul === 'masuk' && notaOf(x).jb) tag += '<span class="chip ln">🔗 Token</span> ';
      if (pasangan(x)) tag += '<span class="chip p">👫</span> ';
      if (kurang2(x)) tag += '<span class="chip red">&lt;2 thn</span> ';
      return '<button class="tres' + (k ? ' st-' + k : '') + '" type="button" data-eno="' + esc(x.no_permohonan) + '"><b>' + esc(d.nama || x.no_permohonan) + '</b>' +
        '<span>' + esc(x.no_permohonan) + ' · ' + esc(d.opsyen || d.subjek || '') + '</span>' +
        '<span>' + (x.jenis === 'masuk' ? 'dari ' + esc(d.ke_negeri && '' || d.ppd_asal || '') + ' · ' + esc(sv(x, 'DARI NEGERI') || '') : esc(d.sekolah_asal || '')) + (x.jenis === 'antara daerah' ? ' → ' + esc(d.ppd_dipohon || '') : '') + '</span>' +
        '<em>' + kepBadge(k) + ' ' + tag + '</em></button>';
    }).join('') + '</div>';
    return h;
  }

  function bsLine(d) {
    var ops = d.opsyen || d.subjek, dcb = cbRaw(ops, d.ppd_asal), ncb = cbRaw(ops);
    var s = '';
    if (dcb != null) s += '<dt>Daerah (' + esc(d.ppd_asal || '-') + ')</dt><dd>' + (dcb < 0 ? '' : '+') + f2(dcb) + '</dd>';
    if (ncb != null) s += '<dt>Negeri (Pahang)</dt><dd>' + (ncb < 0 ? '' : '+') + f2(ncb) + '</dd>';
    return s || '<dt>-</dt><dd>Tiada padanan BSKG</dd>';
  }

  /* ===================== PANEL DETAIL ===================== */
  function panel() {
    var x = (cache || []).filter(function (y) { return y.no_permohonan === cur; })[0]; if (!x) { render(); return; }
    var d = x.data || {}, st = x.status || {}, m = $('mainE'), k = kepOf(x), no = notaOf(x), jenis = x.jenis;
    var pas = pasangan(x), stat = statusOf(x), tl = lantikOf(x), k2 = kurang2(x), g = function (n) { return sv(x, n); };
    var kahwin = /KAHWIN|BERKAHWIN/.test(String(g('STATUS KAHWIN')).toUpperCase()) && !/BELUM/.test(String(g('STATUS KAHWIN')).toUpperCase());

    var h = '<div class="tbar"><button class="btn grn" id="eBack" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali</span></button>' +
      (jenis !== 'masuk' ? '<button class="btn ghost" id="eTracer" type="button"><svg class="ico"><use href="#i-user"/></svg><span>Buka Tracer</span></button>' : '') + '</div>' +
      '<section class="thead"><div class="av">' + esc((String(d.nama || '?').match(/\b\w/g) || ['?']).slice(0, 2).join('')) + '</div><div class="ti">' +
      '<h2>' + esc(d.nama || x.no_permohonan) + '</h2>' +
      '<div class="sub">' + esc(x.no_permohonan) + ' · ' + esc(jenis).toUpperCase() + ' · ' + (katOf(x) === 'r' ? 'Rendah' : 'Menengah') + '</div>' +
      '<div style="margin-top:6px">' + (isToken(x) ? '<span class="chip gold">TOKEN</span> ' : '') + (pas ? '<span class="chip p">👫 Permohonan bersama</span> ' : '') + (k2 ? '<span class="chip red">Khidmat &lt; 2 tahun</span>' : '') + '</div></div></section>';

    var cards = '';
    cards += kad('Maklumat diri pemohon', 'i-user', 'egc-blue', r2('Nama', d.nama) + r2('No. KP', d.kp) + r2('Jantina', g('JANTINA')) + r2('Bangsa', g('BANGSA')) + r2('Agama', g('AGAMA')) + r2('Status kahwin', g('STATUS KAHWIN')));
    var sekTajuk = jenis === 'masuk' ? 'Sekolah asal (negeri lain)' : 'Maklumat sekolah';
    cards += kad(sekTajuk, 'i-home', 'egc-teal', (jenis === 'masuk' ? r2('Negeri asal', g('DARI NEGERI')) : '') + r2('Nama sekolah', d.sekolah_asal) + r2('Kod sekolah', d.kod_sekolah) + r2('PPD asal', d.ppd_asal) + r2('Jenis sek. asal', g('JENIS SEK. ASAL')));
    cards += kad('Maklumat akademik', 'i-book', 'egc-purple', r2('Opsyen dominan', d.opsyen) + r2('Opsyen 1', g('OPSYEN AKADEMIK I')) + r2('Opsyen 2', g('OPSYEN AKADEMIK 2')) + r2('Pengkhususan', g('PENGKHUSUSAN ISM')) + r2('Kelulusan ikhtisas', g('KELULUSAN IKHTISAS')) + r2('Subjek diajar', [g('MATA PELAJARAN AKADEMIK 1'), g('MATA PELAJARAN AKADEMIK 2'), g('MATA PELAJARAN AKADEMIK 3')].filter(Boolean).join(', ')));
    cards += kad('Maklumat perkhidmatan', 'i-brief', 'egc-amber', r2('Tarikh lantikan pertama', tl) + r2('Lama bertugas negeri', g('LAMA BERTUGAS NEGERI') || g('LAMA BERTUGAS DINEGERI SEKARANG')) + r2('Lama bertugas daerah', g('LAMA BERTUGAS DAERAH') || g('LAMA BERTUGAS DIDAERAH SEKARANG')) + r2('Gred jawatan', g('GRED JAWATAN')) + r2('Jawatan utama', g('JAWATAN UTAMA')) + r2('Taraf / status', stat) + (k2 ? '<dt>Amaran</dt><dd style="color:#C92A2A">Khidmat &lt; 2 tahun</dd>' : ''));
    var permo = (jenis === 'antara daerah')
      ? r2('Dari PPD', d.ppd_asal) + r2('Ke PPD', g('KE PPD') || d.ppd_dipohon) + r2('Ke PPD 2', g('KE PPD 2'))
      : r2('Dari negeri', g('DARI NEGERI')) + r2('Ke negeri', d.ke_negeri || g('KE NEGERI')) + r2('PPD dipohon', d.ppd_dipohon || g('PPD DIPOHON')) + r2('PPD dipohon 2', g('PPD DIPOHON 2')) + r2('PPD dipohon 3', g('PPD DIPOHON 3')) + r2('Persetujuan tukar PPD', d.persetujuan_ppd || g('PERSETUJUAN TUKAR PPD'));
    cards += kad('Permohonan', 'i-up', 'egc-coral', r2('Jenis', jenis.toUpperCase()) + permo + r2('Sesi', g('SESI LULUS') || g('SESI PERTUKARAN')) + r2('Tarikh tamat permohonan', g('TARIKH TAMAT PERMOHONAN')));
    if (kahwin || d.pasangan_kp || pas) cards += kad('Suami / isteri', 'i-pas', 'egc-pink', r2('Nama pasangan', d.pasangan_nama || g('NAMA PASANGAN')) + r2('No. KP pasangan', d.pasangan_kp) + r2('Tarikh kahwin', g('TARIKH KAHWIN')) + (pas ? '<dt>Permohonan bersama</dt><dd>' + esc(pas.data.nama || pas.no_permohonan) + ' (' + esc(pas.jenis) + ')</dd>' : ''));
    cards += kad('Sebab mohon tukar', 'i-brief', 'egc-gray', r2('Alasan', d.alasan || g('ALASAN 1')) + r2('Wajaran', g('WAJARAN')) + r2('Catatan', g('CATATAN')));
    if (jenis !== 'masuk') cards += kad('Impak BSKG (C−B)', 'i-book', 'egc-green', bsLine(d));
    var pant = (jenis === 'keluar') ? r2('Negeri penerima', sval(st, 'PELULUS MASUK')) + r2('KPM 1', sval(st, 'PENGESAH KPM 1'))
      : (jenis === 'masuk') ? r2('Negeri asal', sval(st, 'PELULUS KELUAR')) + r2('KPM 1', sval(st, 'PENGESAH KPM 1'))
      : r2('PPD asal', sval(st, 'PENGESAH')) + r2('PPD penerima', sval(st, 'PPD PENERIMA')) + r2('Penyemak AD', sval(st, 'PENYEMAK ANTARA DAERAH'));
    cards += kad('Status rasmi (pantau)', 'i-lock', 'egc-gray', pant || '<dt>-</dt><dd>-</dd>');
    h += '<div class="tgrid2">' + cards + '</div>';

    /* KELUAR: padanan runding di MASUK */
    if (jenis === 'keluar') {
      var pm = padananMasuk(x);
      if (pm.length) h += '<section class="tcard egc-gold"><h3><svg class="ico"><use href="#i-brief"/></svg>Padanan RUNDING (opsyen sama di MASUK)</h3>' +
        '<p class="sub">' + pm.length + ' guru mohon MASUK Pahang dengan opsyen sama — guru ini bernilai sebagai <b>TOKEN</b>.</p><dl class="tdl">' +
        pm.slice(0, 6).map(function (y) { return '<dt>' + esc((y.data && y.data.nama) || y.no_permohonan) + '</dt><dd>nak ke ' + esc((y.data && y.data.ppd_dipohon) || '-') + (ppdDipohonOf(y) === ppdOf(x) ? ' <b>(PPD sama ✓ bonus)</b>' : '') + '</dd>'; }).join('') + '</dl></section>';
    }
    /* MASUK (Runding): token boleh ditawar */
    if (jenis === 'masuk') {
      var cal = tokenCalon(x);
      h += '<section class="tcard egc-gold"><h3><svg class="ico"><use href="#i-brief"/></svg>Runding — token untuk ditawar</h3>' +
        '<div class="fld"><label>Guru keluar (TOKEN) opsyen sama</label><select id="eJB"><option value="">— Tiada —</option>' +
        cal.map(function (y) { return '<option value="' + esc(y.no_permohonan) + '"' + (no.jb === y.no_permohonan ? ' selected' : '') + '>' + esc((y.data && y.data.nama) || y.no_permohonan) + ' · ' + esc((y.data && y.data.ppd_asal) || '') + (ppdOf(y) === ppdDipohonOf(x) ? ' (PPD sama)' : '') + '</option>'; }).join('') +
        '</select></div>' + (cal.length ? '' : '<div class="sub">Belum ada guru keluar ditanda TOKEN (opsyen sama). Tanda di modul KELUAR dahulu.</div>') + '</section>';
    }

    /* Keputusan SPS */
    var labelNota = (jenis === 'masuk') ? 'Justifikasi / nota' : 'Nota (pilihan)';
    h += '<section class="tcard egc-green"><h3><svg class="ico"><use href="#i-brief"/></svg>Keputusan SPS</h3>';
    if (jenis === 'keluar' && layakToken(x)) h += '<label class="egchk"><input type="checkbox" id="eTok"' + (no.token ? ' checked' : '') + '> Tanda sebagai <b>TOKEN</b> (aset kita untuk runding)</label>';
    h += '<div class="fld"><label>' + labelNota + '</label><textarea id="eNota" rows="2" style="width:100%;font:inherit;padding:8px;border:1px solid #D3D9E6;border-radius:11px" placeholder="Catatan ringkas">' + esc(no.teks) + '</textarea></div>' +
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
        savingOn();
        apiCall('keputusan', { no_permohonan: x.no_permohonan, jenis: x.jenis, keputusan: KEP2BE[b.dataset.ek], nota: notaPack(teks, jb, tok) }).then(function (r) {
          if (!r || !r.ok) { savingOff(); alert((r && r.msg) || 'Gagal simpan keputusan'); return; }
          reset(); muat().then(function () { savingOff(); cur = x.no_permohonan; panel(); });
        }, function () { savingOff(); alert('Gagal sambung ke pelayan.'); });
      };
    });
  }

  /* ===================== LAPORAN (pivot + sebelum/selepas) ===================== */
  function laporan() {
    var m = $('mainE'), base = (cache || []).filter(tapisKat);
    var h = '<div class="tbar"><button class="btn grn" id="lapBack" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali</span></button>' +
      '<h2 style="margin:0 0 0 4px;font-size:16px">Laporan — ' + (modul === 'masuk' ? 'RUNDING' : modul.toUpperCase()) + ' · ' + (lvl === 'r' ? 'Rendah' : 'Menengah') + '</h2></div>';
    function tally(rows) { var t = { setuju: 0, kiv: 0, tidak: 0, belum: 0 }; rows.forEach(function (x) { var k = kepOf(x); t[k || 'belum']++; }); return t; }
    var tot = tally(base);
    h += '<div class="statrow">' + [['Setuju', tot.setuju, 'ok'], ['KIV', tot.kiv, 'gold'], ['Tidak', tot.tidak, 'bad'], ['Belum', tot.belum, 'd']].map(function (s) { return '<div class="statbox"><div class="chip ' + s[2] + '">' + s[0] + '</div><div class="statn">' + s[1] + '</div></div>'; }).join('') + '</div>';

    /* ikut PPD */
    h += '<section class="tcard egc-blue"><h3>Ikut PPD</h3><div style="overflow-x:auto"><table class="ttab"><thead><tr><th>PPD</th><th>Setuju</th><th>KIV</th><th>Tidak</th><th>Belum</th><th>Jumlah</th></tr></thead><tbody>';
    PPD11.forEach(function (p) { var rows = base.filter(function (x) { return ppdField(x) === p; }); if (!rows.length) return; var t = tally(rows); h += '<tr><td style="text-align:left">' + esc(p) + '</td><td>' + t.setuju + '</td><td>' + t.kiv + '</td><td>' + t.tidak + '</td><td>' + t.belum + '</td><td>' + rows.length + '</td></tr>'; });
    h += '</tbody></table></div></section>';

    /* ikut opsyen + (keluar: sebelum/selepas BSKG) */
    var ops = {}; base.forEach(function (x) { var o = (x.data && (x.data.opsyen || x.data.subjek)) || '(tiada)'; (ops[o] = ops[o] || []).push(x); });
    var isKeluar = modul === 'keluar';
    h += '<section class="tcard egc-amber"><h3>Ikut opsyen' + (isKeluar ? ' + kesan selepas keluar (BSKG negeri)' : '') + '</h3><div style="overflow-x:auto"><table class="ttab"><thead><tr><th>Opsyen</th><th>Setuju</th><th>KIV</th><th>Tidak</th><th>Belum</th>' +
      (isKeluar ? '<th>% Sebelum</th><th>% Selepas</th><th>C−B selepas</th>' : '') + '</tr></thead><tbody>';
    Object.keys(ops).sort().forEach(function (o) {
      var rows = ops[o], t = tally(rows), extra = '';
      if (isKeluar) { var bc = bcRaw(o); if (bc && bc.b > 0) { var selepasC = bc.c - t.setuju; extra = '<td>' + f2(bc.c / bc.b * 100) + '%</td><td>' + f2(selepasC / bc.b * 100) + '%</td><td>' + f2(selepasC - bc.b) + '</td>'; } else extra = '<td>-</td><td>-</td><td>-</td>'; }
      h += '<tr><td style="text-align:left">' + esc(o) + '</td><td>' + t.setuju + '</td><td>' + t.kiv + '</td><td>' + t.tidak + '</td><td>' + t.belum + '</td>' + extra + '</tr>';
    });
    h += '</tbody></table></div>' + (isKeluar ? '<p class="sub" style="margin-top:8px">% Sebelum = C/B · % Selepas = (C − bil. Setuju keluar)/B · C−B selepas = kedudukan negeri selepas pelepasan.</p>' : '') + '</section>';

    m.innerHTML = h;
    $('lapBack').onclick = function () { vw = 'ppd'; render(); };
  }

  try { var svLvl = localStorage.getItem('pgp_egt_lvl_' + ((USER && USER.emel) || '')); if (svLvl === 'r' || svLvl === 'm') lvl = svLvl; } catch (e) {}
  return { render: render, reset: reset };
})();