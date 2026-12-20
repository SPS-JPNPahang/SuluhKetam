/* ===== suluh.js — Suluh Guru + Laporan Bilangan =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */

/* ===== SULUH + LAPORAN (v2, logik 100%) ===== */
var KEY = null;   // kunci sesi (hanya dalam memori selepas kod betul)
var KEYT = 'tracer', RAW = null;   // data penuh untuk TRACER GURU
function simpanData(d) { return kunciData(d, KEY).then(function (rec) { return simpan(rec); }); }
function simpanRaw(r) { return kunciBait(bungkusRaw(r), KEY).then(function (rec) { return simpan(rec, KEYT); }); }
var KEYP = 'pasangan', PAS = null;   // data pasangan guru (pilihan)
function simpanPas(p) { return kunciData(p, KEY).then(function (rec) { return simpan(rec, KEYP); }); }
var KEYJ = 'sejarah', SEJ = null;   // sejarah perkhidmatan (pilihan)
function simpanSej(p) { return kunciData(p, KEY).then(function (rec) { return simpan(rec, KEYJ); }); }
var KEYS = 'sah', SAH = {};          // isu yang ditanda "betul" oleh pengguna: { 'kp|jenis|nilai': tarikh }
function simpanSah() { return kunciData(SAH, KEY).then(function (rec) { return simpan(rec, KEYS); }).catch(function () {}); }
function padamSemua() { return Promise.all([padam(), padam('raw'), padam(KEYT), padam(KEYP), padam(KEYJ), padam(KEYS)]); }
/* Proses fail Sepadu Maklumat Sejarah Perkhidmatan: banyak baris setiap guru */
var SJ_LAJUR = ['TEMPAT PERKHIDMATAN', 'NAMA JAWATAN', 'JAWATAN', 'PENGISIAN JAWATAN', 'GRED GAJI', 'TARIKH MULA', 'TARIKH AKHIR', 'PERGERAKAN', 'AGENSI'];
function prosesSejarah(teks) {
  var L = teks.split(/\r?\n/), iH = -1;
  for (var i = 0; i < Math.min(L.length, 20); i++) if (L[i].indexOf('TEMPAT PERKHIDMATAN') > -1 && L[i].indexOf('PERGERAKAN') > -1) { iH = i; break; }
  if (iH < 0) throw new Error('Pengepala fail sejarah perkhidmatan tidak dijumpai.');
  var h = L[iH].split('|').map(function (x) { return x.trim(); }), jK = h.indexOf('NO. KP');
  var jj = SJ_LAJUR.map(function (c) { return h.indexOf(c); });
  if (jK < 0 || jj.indexOf(-1) > -1) throw new Error('Lajur fail sejarah perkhidmatan tidak lengkap.');
  var str = [''], si = { '': 0 }, m = {}, n = 0;
  function S(x) { x = (x || '').trim(); if (!(x in si)) { si[x] = str.length; str.push(x); } return si[x]; }
  for (var r = iH + 1; r < L.length; r++) {
    if (!L[r].trim()) continue;
    var d = L[r].split('|'), kp = (d[jK] || '').replace(/\D/g, ''); if (!kp) continue;
    (m[kp] = m[kp] || []).push(jj.map(function (j) { return S(d[j]); })); n++;
  }
  if (!n) throw new Error('Tiada rekod dalam fail sejarah perkhidmatan.');
  return { jenis: 'sejarah', versi: 1, rekod: n, guru: Object.keys(m).length, str: str, m: m };
}
/* Proses fail Sepadu Maklumat Pasangan Guru: satu baris setiap guru, sehingga 4 pasangan */
function prosesPasangan(teks) {
  var L = teks.split(/\r?\n/), iH = -1;
  for (var i = 0; i < Math.min(L.length, 20); i++) if (L[i].indexOf('KPPASANGAN1') > -1) { iH = i; break; }
  if (iH < 0) throw new Error('Pengepala fail pasangan tidak dijumpai.');
  var h = L[iH].split('|').map(function (x) { return x.trim(); }), jK = h.indexOf('NO.KP');
  if (jK < 0) throw new Error('Lajur NO.KP tiada dalam fail pasangan.');
  var blok = []; h.forEach(function (x, j) { if (/^KPPASANGAN\d$/.test(x)) blok.push(j); });
  var m = {}, n = 0;
  for (var r = iH + 1; r < L.length; r++) {
    if (!L[r].trim()) continue;
    var d = L[r].split('|'), kp = (d[jK] || '').replace(/\D/g, ''); if (!kp) continue;
    var ps = blok.map(function (j) { var a = []; for (var x = 0; x < 14; x++) a.push((d[j + x] || '').trim()); return a; })
      .filter(function (a) { return a[0] || a[1]; });
    m[kp] = ps; n++;
  }
  if (!n) throw new Error('Tiada rekod dalam fail pasangan.');
  return { jenis: 'pasangan', versi: 1, rekod: n, m: m };
}

/* ================= KEADAAN ================= */
var $ = function (id) { return document.getElementById(id); };
var fmt = function (n) { return Number(n).toLocaleString('en-US'); };
var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var GK = ['GAB', 'LN', 'P'], GL = ['GAB', 'Luar norma (LN)', 'Pentadbir (P)'];
var FAM = CORE.FAM, KEYS = CORE.KEYS, KAT = CORE.KAT;
var DATA = null;
var st = { sub: 'ALL', opS: {}, opNone: false, olA: {}, thn: 0, ops: '3', kats: { '0': 1 }, ppd: '', sek: '', kmp: '', q: '', nG: 24, nS: 24, hold: '' };   // hold: '' | 'MJ' (Major) | 'MN' (Minor)
function set(k, v) { st[k] = v; st.nG = 24; st.nS = 24; }
function ppdNm(i) { return DATA.ppd[i].replace('PPD ', ''); }
function famNm(c) { return FAM.filter(function (f) { return f[1] === c; })[0][0]; }

