/* ===== egtukar.js — Modul eGTukar (KELUAR / MASUK / ANTARA DAERAH) =====
   PENGURUSAN GURU PAHANG (PGP) · skop global, muat ikut turutan di index.html
   Paparan: bar atas (jenis/kategori/cari) + laci tapisan boleh-sorok + JADUAL akordion ikut PPD
            → klik nama → panel butiran + Keputusan SPS.
   TOKEN  = aset KELUAR yg PIC tanda sendiri utk runding (manual sepenuhnya; tiada tetapan/auto).
   RUNDING= tanda per-kes di MASUK; PIC pilih calon TOKEN keluar (opsyen sama) sbg sasaran.
   PJJ    = Perkahwinan Jarak Jauh = berkahwin + tempoh berasingan > 0; PIC boleh override Ya/Tidak.
   Keputusan papar LULUS/KIV/TIDAK; SIMPAN nilai backend lama (lepas/bersyarat/tahan).
   Multi-PIC: backend simpan Pegawai+Tarikh & kunci tulisan; frontend papar siapa & amaran tindih.
   SIMPAN → KUNCI; Kemaskini utk buka. Cache tempatan (muat pantas) + butang Muat semula. Backend tidak berubah. */
var EGT = (function () {
  var CKEY = 'pgp_egt_cache_v1';
  var cache = null, cur = null, modul = 'keluar', lvl = 'r', vw = 'list';
  var fPpd = '', fAksi = '', fOpsSet = {}, fQ = '', fFlag = {}, editMode = false, pjjSel = null;
  var openPpd = {}, fltOpen = false, nView = 'ppd', sortCol = 'wajaran', sortDir = -1, cadOps = '', jbSel = null, fSesi = null, fWajMin = 0, fWajMax = 1e9, fOpsOpen = false, fExtOpen = false;
  var MODUL = [['keluar', 'KELUAR'], ['masuk', 'MASUK'], ['antara daerah', 'ANTARA DAERAH']];
  var PPD11 = ['BENTONG', 'BERA', 'CAMERON HIGHLANDS', 'JERANTUT', 'KUANTAN', 'LIPIS', 'MARAN', 'PEKAN', 'RAUB', 'ROMPIN', 'TEMERLOH'];
  function normPpd(p) { p = String(p || '').toUpperCase().replace(/^PPD\s+/, '').replace(/^KUALA\s+/, '').replace(/\s+/g, ' ').trim(); if (/CAMERON/.test(p)) return 'CAMERON HIGHLANDS'; if (PPD11.indexOf(p) > -1) return p; for (var i = 0; i < PPD11.length; i++) if (p && (p.indexOf(PPD11[i]) > -1 || PPD11[i].indexOf(p) > -1)) return PPD11[i]; return p; }
  var KEP = { setuju: ['LULUS', 'ok'], tidak: ['TIDAK', 'bad'], kiv: ['KIV', 'gold'] };
  var KEP2BE = { setuju: 'lepas', kiv: 'bersyarat', tidak: 'tahan' };
  var AKSI = [['', 'Semua'], ['belum', 'Belum'], ['setuju', 'Lulus'], ['kiv', 'KIV'], ['tidak', 'Tidak']];

  /* ---- cache tempatan + muat ---- */
  function saveCache() { try { localStorage.setItem(CKEY, JSON.stringify(cache)); } catch (e) {} }
  function loadCache() { try { var s = localStorage.getItem(CKEY); if (s) { var a = JSON.parse(s); if (a && a.length !== undefined) return a; } } catch (e) {} return null; }
  function muat() { return apiCall('egtukar', {}).then(function (r) { cache = (r.ok ? r.senarai : []) || []; saveCache(); return cache; }); }
  function muatPaksa() { cache = null; try { localStorage.removeItem(CKEY); } catch (e) {} render(); }
  function reset() { cache = null; cur = null; vw = 'list'; fSesi = null; try { localStorage.removeItem(CKEY); } catch (e) {} }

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
  function kepInfo(x) { var q = x.keputusan || {}; return { pegawai: q.pegawai || '', tarikh: q.tarikh || '', semak: q.semak_semula ? 1 : 0, semakNota: q.semak_nota || '' }; }
  function recOf(no) { return (cache || []).filter(function (y) { return y.no_permohonan === no; })[0] || null; }
  function opsOf(x) { return String((x.data && (x.data.opsyen || x.data.subjek)) || '').toUpperCase().trim(); }
  function ppdOf(x) { return String((x.data && x.data.ppd_asal) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function ppdDipohonOf(x) { return String((x.data && x.data.ppd_dipohon) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function ppdField(x) { return normPpd(x.jenis === 'masuk' ? ppdDipohonOf(x) : ppdOf(x)); }
  function waj(x) { return +((x.data && x.data.wajaran) || 0) || 0; }
  function egWmax() { var mx = 0; (cache || []).forEach(function (x) { if (x.jenis === modul && katOf(x) === lvl && (fSesi === null || (x.sesi || '') === fSesi)) { var w = waj(x); if (w > mx) mx = w; } }); return Math.max(100, Math.ceil(mx / 10) * 10); }

  function isToken(x) { return x.jenis === 'keluar' && notaOf(x).token; }
  // RUNDING ikut NEGERI: calon = guru KELUAR Pahang BERTANDA TOKEN + DITAHAN yg nak ke negeri ASAL si-masuk.
  // SYARAT: token + keputusan TIDAK + kategori sama + negeri tuju sama + opsyen sama. PPD sama = keutamaan (bukan syarat).
  function tokenCalon(mRec) { var neg = dariNeg(mRec), kt = katOf(mRec), op = opsOf(mRec), pp = ppdDipohonOf(mRec); if (!neg || !op) return []; return (cache || []).filter(function (x) { return x.jenis === 'keluar' && notaOf(x).token && kepOf(x) === 'tidak' && katOf(x) === kt && keNeg(x) === neg && opsOf(x) === op && (x.sesi || '') === (mRec.sesi || ''); }).sort(function (a, b) { return (ppdOf(b) === pp) - (ppdOf(a) === pp) || waj(b) - waj(a); }); }
  // Cadangan di KELUAR: guru MASUK yg datang dari negeri yg guru keluar ini nak tuju.
  function padananMasuk(kRec) { var neg = keNeg(kRec), kt = katOf(kRec), op = opsOf(kRec); if (!neg) return []; return (cache || []).filter(function (x) { return x.jenis === 'masuk' && katOf(x) === kt && dariNeg(x) === neg && (x.sesi || '') === (kRec.sesi || ''); }).sort(function (a, b) { return (opsOf(b) === op) - (opsOf(a) === op) || waj(b) - waj(a); }); }
  function ditawarUntuk(kRec) { return (cache || []).filter(function (x) { return x.jenis === 'masuk' && notaOf(x).jb === kRec.no_permohonan; }); }

  function trInfo(kp) { try { return (typeof TR !== 'undefined' && TR.info) ? TR.info(kp) : null; } catch (e) { return null; } }
  function lantikOf(x) { if (x.jenis === 'masuk') return (x.data && x.data.tarikh_lantik) || ''; var i = trInfo(x.data && x.data.kp); return (i && i.tarikhLantik) || (x.data && x.data.tarikh_lantik) || ''; }
  function statusOf(x) { if (x.jenis === 'masuk') return ''; var i = trInfo(x.data && x.data.kp); return i ? [i.taraf, i.lantikan].filter(Boolean).join(' · ') : ''; }
  function thn(dmy) { var m = String(dmy || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m) return null; return (Date.now() - new Date(+m[3], +m[2] - 1, +m[1]).getTime()) / (365.25 * 864e5); }
  function kurang2(x) { var t = thn(lantikOf(x)); return t != null && t < 2; }
  function pasangan(x) { var pk = x.data && x.data.pasangan_kp; if (!pk) return null; return (cache || []).filter(function (y) { return y.data && y.data.kp && y.data.kp.replace(/\D/g, '') === pk; })[0] || null; }
  function kahwinOf(x) { var s = String((x.data && x.data.status_kahwin) || '').toUpperCase(); return /KAHWIN/.test(s) && !/BELUM/.test(s); }
  function pjjAuto(x) { if (!kahwinOf(x)) return false; return +String((x.data || {}).tempoh_berasingan || '').replace(/\D/g, '') > 0; }
  function pjjFinal(x) { var o = notaOf(x).pjj; if (o === 'Y') return true; if (o === 'N') return false; return pjjAuto(x); }

  function f2(n) { return (Math.round((+n || 0) * 100) / 100).toFixed(2); }
  function cbRaw(ops, ppd, lv) { try { return BSKG.cbPPD(ops, ppd, lv); } catch (e) { return null; } }
  function bcRaw(ops, ppd, lv) { try { return BSKG.bcPPD(ops, ppd, lv); } catch (e) { return null; } }
  function sval(st) { if (!st) return ''; var keys = Array.prototype.slice.call(arguments, 1).map(function (s) { return s.toUpperCase(); }); for (var k in st) { var ku = k.toUpperCase(); if (keys.every(function (s) { return ku.indexOf(s) > -1; })) return st[k]; } return ''; }
  function r2(label, val) { return val ? '<dt>' + esc(label) + '</dt><dd>' + esc(val) + '</dd>' : ''; }
  function kad(tajuk, ikon, cls, isi, wide) { return isi ? '<section class="tcard ' + cls + (wide ? ' wide' : '') + '"><h3><svg class="ico"><use href="#' + ikon + '"/></svg>' + tajuk + '</h3><dl class="tdl">' + isi + '</dl></section>' : ''; }
  function kepBadge(k) { if (!k) return '<span class="chip d">Belum diputus</span>'; var l = KEP[k]; return '<span class="chip ' + l[1] + '">' + l[0] + '</span>'; }
  function trOpen(kp) { try { var r = TR.kpSet()[String(kp || '').replace(/\D/g, '')]; if (r != null) TR.buka(r); else alert('Guru ini tiada dalam data eOperasi (mungkin dari luar Pahang).'); } catch (e) { alert('Tracer tidak tersedia.'); } }

  function savingOn() { if (document.getElementById('egSaving')) return; var o = document.createElement('div'); o.id = 'egSaving'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:9999'; o.innerHTML = '<div style="background:#fff;color:#1c2330;padding:16px 22px;border-radius:12px;font-weight:700;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.3)"><span class="spin"></span>Sedang kemaskini keputusan…</div>'; document.body.appendChild(o); }
  function savingOff() { var o = document.getElementById('egSaving'); if (o) o.parentNode.removeChild(o); }

  function halaTuju(x) {
    var d = x.data || {};
    if (x.jenis === 'antara daerah') return (d.ppd_asal || '-') + ' → ' + (d.ppd_dipohon || '-');
    if (x.jenis === 'masuk') return 'dari ' + (d.dari_negeri || '?') + ' → ' + (d.ppd_dipohon || '-');
    return '→ ' + (d.ke_negeri || '?') + (d.ppd_dipohon ? ' · ' + d.ppd_dipohon : '');
  }
  function halaNegeri(x) { var d = x.data || {}; if (x.jenis === 'antara daerah') return d.ppd_dipohon || '-'; if (x.jenis === 'masuk') return d.dari_negeri || '?'; return d.ke_negeri || '?'; }
  function kepFilt(x) { var k = kepOf(x); return fAksi === '' || (fAksi === 'belum' ? !k : k === fAksi); }
  function flagMatch(x) {
    if (fFlag.token && !isToken(x)) return false;
    if (fFlag.k2 && !kurang2(x)) return false;
    if (fFlag.pas && !(pasangan(x) || (x.data && x.data.pasangan_kp))) return false;
    if (fFlag.pjj && !pjjFinal(x)) return false;
    if (fFlag.rund && !(x.jenis === 'masuk' && notaOf(x).runding)) return false;
    return true;
  }
  function opsSel() { return Object.keys(fOpsSet); }
  function opsyenList() { var s = {}; (cache || []).forEach(function (x) { if (x.jenis === modul && katOf(x) === lvl && (fSesi === null || (x.sesi || '') === fSesi)) { var o = opsOf(x); if (o) s[o] = (s[o] || 0) + 1; } }); return Object.keys(s).sort().map(function (o) { return [o, s[o]]; }); }
  function baseList() {
    var sel = opsSel(), qU = fQ.toUpperCase().trim();
    return (cache || []).filter(function (x) {
      if (x.jenis !== modul || katOf(x) !== lvl || !kepFilt(x) || !flagMatch(x)) return false;
      if (fSesi !== null && (x.sesi || '') !== fSesi) return false;
      if (waj(x) < fWajMin || waj(x) > fWajMax) return false;
      if (sel.length && sel.indexOf(opsOf(x)) < 0) return false;
      if (qU) { var d = x.data || {}; if (String(d.nama || '').toUpperCase().indexOf(qU) < 0 && String(d.kp || '').indexOf(qU) < 0 && String(x.no_permohonan || '').toUpperCase().indexOf(qU) < 0) return false; }
      return true;
    });
  }
  function sortRows(rows) {
    var c = sortCol, dir = sortDir;
    return rows.slice().sort(function (a, b) {
      var va, vb;
      if (c === 'wajaran') { va = waj(a); vb = waj(b); return (va - vb) * dir; }
      if (c === 'ppd') { va = ppdField(a); vb = ppdField(b); }
      else if (c === 'nama') { va = String((a.data && a.data.nama) || ''); vb = String((b.data && b.data.nama) || ''); }
      else if (c === 'hala') { va = halaTuju(a); vb = halaTuju(b); }
      else if (c === 'status') { va = kepOf(a) || 'zzz'; vb = kepOf(b) || 'zzz'; }
      else { va = opsOf(a); vb = opsOf(b); }
      if (va < vb) return -1 * dir; if (va > vb) return 1 * dir;
      return waj(b) - waj(a);   // tiebreak: wajaran tertinggi
    });
  }
  function setSort(col) { if (sortCol === col) sortDir = -sortDir; else { sortCol = col; sortDir = (col === 'wajaran') ? -1 : 1; } renderMain(); }
  function sortArrow(col) { return sortCol === col ? (sortDir < 0 ? ' ▼' : ' ▲') : ''; }
  function dariNeg(x) { return String((x.data && x.data.dari_negeri) || '').toUpperCase().replace(/^PPD\s+/, '').trim(); }
  function keNeg(x) { return String((x.data && x.data.ke_negeri) || '').toUpperCase().trim(); }

  /* ---- SESI: senarai (terkini dahulu), terkini, baca-sahaja ---- */
  function sesiSenarai() {
    var seen = {}, arr = [];
    (cache || []).forEach(function (x) { var s = x.sesi || '', km = x.kemaskini || '';
      if (!seen.hasOwnProperty(s)) { seen[s] = km; arr.push(s); } else if (km > seen[s]) seen[s] = km; });
    arr.sort(function (a, b) { var ka = seen[a] || '', kb = seen[b] || ''; if (ka < kb) return 1; if (ka > kb) return -1; return a < b ? 1 : -1; });
    return arr;
  }
  function sesiTerkini() { var a = sesiSenarai(); return a.length ? a[0] : ''; }
  function bacaSaja() { return fSesi !== null && fSesi !== sesiTerkini(); }

  /* ===================== PAPARAN ===================== */
  function render() {
    var m = $('mainE');
    if (!USER || USER.peranan !== 'admin') { m.innerHTML = '<div class="empty">Tiada akses.</div>'; return; }
    if (!cache) {
      var c = loadCache();
      if (c) { cache = c; shell(m); renderMain(); apiCall('egtukar', {}).then(function (r) { if (r && r.ok) { cache = r.senarai || []; saveCache(); if (typeof TAB === 'undefined' || TAB === 'E') { if (!cur) renderMain(); } } }); return; }
      m.innerHTML = '<div class="hero"><span class="ketam3d"><svg viewBox="0 0 24 24" class="ketam"><use href="#i-ketam"/></svg></span></div>'; muat().then(render); return;
    }
    shell(m); renderMain();
  }
  function shell(m) {
    if (fSesi === null) fSesi = sesiTerkini();
    m.innerHTML = '<div class="egwrap" id="egWrap"><aside class="side egside">' + fltHTML() +
      '</aside><div class="egcol">' + topbar() + '<div class="egmain" id="egMain"></div></div></div>';
    wireTop(); wireFlt();
  }

  function seg(arr, val, attr) { return '<div class="seg">' + arr.map(function (a) { return '<button class="sgb' + (a[0] === val ? ' on' : '') + '" ' + attr + '="' + a[0] + '" type="button">' + a[1] + '</button>'; }).join('') + '</div>'; }
  function sesiPicker() {
    var list = sesiSenarai(); if (!list.length) return '';
    var terkini = sesiTerkini();
    return '<div class="egsesi"><label>Sesi</label><select id="egSesi">' + list.map(function (s) {
      return '<option value="' + esc(s) + '"' + (s === fSesi ? ' selected' : '') + '>' + esc(s || '(Tiada sesi)') + (s === terkini ? ' — terkini' : '') + '</option>';
    }).join('') + '</select></div>';
  }
  function topbar() {
    var kira = {}; MODUL.forEach(function (mm) { kira[mm[0]] = (cache || []).filter(function (x) { return x.jenis === mm[0] && katOf(x) === lvl && (fSesi === null || (x.sesi || '') === fSesi); }).length; });
    var h = '<div class="egrowseg">' +
      seg(MODUL.map(function (mm) { return [mm[0], mm[1] + ' (' + (kira[mm[0]] || 0) + ')']; }), modul, 'data-mod') +
      seg([['r', 'Rendah'], ['m', 'Menengah']], lvl, 'data-lvl') +
      seg([['ppd', 'Ikut PPD'], ['negeri', 'Seluruh Pahang']], nView, 'data-view') + '</div>';
    h += '<div class="egrow2">' + sesiPicker() +
      '<div class="egsrch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>' +
      '<input type="search" id="egCari" placeholder="Cari nama / KP / no. permohonan…" value="' + esc(fQ) + '" autocomplete="off"></div>' +
      '<button class="btn ghost sm" id="egLap" type="button">Laporan</button>' +
      '<button class="btn ghost sm" id="egReload" type="button">↻</button></div>';
    return h;
  }
  function aktifFlt() { return fPpd || fAksi || opsSel().length || fWajMin || fWajMax < 1e9 || fFlag.token || fFlag.pjj || fFlag.k2 || fFlag.pas || fFlag.rund; }
  function fltHTML() {
    var ops = opsyenList(), nsel = opsSel().length;
    var next = Object.keys(fFlag).filter(function (k) { return fFlag[k]; }).length;
    var EXT = [['token', 'TOKEN'], ['pjj', 'PJJ'], ['k2', '<2THN'], ['pas', 'BERSAMA']];
    if (modul === 'masuk') EXT.push(['rund', 'RND']);
    if (modul !== 'keluar') EXT = EXT.filter(function (e) { return e[0] !== 'token'; });
    var h = '<details class="panel flt" id="egFltP" open><summary><b>TAPISAN</b>' +
      (aktifFlt() ? '<span class="sum">aktif</span>' : '') + '<svg class="ico chev"><use href="#i-chev"/></svg></summary><div class="fbody">';
    h += '<div class="fld"><label>PPD</label><select id="egPpd"><option value="">Semua PPD</option>' + PPD11.map(function (p) { return '<option' + (p === fPpd ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="fld"><label>TINDAKAN</label><select id="egAksi">' + AKSI.map(function (a) { return '<option value="' + a[0] + '"' + (a[0] === fAksi ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select></div>';
    h += '<div class="fld opw"><label>OPSYEN</label>' +
      '<button class="opdd" id="egOpsBtn" type="button" aria-expanded="' + (fOpsOpen ? 'true' : 'false') + '"><span>' + (nsel ? nsel + ' dipilih' : 'Semua opsyen') + '</span><svg class="ico"><use href="#i-chev"/></svg></button>' +
      '<div class="opp" id="egOpsBox"' + (fOpsOpen ? '' : ' hidden') + '>' +
      '<div class="pkhead"><button class="btn ghost sm" id="egOpsAll" type="button">Tanda semua</button><button class="btn ghost sm" id="egOpsNone" type="button">Kosongkan</button></div>' +
      '<input type="search" id="egOpsQ" placeholder="Cari opsyen…" autocomplete="off">' +
      '<div class="picklist" id="egOpsList">' + (ops.length ? ops.map(function (o) { return '<label class="pkitem"><input type="checkbox" data-ops="' + esc(o[0]) + '"' + (fOpsSet[o[0]] ? ' checked' : '') + '><span>' + esc(o[0]) + '</span><small>' + o[1] + '</small></label>'; }).join('') : '<p class="nil" style="padding:6px">Tiada opsyen.</p>') + '</div></div></div>';
    h += '<div class="fld opw"><label>EXTRAS</label>' +
      '<button class="opdd" id="egExtBtn" type="button" aria-expanded="' + (fExtOpen ? 'true' : 'false') + '"><span>' + (next ? next + ' ditapis' : 'Tiada ditapis') + '</span><svg class="ico"><use href="#i-chev"/></svg></button>' +
      '<div class="opp" id="egExtBox"' + (fExtOpen ? '' : ' hidden') + '><div class="egext">' +
      EXT.map(function (e) { return '<button class="egextchip' + (fFlag[e[0]] ? ' on' : '') + '" data-flag="' + e[0] + '" type="button">' + e[1] + '</button>'; }).join('') +
      '</div></div></div>';
    var wmax = egWmax(), hiv = (fWajMax >= 1e9 ? wmax : fWajMax), atasAwal = (fWajMax >= 1e9);
    h += '<div class="fld"><label>WAJARAN <span class="tv" id="egWajLbl">' + ((fWajMin || !atasAwal) ? (fWajMin + ' – ' + (atasAwal ? '∞' : fWajMax)) : 'Semua') + '</span></label>' +
      '<div class="wajr"><div class="trk"></div><div class="fil" id="egWajFil"></div>' +
      '<input type="range" id="egWajLo" min="0" max="' + wmax + '" step="10" value="' + Math.min(fWajMin, wmax) + '">' +
      '<input type="range" id="egWajHi" min="0" max="' + wmax + '" step="10" value="' + hiv + '"></div></div>';
    h += '<button class="reset" id="egReset" type="button">↺ Set semula tapisan</button>';
    return h + '</div></details>';
  }
  function wireTop() {
    var m = $('mainE');
    m.querySelectorAll('[data-mod]').forEach(function (b) { b.onclick = function () { modul = b.dataset.mod; cur = null; vw = 'list'; if (modul !== 'masuk') delete fFlag.rund; if (modul !== 'keluar') delete fFlag.token; render(); }; });
    m.querySelectorAll('[data-lvl]').forEach(function (b) { b.onclick = function () { lvl = b.dataset.lvl; cur = null; fOpsSet = {}; try { localStorage.setItem('pgp_egt_lvl_' + ((USER && USER.emel) || ''), lvl); } catch (e) {} render(); }; });
    m.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { nView = b.dataset.view; cur = null; render(); }; });
    var cari = $('egCari'); if (cari) cari.oninput = function () { fQ = this.value; var p = this.selectionStart; renderMain(); var n = $('egCari'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } };
    if ($('egLap')) $('egLap').onclick = function () { vw = 'lap'; cur = null; renderMain(); };
    if ($('egSesi')) $('egSesi').onchange = function () { fSesi = this.value; cur = null; openPpd = {}; renderMain(); };
    if ($('egReload')) $('egReload').onclick = function () { muatPaksa(); };
  }
  function wireFlt() {
    var m = $('mainE');
    if ($('egPpd')) $('egPpd').onchange = function () { fPpd = this.value; cur = null; renderMain(); };
    if ($('egAksi')) $('egAksi').onchange = function () { fAksi = this.value; renderMain(); };
    if ($('egReset')) $('egReset').onclick = function () { fPpd = ''; fAksi = ''; fOpsSet = {}; fFlag = {}; fWajMin = 0; fWajMax = 1e9; cur = null; render(); };
    if ($('egOpsBtn')) $('egOpsBtn').onclick = function () { fOpsOpen = !fOpsOpen; var x = $('egOpsBox'); if (x) x.hidden = !fOpsOpen; this.setAttribute('aria-expanded', fOpsOpen ? 'true' : 'false'); };
    if ($('egExtBtn')) $('egExtBtn').onclick = function () { fExtOpen = !fExtOpen; var x = $('egExtBox'); if (x) x.hidden = !fExtOpen; this.setAttribute('aria-expanded', fExtOpen ? 'true' : 'false'); };
    m.querySelectorAll('[data-flag]').forEach(function (b) { b.onclick = function () { var k = b.dataset.flag; if (fFlag[k]) delete fFlag[k]; else fFlag[k] = true; b.classList.toggle('on', !!fFlag[k]); var n = Object.keys(fFlag).filter(function (j) { return fFlag[j]; }).length; var eb = $('egExtBtn'); if (eb) eb.querySelector('span').textContent = n ? n + ' ditapis' : 'Tiada ditapis'; renderMain(); }; });
    m.querySelectorAll('[data-ops]').forEach(function (c) { c.onchange = function () { if (c.checked) fOpsSet[c.dataset.ops] = 1; else delete fOpsSet[c.dataset.ops]; var n = opsSel().length; var ob = $('egOpsBtn'); if (ob) ob.querySelector('span').textContent = n ? n + ' dipilih' : 'Semua opsyen'; renderMain(); }; });
    var sq = $('egOpsQ'); if (sq) sq.oninput = function () { var q = this.value.toUpperCase(); m.querySelectorAll('.pkitem').forEach(function (l) { l.style.display = l.textContent.toUpperCase().indexOf(q) > -1 ? '' : 'none'; }); };
    if ($('egOpsAll')) $('egOpsAll').onclick = function () { opsyenList().forEach(function (o) { fOpsSet[o[0]] = 1; }); fOpsOpen = true; render(); };
    if ($('egOpsNone')) $('egOpsNone').onclick = function () { fOpsSet = {}; fOpsOpen = true; render(); };
    var lo = $('egWajLo'), hi = $('egWajHi');
    function egWajUpd(apply) {
      if (!lo || !hi) return;
      var a = +lo.value, b = +hi.value; if (a > b) { var t = a; a = b; b = t; }
      var wmax = +lo.max || 1, box = lo.parentNode, W = Math.max(0, box.clientWidth - 18);
      var fil = $('egWajFil'); if (fil) { fil.style.left = (9 + a / wmax * W) + 'px'; fil.style.width = ((b - a) / wmax * W) + 'px'; }
      var atas = (b >= wmax), lbl = $('egWajLbl'); if (lbl) lbl.textContent = (a || !atas) ? (a + ' – ' + (atas ? '∞' : b)) : 'Semua';
      fWajMin = a; fWajMax = atas ? 1e9 : b;
      if (apply) renderMain();
    }
    if (lo) lo.oninput = function () { egWajUpd(true); };
    if (hi) hi.oninput = function () { egWajUpd(true); };
    egWajUpd(false);
  }
  function renderMain() {
    var w = $('egWrap'); if (w) w.classList.toggle('solo', !!(cur || vw === 'lap'));
    if (vw === 'lap') { laporan(); return; }
    if (cur) { panel(); return; }
    if (nView === 'negeri') jadualNegeri(baseList()); else jadual(baseList());
  }
  function thSort(col, label, cls) { return '<th data-sort="' + col + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + label + sortArrow(col) + '</th>'; }
  function rowTag(x) {
    var tag = '';
    if (isToken(x)) tag += '<span class="chip gold">TOKEN</span> ';
    if (x.jenis === 'masuk' && notaOf(x).runding) tag += '<span class="chip ln">RND</span> ';
    if (pjjFinal(x)) tag += '<span class="chip p">PJJ</span> ';
    if (kurang2(x)) tag += '<span class="chip red">&lt;2</span> ';
    if (kepInfo(x).semak) tag += '<span class="chip warn">semak</span> ';
    return tag || '—';
  }
  function wireRows() {
    $('egMain').querySelectorAll('[data-sort]').forEach(function (th) { th.onclick = function () { setSort(th.dataset.sort); }; });
    $('egMain').querySelectorAll('[data-eno]').forEach(function (r) { r.onclick = function () { cur = r.dataset.eno; editMode = false; pjjSel = null; jbSel = null; cadOps = ''; renderMain(); }; });
  }

  function tokKira() { var dt = (cache || []).filter(function (x) { return x.jenis === 'keluar' && katOf(x) === lvl && kepOf(x) === 'tidak' && (fSesi === null || (x.sesi || '') === fSesi); }); var tk = dt.filter(function (x) { return notaOf(x).token; }).length; return { tahan: dt.length, token: tk, belum: dt.length - tk }; }
  function tokBar() { if (modul !== 'keluar') return ''; var t = tokKira(); if (!t.tahan) return ''; return '<p class="egsum egtokbar">🎫 TOKEN: <b>' + t.token + '</b> ditanda · <b>' + t.belum + '</b> ditahan belum token (drp ' + t.tahan + ' ditahan)</p>'; }

  /* ===================== JADUAL AKORDION ===================== */
  function jadual(base) {
    var byP = {}; PPD11.forEach(function (p) { byP[p] = []; });
    base.forEach(function (x) { var p = ppdField(x); (byP[p] = byP[p] || []).push(x); });
    var ppds = fPpd ? [fPpd] : PPD11.slice();
    if (!fPpd) { var extra = []; Object.keys(byP).forEach(function (p) { if (PPD11.indexOf(p) < 0 && byP[p].length) extra = extra.concat(byP[p]); }); if (extra.length) { byP['(LAIN-LAIN)'] = extra; ppds.push('(LAIN-LAIN)'); } }
    var h = '<p class="hint">Klik PPD untuk buka senarai. Disusun ikut opsyen & wajaran tertinggi dahulu — supaya opsyen sama dilihat bersama. Klik nama untuk butiran & keputusan.</p>';
    var jum = base.length; h += '<p class="egsum">' + modul.toUpperCase() + ' · ' + (lvl === 'r' ? 'Rendah' : 'Menengah') + ' · <b>' + jum + '</b> pemohon' + (aktifFlt() ? ' (ditapis)' : '') + '</p>';
    ppds.forEach(function (p) {
      var rows = byP[p] || []; var belum = rows.filter(function (x) { return !kepOf(x); }).length;
      var semak = rows.filter(function (x) { return kepInfo(x).semak; }).length;
      var open = !!openPpd[p] || !!fPpd;
      h += '<div class="egacc' + (open ? ' open' : '') + '">';
      h += '<button class="egacch' + (belum ? ' has-belum' : '') + '" type="button" data-ppd="' + esc(p) + '"><span class="egcar"></span><b>' + esc(p) + '</b>' +
        '<span class="egn">' + rows.length + ' pemohon</span>' +
        (belum ? '<span class="egbadge red">' + belum + ' belum</span>' : (rows.length ? '<span class="egbadge ok">selesai</span>' : '')) +
        (semak ? '<span class="egbadge warn">⚠ ' + semak + ' semak</span>' : '') + '</button>';
      if (open) {
        if (!rows.length) h += '<div class="egempty">Tiada pemohon.</div>';
        else {
          h += '<div class="egtblw"><table class="egtbl"><thead><tr>' + thSort('nama', 'Nama') + thSort('opsyen', 'Opsyen') + thSort('hala', 'Hala tuju') + thSort('wajaran', 'Wajaran', 'num') + '<th>Tanda</th>' + thSort('status', 'Status') + '</tr></thead><tbody>';
          sortRows(rows).forEach(function (x) {
            var d = x.data || {}, k = kepOf(x);
            h += '<tr data-eno="' + esc(x.no_permohonan) + '"' + (k ? ' class="st-' + k + '"' : '') + '>' +
              '<td class="egnm"><b>' + esc(d.nama || x.no_permohonan) + '</b><small>' + esc(x.no_permohonan) + '</small></td>' +
              '<td>' + esc(d.opsyen || d.subjek || '') + '</td>' +
              '<td class="eght">' + esc(halaNegeri(x)) + '</td>' +
              '<td class="num">' + esc(d.wajaran || '') + '</td>' +
              '<td class="egtag">' + rowTag(x) + '</td>' +
              '<td>' + kepBadge(k) + '</td></tr>';
          });
          h += '</tbody></table></div>';
        }
      }
      h += '</div>';
    });
    $('egMain').innerHTML = h;
    $('egMain').querySelectorAll('[data-ppd]').forEach(function (b) { b.onclick = function () { var p = b.dataset.ppd; if (fPpd) { fPpd = ''; var s = $('egPpd'); if (s) s.value = ''; } else openPpd[p] = !openPpd[p]; renderMain(); }; });
    wireRows();
  }
  function jadualNegeri(base) {
    var h = '<p class="hint">Seluruh Pahang — satu jadual. Klik mana-mana header untuk sort (wajaran, opsyen, PPD…). Sort opsyen = lihat opsyen sama bersebelahan.</p>';
    h += '<p class="egsum">' + modul.toUpperCase() + ' · ' + (lvl === 'r' ? 'Rendah' : 'Menengah') + ' · <b>' + base.length + '</b> pemohon' + (aktifFlt() ? ' (ditapis)' : '') + '</p>' + tokBar();
    if (!base.length) { h += '<div class="empty">Tiada pemohon untuk tapisan ini.</div>'; $('egMain').innerHTML = h; return; }
    h += '<div class="egtblw"><table class="egtbl"><thead><tr>' + thSort('nama', 'Nama') + thSort('ppd', 'PPD') + thSort('opsyen', 'Opsyen') + thSort('hala', 'Hala tuju') + thSort('wajaran', 'Wajaran', 'num') + '<th>Tanda</th>' + thSort('status', 'Status') + '</tr></thead><tbody>';
    sortRows(base).forEach(function (x) {
      var d = x.data || {}, k = kepOf(x);
      h += '<tr data-eno="' + esc(x.no_permohonan) + '"' + (k ? ' class="st-' + k + '"' : '') + '>' +
        '<td class="egnm"><b>' + esc(d.nama || x.no_permohonan) + '</b><small>' + esc(x.no_permohonan) + '</small></td>' +
        '<td>' + esc(ppdField(x)) + '</td>' +
        '<td>' + esc(d.opsyen || d.subjek || '') + '</td>' +
        '<td class="eght">' + esc(halaTuju(x)) + '</td>' +
        '<td class="num">' + esc(d.wajaran || '') + '</td>' +
        '<td class="egtag">' + rowTag(x) + '</td>' +
        '<td>' + kepBadge(k) + '</td></tr>';
    });
    h += '</tbody></table></div>';
    $('egMain').innerHTML = h;
    wireRows();
  }

  function bsLine(x) {
    var d = x.data || {}, ops = d.opsyen || d.subjek, lv = katOf(x), s = '';
    function ln(lbl, ppd) { var v = cbRaw(ops, ppd, lv); if (v != null) s += '<dt>' + esc(lbl) + ' (' + esc(ppd || '-') + ')</dt><dd>' + (v < 0 ? '' : '+') + f2(v) + '</dd>'; }
    if (x.jenis === 'keluar') ln('PPD asal (lepas)', d.ppd_asal);
    else if (x.jenis === 'antara daerah') { ln('PPD asal (lepas)', d.ppd_asal); ln('PPD dipohon (terima)', d.ppd_dipohon); }
    else ln('PPD dipohon (terima)', d.ppd_dipohon);
    var ncb = cbRaw(ops, null, lv); if (ncb != null) s += '<dt>Negeri (Pahang)</dt><dd>' + (ncb < 0 ? '' : '+') + f2(ncb) + '</dd>';
    return s || '<dt>-</dt><dd>Tiada padanan BSKG</dd>';
  }

  /* sejarah tindakan guru ini ikut KP (panduan sesi lalu / permohonan lain) */
  function sejarahGuru(x) {
    var kp = String((x.data && x.data.kp) || '').replace(/\D/g, ''); if (!kp) return '';
    var lain = (cache || []).filter(function (y) { return y !== x && String((y.data && y.data.kp) || '').replace(/\D/g, '') === kp; });
    if (!lain.length) return '';
    lain.sort(function (a, b) { return (b.sesi || '') < (a.sesi || '') ? -1 : 1; });
    var rows = lain.map(function (y) { var k = kepOf(y), n = notaOf(y);
      return '<dt>' + esc(y.sesi || '(tiada sesi)') + ' \u00b7 ' + esc(y.jenis).toUpperCase() + '</dt><dd>' + (k ? KEP[k][0] : 'Belum diputus') + (n.teks ? ' \u2014 <i>' + esc(n.teks) + '</i>' : '') + '</dd>'; }).join('');
    return '<section class="tcard egc-gold wide"><h3><svg class="ico"><use href="#i-sej"/></svg>Sejarah tindakan guru ini (ikut KP)</h3><dl class="tdl">' + rows + '</dl><p class="sub" style="margin-top:6px">Rujukan sahaja \u2014 keputusan sesi ini dibuat ikut data terkini.</p></section>';
  }

  /* ===================== PANEL DETAIL ===================== */
  function panel() {
    var x = recOf(cur); if (!x) { cur = null; renderMain(); return; }
    var d = x.data || {}, st = x.status || {}, k = kepOf(x), no = notaOf(x), jenis = x.jenis, info = kepInfo(x);
    var pas = pasangan(x), stat = statusOf(x), tl = lantikOf(x), k2 = kurang2(x);
    var kahwin = kahwinOf(x), pjj = pjjFinal(x), ro = bacaSaja(), locked = ro || (!!k && !editMode), tawar = ditawarUntuk(x);
    var curJb = (jbSel != null) ? jbSel : no.jb;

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
      (k2 ? '<span class="chip red">Khidmat &lt; 2 tahun</span>' : '') +
      (info.semak ? '<span class="chip warn">⚠ Perlu semak semula</span>' : '') + '</div></div></section>';

    var cards = '';
    cards += kad('Pemohon', 'i-user', 'egc-blue', r2('Nama', d.nama) + r2('No. KP', d.kp) + r2('Jantina', d.jantina) + r2('Bangsa / Agama', [d.bangsa, d.agama].filter(Boolean).join(' · ')) + r2('Status kahwin', d.status_kahwin));
    cards += kad('Jawatan & perkhidmatan', 'i-brief', 'egc-amber', r2('Gred jawatan', d.gred) + r2('Jawatan utama', d.jawatan_utama) + r2('Jenis guru', d.jenis_guru) + r2('Taraf / status', stat) + r2('Tarikh lantikan', tl) + (k2 ? '<dt>Amaran</dt><dd class="bad">Khidmat &lt; 2 tahun</dd>' : '') + r2('Lama di negeri (bln)', d.lama_negeri) + r2('Lama di daerah (bln)', d.lama_daerah));
    cards += kad('Sekolah asal', 'i-home', 'egc-teal', r2('Nama sekolah', d.sekolah_asal) + r2('Kod', d.kod_sekolah) + r2('PPD asal', d.ppd_asal) + r2('Jenis sekolah', d.jenis_sek));
    var hala = (jenis === 'antara daerah')
      ? r2('Dari PPD', d.ppd_asal) + r2('Ke PPD', d.ppd_dipohon) + r2('Ke PPD 2', d.ke_ppd2) + r2('Persetujuan tukar PPD', d.persetujuan_ppd)
      : (jenis === 'masuk')
        ? r2('Dari negeri', d.dari_negeri) + r2('PPD dipohon (Pahang)', d.ppd_dipohon) + r2('PPD dipohon 2', d.ke_ppd2) + r2('Persetujuan tukar PPD', d.persetujuan_ppd)
        : r2('Ke negeri', d.ke_negeri) + r2('PPD dipohon', d.ppd_dipohon) + r2('PPD dipohon 2', d.ke_ppd2) + r2('Persetujuan tukar PPD', d.persetujuan_ppd);
    cards += kad('Hala tuju & permohonan', 'i-up', 'egc-coral', hala + r2('Setuju bawa pasangan', d.setuju_bawa) + r2('Tarikh tamat permohonan', d.tarikh_tamat));
    cards += kad('Akademik', 'i-book', 'egc-purple', r2('Opsyen dominan', d.opsyen) + r2('Opsyen 1', d.opsyen1) + r2('Opsyen 2', d.opsyen2) + r2('Pengkhususan', d.pengkhususan) + r2('Kelulusan ikhtisas', d.kelulusan) + r2('Subjek diajar', d.subjek), true);
    cards += kad('Sebab & wajaran', 'i-brief', 'egc-gray', r2('Alasan', d.alasan) + r2('Skor wajaran', d.wajaran) + r2('Catatan / justifikasi', d.catatan), true);
    if (kahwin || d.pasangan_kp || pas) cards += kad('Suami / isteri', 'i-pas', 'egc-pink', r2('Nama pasangan', d.pasangan_nama) + r2('No. KP pasangan', d.pasangan_kp) + r2('Pekerjaan', d.pasangan_kerja) + r2('Tarikh kahwin', d.tarikh_kahwin) + r2('Tempoh berasingan (bln)', d.tempoh_berasingan) + (pas ? '<dt>Permohonan bersama</dt><dd>' + esc(pas.data.nama || pas.no_permohonan) + ' (' + esc(pas.jenis) + ')</dd>' : ''), true);
    cards += kad('Impak BSKG (C−B)', 'i-book', 'egc-green', bsLine(x), true);
    var pant = (jenis === 'keluar') ? r2('Negeri penerima', sval(st, 'PELULUS MASUK')) + r2('Pelulus keluar', sval(st, 'PELULUS KELUAR')) + r2('Pengesah', sval(st, 'PENGESAH'))
      : (jenis === 'masuk') ? r2('Negeri asal (pelulus)', sval(st, 'PELULUS KELUAR')) + r2('Pengesah KPM', sval(st, 'PENGESAH KPM 1'))
        : r2('Pengesah (PPD asal)', sval(st, 'PENGESAH')) + r2('Penyemak AD', sval(st, 'PENYEMAK ANTARA DAERAH')) + r2('PPD penerima', sval(st, 'PPD PENERIMA'));
    cards += kad('Status rasmi eOperasi (pantau)', 'i-lock', 'egc-gray', pant || '<dt>-</dt><dd>-</dd>', true);
    h += '<div class="tgrid2">' + cards + '</div>';
    h += sejarahGuru(x);

    /* pautan masuk↔keluar: keluar tunjuk ditawar untuk siapa */
    if (jenis === 'keluar' && tawar.length) {
      h += '<section class="tcard egc-gold wide"><h3><svg class="ico"><use href="#i-brief"/></svg>Ditawar untuk permohonan MASUK</h3><dl class="tdl">' +
        tawar.map(function (y) { return '<dt>' + esc((y.data && y.data.nama) || y.no_permohonan) + '</dt><dd>' + esc((y.data && y.data.ppd_dipohon) || '') + ' · ' + esc(opsOf(y)) + '</dd>'; }).join('') + '</dl></section>';
    }

    /* Cadangan runding (tertutup lalai) — guru MASUK dari negeri yg guru keluar ini nak tuju; dikelompok ikut opsyen */
    if (jenis === 'keluar') {
      var pm = padananMasuk(x);
      if (pm.length) {
        var byOp = {}; pm.forEach(function (y) { var o = opsOf(y) || '(lain)'; (byOp[o] = byOp[o] || []).push(y); });
        var ops = Object.keys(byOp).sort(function (a, b) { return (b === opsOf(x)) - (a === opsOf(x)) || byOp[b].length - byOp[a].length; });
        var sel = (cadOps && byOp[cadOps]) ? cadOps : (byOp[opsOf(x)] ? opsOf(x) : ops[0]);
        h += '<details class="tcard egc-gold wide egdet"><summary><svg class="ico"><use href="#i-brief"/></svg>Cadangan runding — ' + pm.length + ' guru MASUK dari ' + esc(keNeg(x) || '?') + ' (negeri tuju). Pilih opsyen untuk lihat nama.</summary><div class="egcad-w"><div class="egopchips">' +
          ops.map(function (o) { return '<button class="egopchip' + (o === sel ? ' on' : '') + (o === opsOf(x) ? ' same' : '') + '" type="button" data-cadop="' + esc(o) + '">' + esc(o) + ' (' + byOp[o].length + ')' + (o === opsOf(x) ? ' · opsyen sama' : '') + '</button>'; }).join('') + '</div>' +
          '<div class="egcad">' + byOp[sel].slice(0, 40).map(function (y) { return '<button class="egcadr" type="button" data-go="' + esc(y.no_permohonan) + '"><b>' + esc((y.data && y.data.nama) || y.no_permohonan) + '</b><span>mohon ' + esc((y.data && y.data.ppd_dipohon) || '-') + ' · wajaran ' + esc((y.data && y.data.wajaran) || '-') + '</span></button>'; }).join('') + '</div></div></details>';
      }
    }

    /* ======= KEPUTUSAN PIC ======= */
    if (locked) {
      h += '<section class="tcard egc-green wide egdone"><div class="lockbar"><div class="st">' + (ro ? '👁️ ' : '🔒 ') + 'Keputusan: ' + kepBadge(k) +
        (isToken(x) ? ' <span class="chip gold">TOKEN</span>' : '') + (jenis === 'masuk' && no.runding ? ' <span class="chip ln">RUNDING' + (no.jb ? ' → ' + esc((recOf(no.jb) && recOf(no.jb).data && recOf(no.jb).data.nama) || no.jb) : '') + '</span>' : '') +
        ' <span class="chip ' + (pjj ? 'p' : 'd') + '">PJJ: ' + (pjj ? 'Ya' : 'Tidak') + '</span></div>' +
        (ro ? '' : '<button class="btn pri" id="eEdit" type="button"><svg class="ico"><use href="#i-up"/></svg><span>Kemaskini</span></button>') + '</div>' +
        (ro ? '<p class="sub" style="margin-top:8px">📁 Sesi lama — baca sahaja. Tukar ke sesi terkini di bar atas untuk buat keputusan.</p>' : '') +
        (info.pegawai ? '<p class="sub" style="margin-top:8px">Diputuskan oleh <b>' + esc(info.pegawai) + '</b>' + (info.tarikh ? ' pada ' + esc(info.tarikh) : '') + '</p>' : '') +
        (no.teks ? '<p class="sub" style="margin-top:4px">Nota: <i>' + esc(no.teks) + '</i></p>' : '') +
        (info.semak ? '<p class="sub" style="margin-top:4px;color:var(--why,#F2C94C)">⚠ Status rasmi berubah selepas keputusan — sila semak semula.' + (info.semakNota ? '<br><b>Berubah:</b> ' + esc(info.semakNota) : '') + '</p>' : '') + '</section>';
    } else {
      var curPjj = (pjjSel != null) ? pjjSel : (no.pjj || (pjjAuto(x) ? 'Y' : 'N'));
      h += '<section class="tcard egc-green wide"><h3><svg class="ico"><use href="#i-brief"/></svg>Keputusan SPS (PIC)</h3>';
      if (info.pegawai && info.pegawai !== (USER && USER.emel)) h += '<p class="sub" style="margin-bottom:8px;color:var(--why,#F2C94C)">⚠ Keputusan terkini oleh <b>' + esc(info.pegawai) + '</b>' + (info.tarikh ? ' (' + esc(info.tarikh) + ')' : '') + '. Simpanan anda akan menggantikannya.</p>';
      h += '<div class="fld"><label>Perkahwinan Jarak Jauh (PJJ)</label><div class="seg egpjj">' +
        '<button class="sgb' + (curPjj === 'Y' ? ' on' : '') + '" data-pjj="Y" type="button">Ya</button>' +
        '<button class="sgb' + (curPjj === 'N' ? ' on' : '') + '" data-pjj="N" type="button">Tidak</button></div></div>';
      if (jenis === 'keluar') h += '<label class="egchk"><input type="checkbox" id="eTok"' + (no.token ? ' checked' : '') + '> Tanda sebagai <b>TOKEN</b> (aset runding — hanya sah jika keputusan TIDAK/ditahan)</label>';
      if (jenis === 'masuk') {
        var cal = tokenCalon(x), box = '<label class="fldlbl">Calon KELUAR untuk ditawar kepada ' + esc(dariNeg(x) || 'negeri asal') + ' (guru Pahang yg nak ke sana) — pilih opsyen, klik satu nama:</label>';
        if (cal.length) {
          var byO = {}; cal.forEach(function (y) { var o = opsOf(y) || '(lain)'; (byO[o] = byO[o] || []).push(y); });
          var os = Object.keys(byO).sort(function (a, b) { return (b === opsOf(x)) - (a === opsOf(x)) || byO[b].length - byO[a].length; });
          var selO = (cadOps && byO[cadOps]) ? cadOps : (byO[opsOf(x)] ? opsOf(x) : os[0]);
          box += '<div class="egopchips">' + os.map(function (o) { return '<button class="egopchip' + (o === selO ? ' on' : '') + (o === opsOf(x) ? ' same' : '') + '" type="button" data-cadop="' + esc(o) + '">' + esc(o) + ' (' + byO[o].length + ')' + (o === opsOf(x) ? ' · opsyen sama' : '') + '</button>'; }).join('') + '</div>';
          box += '<div class="egcad">' + byO[selO].slice(0, 40).map(function (y) { return '<button class="egcadr' + (curJb === y.no_permohonan ? ' pick' : '') + '" type="button" data-jb="' + esc(y.no_permohonan) + '"><b>' + esc((y.data && y.data.nama) || y.no_permohonan) + '</b><span>' + esc((y.data && y.data.ppd_asal) || '') + ' · wajaran ' + esc(y.data.wajaran || '-') + (notaOf(y).token ? ' · TOKEN' : '') + '</span></button>'; }).join('') + '</div>';
        } else box += '<p class="sub">Tiada guru KELUAR Pahang yang nak ke ' + esc(dariNeg(x) || 'negeri itu') + '. Tiada calon runding.</p>';
        box += '<p class="sub" style="margin-top:6px">⚠️ Guru token yg ditawar perlu <b>ditahan dulu (jangan lulus)</b> sehingga mesyuarat.</p>';
        h += '<label class="egchk"><input type="checkbox" id="eRnd"' + (no.runding ? ' checked' : '') + '> <b>Perlu RUNDING</b> (arahan khas — tawar token kepada negeri asal)</label>' +
          '<div id="eRndBox"' + (no.runding ? '' : ' style="display:none"') + '>' + box + '</div>';
      }
      h += '<div class="fld"><label>Nota / justifikasi (pilihan)</label><textarea id="eNota" class="egnota" rows="3" placeholder="Catatan ringkas">' + esc(no.teks) + '</textarea></div>' +
        '<div class="acts egacts">' +
        '<button class="btn ' + (k === 'setuju' ? 'grn' : 'ghost') + '" data-ek="setuju" type="button">LULUS</button>' +
        '<button class="btn ' + (k === 'kiv' ? 'gold' : 'ghost') + '" data-ek="kiv" type="button">KIV</button>' +
        '<button class="btn ' + (k === 'tidak' ? 'red' : 'ghost') + '" data-ek="tidak" type="button">TIDAK</button></div>' +
        '<p class="sub" style="margin-top:8px;text-align:center">Tekan satu keputusan → <b>SIMPAN & KUNCI</b>.</p></section>';
    }

    $('egMain').innerHTML = h;
    $('eBack').onclick = function () { cur = null; editMode = false; pjjSel = null; jbSel = null; cadOps = ''; renderMain(); };
    if ($('eTracer')) $('eTracer').onclick = function () { trOpen(d.kp); };
    if ($('eEdit')) $('eEdit').onclick = function () { if (info.pegawai && info.pegawai !== (USER && USER.emel) && !confirm('Keputusan ini dibuat oleh ' + info.pegawai + (info.tarikh ? ' pada ' + info.tarikh : '') + '.\nAnda pasti mahu kemaskini (tindih)?')) return; editMode = true; pjjSel = null; panel(); };
    $('egMain').querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { cur = b.dataset.go; editMode = false; pjjSel = null; jbSel = null; cadOps = ''; renderMain(); }; });
    $('egMain').querySelectorAll('[data-cadop]').forEach(function (b) { b.onclick = function () { cadOps = b.dataset.cadop; panel(); }; });
    $('egMain').querySelectorAll('[data-pjj]').forEach(function (b) { b.onclick = function () { pjjSel = b.dataset.pjj; panel(); }; });
    var rnd = $('eRnd'); if (rnd) rnd.onchange = function () { var bx = $('eRndBox'); if (bx) bx.style.display = this.checked ? '' : 'none'; };
    $('egMain').querySelectorAll('[data-jb]').forEach(function (b) { b.onclick = function () { jbSel = (curJb === b.dataset.jb) ? '' : b.dataset.jb; panel(); }; });
    $('egMain').querySelectorAll('[data-ek]').forEach(function (b) {
      b.onclick = function () {
        var teks = ($('eNota') || {}).value || '', jb = curJb || '', tok = $('eTok') ? $('eTok').checked : no.token,
          rund = $('eRnd') ? $('eRnd').checked : no.runding, pj = (pjjSel != null) ? pjjSel : (no.pjj || (pjjAuto(x) ? 'Y' : 'N'));
        if (!rund) jb = '';
        if (b.dataset.ek !== 'tidak') tok = false;   // token hanya sah bila keputusan TIDAK (ditahan)
        if (pj !== (pjjAuto(x) ? 'Y' : 'N') && !confirm('Status PJJ akan disimpan sebagai "' + (pj === 'Y' ? 'Ya' : 'Tidak') + '" (cadangan sistem: ' + (pjjAuto(x) ? 'Ya' : 'Tidak') + ').\nTeruskan simpan?')) return;
        savingOn();
        apiCall('keputusan', { no_permohonan: x.no_permohonan, jenis: x.jenis, keputusan: KEP2BE[b.dataset.ek], nota: notaPack(teks, { jb: jb, token: tok, runding: rund, pjj: pj }) }).then(function (r) {
          if (!r || !r.ok) { savingOff(); alert((r && r.msg) || 'Gagal simpan keputusan'); return; }
          cache = null; muat().then(function () { savingOff(); cur = x.no_permohonan; editMode = false; pjjSel = null; renderMain(); });
        }, function () { savingOff(); alert('Gagal sambung ke pelayan.'); });
      };
    });
  }

  /* ===================== LAPORAN (pivot + sebelum/selepas) ===================== */
  function laporan() {
    var base = (cache || []).filter(function (x) { return x.jenis === modul && (fSesi === null || (x.sesi || '') === fSesi); });
    var rows = base.map(function (x) {
      return { ppd: ppdField(x), ops: opsOf(x) || '(tiada)', pjj: pjjFinal(x), kep: kepOf(x), kat: katOf(x),
               status: x.status || {}, jenis: x.jenis, nama: (x.data && x.data.nama) || '', kp: String((x.data && x.data.kp) || '') };
    });
    LAPTUKAR.render($('egMain'), { rows: rows, modul: modul, lvl: lvl, sesi: (fSesi || ''), PPD11: PPD11,
      kembali: function () { vw = 'list'; renderMain(); } });
  }

  try { var svLvl = localStorage.getItem('pgp_egt_lvl_' + ((USER && USER.emel) || '')); if (svLvl === 'r' || svLvl === 'm') lvl = svLvl; } catch (e) {}
  return { render: render, reset: reset };
})();