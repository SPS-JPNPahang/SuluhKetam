/* ===== egtukar.js — Modul eGTukar (KELUAR / MASUK / ANTARA DAERAH) =====
   PENGURUSAN GURU PAHANG (PGP) · skop global, muat ikut turutan di index.html
   Susun atur: filter tepi (gaya SULUH) + kawasan utama (kad PPD → senarai → panel detail).
   TOKEN = aset KELUAR yg PIC tahan utk runding (PIC pilih sendiri, bukan auto; tetapan = hint sahaja).
   RUNDING = tanda per-kes di MASUK (arahan khas bawa guru masuk) → sistem papar calon TOKEN utk ditawar.
   PJJ (Perkahwinan Jarak Jauh) = sistem cadang auto, PIC boleh override (PPD lebih tahu).
   Keputusan papar Setuju/KIV/Tidak; SIMPAN nilai backend lama (lepas/bersyarat/tahan).
   SIMPAN → KUNCI; tekan Kemaskini utk buka semula. Semua tanda dalam 'nota'. Backend tidak berubah. */
var EGT = (function () {
  var cache = null, cur = null, modul = 'keluar', lvl = 'r', vw = 'list';
  var fPpd = '', fAksi = '', fOps = '', fNama = '', fFlag = {}, editMode = false, pjjSel = null;
  var MODUL = [['keluar', 'KELUAR'], ['masuk', 'MASUK'], ['antara daerah', 'ANTARA DAERAH']];
  var PPD11 = ['BENTONG', 'BERA', 'CAMERON HIGHLANDS', 'JERANTUT', 'KUANTAN', 'LIPIS', 'MARAN', 'PEKAN', 'RAUB', 'ROMPIN', 'TEMERLOH'];
  var KEP = { setuju: ['SETUJU', 'ok'], tidak: ['TIDAK SETUJU', 'bad'], kiv: ['KIV', 'gold'] };
  var KEP2BE = { setuju: 'lepas', kiv: 'bersyarat', tidak: 'tahan' };
  var AKSI = [['', 'Semua'], ['belum', 'Belum'], ['setuju', 'Setuju'], ['kiv', 'KIV'], ['tidak', 'Tidak']];

  function muat() { return apiCall('egtukar', {}).then(function (r) { cache = (r.ok ? r.senarai : []) || []; return cache; }); }
  function reset() { cache = null; cur = null; vw = 'list'; }

  function katOf(x) { if (x.kategori === 'r' || x.kategori === 'm') return x.kategori; var kod = String((x.data && x.data.kod_sekolah) || '').toUpperCase(); if (/^CB/.test(kod)) return 'r'; if (/^CE/.test(kod)) return 'm'; return 'r'; }
  function notaUnpack(nota) {
    var s = String(nota || ''), o = { teks: '', jb: '', token: false, runding: false, pjj: '' }, m;
    m = s.match(/\s*\|\|JB=([A-Za-z0-9]+)/); if (m) { o.jb = m[1]; s = s.replace(m[0], ''); }
    if (/\|\|TOKEN=1/.test(s)) { o.token = true; s = s.replace(/\s*\|\|TOKEN=1/, ''); }
    if (/\|\|RND=1/.test(s)) { o.runding = true; s = s.replace(/\s*\|\|RND=1/, ''); }
    m = s.match(/\s*\|\|PJJ=([YN])/); if (m) { o.pjj = m[1]; s = s.replace(m[0], ''); }
    o.teks = s.trim(); return o;
  }
  function notaPack(teks, o) { o = o || {}; return String(teks || '') + (o.jb ? ' ||JB=' + o.jb : '') + (o.token ? ' ||TOKEN=1' : '') + (o.runding ? ' ||RND=1' : '') + (o.pjj ? ' ||PJJ=' + o.pjj : ''); }
  function kepOf(x) { var k = x.keputusan ? String(x.keputusan.keputusan || '').toLowerCase() : ''; if (k === 'lepas') k = 'setuju'; if (k === 'tahan') k = 'tidak'; if (k === 'bersyarat') k = 'kiv'; return (k === 'setuju' || k === 'tidak' || k === 'kiv') ? k : ''; }
  function notaOf(x) { return notaUnpack(x.keputusan ? x.keputusan.nota : ''); }
  function opsOf(x) { return String((x.data && (x.data.opsyen || x.data.subjek)) || '').toUpperCase().trim(); }
  function ppdOf(x) { return String((x.data && x.data.ppd_asal) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function ppdDipohonOf(x) { return String((x.data && x.data.ppd_dipohon) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function ppdField(x) { return x.jenis === 'masuk' ? ppdDipohonOf(x) : ppdOf(x); }

  function isToken(x) { return x.jenis === 'keluar' && notaOf(x).token; }
  function tokenSubjek(kt) { try { return (localStorage.getItem('pgp_egt_token_subj_' + kt) || '').split('\n').map(function (s) { return s.toUpperCase().trim(); }).filter(Boolean); } catch (e) { return []; } }
  function subjekKritikal(x) { var l = tokenSubjek(katOf(x)); if (!l.length) return false; var o = opsOf(x); return l.some(function (s) { return o.indexOf(s) > -1 || s.indexOf(o) > -1; }); }
  function tokenCalon(mRec) { var op = opsOf(mRec), kt = katOf(mRec), pp = ppdDipohonOf(mRec); if (!op) return []; return (cache || []).filter(function (x) { return x.jenis === 'keluar' && katOf(x) === kt && opsOf(x) === op && notaOf(x).token; }).sort(function (a, b) { return (ppdOf(b) === pp) - (ppdOf(a) === pp); }); }
  function padananMasuk(kRec) { var op = opsOf(kRec), kt = katOf(kRec), pp = ppdOf(kRec); if (!op) return []; return (cache || []).filter(function (x) { return x.jenis === 'masuk' && katOf(x) === kt && opsOf(x) === op; }).sort(function (a, b) { return (ppdDipohonOf(b) === pp) - (ppdDipohonOf(a) === pp); }); }

  function trInfo(kp) { try { return (typeof TR !== 'undefined' && TR.info) ? TR.info(kp) : null; } catch (e) { return null; } }
  function lantikOf(x) { if (x.jenis === 'masuk') return (x.data && x.data.tarikh_lantik) || ''; var i = trInfo(x.data && x.data.kp); return (i && i.tarikhLantik) || (x.data && x.data.tarikh_lantik) || ''; }
  function statusOf(x) { if (x.jenis === 'masuk') return ''; var i = trInfo(x.data && x.data.kp); return i ? [i.taraf, i.lantikan].filter(Boolean).join(' · ') : ''; }
  function thn(dmy) { var m = String(dmy || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m) return null; return (Date.now() - new Date(+m[3], +m[2] - 1, +m[1]).getTime()) / (365.25 * 864e5); }
  function kurang2(x) { var t = thn(lantikOf(x)); return t != null && t < 2; }
  function pasangan(x) { var pk = x.data && x.data.pasangan_kp; if (!pk) return null; return (cache || []).filter(function (y) { return y.data && y.data.kp && y.data.kp.replace(/\D/g, '') === pk; })[0] || null; }
  function kahwinOf(x) { var s = String((x.data && x.data.status_kahwin) || '').toUpperCase(); return /KAHWIN/.test(s) && !/BELUM/.test(s); }
  function pjjAuto(x) {
    if (!kahwinOf(x)) return false; var d = x.data || {};
    if (+String(d.tempoh_berasingan || '').replace(/\D/g, '') > 0) return true;
    var pn = String(d.pasangan_negeri_kerja || '').toUpperCase().trim(); if (!pn) return false;
    var home = (x.jenis === 'masuk' ? String(sv(x, 'DARI NEGERI') || '') : 'PAHANG').toUpperCase().replace(/^PPD\s+/, '').trim();
    return !!home && pn.indexOf(home) < 0 && home.indexOf(pn) < 0;
  }
  function pjjFinal(x) { var o = notaOf(x).pjj; if (o === 'Y') return true; if (o === 'N') return false; return pjjAuto(x); }

  function f2(n) { return (Math.round((+n || 0) * 100) / 100).toFixed(2); }
  function cbRaw(ops, ppd) { try { return BSKG.cbPPD(ops, ppd); } catch (e) { return null; } }
  function bcRaw(ops, ppd) { try { return BSKG.bcPPD(ops, ppd); } catch (e) { return null; } }
  function sval(st) { if (!st) return ''; var keys = Array.prototype.slice.call(arguments, 1).map(function (s) { return s.toUpperCase(); }); for (var k in st) { var ku = k.toUpperCase(); if (keys.every(function (s) { return ku.indexOf(s) > -1; })) return st[k]; } return ''; }
  function sv(x, name) { var s = x.semua; if (!s) return ''; var u = name.toUpperCase(), kk; for (kk in s) if (kk.toUpperCase() === u && s[kk]) return s[kk]; for (kk in s) if (kk.toUpperCase().indexOf(u) > -1 && s[kk]) return s[kk]; return ''; }
  function r2(label, val) { return val ? '<dt>' + esc(label) + '</dt><dd>' + esc(val) + '</dd>' : ''; }
  function kad(tajuk, ikon, cls, isi, wide) { return isi ? '<section class="tcard ' + cls + (wide ? ' wide' : '') + '"><h3><svg class="ico"><use href="#' + ikon + '"/></svg>' + tajuk + '</h3><dl class="tdl">' + isi + '</dl></section>' : ''; }
  function kepBadge(k) { if (!k) return '<span class="chip d">Belum diputus</span>'; var l = KEP[k]; return '<span class="chip ' + l[1] + '">' + l[0] + '</span>'; }
  function trOpen(kp) { try { var r = TR.kpSet()[String(kp || '').replace(/\D/g, '')]; if (r != null) TR.buka(r); else alert('Guru ini tiada dalam data eOperasi (mungkin dari luar Pahang).'); } catch (e) { alert('Tracer tidak tersedia.'); } }

  function savingOn() { if (document.getElementById('egSaving')) return; var o = document.createElement('div'); o.id = 'egSaving'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:9999'; o.innerHTML = '<div style="background:#fff;color:#1c2330;padding:16px 22px;border-radius:12px;font-weight:700;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.3)"><span class="spin"></span>Sedang kemaskini keputusan…</div>'; document.body.appendChild(o); }
  function savingOff() { var o = document.getElementById('egSaving'); if (o) o.parentNode.removeChild(o); }

  /* ====== penapisan ====== */
  function halaTuju(x) {
    var d = x.data || {};
    if (x.jenis === 'antara daerah') return (d.ppd_asal || '-') + ' → ' + (d.ppd_dipohon || '-');
    if (x.jenis === 'masuk') return 'dari ' + (sv(x, 'DARI NEGERI') || '?') + ' → mohon ' + (d.ppd_dipohon || '-');
    return '→ ' + (d.ke_negeri || sv(x, 'KE NEGERI') || '?') + (d.ppd_dipohon ? ' · ' + d.ppd_dipohon : '');
  }
  function kepFilt(x) { var k = kepOf(x); return fAksi === '' || (fAksi === 'belum' ? !k : k === fAksi); }
  function flagMatch(x) {
    if (fFlag.token && !isToken(x)) return false;
    if (fFlag.k2 && !kurang2(x)) return false;
    if (fFlag.pas && !(pasangan(x) || (x.data && x.data.pasangan_kp))) return false;
    if (fFlag.pjj && !pjjFinal(x)) return false;
    if (fFlag.rund && !(x.jenis === 'masuk' && notaOf(x).runding)) return false;
    return true;
  }
  function baseList() {
    var oU = fOps.toUpperCase(), nU = fNama.toUpperCase();
    return (cache || []).filter(function (x) {
      return x.jenis === modul && katOf(x) === lvl && kepFilt(x) && flagMatch(x) &&
        (!oU || opsOf(x).indexOf(oU) > -1) &&
        (!nU || String((x.data && x.data.nama) || '').toUpperCase().indexOf(nU) > -1);
    });
  }

  /* ===================== PAPARAN ===================== */
  function render() {
    var m = $('mainE');
    if (!USER || USER.peranan !== 'admin') { m.innerHTML = '<div class="empty">Tiada akses.</div>'; return; }
    if (!cache) { m.innerHTML = '<div class="hero"><div class="spin"></div><h2>Memuat eGTukar…</h2></div>'; muat().then(render); return; }
    m.innerHTML = '<div class="egwrap">' + sideHTML() + '<div class="egmain" id="egMain"></div></div>';
    wireSide();
    renderMain();
  }
  function sideHTML() {
    var kira = {}; MODUL.forEach(function (mm) { kira[mm[0]] = (cache || []).filter(function (x) { return x.jenis === mm[0] && katOf(x) === lvl; }).length; });
    var seg = function (arr, val, attr) { return '<div class="seg">' + arr.map(function (a) { return '<button class="sgb' + (a[0] === val ? ' on' : '') + '" ' + attr + '="' + a[0] + '" type="button">' + a[1] + '</button>'; }).join('') + '</div>'; };
    var h = '<aside class="egside"><div class="panel flt2"><h3 class="flthd">TAPISAN eGTUKAR</h3>';
    h += '<div class="fld"><label>JENIS</label>' + seg(MODUL.map(function (mm) { return [mm[0], mm[1] + ' (' + (kira[mm[0]] || 0) + ')']; }), modul, 'data-mod') + '</div>';
    h += '<div class="fld"><label>KATEGORI</label>' + seg([['r', 'Rendah'], ['m', 'Menengah']], lvl, 'data-lvl') + '</div>';
    h += '<div class="fld"><label>PPD</label><select id="egPpd"><option value="">Semua PPD</option>' + PPD11.map(function (p) { return '<option' + (p === fPpd ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="fld"><label>TINDAKAN</label><select id="egAksi">' + AKSI.map(function (a) { return '<option value="' + a[0] + '"' + (a[0] === fAksi ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select></div>';
    h += '<div class="fld"><label>CARI OPSYEN</label><input type="search" id="egOps" placeholder="Taip opsyen…" value="' + esc(fOps) + '" autocomplete="off"></div>';
    h += '<div class="fld"><label>CARI NAMA</label><input type="search" id="egNama" placeholder="Taip nama guru…" value="' + esc(fNama) + '" autocomplete="off"></div>';
    h += '<div class="fld"><label>TAPIS TAMBAHAN</label><div class="kats egflags">' +
      '<label><input type="checkbox" data-flag="token"' + (fFlag.token ? ' checked' : '') + '>TOKEN sahaja</label>' +
      '<label><input type="checkbox" data-flag="pjj"' + (fFlag.pjj ? ' checked' : '') + '>PJJ</label>' +
      '<label><input type="checkbox" data-flag="pas"' + (fFlag.pas ? ' checked' : '') + '>Ada pasangan</label>' +
      '<label><input type="checkbox" data-flag="k2"' + (fFlag.k2 ? ' checked' : '') + '>Khidmat &lt;2 thn</label>' +
      (modul === 'masuk' ? '<label><input type="checkbox" data-flag="rund"' + (fFlag.rund ? ' checked' : '') + '>Perlu runding</label>' : '') +
      '</div></div>';
    h += '<button class="reset" id="egReset" type="button">↺ Set semula tapisan</button>';
    h += '<button class="btn pri" id="egLap" type="button" style="width:100%;margin-top:8px;justify-content:center"><svg class="ico"><use href="#i-book"/></svg> Laporan</button>';
    return h + '</div></aside>';
  }
  function wireSide() {
    var m = $('mainE');
    m.querySelectorAll('[data-mod]').forEach(function (b) { b.onclick = function () { modul = b.dataset.mod; cur = null; fPpd = ''; vw = 'list'; render(); }; });
    m.querySelectorAll('[data-lvl]').forEach(function (b) { b.onclick = function () { lvl = b.dataset.lvl; cur = null; fPpd = ''; try { localStorage.setItem('pgp_egt_lvl_' + ((USER && USER.emel) || ''), lvl); } catch (e) {} render(); }; });
    $('egPpd').onchange = function () { fPpd = this.value; cur = null; vw = 'list'; renderMain(); };
    $('egAksi').onchange = function () { fAksi = this.value; renderMain(); };
    $('egReset').onclick = function () { fPpd = ''; fAksi = ''; fOps = ''; fNama = ''; fFlag = {}; cur = null; vw = 'list'; render(); };
    $('egLap').onclick = function () { vw = 'lap'; cur = null; renderMain(); };
    m.querySelectorAll('[data-flag]').forEach(function (c) { c.onchange = function () { fFlag[c.dataset.flag] = c.checked; renderMain(); }; });
    var oEl = $('egOps'); if (oEl) oEl.oninput = function () { fOps = this.value; var p = this.selectionStart; renderMain(); var n = $('egOps'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } };
    var nEl = $('egNama'); if (nEl) nEl.oninput = function () { fNama = this.value; var p = this.selectionStart; renderMain(); var n = $('egNama'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } };
  }
  function renderMain() {
    if (vw === 'lap') { laporan(); return; }
    if (cur) { panel(); return; }
    var base = baseList();
    if (!fPpd) gridPPD(base); else senarai(base.filter(function (x) { return ppdField(x) === fPpd; }));
  }

  function gridPPD(base) {
    var h = '<p class="hint">Klik kad PPD untuk senarai pemohon. Merah = ada yang belum diambil tindakan. Guna tapisan di kiri untuk perhalusi.</p><div class="ppdgrid">';
    PPD11.forEach(function (p) {
      var rows = base.filter(function (x) { return ppdField(x) === p; });
      if (!rows.length) { h += '<div class="ppdcard ppd-kosong"><b>' + esc(p) + '</b><span>0 permohonan</span></div>'; return; }
      var belum = rows.filter(function (x) { return !kepOf(x); }).length;
      h += '<button class="ppdcard ' + (belum ? 'ppd-red' : 'ppd-blue') + '" type="button" data-ppd="' + esc(p) + '"><b>' + esc(p) + '</b>' +
        '<span>' + rows.length + ' permohonan</span><em>' + (belum ? belum + ' belum tindakan' : 'Semua selesai') + '</em></button>';
    });
    $('egMain').innerHTML = h + '</div>';
    $('egMain').querySelectorAll('[data-ppd]').forEach(function (b) { b.onclick = function () { fPpd = b.dataset.ppd; var s = $('egPpd'); if (s) s.value = fPpd; renderMain(); }; });
  }

  function senarai(list) {
    list = list.slice().sort(function (a, b) { return (+((b.data && b.data.wajaran) || 0)) - (+((a.data && a.data.wajaran) || 0)); });   // wajaran tertinggi dahulu
    var h = '<div class="tbar"><button class="btn grn" id="egBackPpd" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kad PPD</span></button>' +
      '<h2 style="margin:0 0 0 4px;font-size:16px">' + esc(fPpd) + ' · ' + list.length + ' pemohon</h2></div>';
    if (!list.length) { h += '<div class="empty">Tiada permohonan untuk tapisan ini.</div>'; $('egMain').innerHTML = h; var b0 = $('egBackPpd'); if (b0) b0.onclick = function () { fPpd = ''; var s = $('egPpd'); if (s) s.value = ''; renderMain(); }; return; }
    h += '<div class="tlist">' + list.map(function (x) {
      var d = x.data || {}, k = kepOf(x), tag = '';
      if (isToken(x)) tag += '<span class="chip gold">TOKEN</span> ';
      if (x.jenis === 'masuk' && notaOf(x).runding) tag += '<span class="chip ln">RUNDING</span> ';
      if (modul === 'keluar' && padananMasuk(x).length) tag += '<span class="chip ln">↔ padanan masuk</span> ';
      if (pjjFinal(x)) tag += '<span class="chip p">PJJ</span> ';
      if (pasangan(x) || d.pasangan_kp) tag += '<span class="chip p">👫</span> ';
      if (kurang2(x)) tag += '<span class="chip red">&lt;2 thn</span> ';
      if (d.wajaran) tag += '<span class="chip d">wajaran ' + esc(d.wajaran) + '</span> ';
      return '<button class="tres' + (k ? ' st-' + k : '') + '" type="button" data-eno="' + esc(x.no_permohonan) + '"><b>' + esc(d.nama || x.no_permohonan) + '</b>' +
        '<span>' + esc(x.no_permohonan) + ' · ' + esc(d.opsyen || d.subjek || '') + '</span>' +
        '<span>' + esc(halaTuju(x)) + '</span>' +
        '<em>' + kepBadge(k) + ' ' + tag + '</em></button>';
    }).join('') + '</div>';
    $('egMain').innerHTML = h;
    var b = $('egBackPpd'); if (b) b.onclick = function () { fPpd = ''; var s = $('egPpd'); if (s) s.value = ''; renderMain(); };
    $('egMain').querySelectorAll('[data-eno]').forEach(function (bt) { bt.onclick = function () { cur = bt.dataset.eno; editMode = false; pjjSel = null; renderMain(); }; });
  }

  function bsLine(d) {
    var ops = d.opsyen || d.subjek, dcb = cbRaw(ops, d.ppd_asal), ncb = cbRaw(ops), s = '';
    if (dcb != null) s += '<dt>Daerah (' + esc(d.ppd_asal || '-') + ')</dt><dd>' + (dcb < 0 ? '' : '+') + f2(dcb) + '</dd>';
    if (ncb != null) s += '<dt>Negeri (Pahang)</dt><dd>' + (ncb < 0 ? '' : '+') + f2(ncb) + '</dd>';
    return s || '<dt>-</dt><dd>Tiada padanan BSKG</dd>';
  }

  /* ===================== PANEL DETAIL ===================== */
  function panel() {
    var x = (cache || []).filter(function (y) { return y.no_permohonan === cur; })[0]; if (!x) { cur = null; renderMain(); return; }
    var d = x.data || {}, st = x.status || {}, k = kepOf(x), no = notaOf(x), jenis = x.jenis;
    var pas = pasangan(x), stat = statusOf(x), tl = lantikOf(x), k2 = kurang2(x), g = function (n) { return sv(x, n); };
    var kahwin = kahwinOf(x), pjj = pjjFinal(x), locked = !!k && !editMode;

    var h = '<div class="tbar"><button class="btn grn" id="eBack" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali</span></button>' +
      (jenis !== 'masuk' ? '<button class="btn ghost" id="eTracer" type="button"><svg class="ico"><use href="#i-user"/></svg><span>Buka Tracer</span></button>' : '') + '</div>';
    h += '<section class="thead"><div class="av">' + esc((String(d.nama || '?').match(/\b\w/g) || ['?']).slice(0, 2).join('')) + '</div><div class="ti">' +
      '<h2>' + esc(d.nama || x.no_permohonan) + '</h2>' +
      '<div class="sub">' + esc(x.no_permohonan) + ' · ' + esc(jenis).toUpperCase() + ' · ' + (katOf(x) === 'r' ? 'Rendah' : 'Menengah') + '</div>' +
      '<div class="htuju2">Hala tuju: <b>' + esc(halaTuju(x)) + '</b></div>' +
      '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' + kepBadge(k) +
      (isToken(x) ? '<span class="chip gold">TOKEN</span>' : '') +
      (jenis === 'masuk' && no.runding ? '<span class="chip ln">RUNDING</span>' : '') +
      (pjj ? '<span class="chip p">PJJ</span>' : '') +
      (pas ? '<span class="chip p">👫 Permohonan bersama</span>' : '') +
      (k2 ? '<span class="chip red">Khidmat &lt; 2 tahun</span>' : '') + '</div></div></section>';

    var cards = '';
    cards += kad('Pemohon', 'i-user', 'egc-blue', r2('Nama', d.nama) + r2('No. KP', d.kp) + r2('Jantina', g('JANTINA')) + r2('Bangsa / Agama', [g('BANGSA'), g('AGAMA')].filter(Boolean).join(' · ')) + r2('Status kahwin', d.status_kahwin));
    cards += kad('Jawatan & perkhidmatan', 'i-brief', 'egc-amber', r2('Gred jawatan', d.gred) + r2('Jawatan utama', d.jawatan_utama) + r2('Jenis guru', d.jenis_guru) + r2('Taraf / status', stat) + r2('Tarikh lantikan', tl) + (k2 ? '<dt>Amaran</dt><dd class="bad">Khidmat &lt; 2 tahun</dd>' : '') + r2('Lama di negeri (bln)', d.lama_negeri) + r2('Lama di daerah (bln)', d.lama_daerah));
    cards += kad('Sekolah asal', 'i-home', 'egc-teal', r2('Nama sekolah', d.sekolah_asal) + r2('Kod', d.kod_sekolah) + r2('PPD asal', d.ppd_asal) + r2('Jenis sekolah', d.jenis_sek));
    var hala = (jenis === 'antara daerah')
      ? r2('Dari PPD', d.ppd_asal) + r2('Ke PPD', d.ppd_dipohon) + r2('Ke PPD 2', d.ke_ppd2) + r2('Persetujuan tukar PPD', d.persetujuan_ppd)
      : (jenis === 'masuk')
        ? r2('Dari negeri', g('DARI NEGERI')) + r2('PPD dipohon (Pahang)', d.ppd_dipohon) + r2('PPD dipohon 2', d.ke_ppd2) + r2('Persetujuan tukar PPD', d.persetujuan_ppd)
        : r2('Ke negeri', d.ke_negeri) + r2('PPD dipohon', d.ppd_dipohon) + r2('PPD dipohon 2', d.ke_ppd2) + r2('Persetujuan tukar PPD', d.persetujuan_ppd);
    cards += kad('Hala tuju & permohonan', 'i-up', 'egc-coral', hala + r2('Setuju bawa pasangan', d.setuju_bawa) + r2('Tarikh tamat permohonan', d.tarikh_tamat));
    cards += kad('Akademik', 'i-book', 'egc-purple', r2('Opsyen dominan', d.opsyen) + r2('Opsyen 1', d.opsyen1) + r2('Opsyen 2', d.opsyen2) + r2('Pengkhususan', d.pengkhususan) + r2('Kelulusan ikhtisas', d.kelulusan) + r2('Subjek diajar', d.subjek), true);
    cards += kad('Sebab & wajaran', 'i-brief', 'egc-gray', r2('Alasan', d.alasan || g('ALASAN 1')) + r2('Skor wajaran', d.wajaran) + r2('Catatan / justifikasi', d.catatan || g('CATATAN')), true);
    if (kahwin || d.pasangan_kp || pas) cards += kad('Suami / isteri', 'i-pas', 'egc-pink', r2('Nama pasangan', d.pasangan_nama) + r2('No. KP pasangan', d.pasangan_kp) + r2('Pekerjaan', d.pasangan_kerja) + r2('Negeri bertugas', d.pasangan_negeri_kerja) + r2('Tarikh kahwin', d.tarikh_kahwin) + r2('Tempoh berasingan (bln)', d.tempoh_berasingan) + (pas ? '<dt>Permohonan bersama</dt><dd>' + esc(pas.data.nama || pas.no_permohonan) + ' (' + esc(pas.jenis) + ')</dd>' : ''), true);
    if (jenis !== 'masuk') cards += kad('Impak BSKG (C−B)', 'i-book', 'egc-green', bsLine(d), true);
    var pant = (jenis === 'keluar') ? r2('Negeri penerima', sval(st, 'PELULUS MASUK')) + r2('Pelulus keluar', sval(st, 'PELULUS KELUAR')) + r2('Pengesah', sval(st, 'PENGESAH'))
      : (jenis === 'masuk') ? r2('Negeri asal (pelulus)', sval(st, 'PELULUS KELUAR')) + r2('Pengesah KPM', sval(st, 'PENGESAH KPM 1'))
        : r2('Pengesah (PPD asal)', sval(st, 'PENGESAH')) + r2('Penyemak AD', sval(st, 'PENYEMAK ANTARA DAERAH')) + r2('PPD penerima', sval(st, 'PPD PENERIMA'));
    cards += kad('Status rasmi eOperasi (pantau)', 'i-lock', 'egc-gray', pant || '<dt>-</dt><dd>-</dd>', true);
    h += '<div class="tgrid2">' + cards + '</div>';

    /* bantuan padanan */
    if (jenis === 'keluar') {
      var pm = padananMasuk(x);
      if (pm.length) h += '<section class="tcard egc-gold wide"><h3><svg class="ico"><use href="#i-brief"/></svg>Padanan di MASUK (opsyen sama) — guru ini berpotensi jadi TOKEN</h3><dl class="tdl">' +
        pm.slice(0, 6).map(function (y) { return '<dt>' + esc((y.data && y.data.nama) || y.no_permohonan) + '</dt><dd>nak ke ' + esc((y.data && y.data.ppd_dipohon) || '-') + (ppdDipohonOf(y) === ppdOf(x) ? ' <b>(PPD sama ✓)</b>' : '') + '</dd>'; }).join('') + '</dl></section>';
    }

    /* ======= KEPUTUSAN PIC ======= */
    if (locked) {
      h += '<section class="tcard egc-green wide egdone"><div class="lockbar"><div class="st">🔒 Keputusan: ' + kepBadge(k) +
        (isToken(x) ? ' <span class="chip gold">TOKEN</span>' : '') + (jenis === 'masuk' && no.runding ? ' <span class="chip ln">RUNDING' + (no.jb ? ' → ' + esc(no.jb) : '') + '</span>' : '') +
        ' <span class="chip ' + (pjj ? 'p' : 'd') + '">PJJ: ' + (pjj ? 'Ya' : 'Tidak') + (no.pjj ? ' (PIC)' : ' (auto)') + '</span></div>' +
        '<button class="btn pri" id="eEdit" type="button"><svg class="ico"><use href="#i-up"/></svg><span>Kemaskini</span></button></div>' +
        (no.teks ? '<p class="sub" style="margin-top:8px">Nota: <i>' + esc(no.teks) + '</i></p>' : '') +
        '<p class="sub" style="margin-top:4px">Keputusan dikunci. Tekan Kemaskini untuk ubah.</p></section>';
    } else {
      h += '<section class="tcard egc-green wide"><h3><svg class="ico"><use href="#i-brief"/></svg>Keputusan SPS (PIC)</h3>';
      /* PJJ (Perkahwinan Jarak Jauh) — auto + override */
      var ps = (pjjSel != null) ? pjjSel : (no.pjj || '');
      var pjjShown = ps === 'Y' ? true : ps === 'N' ? false : pjjAuto(x);
      h += '<div class="fld"><label>STATUS PJJ (Perkahwinan Jarak Jauh) — cadangan sistem: <b>' + (pjjAuto(x) ? 'Ya' : 'Tidak') + '</b></label><div class="seg egpjj">' +
        '<button class="sgb' + (ps === '' ? ' on' : '') + '" data-pjj="" type="button">Auto (' + (pjjAuto(x) ? 'Ya' : 'Tidak') + ')</button>' +
        '<button class="sgb' + (ps === 'Y' ? ' on' : '') + '" data-pjj="Y" type="button">Ya (PPD sah)</button>' +
        '<button class="sgb' + (ps === 'N' ? ' on' : '') + '" data-pjj="N" type="button">Tidak</button></div></div>';
      /* TOKEN (keluar) — milik PIC */
      if (jenis === 'keluar') h += '<label class="egchk"><input type="checkbox" id="eTok"' + (no.token ? ' checked' : '') + '> Tanda sebagai <b>TOKEN</b> (aset kita untuk runding)' + (subjekKritikal(x) ? ' <span class="chip gold">opsyen kritikal</span>' : '') + '</label>';
      /* RUNDING (masuk) — tick per-kes */
      if (jenis === 'masuk') {
        var cal = tokenCalon(x);
        h += '<label class="egchk"><input type="checkbox" id="eRnd"' + (no.runding ? ' checked' : '') + '> <b>Perlu RUNDING</b> (arahan khas — tawar token kepada negeri asal)</label>' +
          '<div class="fld" id="eRndBox"' + (no.runding ? '' : ' style="display:none"') + '><label>Token KELUAR untuk ditawar (opsyen sama)</label><select id="eJB"><option value="">— Tiada —</option>' +
          cal.map(function (y) { return '<option value="' + esc(y.no_permohonan) + '"' + (no.jb === y.no_permohonan ? ' selected' : '') + '>' + esc((y.data && y.data.nama) || y.no_permohonan) + ' · ' + esc((y.data && y.data.ppd_asal) || '') + (ppdOf(y) === ppdDipohonOf(x) ? ' (PPD sama)' : '') + '</option>'; }).join('') +
          '</select>' + (cal.length ? '<p class="sub" style="margin-top:6px">⚠️ Guru token yg ditawar perlu <b>ditahan dulu (jangan lulus)</b> sehingga mesyuarat.</p>' : '<p class="sub" style="margin-top:6px">Belum ada guru KELUAR ditanda TOKEN (opsyen sama). Tanda di modul KELUAR dahulu.</p>') + '</div>';
      }
      h += '<div class="fld"><label>Nota / justifikasi (pilihan)</label><textarea id="eNota" rows="2" placeholder="Catatan ringkas">' + esc(no.teks) + '</textarea></div>' +
        '<div class="acts" style="margin-top:10px">' +
        '<button class="btn ' + (k === 'setuju' ? 'grn' : 'ghost') + '" data-ek="setuju" type="button">SETUJU</button>' +
        '<button class="btn ' + (k === 'kiv' ? 'gold' : 'ghost') + '" data-ek="kiv" type="button">KIV</button>' +
        '<button class="btn ' + (k === 'tidak' ? 'red' : 'ghost') + '" data-ek="tidak" type="button">TIDAK SETUJU</button></div>' +
        '<p class="sub" style="margin-top:8px">Tekan satu keputusan → <b>SIMPAN & KUNCI</b>.</p></section>';
    }

    $('egMain').innerHTML = h;
    $('eBack').onclick = function () { cur = null; editMode = false; pjjSel = null; renderMain(); };
    if ($('eTracer')) $('eTracer').onclick = function () { trOpen(d.kp); };
    if ($('eEdit')) $('eEdit').onclick = function () { editMode = true; pjjSel = null; panel(); };
    $('egMain').querySelectorAll('[data-pjj]').forEach(function (b) { b.onclick = function () { pjjSel = b.dataset.pjj; panel(); }; });
    var rnd = $('eRnd'); if (rnd) rnd.onchange = function () { var bx = $('eRndBox'); if (bx) bx.style.display = this.checked ? '' : 'none'; };
    $('egMain').querySelectorAll('[data-ek]').forEach(function (b) {
      b.onclick = function () {
        var teks = ($('eNota') || {}).value || '', jb = ($('eJB') || {}).value || '', tok = $('eTok') ? $('eTok').checked : notaOf(x).token,
          rund = $('eRnd') ? $('eRnd').checked : notaOf(x).runding, pj = (pjjSel != null) ? pjjSel : notaOf(x).pjj;
        if (!rund) jb = '';
        savingOn();
        apiCall('keputusan', { no_permohonan: x.no_permohonan, jenis: x.jenis, keputusan: KEP2BE[b.dataset.ek], nota: notaPack(teks, { jb: jb, token: tok, runding: rund, pjj: pj }) }).then(function (r) {
          if (!r || !r.ok) { savingOff(); alert((r && r.msg) || 'Gagal simpan keputusan'); return; }
          reset_keep(); muat().then(function () { savingOff(); cur = x.no_permohonan; editMode = false; pjjSel = null; renderMain(); });
        }, function () { savingOff(); alert('Gagal sambung ke pelayan.'); });
      };
    });
  }
  function reset_keep() { cache = null; }   /* muat semula data (tiada cache) tanpa tukar paparan */

  /* ===================== LAPORAN (pivot + sebelum/selepas) ===================== */
  function laporan() {
    var base = (cache || []).filter(function (x) { return x.jenis === modul && katOf(x) === lvl; });
    var h = '<div class="tbar"><button class="btn grn" id="lapBack" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali</span></button>' +
      '<h2 style="margin:0 0 0 4px;font-size:16px">Laporan — ' + modul.toUpperCase() + ' · ' + (lvl === 'r' ? 'Rendah' : 'Menengah') + '</h2></div>';
    function tally(rows) { var t = { setuju: 0, kiv: 0, tidak: 0, belum: 0 }; rows.forEach(function (x) { var k = kepOf(x); t[k || 'belum']++; }); return t; }
    var tot = tally(base);
    h += '<div class="statrow">' + [['Setuju', tot.setuju, 'ok'], ['KIV', tot.kiv, 'gold'], ['Tidak', tot.tidak, 'bad'], ['Belum', tot.belum, 'd']].map(function (s) { return '<div class="statbox"><div class="chip ' + s[2] + '">' + s[0] + '</div><div class="statn">' + s[1] + '</div></div>'; }).join('') + '</div>';
    h += '<section class="tcard egc-blue wide"><h3>Ikut PPD</h3><div style="overflow-x:auto"><table class="ttab"><thead><tr><th>PPD</th><th>Setuju</th><th>KIV</th><th>Tidak</th><th>Belum</th><th>Jumlah</th></tr></thead><tbody>';
    PPD11.forEach(function (p) { var rows = base.filter(function (x) { return ppdField(x) === p; }); if (!rows.length) return; var t = tally(rows); h += '<tr><td style="text-align:left">' + esc(p) + '</td><td>' + t.setuju + '</td><td>' + t.kiv + '</td><td>' + t.tidak + '</td><td>' + t.belum + '</td><td>' + rows.length + '</td></tr>'; });
    h += '</tbody></table></div></section>';
    var ops = {}; base.forEach(function (x) { var o = (x.data && (x.data.opsyen || x.data.subjek)) || '(tiada)'; (ops[o] = ops[o] || []).push(x); });
    var isKeluar = modul === 'keluar';
    h += '<section class="tcard egc-amber wide"><h3>Ikut opsyen' + (isKeluar ? ' + % pengisian negeri (sebelum → selepas keluar)' : '') + '</h3><div style="overflow-x:auto"><table class="ttab"><thead><tr><th>Opsyen</th><th>Setuju</th><th>KIV</th><th>Tidak</th><th>Belum</th>' +
      (isKeluar ? '<th>% Sebelum</th><th>% Selepas</th><th>C−B selepas</th>' : '') + '</tr></thead><tbody>';
    Object.keys(ops).sort().forEach(function (o) {
      var rows = ops[o], t = tally(rows), extra = '';
      if (isKeluar) { var bc = bcRaw(o); if (bc && bc.b > 0) { var selepasC = bc.c - t.setuju; extra = '<td>' + f2(bc.c / bc.b * 100) + '%</td><td>' + f2(selepasC / bc.b * 100) + '%</td><td>' + f2(selepasC - bc.b) + '</td>'; } else extra = '<td>-</td><td>-</td><td>-</td>'; }
      h += '<tr><td style="text-align:left">' + esc(o) + '</td><td>' + t.setuju + '</td><td>' + t.kiv + '</td><td>' + t.tidak + '</td><td>' + t.belum + '</td>' + extra + '</tr>';
    });
    h += '</tbody></table></div>' + (isKeluar ? '<p class="sub" style="margin-top:8px">% Sebelum = C/B · % Selepas = (C − bil. Setuju)/B · C−B selepas = kedudukan negeri selepas pelepasan.</p>' : '') + '</section>';
    $('egMain').innerHTML = h;
    $('lapBack').onclick = function () { vw = 'list'; renderMain(); };
  }

  try { var svLvl = localStorage.getItem('pgp_egt_lvl_' + ((USER && USER.emel) || '')); if (svLvl === 'r' || svLvl === 'm') lvl = svLvl; } catch (e) {}
  return { render: render, reset: reset };
})();