/* ================= TAPISAN ================= */
/* Subjek ikut peringkat: rendah = subjek rendah sahaja; menengah/khas = teras + elektif */
var BUKAN_RENDAH = ['GE'];
var KAT_TURUT = ['0', '1', '3', '2'];   // Rendah, Menengah, Tingkatan 6, Khas
function katSel() { return KAT_TURUT.filter(function (k) { return st.kats[k]; }); }
function hanyaRendah() { var k = katSel(); return k.length === 1 && k[0] === '0'; }
/** Guru/sekolah masuk jika peringkat sekolah dipilih, atau guru T6 dan Tingkatan 6 dipilih. Seorang guru dikira sekali sahaja. */
function padanKat(sk, t6) { return t6 ? !!st.kats['3'] : !!st.kats[String(sk)]; }   /* T6 eksklusif: guru T6 hanya di kategori Tingkatan 6, bukan Menengah */
function layak(f) {
  return katSel().some(function (k) { return k === '0' ? (f[2] !== 1 && BUKAN_RENDAH.indexOf(f[1]) < 0) : f[2] !== 2; });
}
function setKatUI() { $('fKat').querySelectorAll('input').forEach(function (c) { c.checked = !!st.kats[c.value]; }); }
function opt(f) { return '<option value="' + f[1] + '">' + f[0] + '</option>'; }
function isiSubjek() {
  var L = FAM.filter(layak);
  $('fSub').innerHTML = '<option value="ALL">— Semua subjek —</option>' + (hanyaRendah()
    ? '<optgroup label="Subjek sekolah rendah">' + L.map(opt).join('') + '</optgroup>'
    : '<optgroup label="Subjek teras">' + L.filter(function (f) { return !f[2]; }).map(opt).join('') + '</optgroup>' +
      '<optgroup label="Elektif menengah">' + L.filter(function (f) { return f[2] === 1; }).map(opt).join('') + '</optgroup>' +
      (st.kats['0'] ? '<optgroup label="Khusus sekolah rendah">' + L.filter(function (f) { return f[2] === 2; }).map(opt).join('') + '</optgroup>' : '')) +
    '<optgroup label="Lain-lain"><option value="OL">Opsyen lain (belum dipadankan)</option></optgroup>';
  if (st.sub !== 'ALL' && st.sub !== 'OL' && !L.some(function (f) { return f[1] === st.sub; })) { st.sub = 'ALL'; st.opS = {}; st.opNone = false; st.olA = {}; }
  $('fSub').value = st.sub;
}
isiSubjek();
$('fSub').onchange = function () { set('sub', this.value); st.opS = {}; st.opNone = false; st.olA = {}; st.hold = ''; tutupOps(); render(); };
/* Nama opsyen (pilih lebih daripada satu). Subjek biasa: tiada pilihan = semua opsyen. Opsyen lain: tiada pilihan = belum pilih. */
function opSel() { return Object.keys(st.opS); }
function opAda() { return opSel().length > 0; }
function opLbl(penuh) { var k = opSel(); return penuh || k.length <= 2 ? k.join(', ') : k.slice(0, 2).join(', ') + ' dan ' + (k.length - 2) + ' lagi'; }
/* Subjek biasa: tiada set & !opNone = semua opsyen; opNone = semua dikosongkan. Opsyen lain: set kosong = belum pilih. */
function isiOps(V, c, OLm) {
  var semua = OLm ? V.length > 0 && V.every(function (x) { return st.opS[x]; }) : !opAda() && !st.opNone;
  var k = opSel().length, el = $('fOps'), sc = el.scrollTop;
  $('fOpsTxt').textContent = !V.length ? 'Tiada opsyen' : semua ? 'Semua opsyen (' + fmt(V.length) + ')'
    : k === 1 ? opSel()[0] : k ? fmt(k) + ' opsyen dipilih' : OLm ? 'Pilih opsyen (' + fmt(V.length) + ')' : 'Tiada opsyen dipilih';
  if (!V.length) { el.innerHTML = '<div class="nil" style="padding:6px 8px;font-size:13px">Tiada opsyen untuk pilihan ini.</div>'; return; }
  el.innerHTML = '<label class="all"><input type="checkbox" value="*"' + (semua ? ' checked' : '') + '>Semua opsyen<small>' + fmt(V.length) + '</small></label>' +
    V.map(function (x) {
      var on = OLm ? st.opS[x] : (semua || st.opS[x]);
      return '<label><input type="checkbox" value="' + esc(x) + '"' + (on ? ' checked' : '') + '>' + esc(x) + '<small>' + fmt(c[x]) + '</small></label>';
    }).join('') + '<div class="okb"><button class="btn pri sm" type="button" data-ok="1">Selesai</button></div>';
  el.scrollTop = sc;
}
function tutupOps() { $('fOps').hidden = true; $('fOpsBtn').setAttribute('aria-expanded', 'false'); }
$('fOpsBtn').onclick = function () { var b = $('fOps').hidden; $('fOps').hidden = !b; this.setAttribute('aria-expanded', String(b)); };
$('fOps').onclick = function (e) { if (e.target.closest('[data-ok]')) { tutupOps(); $('fOpsBtn').focus(); } };
document.addEventListener('click', function (e) { if (!$('fOps').hidden && !e.target.closest('.opw')) tutupOps(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('fOps').hidden) { tutupOps(); $('fOpsBtn').focus(); } });
$('fOps').onchange = function (e) {
  var c = e.target, OLm = st.sub === 'OL', box = [].slice.call(this.querySelectorAll('input:not([value="*"])'));
  if (c.value === '*') {                                     // satu klik: tanda semua / kosongkan semua
    st.opS = {}; st.opNone = !OLm && !c.checked;
    if (OLm && c.checked) box.forEach(function (b) { st.opS[b.value] = 1; });
  } else {
    var n = {}; box.forEach(function (b) { if (b.checked) n[b.value] = 1; });
    var k = Object.keys(n).length;
    st.opNone = !OLm && !k;
    st.opS = (!OLm && k === box.length) ? {} : n;
  }
  if (!opAda()) st.olA = {};
  st.nG = 24; st.nS = 24; render();
};
var thnT = 0;
$('fThn').oninput = function () {
  var v = +this.value; $('fThnV').textContent = v ? '≥ ' + v + ' tahun' : 'Semua guru';
  clearTimeout(thnT); thnT = setTimeout(function () { set('thn', v); render(); }, 120);
};
/* Tempoh di sekolah semasa (bulan penuh) daripada yyyymmdd; -1 jika tiada tarikh */
function bulanDi(t) {
  if (!t) return -1;
  var y = Math.floor(t / 10000), m = Math.floor(t / 100) % 100, d = t % 100, n = new Date();
  var b = (n.getFullYear() - y) * 12 + (n.getMonth() + 1 - m) - (n.getDate() < d ? 1 : 0);
  return b < 0 ? -1 : b;
}
function tempohTks(t) {
  var b = bulanDi(t); if (b < 0) return '';
  var y = Math.floor(b / 12), m = b % 12;
  return ((y ? y + ' tahun ' : '') + (m || !y ? m + ' bulan' : '')).trim();
}
function lepasThn(t) { return !st.thn || bulanDi(t) >= st.thn * 12; }
function setThnMax() {
  var mx = 0; if (DATA) DATA.guru.forEach(function (g) { var b = bulanDi(g[18]); if (b > mx) mx = b; });
  var y = Math.max(1, Math.ceil(mx / 12)); $('fThn').max = y;
  if (st.thn > y) { st.thn = y; $('fThn').value = y; $('fThnV').textContent = '≥ ' + y + ' tahun'; }
}
$('fKat').onchange = function (e) {
  var c = e.target, k = {};
  $('fKat').querySelectorAll('input:checked').forEach(function (x) { k[x.value] = 1; });
  if (!Object.keys(k).length) { c.checked = true; return; }   // sekurang-kurangnya satu peringkat
  st.kats = k; st.nG = 24; st.nS = 24; isiSubjek(); isiSekolah(); render();
};
$('fPpd').onchange = function () { set('ppd', this.value); set('sek', ''); $('fSek').value = ''; isiSekolah(); render(); };
$('fSek').oninput = function () { set('sek', this.value.trim().toUpperCase()); render(); };
$('fKmp').onchange = function () { set('kmp', this.value); render(); };
$('btnReset').onclick = function () {
  st = { sub: 'ALL', opS: {}, opNone: false, olA: {}, thn: 0, ops: '3', kats: { '0': 1 }, ppd: '', sek: '', kmp: '', q: '', nG: 24, nS: 24, hold: '' };
  setKatUI(); isiSubjek(); $('fThn').value = 0; $('fThnV').textContent = 'Semua guru'; $('fPpd').value = ''; $('fSek').value = ''; $('fKmp').value = '';
  isiSekolah(); render();
};
if (window.matchMedia('(min-width:900px)').matches) $('flt').open = true;

function isiPpd() {
  var one = DATA && DATA.ppd.length === 1;
  $('fPpd').innerHTML = (one ? '' : '<option value="">Semua PPD</option>') +
    (DATA ? DATA.ppd.map(function (p, i) { return '<option value="' + i + '">' + esc(p.replace('PPD ', '')) + '</option>'; }).join('') : '');
  if (one) st.ppd = '0';
  $('fPpd').value = st.ppd;
}
function isiSekolah() {
  if (!DATA) return;
  var seen = {}, o = [], ada6 = {};
  if (st.kats['3']) DATA.guru.forEach(function (g) { if (g[16]) ada6[g[0]] = 1; });
  DATA.sek.forEach(function (s, i) {
    if (st.ppd !== '' && String(s[0]) !== st.ppd) return;
    if (!padanKat(s[1], ada6[i])) return;
    if (!seen[s[2]]) { seen[s[2]] = 1; o.push(s[2]); }
  });
  $('dlSek').innerHTML = o.sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
}
function ringkasTapisan() {
  var t = [st.sub === 'ALL' ? 'Semua subjek' : st.sub === 'OL' ? 'Opsyen lain' + (opAda() ? ': ' + opLbl() : '') : famNm(st.sub) + (st.opNone ? ': tiada opsyen' : opAda() ? ': ' + opLbl() : ''), katSel().map(function (k) { return KAT[+k]; }).join(' + ')];
  if (DATA && st.ppd !== '') t.push(ppdNm(+st.ppd));
  if (st.thn) t.push('≥ ' + st.thn + ' thn');
  $('fSum').textContent = t.join(' · ');
}
function asas(g, tanpaKmp) {
  var s = DATA.sek[g[0]];
  if (!padanKat(s[1], g[16])) return false;
  if (!lepasThn(g[18])) return false;
  if (st.ppd !== '' && String(s[0]) !== st.ppd) return false;
  if (st.sek && s[2].toUpperCase().indexOf(st.sek) < 0) return false;
  if (st.kmp !== '' && !tanpaKmp) {
    if (st.kmp.indexOf('D:') === 0) { if (String(DATA.str[g[5]]).toUpperCase() !== st.kmp.slice(2)) return false; }
    else if (String(g[1]) !== st.kmp) return false;
  }
  return true;
}
function ki(c) { return KEYS.indexOf(c + '|' + st.ops); }

/* ================= PAPARAN ================= */
function kmpAktif() { return st.kmp === '' ? '' : (st.kmp.indexOf('D:') === 0 ? '1' : st.kmp); }
function kpi(a, lbl, hold, holdLbl) {
  var on = kmpAktif(), sub = st.kmp.indexOf('D:') === 0 ? $('fKmp').selectedOptions[0].textContent.replace(/^\s*LN · /, '') : '';
  var t = a[0] + a[1] + a[2], pct = hold ? (t * 100 / hold) : 0, hm = !!st.hold;
  return '<div class="kpi k5" role="group" aria-label="Tapis ikut kumpulan">' +
    (st.sub === 'ALL'
      ? '<div class="k hold"><span>' + holdLbl + '</span><b>' + fmt(hold) + '</b><em>Termasuk yang disuluh · Pilih satu subjek untuk senarai</em></div>'
      : '<button type="button" class="k hold" data-h="1" aria-pressed="' + hm + '"><span>' + holdLbl + '</span><b>' + fmt(hold) + '</b><em>' +
        (hm ? 'Senarai Major / Minor dipaparkan' : 'Termasuk yang disuluh · Klik untuk senarai') + '</em></button>') +
    '<button type="button" class="k tot" data-k="" aria-pressed="' + (on === '' && !hm) + '"><span>' + lbl + '</span><b>' + fmt(t) + '</b><em>' +
      (hold ? pct.toFixed(1) + '% daripada ' + fmt(hold) : '') + (on === '' && !hm ? '' : ' · Klik untuk senarai disuluh') + '</em></button>' +
    GL.map(function (g, i) {
      var p = on === String(i);
      return '<button type="button" class="k" data-k="' + i + '" aria-pressed="' + p + '"><span>' + g + '</span><b>' + fmt(a[i]) + '</b><em>' + (p ? (sub || 'Ditapis') : '') + '</em></button>';
    }).join('') + '</div>';
}
function bar(a) {
  var t = a[0] + a[1] + a[2] || 1;
  return '<div class="bar">' + a.map(function (v, i) { return v ? '<i class="b' + i + '" style="width:' + (v * 100 / t) + '%"></i>' : ''; }).join('') + '</div>';
}
function mini(a) {
  return '<div class="mini">' + GK.map(function (g, i) { return '<span><i class="b' + i + '"></i>' + g + ' ' + fmt(a[i]) + '</span>'; }).join('') + '</div>';
}
function kad(nm, a, attr, unit) {
  var t = a[0] + a[1] + a[2];
  return '<button class="gc' + (t ? '' : ' zero') + '" type="button" ' + attr + '>' +
    '<div class="top"><div class="nm">' + nm + '</div><div class="n">' + fmt(t) + '<small>' + unit + '</small></div></div>' +
    bar(a) + mini(a) + '</button>';
}
function crumb() {
  var c = '<nav class="crumb" aria-label="Lokasi"><button type="button" data-c="neg">Pahang</button>';
  if (st.ppd !== '') c += '<span class="sep">›</span>' + (st.sek ? '<button type="button" data-c="ppd">' + esc(ppdNm(+st.ppd)) + '</button>' : '<b>' + esc(ppdNm(+st.ppd)) + '</b>');
  if (st.sek) c += '<span class="sep">›</span><b>' + esc(st.sek) + '</b>';
  return c + '</nav>';
}

var muatT = 0, muatAwal = true;
function tandaMuat() {                 // penanda ringkas setiap kali tetapan diubah (bukan paparan pertama)
  if (muatAwal) { muatAwal = false; return; }
  var e = $('muat'); e.classList.add('on'); clearTimeout(muatT);
  muatT = setTimeout(function () { e.classList.remove('on'); }, 700);
}
function render() {
  ringkasTapisan();
  if (!DATA) { kosong(); return; }
  tandaMuat();
  var G0 = DATA.guru.filter(function (g) { return asas(g, true); });
  var G = DATA.guru.filter(function (g) { return asas(g); }), h = crumb();

  $('fldOps').hidden = st.sub === 'ALL';
  if (st.sub === 'OL') { renderOL(G0, G, h); return; }
  if (st.sub === 'ALL') {
    st.hold = '';
    var u = [0, 0, 0], hold = 0, ok = {};
    FAM.forEach(function (f, i) { if (layak(f)) ok[i] = 1; });
    G0.forEach(function (g) {
      if (g[2].some(function (i) { return KEYS[i].slice(-1) === st.ops && ok[i >> 1]; })) u[g[1]]++;
      if ((g[14] || []).some(function (i) { return ok[i]; })) hold++;
    });
    var rows = FAM.filter(layak).map(function (f) {
      var k = ki(f[1]), a = [0, 0, 0];
      G.forEach(function (g) { if (g[2].indexOf(k) > -1) a[g[1]]++; });
      return { f: f, a: a, t: a[0] + a[1] + a[2] };
    }).sort(function (x, y) { return y.t - x.t; });
    h = kpi(u, 'Jumlah guru disuluh', hold, 'Jumlah guru beropsyen (semua subjek)') + h +
      '<section class="sec"><h2>Semua subjek</h2><div class="hint">Bilangan guru yang ada opsyen subjek tetapi tidak mengajarnya. Seorang guru boleh dikira dalam lebih daripada satu subjek. Klik subjek untuk senarai guru.</div>' +
      '<div class="grid">' + rows.map(function (r) { return kad(esc(r.f[0]), r.a, 'data-f="' + r.f[1] + '"', 'guru'); }).join('') + '</div></section>';
    $('main').innerHTML = h + nota();
    bind(); return;
  }

  var k = ki(st.sub), nm = famNm(st.sub);
  (function () {                       // pecahan: nama opsyen sebenar dalam kumpulan subjek ini
    var F0 = CORE.FN[k >> 1], S0 = DATA.str, c = {};
    G0.forEach(function (g) {
      if ((g[14] || []).indexOf(k >> 1) < 0) return;
      var u = {}; [g[7], g[8], g[9]].forEach(function (i) { var x = S0[i]; if (x && !u[x] && F0[3](x.toUpperCase())) { u[x] = 1; c[x] = (c[x] || 0) + 1; } });
    });
    var V = Object.keys(c).sort(function (a, b) { return c[b] - c[a] || (a < b ? -1 : 1); });
    opSel().forEach(function (x) { if (!c[x]) delete st.opS[x]; });
    isiOps(V, c, false);
  })();
  if (st.opNone) {
    $('main').innerHTML = h + '<div class="empty">Tanda sekurang-kurangnya satu opsyen dalam <b>Nama opsyen</b> di Tapisan.</div>' + nota();
    bind(); return;
  }
  if (opAda()) {
    var adaOp = function (g) { return [g[7], g[8], g[9]].some(function (i) { return st.opS[DATA.str[i]]; }); };
    G0 = G0.filter(adaOp); G = G.filter(adaOp);
  }
  var H = G.filter(function (g) { return g[2].indexOf(k) > -1; });
  var fi = k >> 1, hold = 0, tot = [0, 0, 0];
  G0.forEach(function (g) { if (g[2].indexOf(k) > -1) tot[g[1]]++; if ((g[14] || []).indexOf(fi) > -1) hold++; });
  h = kpi(tot, 'Jumlah guru disuluh', hold, 'Jumlah guru beropsyen ' + nm) +
    '<div class="lapbar">' + h + '<button class="btn pri" id="btnLap" type="button">📄 Laporan bilangan</button></div>';
  var desk = (opAda() ? 'Ada opsyen ' + opLbl() : 'Ada opsyen ' + nm) + ' (Opsyen 1, 2 atau 3), tetapi tidak mengajar ' + nm + '.';
  if (st.hold) {                       // senarai semua pemegang opsyen: Major (Opsyen 1) / Minor (Opsyen 2–3)
    var F = CORE.FN[fi], S0 = DATA.str, HM = [], HN = [], c = { MJ: [0, 0], MN: [0, 0] };
    G.forEach(function (g) {
      if ((g[14] || []).indexOf(fi) < 0) return;
      var o1 = S0[g[7]], mj = o1 && F[3](o1.toUpperCase()), sl = g[2].indexOf(k) > -1 ? 1 : 0;
      (mj ? HM : HN).push(g); c[mj ? 'MJ' : 'MN'][sl]++;
    });
    var sw = function (id, lbl, ket, arr) {
      return '<button type="button" data-hm="' + id + '" aria-pressed="' + (st.hold === id) + '"><b>' + lbl + '</b><small>' + ket + '</small>' +
        '<span class="n">' + fmt(arr.length) + '</span><span class="st"><span class="chip ok">Mengajar ' + fmt(c[id][0]) + '</span>' +
        '<span class="chip bad">Disuluh ' + fmt(c[id][1]) + '</span></span></button>';
    };
    h += '<section class="sec"><h2>Guru beropsyen ' + esc(nm) + '</h2><div class="hint">Semua guru yang ada opsyen ' + esc(nm) +
      ', termasuk yang mengajar dan yang disuluh. Klik Major atau Minor.</div><div class="hsw">' +
      sw('MJ', 'MAJOR', 'Opsyen 1', HM) + sw('MN', 'MINOR', 'Opsyen 2 atau 3', HN) + '</div></section>';
    H = (st.hold === 'MJ' ? HM : HN).slice().sort(function (a, b) {
      return (b[2].indexOf(k) > -1) - (a[2].indexOf(k) > -1);    // disuluh dahulu
    });
    desk = (st.hold === 'MJ' ? 'Major: opsyen ' + nm + ' di Opsyen 1.' : 'Minor: opsyen ' + nm + ' di Opsyen 2 atau 3.') + ' Termasuk yang mengajar dan yang disuluh.';
  }

  h += kumpul(H, desk);
  h += senarai(H, nm, k);
  $('main').innerHTML = h + nota();
  bind();
}

/* ================= OPSYEN LAIN (belum dipadankan) ================= */
function renderOL(G0, G, h) {
  var S = DATA.str, c = {};
  G0.forEach(function (g) { (g[17] || []).forEach(function (i) { c[S[i]] = (c[S[i]] || 0) + 1; }); });
  var V = Object.keys(c).sort(function (a, b) { return c[b] - c[a] || (a < b ? -1 : 1); });
  opSel().forEach(function (x) { if (!c[x]) delete st.opS[x]; });
  if (!opAda()) st.olA = {};
  isiOps(V, c, true);
  if (!opAda()) {
    h += '<section class="sec"><h2>Opsyen lain<span class="cnt">' + fmt(V.length) + '</span></h2><div class="hint">Opsyen yang belum dipadankan dengan mana-mana subjek dalam senarai. Klik nama opsyen untuk lihat guru.</div>' +
      (V.length ? '<div class="grid">' + V.map(function (x) {
        return '<button class="gc" type="button" data-op="' + esc(x) + '"><div class="top"><div class="nm">' + esc(x) + '</div><div class="n">' + fmt(c[x]) + '<small>guru</small></div></div></button>';
      }).join('') + '</div>' : '<div class="empty">Tiada opsyen lain untuk pilihan ini.</div>') + '</section>';
    $('main').innerHTML = h + nota(); bind(); return;
  }
  var ada = function (g) { return (g[17] || []).some(function (i) { return st.opS[S[i]]; }); };
  var P0 = G0.filter(ada), P = G.filter(ada), ca = {};
  P0.forEach(function (g) { var u = {}; [g[10], g[11], g[12]].forEach(function (i) { var x = S[i]; if (x && !u[x]) { u[x] = 1; ca[x] = (ca[x] || 0) + 1; } }); });
  Object.keys(st.olA).forEach(function (x) { if (!ca[x]) delete st.olA[x]; });
  var tanda = Object.keys(st.olA).length;
  var aj = function (g) { return [g[10], g[11], g[12]].some(function (i) { return st.olA[S[i]]; }); };
  var m = 0; P0.forEach(function (g) { if (aj(g)) m++; });
  var AJ = Object.keys(ca).sort(function (a, b) { return ca[b] - ca[a] || (a < b ? -1 : 1); });
  h = '<div class="sjsum" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><b>' + fmt(P0.length) + '</b><span>ADA OPSYEN</span><small>' + esc(opLbl()) + '</small></div>' +
    '<div><b>' + (tanda ? fmt(m) : '–') + '</b><span>MENGAJAR</span><small>' + (tanda ? 'subjek yang ditanda' : 'Tanda subjek ajar di bawah') + '</small></div>' +
    '<div><b>' + (tanda ? fmt(P0.length - m) : '–') + '</b><span>TIDAK MENGAJAR</span><small>' + (tanda ? 'subjek yang ditanda' : '') + '</small></div></div>' +
    '<div class="lapbar">' + h + (tanda ? '<button class="btn pri" id="btnLap" type="button">📄 Laporan bilangan</button>' : '') + '</div>' +
    '<section class="sec"><h2>Subjek ajar yang dikira mengajar</h2><div class="hint">Tanda subjek ajar yang setara dengan opsyen ' + esc(opLbl()) +
    '. Guru yang mengajar subjek yang ditanda dikira mengajar. Jika tiada yang ditanda, semua guru dengan opsyen ini disenaraikan.</div>' +
    (AJ.length ? '<div class="oac">' + AJ.map(function (x) {
      return '<label><input type="checkbox" data-oa="' + esc(x) + '"' + (st.olA[x] ? ' checked' : '') + '>' + esc(x) + ' <small>' + fmt(ca[x]) + '</small></label>';
    }).join('') + '</div>' : '<div class="empty">Guru dengan opsyen ini tiada subjek ajar.</div>') + '</section>';
  var H = tanda ? P.filter(function (g) { return !aj(g); }) : P;
  h += kumpul(H, tanda ? 'Ada opsyen ' + opLbl() + ', tetapi tidak mengajar subjek yang ditanda.' : 'Semua guru yang ada opsyen ' + opLbl() + '.');
  h += senaraiOL(H, tanda, aj);
  $('main').innerHTML = h + nota(); bind();
}
function senaraiOL(H, tanda, aj) {
  var S = DATA.str, L = st.q ? H.filter(function (g) { return S[g[3]].toUpperCase().indexOf(st.q) > -1; }) : H;
  var h = '<section class="sec"><h2>Senarai guru<span class="cnt">' + fmt(L.length) + '</span></h2><div class="hint">Klik kad guru untuk butiran penuh.</div>' +
    '<div class="fld" style="max-width:420px;margin-bottom:12px"><label for="fQ">CARI NAMA GURU</label>' +
    '<input id="fQ" type="search" placeholder="Taip nama guru" autocomplete="off" value="' + esc(st.q) + '"></div>';
  if (!L.length) return h + '<div class="empty">Tiada guru untuk pilihan ini.</div></section>';
  h += '<div class="tgrid">' + L.slice(0, st.nG).map(function (g) {
    var s = DATA.sek[g[0]], o = [g[7], g[8], g[9]].map(function (i) { return S[i]; });
    var sj = [g[10], g[11], g[12]].map(function (i) { return S[i]; }).filter(Boolean), ya = tanda && aj(g);
    return '<details class="tc"><summary><div class="nm">' + esc(S[g[3]]) + '</div><div class="sc">' + esc(s[2]) + ' · ' + esc(ppdNm(s[0])) + '</div>' +
      '<div class="chips"><span class="chip' + (g[1] === 2 ? ' p' : g[1] === 1 ? ' ln' : '') + '">' + GK[g[1]] + '</span>' +
      (tanda ? '<span class="chip ' + (ya ? 'ok">Mengajar' : 'bad">Tidak mengajar') + '</span>' : '') +
      '<span class="chip d">Dominan: ' + esc(S[g[5]] || '-') + '</span></div>' +
      (tempohTks(g[18]) ? '<div class="tks"><svg class="ico"><use href="#i-sej"/></svg>Di sekolah ini: ' + tempohTks(g[18]) + '</div>' : '') +
      '<div class="aj"><span>Subjek Ajar 1–3:</span> ' + (sj.length ? sj.map(esc).join(' · ') : '<i>kosong</i>') + '</div>' +
      '<div class="tap">Klik untuk butiran</div></summary>' +
      '<dl class="dl"><dt>Jawatan</dt><dd>' + esc(S[g[4]] || '-') + '</dd><dt>Opsyen Dominan</dt><dd>' + esc(S[g[5]] || '-') + '</dd>' +
      o.map(function (x, i) { return x ? '<dt>Opsyen ' + (i + 1) + '</dt><dd>' + esc(x) + '</dd>' : ''; }).join('') +
      (sj.length ? [g[10], g[11], g[12]].map(function (i, j) { return S[i] ? '<dt>Subjek Ajar ' + (j + 1) + '</dt><dd>' + esc(S[i]) + '</dd>' : ''; }).join('') : '<dt>Subjek Ajar</dt><dd>-</dd>') +
      '</dl>' + (RAW && g[15] != null ? '<button class="btn trc" type="button" data-tr="' + g[15] + '"><svg class="ico"><use href="#i-cari"/></svg>Buka di TRACER</button>' : '') + '</details>';
  }).join('') + '</div>';
  if (L.length > st.nG) h += '<button class="more" id="moreG" type="button">Papar lagi guru (' + fmt(L.length - st.nG) + ')</button>';
  return h + '</section>';
}
function kumpul(H, desk) {
  var h = '';
  if (st.ppd === '' && !st.sek) {
    var P = DATA.ppd.map(function () { return [0, 0, 0]; });
    H.forEach(function (g) { P[DATA.sek[g[0]][0]][g[1]]++; });
    h += '<section class="sec"><h2>Ikut PPD</h2><div class="hint">' + esc(desk) + ' Klik PPD untuk lihat sekolah.</div><div class="grid">' +
      DATA.ppd.map(function (p, i) { return kad(esc(p.replace('PPD ', '')), P[i], 'data-p="' + i + '"', 'guru'); }).join('') + '</div></section>';
  } else {
    var by = {}, ord = [];
    H.forEach(function (g) { var s = DATA.sek[g[0]][2]; if (!by[s]) { by[s] = [0, 0, 0]; ord.push(s); } by[s][g[1]]++; });
    ord.sort(function (a, b) { var x = by[b][0] + by[b][1] + by[b][2], y = by[a][0] + by[a][1] + by[a][2]; return x - y || (a < b ? -1 : 1); });
    if (!(st.sek && ord.length === 1)) {
      h += '<section class="sec"><h2>Ikut sekolah<span class="cnt">' + fmt(ord.length) + '</span></h2><div class="hint">' + esc(desk) +
        ' Disusun ikut bilangan terbanyak. Klik sekolah untuk tapis.</div>' +
        (ord.length ? '<div class="grid">' + ord.slice(0, st.nS).map(function (s) { return kad(esc(s), by[s], 'data-s="' + esc(s) + '"', 'guru'); }).join('') + '</div>' +
          (ord.length > st.nS ? '<button class="more" id="moreS" type="button">Papar lagi sekolah (' + fmt(ord.length - st.nS) + ')</button>' : '')
          : '<div class="empty">Tiada sekolah untuk pilihan ini.</div>') + '</section>';
    }
  }
  return h;
}
var T45 = /FIZIK|KIMIA|BIOLOGI|PHYSICS|CHEMISTRY|BIOLOGY|EKONOMI|PERNIAGAAN|PERAKAUNAN|GRAFIK|^MPEI|^T6 /;
function tagAM(g) {          // petunjuk Matematik Tambahan
  var S = DATA.str, t = [];
  if (g[13]) t.push('Ijazah');
  if ([g[7], g[8], g[9]].some(function (i) { var x = S[i].toUpperCase(); return /MATEMATIK/.test(x) && !/RENDAH/.test(x); })) t.push('Opsyen Math menengah');
  var a = [g[10], g[11], g[12]].map(function (i) { return S[i]; }).filter(function (x) { return x && T45.test(x.toUpperCase()) && !/^KV/.test(x.toUpperCase()); });
  if (a.length) t.push('Ajar ' + a[0].replace(/^MPEI - /, '') + ' (T4–5)');
  return t;
}
function senarai(H, nm, k) {
  var S = DATA.str, f = CORE.FN.filter(function (x) { return x[1] === st.sub; })[0];
  var L = st.q ? H.filter(function (g) { return S[g[3]].toUpperCase().indexOf(st.q) > -1; }) : H;
  var AM = st.sub === 'MTT';
  if (AM) L = L.slice().sort(function (a, b) { return tagAM(b).length - tagAM(a).length; });
  var h = '<section class="sec"><h2>Senarai guru<span class="cnt">' + fmt(L.length) + '</span></h2>' +
    '<div class="hint">' + (st.sub === 'MTT' ? 'Disusun ikut bilangan tag petunjuk terbanyak. Lebih banyak tag, lebih besar kemungkinan boleh mengajar Matematik Tambahan. ' : '') + 'Klik kad guru untuk butiran penuh.</div>' +
    '<div class="fld" style="max-width:420px;margin-bottom:12px"><label for="fQ">CARI NAMA GURU</label>' +
    '<input id="fQ" type="search" placeholder="Taip nama guru" autocomplete="off" value="' + esc(st.q) + '"></div>';
  if (!L.length) return h + '<div class="empty">Tiada guru untuk pilihan ini.</div></section>';
  h += '<div class="tgrid">' + L.slice(0, st.nG).map(function (g) {
    var s = DATA.sek[g[0]];
    var o = [g[7], g[8], g[9]].map(function (i) { return S[i]; });
    var sj = [g[10], g[11], g[12]].map(function (i) { return S[i]; }).filter(Boolean);
    var ix = o.map(function (x, j) { return x && f[3](x.toUpperCase()) ? j : -1; }).filter(function (j) { return j > -1; });
    var sl = g[2].indexOf(k) > -1;   // disuluh?
    var why = 'Ada opsyen ' + esc(st.sub === 'MTT' ? 'Matematik' : nm) + ' (' + ix.map(function (j) { return 'Opsyen ' + (j + 1) + ': ' + esc(o[j]); }).join('; ') + '), ' +
      (sl ? 'tetapi tidak mengajar ' : 'dan mengajar ') + esc(nm);
    return '<details class="tc"><summary>' +
      '<div class="nm">' + esc(S[g[3]]) + '</div>' +
      '<div class="sc">' + esc(s[2]) + ' · ' + esc(ppdNm(s[0])) + '</div>' +
      '<div class="chips"><span class="chip' + (g[1] === 2 ? ' p' : g[1] === 1 ? ' ln' : '') + '">' + GK[g[1]] + '</span>' +
      (st.hold ? '<span class="chip ' + (sl ? 'bad">Disuluh' : 'ok">Mengajar') + '</span>' : '') +
      '<span class="chip d">Dominan: ' + esc(S[g[5]] || '-') + '</span></div>' +
      (tempohTks(g[18]) ? '<div class="tks"><svg class="ico"><use href="#i-sej"/></svg>Di sekolah ini: ' + tempohTks(g[18]) + '</div>' : '') +
      '<div class="aj"><span>Subjek Ajar 1–3:</span> ' + (sj.length ? sj.map(esc).join(' · ') : '<i>kosong</i>') + '</div>' +
      '<div class="why' + (sl ? '' : ' ok') + '"><svg class="ico"><use href="#' + (sl ? 'i-warn' : 'i-ok') + '"/></svg><span>' + why + '</span></div>' +
      (AM ? '<div class="tags">' + (function (t) { return t.length ? t.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') : '<span class="tag no">Tiada petunjuk</span>'; })(tagAM(g)) + '</div>' : '') +
      '<div class="tap">Klik untuk butiran</div></summary>' +
      '<dl class="dl"><dt>Jawatan</dt><dd>' + esc(S[g[4]] || '-') + '</dd>' +
      '<dt>Opsyen Dominan</dt><dd>' + esc(S[g[5]] || '-') + '</dd>' +
      o.map(function (x, i) { return x ? '<dt>Opsyen ' + (i + 1) + '</dt><dd>' + esc(x) + '</dd>' : ''; }).join('') +
      (sj.length ? [g[10], g[11], g[12]].map(function (i, j) { return S[i] ? '<dt>Subjek Ajar ' + (j + 1) + '</dt><dd>' + esc(S[i]) + '</dd>' : ''; }).join('') : '<dt>Subjek Ajar</dt><dd>-</dd>') +
      '</dl>' + (RAW && g[15] != null ? '<button class="btn trc" type="button" data-tr="' + g[15] + '"><svg class="ico"><use href="#i-cari"/></svg>Buka di TRACER</button>' : '') +
      '</details>';
  }).join('') + '</div>';
  if (L.length > st.nG) h += '<button class="more" id="moreG" type="button">Papar lagi guru (' + fmt(L.length - st.nG) + ')</button>';
  return h + '</section>';
}

function nota() {
  return '<div class="note"><b>Suluh Guru</b> menyenaraikan guru yang ada opsyen subjek terpilih (Opsyen 1, 2 atau 3), tetapi tidak mengajar subjek itu dalam Subjek Ajar 1, 2 atau 3. ' +
    'Jika mengajar dalam salah satu, tidak dikira. Nilai "TIADA" dalam opsyen diabaikan.<br>' +
    '<b>GAB</b> = Guru Akademik Biasa · <b>LN</b> = Luar norma (Perpustakaan &amp; Media, Pendidikan Khas, Prasekolah, Pemulihan, Bimbingan, Kaunseling) · ' +
    '<b>P</b> = Pentadbir (GB / Pengetua / PK). Kumpulan ditentukan oleh Opsyen Dominan.<br>' +
    '<b>Peringkat Khas</b> = SM + SR (Model Khas), Program PERMATA, Sekolah Dalam Hospital.<br>' +
    '<b>Opsyen lain</b> = opsyen yang belum dipadankan dengan subjek dalam senarai. PIC menanda sendiri subjek ajar yang dikira mengajar. <b>Nama opsyen</b> boleh dipilih untuk melihat satu opsyen sahaja dalam sesuatu subjek.<br>' +
    '<b>Tempoh di sekolah semasa</b> dikira daripada Tarikh Khidmat Sekolah Semasa.<br>' +
    '<b>Peringkat Tingkatan 6</b> = guru sekolah menengah yang ada status Guru Tingkatan 6, atau mengajar subjek T6, atau di Kolej Tingkatan 6. Guru ini boleh juga berada dalam Menengah; jika kedua-dua dipilih, dikira sekali sahaja.<br>' +
    '<b>Elektif menengah</b> dikira untuk sekolah Menengah dan Khas sahaja. Matematik Tambahan: guru beropsyen Matematik yang tidak mengajar Matematik Tambahan, dengan tag petunjuk (Ijazah, Opsyen Math menengah, Ajar subjek T4–5) kerana eOperasi tidak mencatat tingkatan yang diajar. ' +
    'GKT: guru beropsyen Lukisan / Kejuruteraan / Grafik yang tidak mengajar GKT. Subjek KV, Tingkatan 6 dan Pendidikan Khas tidak dimasukkan sebagai pilihan.<br>' +
    '<b>Data</b> diproses dalam pelayar (core.js) dan disimpan mampat di pelayan backend yang selamat, dikongsi oleh pengguna yang dibenarkan sahaja.</div>';
}

function bind() {
  var m = $('main');
  m.querySelectorAll('.crumb button').forEach(function (b) {
    b.onclick = function () {
      if (b.dataset.c === 'neg' && DATA.ppd.length > 1) { set('ppd', ''); $('fPpd').value = ''; isiSekolah(); }
      set('sek', ''); $('fSek').value = ''; render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });
  m.querySelectorAll('[data-p]').forEach(function (b) {
    b.onclick = function () { set('ppd', b.dataset.p); $('fPpd').value = b.dataset.p; isiSekolah(); render(); keAtas(); };
  });
  m.querySelectorAll('[data-s]').forEach(function (b) {
    b.onclick = function () { set('sek', b.dataset.s.toUpperCase()); $('fSek').value = b.dataset.s; render(); keAtas(); };
  });
  m.querySelectorAll('[data-f]').forEach(function (b) {
    b.onclick = function () { set('sub', b.dataset.f); $('fSub').value = b.dataset.f; render(); keAtas(); };
  });
  m.querySelectorAll('[data-h]').forEach(function (b) {
    b.onclick = function () {
      st.hold = st.hold ? '' : 'MJ'; st.nG = 24; st.nS = 24; render();
      var s = document.querySelector('.main .sec'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });
  m.querySelectorAll('[data-hm]').forEach(function (b) {
    b.onclick = function () { st.hold = b.dataset.hm; st.nG = 24; st.nS = 24; render(); };
  });
  m.querySelectorAll('[data-tr]').forEach(function (b) {
    b.onclick = function (e) { e.preventDefault(); TR.buka(+b.dataset.tr); };
  });
  m.querySelectorAll('[data-k]').forEach(function (b) {
    b.onclick = function () {
      var v = b.dataset.k;
      if (v === '' && st.hold) { st.hold = ''; render(); return; }   // kembali ke senarai disuluh
      if (v !== '' && kmpAktif() === v && st.kmp.indexOf('D:') !== 0) v = '';   // klik semula = semua
      set('kmp', v); $('fKmp').value = v; render();
      var s = document.querySelector('.main .sec'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });
  var q = $('fQ');
  if (q) q.oninput = function () {
    st.q = this.value.trim().toUpperCase(); st.nG = 24;
    var pos = this.selectionStart; render(); var n = $('fQ'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {}
  };
  var bl = $('btnLap'); if (bl) bl.onclick = laporan;
  m.querySelectorAll('[data-op]').forEach(function (b) { b.onclick = function () { st.opS = {}; st.opS[b.dataset.op] = 1; st.opNone = false; st.olA = {}; st.nG = 24; st.nS = 24; render(); keAtas(); }; });
  m.querySelectorAll('[data-oa]').forEach(function (c) { c.onchange = function () { if (c.checked) st.olA[c.dataset.oa] = 1; else delete st.olA[c.dataset.oa]; st.nG = 24; st.nS = 24; render(); }; });
  var mg = $('moreG'); if (mg) mg.onclick = function () { st.nG += 48; render(); };
  var ms = $('moreS'); if (ms) ms.onclick = function () { st.nS += 48; render(); };
}
/* ================= LAPORAN BILANGAN (cetak / PDF) ================= */
function laporan() {
  if (!RAW || DATA.versi !== CORE.VERSI) {
    dialog('<h3>Laporan belum boleh dijana</h3><p>' + (RAW ? 'Data ini diproses oleh versi lama.' : 'Data penuh tiada dalam peranti ini.') +
      ' Sila klik <b>Muat naik data baru</b> dan muat naik semula fail eOperasi.</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
    $('ok').onclick = tutup; return;
  }
  var OL = st.sub === 'OL', F = null, nm, kd = '';
  if (OL) nm = opLbl(true);
  else { CORE.FN.forEach(function (f) { if (f[1] === st.sub) F = f; }); nm = F[0]; kd = F[1]; }
  var nmO = opAda() ? opLbl(true) : nm, nmA = OL ? 'subjek yang ditanda' : nm;   // nmO: label opsyen · nmA: label mengajar
  function L(n) { return RAW.lajur.indexOf(n); }
  function V(r, j) { if (j < 0) return ''; var c = RAW.kol[j]; return c.v[c.i[r]]; }
  var jP = L('PPD'), jK = L('KOD SEKOLAH'), jN = L('NAMA SEKOLAH'), jJ = L('JENIS SEKOLAH'), jD = L('OPSYEN DOMINAN'), jT = L('STATUS GURU TINGKATAN 6'),
      jO = [L('OPSYEN 1'), L('OPSYEN 2'), L('OPSYEN 3')], jS = [L('SUBJEK AJAR1'), L('SUBJEK AJAR2'), L('SUBJEK AJAR3')], jH = L('TARIKH KHIDMAT SEKOLAH SEMASA');
  var mO = {}, mA = {};
  function ops(x) {
    if (!(x in mO)) { var u = x.toUpperCase(); mO[x] = opAda() ? !!st.opS[x] : (!!u && u !== 'TIADA' && u !== '-' && F[3](u)); }
    return mO[x];
  }
  function ajr(x) { if (!(x in mA)) { mA[x] = !!x && (OL ? !!st.olA[x] : F[2](x.toUpperCase())); } return mA[x]; }
  var pilih = st.ppd !== '' ? DATA.ppd[+st.ppd] : null, by = {}, ord = [];
  if (!pilih) DATA.ppd.forEach(function (p) { by[p] = { nm: p.replace('PPD ', ''), a: [0, 0], b: [0, 0, 0] }; ord.push(p); });
  for (var r = 0; r < RAW.n; r++) {
    var jn = V(r, jJ).toUpperCase(), kt = CORE.kat(jn), sk = jn === 'KOLEJ TINGKATAN 6' ? 3 : kt;
    if (F && F[4] === 1 && kt === 0) continue;      // elektif: bukan sekolah rendah
    if (F && F[4] === 2 && kt !== 0) continue;      // BCSK/BTSK: sekolah rendah sahaja
    if (st.thn && !lepasThn(CORE.tkh(V(r, jH)))) continue;   // tempoh di sekolah semasa
    var s = jS.map(function (j) { return V(r, j); });
    if (!padanKat(sk, CORE.t6(jn, V(r, jT), s))) continue;
    var ppd = V(r, jP); if (pilih && ppd !== pilih) continue;
    var dm = ops(V(r, jD)), ada = jO.some(function (j) { return ops(V(r, j)); }), aj = s.some(ajr);
    if (!dm && !ada && !aj) continue;
    var key = pilih ? V(r, jK) + '|' + (V(r, jN) || 'GURU POOL (TIADA SEKOLAH)') : ppd;
    if (!by[key]) { by[key] = { nm: pilih ? (V(r, jN) || 'GURU POOL (TIADA SEKOLAH)') : ppd.replace('PPD ', ''), a: [0, 0], b: [0, 0, 0] }; ord.push(key); }
    var x = by[key];
    if (dm) { x.a[0]++; if (aj) x.a[1]++; }
    if (ada) { x.b[0]++; if (aj) x.b[1]++; } else if (aj) x.b[2]++;
  }
  var R = ord.map(function (k) { return by[k]; });
  if (pilih) R.sort(function (p, q) { return p.nm < q.nm ? -1 : p.nm > q.nm ? 1 : 0; });
  var T = { nm: pilih ? 'Jumlah ' + pilih.replace('PPD ', '') : 'Negeri Pahang', a: [0, 0], b: [0, 0, 0] };
  R.forEach(function (x) { T.a[0] += x.a[0]; T.a[1] += x.a[1]; T.b[0] += x.b[0]; T.b[1] += x.b[1]; T.b[2] += x.b[2]; });
  function pc(a, b) { return b ? Math.round(a * 100 / b) : 0; }
  function warna(tid) {           // biru (rendah) → hijau (sederhana) → merah (tinggi), ikut peratus Tidak Mengajar
    var P = R.filter(function (x) { return tid(x)[1]; }).map(function (x) { return tid(x)[0] / tid(x)[1]; });
    var lo = Math.min.apply(null, P), hi = Math.max.apply(null, P);
    return function (n, d) {           // warna (hue): biru 225 → hijau 130 → merah 0
      if (!d) return '';
      var t = hi > lo ? (n / d - lo) / (hi - lo) : 0.5, h = t < 0.5 ? 225 - 190 * t : 260 * (1 - t);
      return ' style="background:hsl(' + Math.round(h) + ',85%,86%)"';
    };
  }
  var wA = warna(function (x) { return [x.a[0] - x.a[1], x.a[0]]; }), wB = warna(function (x) { return [x.b[0] - x.b[1], x.b[0]]; });
  function tid(n, d, w) { return '<td' + (w ? w(n, d) : '') + '>' + fmt(n) + (d ? ' (' + pc(n, d) + '%)' : '') + '</td>'; }
  var kol = pilih ? 'Sekolah' : 'PPD';
  var tA = '<table class="ltab"><thead><tr><th>' + kol + '</th><th>Jumlah</th><th>Mengajar</th><th>Tidak Mengajar</th></tr></thead><tbody>' +
    R.map(function (x) { return '<tr><td>' + esc(x.nm) + '</td><td>' + fmt(x.a[0]) + '</td><td>' + fmt(x.a[1]) + '</td>' + tid(x.a[0] - x.a[1], x.a[0], wA) + '</tr>'; }).join('') +
    '<tr class="tot"><td>' + esc(T.nm) + '</td><td>' + fmt(T.a[0]) + '</td><td>' + fmt(T.a[1]) + '</td>' + tid(T.a[0] - T.a[1], T.a[0]) + '</tr></tbody></table>';
  var tB = '<table class="ltab"><thead><tr><th>' + kol + '</th><th>Ada opsyen' + (opAda() ? '' : ' ' + esc(kd)) + '</th><th>Mengajar</th><th>Tidak Mengajar</th><th>Ajar tanpa opsyen</th></tr></thead><tbody>' +
    R.map(function (x) { return '<tr><td>' + esc(x.nm) + '</td><td>' + fmt(x.b[0]) + '</td><td>' + fmt(x.b[1]) + '</td>' + tid(x.b[0] - x.b[1], x.b[0], wB) + '<td>' + fmt(x.b[2]) + '</td></tr>'; }).join('') +
    '<tr class="tot"><td>' + esc(T.nm) + '</td><td>' + fmt(T.b[0]) + '</td><td>' + fmt(T.b[1]) + '</td>' + tid(T.b[0] - T.b[1], T.b[0]) + '<td>' + fmt(T.b[2]) + '</td></tr></tbody></table>';
  var leg = '<div class="kleg">Warna Tidak Mengajar (ikut peratus): <span><i style="background:hsl(225,85%,86%)"></i>terendah</span><span><i style="background:hsl(130,85%,86%)"></i>sederhana</span><span><i style="background:hsl(0,85%,86%)"></i>tertinggi</span></div>';
  var RA = R.filter(function (x) { return x.a[0]; }).map(function (x) { return { nm: x.nm, p: pc(x.a[0] - x.a[1], x.a[0]) }; }).sort(function (p, q) { return q.p - p.p; });
  var aj = T.b[1] + T.b[2], rum = [
    'Seramai <b>' + fmt(T.a[0]) + '</b> guru beropsyen dominan ' + esc(nmO) + '; <b>' + fmt(T.a[0] - T.a[1]) + '</b> (' + pc(T.a[0] - T.a[1], T.a[0]) + '%) tidak mengajar ' + esc(nmA) + '.',
    RA.length > 1 ? 'Peratus tidak mengajar (opsyen dominan) tertinggi: <b>' + esc(RA[0].nm) + '</b> (' + RA[0].p + '%); terendah: <b>' + esc(RA[RA.length - 1].nm) + '</b> (' + RA[RA.length - 1].p + '%).' : '',
    'Seramai <b>' + fmt(T.b[0]) + '</b> guru ada opsyen ' + esc(nmO) + ' (Opsyen 1–3); <b>' + fmt(T.b[0] - T.b[1]) + '</b> (' + pc(T.b[0] - T.b[1], T.b[0]) + '%) tidak mengajar ' + esc(nmA) + '.',
    'Seramai <b>' + fmt(aj) + '</b> guru mengajar ' + esc(nmA) + '; <b>' + fmt(T.b[2]) + '</b> (' + pc(T.b[2], aj) + '%) daripadanya tiada opsyen ' + esc(nmO) + '.'
  ];
  var m = DATA.meta || {};
  $('lapK').innerHTML =
    '<div class="kh"><div><h2>LAPORAN BILANGAN GURU</h2><div class="ks"><b>' + (OL ? 'Opsyen: ' + esc(nm) : esc(nm) + ' (' + esc(kd) + ')' + (opAda() ? ' · Opsyen: ' + esc(opLbl(true)) : '')) +
      '</b> · Peringkat: ' + katSel().map(function (k) { return KAT[+k]; }).join(' + ') + ' · ' + (pilih ? esc(pilih) : 'Negeri Pahang') + '</div>' +
      (OL ? '<div class="ks">Dikira mengajar: ' + Object.keys(st.olA).map(esc).join(', ') + '</div>' : '') +
      (st.thn ? '<div class="ks">Tempoh di sekolah semasa: <b>≥ ' + st.thn + ' tahun</b></div>' : '') + '<div class="ks">Sumber: ' + esc(m.fail || '-') + ' · Dijana ' +
      esc(new Date().toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' })) + '</div></div><span class="sulit">SULIT</span></div>' +
    '<section data-b="A"><h3>A. Ikut opsyen dominan</h3><p class="kn" data-b="N">Guru yang Opsyen Dominan ialah ' + esc(nmO) + '. Mengajar = ' + esc(nmA) + ' ada dalam Subjek Ajar 1, 2 atau 3.</p>' + tA + leg + '</section>' +
    '<section data-b="B"><h3>B. Ikut opsyen 1–3</h3><p class="kn" data-b="N">Guru yang ada opsyen ' + esc(nmO) + ' dalam Opsyen 1, 2 atau 3. Ajar tanpa opsyen = mengajar ' + esc(nmA) + ' tetapi tiada opsyen ' + esc(nmO) + '.</p>' + tB + leg + '</section>' +
    '<section data-b="R"><h3>Rumusan</h3><ul class="krum">' + rum.map(function (x, i) { return '<li data-b="' + (i < 2 ? 'A' : 'B') + '">' + x + '</li>'; }).join('') + '</ul></section>' +
    (st.kats['3'] ? '<p class="kn" data-b="N" style="margin-top:8px">Tingkatan 6 = guru sekolah menengah yang ada status Guru Tingkatan 6, atau mengajar subjek T6, atau di Kolej Tingkatan 6. Setiap guru dikira sekali sahaja.</p>' : '') +
    '<footer class="hm"><div class="l1">Dibangunkan oleh Shamil &amp; Suzaimi<sup>TM</sup></div>' +
    '<div class="l2"><span class="nw">Sektor Pengurusan Sekolah<span class="dot" aria-hidden="true"></span></span><span class="nw">Jabatan Pendidikan Negeri Pahang 2026</span></div>' +
    '<div class="l3">© Hak milik Sektor Pengurusan Sekolah, JPN Pahang. Sistem ini tidak boleh diubah suai, disalin atau diedarkan tanpa kebenaran bertulis.</div></footer>';
  lapPilih(); document.body.classList.add('lap-on'); $('lapOv').scrollTop = 0;
}
/* Pilihan bahagian untuk dicetak: A, B, Rumusan (R), Nota takrif (N). Butir rumusan ikut jadual yang dipilih. */
var LP = { A: 1, B: 1, R: 1, N: 1 };
function lapPilih() {
  var k = $('lapK'), ul = k.querySelector('.krum');
  k.querySelectorAll('section[data-b], p[data-b]').forEach(function (e) { e.hidden = !LP[e.dataset.b]; });
  if (ul) {
    var ikut = LP.A || LP.B;   // jika ada jadual dipilih, butir rumusan ikut jadual itu; jika tiada, papar semua
    ul.querySelectorAll('li[data-b]').forEach(function (e) { e.hidden = (ikut && !LP[e.dataset.b]) || !e.innerHTML; });
    ul.parentNode.hidden = !LP.R || !ul.querySelector('li:not([hidden])');
  }
}
$('lapP').onchange = function (e) {
  var c = e.target, n = {};
  $('lapP').querySelectorAll('input:checked').forEach(function (x) { n[x.value] = 1; });
  if (!n.A && !n.B && !n.R) { c.checked = true; return; }   // sekurang-kurangnya satu bahagian utama
  LP = n; lapPilih();
};
$('lapTutup').onclick = function () { document.body.classList.remove('lap-on'); };
$('lapCetak').onclick = function () { window.print(); };
function keAtas() { var c = document.querySelector('.crumb'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function kosong() {
  $('main').innerHTML =
    '<div class="hero"><div class="big"><svg class="ico" style="width:40px;height:40px"><use href="#i-suluh"/></svg></div>' +
    '<h2>Tiada data lagi</h2><p>Muat naik fail eksport eOperasi untuk mula menyuluh guru yang ada opsyen tetapi tidak mengajar subjek itu.</p>' +
    '<ol><li>Muat turun eksport maklumat guru daripada eOperasi (.txt atau .zip).</li>' +
    '<li>Pergi ke <b>TETAPAN</b> dan muat naik fail tersebut (admin sahaja).</li>' +
    '<li>Data disimpan di pelayan — semua pengguna yang dibenarkan dapat melihatnya.</li></ol>' +
    '<label class="btn pri" for="file"><svg class="ico"><use href="#i-up"/></svg>Muat naik data baru</label></div>' + nota();
}
var srcAda = null;

