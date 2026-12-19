/* ===== PRELUDE (webapp) ===== */
var TOKEN = null, USER = null, META = {};
function u8(s){ return new TextEncoder().encode(s); }
function strim(u, cs){ return new Response(new Blob([u]).stream().pipeThrough(cs)).arrayBuffer().then(function(b){ return new Uint8Array(b); }); }
var fmt = function(n){ return Number(n).toLocaleString('en-US'); };
function padamSemua(){ return Promise.resolve(); }
function mulaMuat(){ var o=document.getElementById('loadOv'); if(o) o.classList.add('on'); }
function habisMuat(){ var o=document.getElementById('loadOv'); if(o) o.classList.remove('on'); }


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
  return { render: render, buka: buka, kpSet: kpSet, pasBaru: function () { balik = null; }, lupaSuluh: function () { dariS = null; },
           baru: function () { cache = null; kpPeta = null; ppdSet = null; balik = null; cur = -1; q = ''; jejak = []; dariS = null; } };
})();

/* Tukar tab */
var TAB = 'S';

/* ===== SUMBER + MUAT NAIK (webapp backend) ===== */
function sumber() {
  if (!$('srcNm')) return;   /* panel SUMBER DATA dialih ke TETAPAN */
  $('btnDel').hidden = !DATA && !PAS && !SEJ;
  $('srcSej').textContent = SEJ ? fmt(SEJ.rekod) + ' rekod · ' + ((SEJ.meta || {}).tarikh || '') : 'Belum dimuat naik.';
  $('srcPas').textContent = PAS ? fmt(PAS.rekod) + ' rekod · ' + ((PAS.meta || {}).tarikh || '') : 'Belum dimuat naik.';
  if (!DATA) {
    $('srcNm').textContent = 'Tiada data';
    $('srcMeta').textContent = 'Muat naik fail eksport eOperasi untuk bermula.';
    $('srcOld').style.display = 'none';
    return;
  }
  var m = DATA.meta || {};
  $('srcNm').textContent = m.fail || '-';
  $('srcMeta').textContent = fmt(DATA.rekod) + ' rekod · ' + DATA.ppd.length + ' PPD · ' + (m.tarikh || '');
  $('srcOld').style.display = DATA.versi === CORE.VERSI ? 'none' : '';
}

/* ================= MUAT NAIK ================= */
function dialog(h) { $('box').innerHTML = h; $('ov').classList.add('on'); }
function tutup() { $('ov').classList.remove('on'); }
$('file').onclick = function () { this.value = ''; };   // pilih fail sama semula pun dikesan
$('file').onchange = function () {
  var f = this.files[0]; if (!f) return;
  dialog('<div class="spin"></div><h3>Memproses data…</h3><p>' + esc(f.name) + '</p><p style="color:var(--mute)">Sila tunggu beberapa saat.</p>');
  setTimeout(function () {
    bacaFail(f).then(function (teks) {
      var kepala = teks.slice(0, 30000);
      if (/NO\.?\s*PERMOHONAN/i.test(kepala) && /<table/i.test(kepala)) { muatEgt(f, teks); return; }
      if (/jawatan_opsyen/i.test(kepala) || /beza_C-B/i.test(kepala)) { muatBSKG(f, teks); return; }
      if (kepala.indexOf('KPPASANGAN1') > -1) { muatPasangan(f, teks); return; }
      if (kepala.indexOf('TEMPAT PERKHIDMATAN') > -1 && kepala.indexOf('PERGERAKAN') > -1 && kepala.indexOf('OPSYEN 1') < 0) { muatSejarah(f, teks); return; }
      var d = CORE.proses(teks), raw = d.raw; delete d.raw;
      d.meta = { fail: f.name, tarikh: 'dimuat naik ' + new Date().toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' }) };
      dialog('<h3>' + (DATA ? 'Ganti data lama?' : 'Simpan data ini?') + '</h3><p><b>' + esc(f.name) + '</b></p>' +
        '<p>' + fmt(d.rekod) + ' rekod guru · ' + d.ppd.length + ' PPD' + (d.ppd.length <= 3 ? ' (' + d.ppd.map(function (p) { return p.replace('PPD ', ''); }).join(', ') + ')' : '') + '</p>' +
        (DATA ? '<p style="color:var(--mute)">Data sedia ada (' + fmt(DATA.rekod) + ' rekod) akan diganti.</p>' : '') +
        '<div class="acts"><button class="btn ghost" id="no" type="button">Batal</button><button class="btn pri" id="ya" type="button">' + (DATA ? 'Ganti' : 'Simpan') + '</button></div>');
      $('no').onclick = tutup;
      $('ya').onclick = function () {
        dialog('<div class="spin"></div><h3>Menghantar data ke sistem…</h3><p id="prog" style="color:var(--mute)"></p>');
        hantarRujukan('guru', Object.assign({}, d, { raw: raw }), d.rekod, function (i, n) { var p=$('prog'); if(p) p.textContent='Bahagian '+i+' / '+n; })
          .then(function () {
            DATA = d; RAW = raw; TR.baru(); st.ppd=''; st.sek=''; $('fSek').value='';
            isiPpd(); isiSekolah(); sumber(); segar(); selepasMuat();
            dialog('<h3>Data disimpan</h3><p>Data guru dikemas kini untuk semua pengguna. ' + fmt(d.rekod) + ' rekod.</p>' +
              '<div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
            $('ok').onclick = tutup;
          }, function (e) {
            dialog('<h3>Gagal menghantar</h3><p>' + esc(e.message||e) + '</p><p style="color:var(--mute)">Data lama tidak terjejas.</p>' +
              '<div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
            $('ok').onclick = tutup;
          });
      };
    }).catch(function (e) {
      dialog('<h3>Gagal memproses</h3><p>' + esc(e.message || e) + '</p><p style="color:var(--mute)">Data lama tidak terjejas.</p>' +
        '<div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = tutup;
    });
  }, 60);
};
function muatPasangan(f, teks) {
  var p = prosesPasangan(teks), pad = 0;
  p.meta = { fail: f.name, tarikh: 'dimuat naik ' + new Date().toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' }) };
  if (RAW) { var c = TR.kpSet(); Object.keys(p.m).forEach(function (k) { if (c[k] != null) pad++; }); }
  dialog('<h3>' + (PAS ? 'Ganti data pasangan?' : 'Simpan data pasangan?') + '</h3><p><b>' + esc(f.name) + '</b></p>' +
    '<p>Sepadu Maklumat Pasangan Guru · ' + fmt(p.rekod) + ' rekod guru</p>' +
    (RAW ? '<p style="color:var(--mute)">' + fmt(pad) + ' daripada ' + fmt(p.rekod) + ' (' + (pad * 100 / p.rekod).toFixed(1) + '%) padan dengan data guru sedia ada.</p>'
         : '<p style="color:var(--mute)">Data guru belum dimuat naik. Data pasangan akan dipaparkan selepas data guru dimuat naik.</p>') +
    '<p style="color:var(--mute)">Data guru sedia ada tidak terjejas.</p>' +
    '<div class="acts"><button class="btn ghost" id="no" type="button">Batal</button><button class="btn pri" id="ya" type="button">' + (PAS ? 'Ganti' : 'Simpan') + '</button></div>');
  $('no').onclick = tutup;
  $('ya').onclick = function () {
    dialog('<div class="spin"></div><h3>Menghantar data pasangan…</h3><p id="prog" style="color:var(--mute)"></p>');
    hantarRujukan('pasangan', p, p.rekod, function (i, n) { var x=$('prog'); if(x) x.textContent='Bahagian '+i+' / '+n; }).then(function () {
      PAS = p; TR.pasBaru(); sumber(); if (TAB === 'T') TR.render(); selepasMuat();
      dialog('<h3>Data pasangan disimpan</h3><p>Maklumat pasangan kini boleh dilihat di TRACER GURU oleh semua pengguna.</p>' +
        '<div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = tutup;
    }, function (e) {
      dialog('<h3>Gagal menghantar</h3><p>' + esc(e.message||e) + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = tutup;
    });
  };
}
function muatSejarah(f, teks) {
  var p = prosesSejarah(teks), pad = 0;
  p.meta = { fail: f.name, tarikh: 'dimuat naik ' + new Date().toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' }) };
  if (RAW) { var c = TR.kpSet(); Object.keys(p.m).forEach(function (k) { if (c[k] != null) pad++; }); }
  dialog('<h3>' + (SEJ ? 'Ganti data sejarah perkhidmatan?' : 'Simpan data sejarah perkhidmatan?') + '</h3><p><b>' + esc(f.name) + '</b></p>' +
    '<p>Sepadu Maklumat Sejarah Perkhidmatan · ' + fmt(p.rekod) + ' rekod · ' + fmt(p.guru) + ' guru</p>' +
    (RAW ? '<p style="color:var(--mute)">' + fmt(pad) + ' daripada ' + fmt(p.guru) + ' guru (' + (pad * 100 / p.guru).toFixed(1) + '%) padan dengan data guru sedia ada.</p>'
         : '<p style="color:var(--mute)">Data guru belum dimuat naik. Sejarah perkhidmatan akan dipaparkan selepas data guru dimuat naik.</p>') +
    '<p style="color:var(--mute)">Data lain tidak terjejas.</p>' +
    '<div class="acts"><button class="btn ghost" id="no" type="button">Batal</button><button class="btn pri" id="ya" type="button">' + (SEJ ? 'Ganti' : 'Simpan') + '</button></div>');
  $('no').onclick = tutup;
  $('ya').onclick = function () {
    dialog('<div class="spin"></div><h3>Menghantar sejarah perkhidmatan…</h3><p id="prog" style="color:var(--mute)"></p>');
    hantarRujukan('sejarah', p, p.rekod, function (i, n) { var x=$('prog'); if(x) x.textContent='Bahagian '+i+' / '+n; }).then(function () {
      SEJ = p; sumber(); if (TAB === 'T') TR.render(); selepasMuat();
      dialog('<h3>Sejarah perkhidmatan disimpan</h3><p>Sejarah perkhidmatan kini boleh dilihat di TRACER GURU oleh semua pengguna.</p>' +
        '<div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = tutup;
    }, function (e) {
      dialog('<h3>Gagal menghantar</h3><p>' + esc(e.message||e) + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = tutup;
    });
  };
}
function dec(s) { var e = document.createElement('textarea'); e.innerHTML = s; return e.value; }
/* ---- muat naik BSKG (.csv, 4 jenis dikesan ikut nama fail) ---- */
function muatBSKG(f, teks) {
  var nm = f.name.toUpperCase(), lvl = /MENENGAH/.test(nm) ? 'm' : 'r', kind = /PPD/.test(nm) ? 'ppd' : 'sek';
  var jenis = 'bskg_' + lvl + '_' + kind, rows = parseCSV(teks);
  if (!rows.length) { dialog('<h3>Fail BSKG kosong</h3><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; return; }
  dialog('<h3>Muat naik BSKG?</h3><p><b>' + esc(f.name) + '</b></p><p>' + (lvl === 'r' ? 'Rendah' : 'Menengah') + ' · ' + (kind === 'ppd' ? 'peringkat PPD' : 'peringkat sekolah') + ' · ' + fmt(rows.length) + ' baris</p>' +
    '<p style="color:var(--mute)">Data BSKG ' + esc(jenis) + ' sedia ada akan diganti.</p><div class="acts"><button class="btn ghost" id="no" type="button">Batal</button><button class="btn pri" id="ya" type="button">Muat naik</button></div>');
  $('no').onclick = tutup;
  $('ya').onclick = function () {
    dialog('<div class="spin"></div><h3>Menghantar BSKG…</h3><p id="prog" style="color:var(--mute)"></p>');
    hantarRujukan(jenis, rows, rows.length, function (i, n) { var p = $('prog'); if (p) p.textContent = 'Bahagian ' + i + ' / ' + n; }).then(function () {
      BSKG.setBSKG(jenis, rows); selepasMuat();
      dialog('<h3>BSKG disimpan</h3><p>' + esc(jenis) + ' · ' + fmt(rows.length) + ' baris, untuk semua pengguna.</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = function () { tutup(); if (TAB === 'B') BSKG.render(); };
    }, function (e) { dialog('<h3>Gagal</h3><p>' + esc(e.message || e) + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; });
  };
}
/* ---- muat naik eGTukar (.xls jadual HTML; header 2-baris + rowspan) ---- */
function egtCells(tr) {
  var out = [], re = /<t[dh]([^>]*)>([\s\S]*?)<\/t[dh]>/gi, m;
  while ((m = re.exec(tr))) {
    var a = m[1], cs = /colspan=["']?(\d+)/i.exec(a), rs = /rowspan=["']?(\d+)/i.exec(a);
    var txt = dec(m[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    out.push([txt, cs ? +cs[1] : 1, rs ? +rs[1] : 1]);
  }
  return out;
}
function parseEgt(teks, jenis) {
  var trs = [], re = /<tr[^>]*>([\s\S]*?)<\/tr>/gi, m;
  while ((m = re.exec(teks))) trs.push(m[1]);
  if (trs.length < 2) throw new Error('Jadual eGTukar tidak dijumpai.');
  var r0 = egtCells(trs[0]), two = r0.some(function (c) { return c[2] >= 2; }), hdr = [], grpEnd = -1, ds;
  if (two) {
    var r1 = egtCells(trs[1]), j1 = 0;
    r0.forEach(function (c) {
      if (c[2] >= 2) { for (var k = 0; k < c[1]; k++) hdr.push(c[0]); }
      else { for (var k = 0; k < c[1]; k++) { hdr.push((c[0] + ' ' + ((r1[j1] || [''])[0])).trim()); j1++; } grpEnd = hdr.length; }
    });
    ds = 2;
  } else { hdr = r0.map(function (c) { return c[0]; }); grpEnd = hdr.length; ds = 1; }
  function drow(tr) { var o = [], re2 = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, mm; while ((mm = re2.exec(tr))) o.push(dec(mm[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()); return o; }
  var data = []; for (var i = ds; i < trs.length; i++) { var d = drow(trs[i]); if (d.length) data.push(d); }
  if (data.length && hdr.length < data[0].length && grpEnd >= 0) {
    var ph = []; for (var k = 0; k < data[0].length - hdr.length; k++) ph.push('');
    hdr = hdr.slice(0, grpEnd).concat(ph).concat(hdr.slice(grpEnd));
  }
  function ix(name) { name = name.toUpperCase(); var i; for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase() === name) return i; for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase().indexOf(name) > -1) return i; return -1; }
  var iNo = ix('NO. PERMOHONAN'), iNa = ix('NAMA'), iKp = ix('NOMBOR KP BARU'), iSek = ix('NAMA SEKOLAH'), iPpd = ix('PPD ASAL'), iSub = ix('MATA PELAJARAN AKADEMIK 1'), iKod = ix('KOD AKADEMIK');
  var stat = []; hdr.forEach(function (h, i) { if (/STATUS|SOKONGAN|ULASAN|DILULUSKAN|PENGESAH/i.test(h) && h) stat.push([h, i]); });
  function cariKP(d) { for (var j=0;j<d.length;j++) if (/^\d{12}$/.test(d[j]) || /^(RF|T|G|TT|PL)\d{5,}$/i.test(d[j])) return j; return -1; }
  function cariNo(d) { for (var j=0;j<d.length;j++) if (/^[A-Za-z]\d{7,}$/.test(d[j])) return j; return -1; }
  var out = [];
  data.forEach(function (d) {
    // No. permohonan: ikut lajur jika sah, jika tidak tambat ikut corak (elak sasar lajur)
    var no = (iNo >= 0 && /^[A-Za-z]\d{7,}$/.test(d[iNo] || '')) ? d[iNo] : (function () { var j = cariNo(d); return j >= 0 ? d[j] : (iNo >= 0 ? d[iNo] : ''); })();
    if (!no) return;
    // Nama & KP: tambat ikut corak No. KP (nama mendahului KP) — kebal walau header masuk tinggalkan lajur alamat
    var nama = iNa >= 0 ? d[iNa] : '', kp = iKp >= 0 ? d[iKp] : '', kj = cariKP(d);
    if (kj >= 0) { kp = d[kj]; if (kj > 0 && /[A-Za-z]{3,}/.test(d[kj-1]) && !/^\d/.test(d[kj-1])) nama = d[kj-1]; }
    var st = {}; stat.forEach(function (p) { st[p[0]] = d[p[1]] || ''; });
    out.push({ no_permohonan: no, jenis: jenis, status: st,
      data: { nama: nama, kp: kp, sekolah_asal: iSek >= 0 ? d[iSek] : '', ppd_asal: iPpd >= 0 ? d[iPpd] : '', subjek: iSub >= 0 ? d[iSub] : '', opsyen: iKod >= 0 ? d[iKod] : '' } });
  });
  return out;
}
function muatEgt(f, teks) {
  var nm = f.name.toLowerCase();
  var jenis = /masuk/.test(nm) ? 'masuk' : (/antara_daerah|keseluruhan|antara daerah/.test(nm) ? 'antara daerah' : (/keluar/.test(nm) ? 'keluar' : 'eGTukar'));
  var baris;
  try { baris = parseEgt(teks, jenis); }
  catch (e) { dialog('<h3>Gagal baca eGTukar</h3><p>' + esc(e.message) + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; return; }
  if (!baris.length) { dialog('<h3>Tiada permohonan</h3><p>Tiada baris dengan NO. PERMOHONAN.</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; return; }
  dialog('<h3>Muat naik eGTukar?</h3><p><b>' + esc(f.name) + '</b></p><p>Jenis: ' + esc(jenis) + ' · ' + fmt(baris.length) + ' permohonan</p>' +
    '<p style="color:var(--mute)">Dikemas kini ikut NO. PERMOHONAN; keputusan SPS tidak disentuh. Status berubah di bawah keputusan sedia ada akan ditanda semak-semula.</p>' +
    '<div class="acts"><button class="btn ghost" id="no" type="button">Batal</button><button class="btn pri" id="ya" type="button">Muat naik</button></div>');
  $('no').onclick = tutup;
  $('ya').onclick = function () {
    dialog('<div class="spin"></div><h3>Menghantar eGTukar…</h3>');
    apiCall('import', { jenis: 'egtukar', baris: baris }).then(function (r) {
      if (!r.ok) { dialog('<h3>Gagal</h3><p>' + esc(r.msg || '') + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; return; }
      EGT.reset(); selepasMuat();
      dialog('<h3>eGTukar dikemas kini</h3><p>Baharu: ' + fmt(r.baharu || 0) + ' · Dikemas kini: ' + fmt(r.kemas || 0) + ' · Perlu semak semula: ' + fmt(r.semakSemula || 0) + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = function () { tutup(); if (TAB === 'E') EGT.render(); };
    });
  };
}
function bacaFail(f) {
  return f.arrayBuffer().then(function (buf) {
    var u = new Uint8Array(buf);
    if (u[0] === 0x50 && u[1] === 0x4B) return unzip(buf);
    return new TextDecoder('utf-8').decode(u);
  });
}
function unzip(buf) {
  var v = new DataView(buf), n = buf.byteLength, e = -1;
  for (var i = n - 22; i >= Math.max(0, n - 65557); i--) { if (v.getUint32(i, true) === 0x06054b50) { e = i; break; } }
  if (e < 0) return Promise.reject(new Error('Fail zip tidak sah.'));
  var cnt = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), pick = null;
  for (var k = 0; k < cnt; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    var met = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true),
        nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    var nm = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    if (!pick && /\.txt$/i.test(nm)) pick = { met: met, cs: cs, lo: lo };
    p += 46 + nl + xl + cl;
  }
  if (!pick) return Promise.reject(new Error('Tiada fail .txt dalam zip.'));
  var ds = pick.lo + 30 + v.getUint16(pick.lo + 26, true) + v.getUint16(pick.lo + 28, true);
  var data = new Uint8Array(buf, ds, pick.cs);
  if (pick.met === 0) return Promise.resolve(new TextDecoder('utf-8').decode(data));
  if (pick.met !== 8) return Promise.reject(new Error('Jenis mampatan zip tidak disokong.'));
  if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Pelayar terlalu lama untuk membuka zip. Sila guna fail .txt.'));
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}


/* ===== TUKAR TAB + SELEPAS MUAT + BACKEND API (webapp) ===== */
/* Tukar tab */
var TAB = 'S';
function tukarTab(t) {
  TAB = t;
  ['S','T','B','E','Tet'].forEach(function(x){ var b=$('tab'+x); if(b) b.setAttribute('aria-selected', x===t); });
  $('main').hidden = t!=='S'; $('flt').hidden = t!=='S';
  $('mainT').hidden = t!=='T'; $('mainB').hidden = t!=='B'; $('mainE').hidden = t!=='E'; $('mainTet').hidden = t!=='Tet';
  document.body.classList.toggle('penuh', t !== 'S');
  var side=document.querySelector('.side'); if(side) side.style.display = (t==='S') ? '' : 'none';
  if (t==='T') TR.render();
  if (t==='B') BSKG.render();
  if (t==='E') EGT.render();
  if (t==='Tet') TET.render();
}
$('tabS').onclick = function () { TR.lupaSuluh(); tukarTab('S'); };
$('tabT').onclick = function () { TR.lupaSuluh(); tukarTab('T'); };
$('tabB').onclick = function () { tukarTab('B'); };
$('tabE').onclick = function () { tukarTab('E'); };
$('tabTet').onclick = function () { tukarTab('Tet'); };
function segar() { render(); if (TAB === 'T') TR.render(); }
/* selepas muat naik berjaya: segarkan metadata + paparan tab semasa */
function selepasMuat() {
  return apiCall('meta', {}).then(function (m) { if (m && m.ok) META = m; }).then(function () {
    if (TAB === 'Tet') TET.render();
    else if (TAB === 'B') BSKG.render();
    else if (TAB === 'E') EGT.render();
    else { segar(); if (TAB === 'T') TR.render(); }
  });
}

/* Padam data (webapp: tiada butang padam setempat — diganti semasa muat naik) */
var _btnDel = $('btnDel');
if (_btnDel) _btnDel.onclick = function () {
  dialog('<h3>Padam data?</h3><p>Semua data guru dalam pelayar peranti ini akan dipadam.</p>' +
    '<p style="color:var(--mute)">Fail eOperasi asal tidak terjejas. Anda boleh muat naik semula bila-bila masa.</p>' +
    '<div class="acts"><button class="btn ghost" id="no" type="button">Batal</button><button class="btn red" id="ya" type="button">Padam</button></div>');
  $('no').onclick = tutup;
  $('ya').onclick = function () {
    padamSemua().then(function () { return true; }, function () { return false; }).then(function (ok) {
      DATA = null; RAW = null; PAS = null; SEJ = null; SAH = {}; TR.baru(); st.ppd = ''; st.sek = ''; $('fSek').value = '';
      isiPpd(); sumber(); segar();
      dialog('<h3>' + (ok ? 'Data dipadam' : 'Gagal memadam') + '</h3><p>' +
        (ok ? 'Tiada lagi data guru dalam pelayar peranti ini.' : 'Sila cuba sekali lagi.') +
        '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
      $('ok').onclick = tutup;
    });
  };
};

/* ============================================================
   WEBAPP: login + backend (menggantikan kod akses + IndexedDB)
   Reka bentuk: pelayar proses & papar (guna core.js); backend
   simpan blob mampat. Tetapkan PGP_API ke URL /exec Apps Script.
   ============================================================ */
/* PGP_API & CFG_BSKG ditakrif dalam config.js (dimuat sebelum app.js) — jangan isytihar semula di sini. */
var TOKEN = null, USER = null, META = {};

/* ---- API ---- */
function apiCall(action, params) {
  if (String(PGP_API).indexOf('http') !== 0)
    return Promise.resolve({ ok:false, msg:'URL backend belum ditetapkan (PGP_API).' });
  var body = Object.assign({ action:action, token:TOKEN }, params || {});
  return fetch(PGP_API, { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body:JSON.stringify(body) })
    .then(function (r) { return r.json(); })
    .catch(function (e) { return { ok:false, msg:'Gangguan rangkaian: ' + (e && e.message || e) }; });
}
/* ---- base64 + gzip (guna strim() + CompressionStream sedia ada) ---- */
function b64enc(u) { var s='', C=0x8000; for (var i=0;i<u.length;i+=C) s+=String.fromCharCode.apply(null, u.subarray(i,i+C)); return btoa(s); }
function b64dec(b) { var s=atob(b), u=new Uint8Array(s.length); for (var i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
function gzB64(obj) {
  var json = JSON.stringify(obj, function (k,v) { return ArrayBuffer.isView(v) ? Array.from(v) : v; });
  return strim(u8(json), new CompressionStream('gzip')).then(function (z) { return b64enc(z); });
}
function gunzB64(b) { return strim(b64dec(b), new DecompressionStream('gzip')).then(function (u) { return JSON.parse(new TextDecoder('utf-8').decode(u)); }); }

/* ---- hantar blob rujukan (berkelompok) ---- */
function hantarRujukan(jenis, obj, bil, onProg) {
  return gzB64(obj).then(function (b64) {
    var CH = 900000, jum = Math.ceil(b64.length / CH) || 1, idx = 0;
    function step() {
      var p = { jenis:jenis, idx:idx, jum:jum, data:b64.substring(idx*CH, (idx+1)*CH) };
      if (idx === jum-1) { p.bil = bil; p.jumAksara = b64.length; }
      return apiCall('import', p).then(function (r) {
        if (!r.ok) throw new Error(r.msg || 'Gagal muat naik');
        if (onProg) onProg(idx+1, jum);
        idx++; return idx < jum ? step() : r;
      });
    }
    return step();
  });
}
/* ---- cache IndexedDB (laju login ulangan di peranti sama) ---- */
var IDBN='pgp_cache', IDBS='ruj';
function idbOpen(){ return new Promise(function(res,rej){ try{ var q=indexedDB.open(IDBN,1); q.onupgradeneeded=function(){ try{q.result.createObjectStore(IDBS);}catch(e){} }; q.onsuccess=function(){res(q.result);}; q.onerror=function(){rej(q.error);}; }catch(e){rej(e);} }); }
function idbGet(k){ return idbOpen().then(function(db){ return new Promise(function(res,rej){ var q=db.transaction(IDBS,'readonly').objectStore(IDBS).get(k); q.onsuccess=function(){res(q.result||null);}; q.onerror=function(){rej(q.error);}; }); }); }
function idbSet(k,v){ return idbOpen().then(function(db){ return new Promise(function(res,rej){ var q=db.transaction(IDBS,'readwrite').objectStore(IDBS).put(v,k); q.onsuccess=function(){res();}; q.onerror=function(){rej(q.error);}; }); }); }
function idbPadam(){ return idbOpen().then(function(db){ return new Promise(function(res){ var q=db.transaction(IDBS,'readwrite').objectStore(IDBS).clear(); q.onsuccess=function(){res(true);}; q.onerror=function(){res(false);}; }); }).catch(function(){return false;}); }

/* ---- muat blob rujukan (berkelompok); guna cache jika versi sama ---- */
function turunRujukan(jenis) {
  var off = 0, buf = '';
  function step() {
    return apiCall('rujukan', { jenis:jenis, off:off }).then(function (r) {
      if (!r.ok) throw new Error(r.msg || ('Gagal muat ' + jenis));
      buf += r.data; off = r.off + r.data.length;
      return r.habis ? buf : step();
    });
  }
  return step();
}
function muatRujukan(jenis, len, versi) {
  if (!len) return Promise.resolve(null);
  return idbGet(jenis).catch(function(){ return null; }).then(function (hit) {
    if (hit && versi != null && hit.versi === versi && hit.b64) return gunzB64(hit.b64);
    return turunRujukan(jenis).then(function (buf) {
      idbSet(jenis, { versi:(versi==null?0:versi), b64:buf }).catch(function(){});
      return gunzB64(buf);
    });
  });
}
/* ---- muat semua data selepas login ---- */

/* ---- muat semua data selepas login (disesuaikan: panggil isiSubjek + setThnMax untuk tapisan penuh v2) ---- */
/* FASA 1: muat GURU sahaja -> terus papar Suluh. Pasangan/Sejarah/BSKG dimuat di LATAR (tak blok paparan). */
var BG = { aktif:false };
function muatSemua() {
  var ruj = META.rujukan || {};
  return muatRujukan('guru', (ruj.guru||{}).len, (ruj.guru||{}).versi).then(function (g) {
    if (g && g.guru) { RAW = g.raw || null; if (g.raw) delete g.raw; DATA = g; TR.baru(); }
    try { SAH = JSON.parse(localStorage.getItem('pgp_sah_' + (USER&&USER.emel)) || '{}'); } catch (e) { SAH = {}; }
    if (typeof isiSubjek === 'function') isiSubjek();
    if (typeof isiPpd === 'function') isiPpd();
    if (typeof isiSekolah === 'function') isiSekolah();
    if (typeof setThnMax === 'function') setThnMax();
    sumber(); segar();
    muatLatar(ruj);   /* tak di-await: Suluh terus boleh guna, data lain menyusul */
  });
}
/* FASA 2: pasangan + sejarah + BSKG di latar; segarkan tab bila tiap satu sedia */
function muatLatar(ruj) {
  BG.aktif = true;
  muatRujukan('pasangan', (ruj.pasangan||{}).len, (ruj.pasangan||{}).versi).then(function (p) {
    if (p && p.m) { PAS = p; if (TR.pasBaru) TR.pasBaru(); if (TAB==='T') TR.render(); }
    return muatRujukan('sejarah', (ruj.sejarah||{}).len, (ruj.sejarah||{}).versi);
  }).then(function (s) {
    if (s && s.m) { SEJ = s; if (TAB==='T') TR.render(); }
    return BSKG.muat(ruj);
  }).then(function () {
    if (TAB==='B') BSKG.render();
  }).catch(function () { /* latar: abai ralat senyap; buka semula tab untuk cuba lagi */ })
    .then(function () { BG.aktif = false; });
}


/* ===== simpanSah + roleGate + parseCSV + EGT + BSKG + TET (webapp) ===== */
/* simpanSah: webapp simpan di localStorage peranti (per pengguna) */
simpanSah = function () { try { localStorage.setItem('pgp_sah_' + (USER&&USER.emel), JSON.stringify(SAH)); } catch (e) {} return Promise.resolve(); };

/* ---- akses ikut peranan ---- */
function roleGate() {
  var admin = USER && USER.peranan === 'admin';
  document.querySelectorAll('.adminOnly').forEach(function (e) { e.hidden = !admin; });
  var up=$('btnUp'), del=$('btnDel');
  if (up) up.style.display = admin ? '' : 'none';
  if (del) del.style.display = 'none';   // webapp: tiada padam setempat (ganti semasa muat naik)
}

/* ---- penghurai CSV ringkas ---- */
function parseCSV(teks) {
  var baris = teks.replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n').filter(function(x){return x.length;});
  if (!baris.length) return [];
  function sel(line) {
    var out=[], cur='', q=false;
    for (var i=0;i<line.length;i++) { var c=line[i];
      if (q) { if (c==='"') { if (line[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=c; }
      else { if (c==='"') q=true; else if (c===',') { out.push(cur); cur=''; } else cur+=c; } }
    out.push(cur); return out;
  }
  var hdr = sel(baris[0]).map(function(h){return h.trim();}), rows=[];
  for (var r=1;r<baris.length;r++) { var c=sel(baris[r]), o={}; hdr.forEach(function(h,j){o[h]=(c[j]||'').trim();}); rows.push(o); }
  return rows;
}

/* ============================================================
   eGTukar
   ============================================================ */
var EGT = (function () {
  var cache = null, cur = null, filt = 'semua';
  var LBL = { lepas:['LEPAS','ok'], tahan:['TAHAN','bad'], bersyarat:['BERSYARAT',''] };
  function muat() { return apiCall('egtukar', {}).then(function (r) { cache = (r.ok ? r.senarai : []) || []; return cache; }); }
  function reset() { cache = null; }
  function badge(kep) { if(!kep) return '<span class="chip d">Belum diputus</span>'; var l=LBL[kep.keputusan]||['?','']; return '<span class="chip '+l[1]+'">'+l[0]+'</span>'+(kep.semak_semula?' <span class="chip red">SEMAK SEMULA</span>':''); }
  function render() {
    var m = $('mainE');
    if (!USER || USER.peranan !== 'admin') { m.innerHTML = '<div class="empty">Tiada akses.</div>'; return; }
    if (!cache) { m.innerHTML = '<div class="hero"><div class="spin"></div><h2>Memuat eGTukar…</h2></div>'; muat().then(render); return; }
    if (!cache.length) { m.innerHTML = '<div class="hero"><div class="big"><svg class="ico" style="width:40px;height:40px"><use href="#i-brief"/></svg></div><h2>Tiada permohonan eGTukar</h2><p>Muat naik fail eGTukar (.xls) di tab TETAPAN atau butang muat naik.</p></div>'; return; }
    var jns = {}; cache.forEach(function(x){ jns[x.jenis]=(jns[x.jenis]||0)+1; });
    var tabs = ['semua'].concat(Object.keys(jns));
    var list = cache.filter(function(x){ return filt==='semua'||x.jenis===filt; });
    var h = '<section class="panel tsearch"><div class="lbl">eGTUKAR — '+fmt(cache.length)+' permohonan</div>'+
      '<div class="chips">'+tabs.map(function(t){return '<button class="chip'+(t===filt?' ln':' d')+'" data-ef="'+esc(t)+'" type="button">'+esc(t==='semua'?'Semua':t)+(t!=='semua'?' ('+jns[t]+')':'')+'</button>';}).join('')+'</div></section>';
    h += '<div class="tlist">'+list.map(function(x){
      var d=x.data||{};
      return '<button class="tres" type="button" data-eno="'+esc(x.no_permohonan)+'"><b>'+esc(d.nama||x.no_permohonan)+'</b>'+
        '<span>'+esc(x.no_permohonan)+' · '+esc(x.jenis)+'</span><span>'+esc(d.sekolah_asal||'')+' · '+esc(d.ppd_asal||'')+'</span>'+
        '<em>'+badge(x.keputusan)+'</em></button>';
    }).join('')+'</div>';
    m.innerHTML = h;
    m.querySelectorAll('[data-ef]').forEach(function(b){ b.onclick=function(){ filt=b.dataset.ef; render(); }; });
    m.querySelectorAll('[data-eno]').forEach(function(b){ b.onclick=function(){ cur=b.dataset.eno; panel(); }; });
  }
  function panel() {
    var x = cache.filter(function(y){return y.no_permohonan===cur;})[0]; if(!x) return;
    var d=x.data||{}, s=x.status||{}, m=$('mainE');
    var crit = impak(d);
    var rows = Object.keys(s).map(function(k){ return '<dt>'+esc(k)+'</dt><dd>'+esc(s[k]||'-')+'</dd>'; }).join('');
    var h = '<div class="tbar"><button class="btn grn" id="eBack" type="button"><svg class="ico"><use href="#i-back"/></svg><span>Kembali ke senarai</span></button></div>'+
      '<section class="thead"><div class="av">'+esc((String(d.nama||'?').match(/\b\w/g)||['?']).slice(0,2).join(''))+'</div><div class="ti">'+
      '<h2>'+esc(d.nama||x.no_permohonan)+'</h2><div class="sub">'+esc(x.no_permohonan)+' · '+esc(x.jenis)+'</div>'+
      '<div class="sub">'+esc(d.sekolah_asal||'')+' · '+esc(d.ppd_asal||'')+'</div></div></section>';
    if (x.keputusan && x.keputusan.semak_semula)
      h += '<div class="why"><svg class="ico"><use href="#i-warn"/></svg><span>Status rasmi berubah selepas keputusan dibuat. Sila semak semula.</span></div>';
    h += '<div class="tgrid2">'+
      '<section class="tcard"><h3><svg class="ico"><use href="#i-brief"/></svg>Butiran</h3><dl class="tdl"><dt>Opsyen</dt><dd>'+esc(d.opsyen||'-')+'</dd><dt>Subjek</dt><dd>'+esc(d.subjek||'-')+'</dd><dt>PPD diluluskan</dt><dd>'+esc(s['PPD DILULUSKAN']||s['KOD PPD DILULUSKAN']||'-')+'</dd></dl>'+
      (crit ? '<div class="why"><svg class="ico"><use href="#i-warn"/></svg><span>'+esc(crit)+'</span></div>' : '')+'</section>'+
      '<section class="tcard"><h3><svg class="ico"><use href="#i-lock"/></svg>Status rasmi</h3><dl class="tdl">'+(rows||'<dt>-</dt><dd>-</dd>')+'</dl></section></div>';
    var kep = x.keputusan ? x.keputusan.keputusan : '';
    h += '<section class="tcard"><h3>Keputusan SPS</h3>'+
      '<div class="fld"><label>Nota (pilihan)</label><input id="eNota" type="text" value="'+esc(x.keputusan?x.keputusan.nota:'')+'" placeholder="Catatan ringkas"></div>'+
      '<div class="acts" style="margin-top:12px">'+
      '<button class="btn '+(kep==='lepas'?'grn':'ghost')+'" data-ek="lepas" type="button">LEPAS</button>'+
      '<button class="btn '+(kep==='bersyarat'?'gold':'ghost')+'" data-ek="bersyarat" type="button">BERSYARAT</button>'+
      '<button class="btn '+(kep==='tahan'?'red':'ghost')+'" data-ek="tahan" type="button">TAHAN</button></div></section>';
    m.innerHTML = h;
    $('eBack').onclick = function(){ cur=null; render(); };
    m.querySelectorAll('[data-ek]').forEach(function(b){ b.onclick=function(){
      var nota=($('eNota')||{}).value||'';
      apiCall('keputusan',{no_permohonan:x.no_permohonan,jenis:x.jenis,keputusan:b.dataset.ek,nota:nota}).then(function(r){
        if(!r.ok){ alert(r.msg||'Gagal simpan keputusan'); return; }
        reset(); muat().then(function(){ cur=x.no_permohonan; panel(); });
      });
    };});
  }
  /* impak ringkas: jika subjek kritikal di PPD (C-B<0 dalam BSKG) */
  function impak(d) {
    try {
      var cb = BSKG.cbPPD(d.opsyen || d.subjek, d.ppd_asal);
      if (cb != null && cb < 0) return 'Subjek ini KRITIKAL di ' + (d.ppd_asal||'PPD') + ' (C−B = ' + cb + '). Lepas dengan berhati-hati.';
      if (cb != null && cb >= 0) return 'Subjek ini mencukupi di ' + (d.ppd_asal||'PPD') + ' (C−B = +' + cb + ').';
    } catch (e) {}
    return '';
  }
  return { render:render, reset:reset };
})();

/* ============================================================
   BSKG (Mini BSKG + heatmap + KIRA GURU)
   ============================================================ */
var BSKG = (function () {
  var R = {}, sub = 'mini', lvl = 'r';
  var fM = { subjek:'', dn:true, ln:true, jenis:'semua', status:'semua', ppd:'', q:'', sortC:'', sortD:1, buka:{} };
  var fH = { teras:true, elektif:false, lain:false, t6:false };
  var cal = { op:'', total:0, perOp:{}, gb:{} };
  var cacheSek = {};
  function qa(s,e){ return [].slice.call((e||document).querySelectorAll(s)); }
  function num(x){ return Math.round(+x||0); }
  function f(x){ return +x||0; }
  function muat(ruj) {
    var jobs = CFG_BSKG.filter(function (j) { return (ruj[j]||{}).len; })
      .map(function (j) { return muatRujukan(j, ruj[j].len, ruj[j].versi).then(function (d) { R[j] = d || []; }); });
    return Promise.all(jobs);
  }
  function setBSKG(jenis, rows) { R[jenis] = rows; cacheSek = {}; petaPpd = null; }
  function ada() { return (R['bskg_'+lvl+'_sek']||[]).length || (R['bskg_'+lvl+'_ppd']||[]).length; }
  function skipJum(o){ return /JUMLAH/i.test(String(o||'')); }
  function isBerjawatan(nm){ nm=String(nm).toUpperCase(); var m=nm.match(/^(\d{3})-/); if(m && ['001','002','003','004','005','006','007'].indexOf(m[1])>-1) return true; return /GURU BESAR|PENGETUA|PENOLONG KANAN|PENYELARAS/.test(nm); }
  function isLain(nm){ nm=String(nm).toUpperCase(); if(isBerjawatan(nm)) return true;
    return /KAUNSELING|PENDIDIKAN KHAS|PERPUSTAKAAN|BIMBINGAN|PEMULIHAN|PRASEKOLAH|GURU MPV|JURULATIH|PK RENDAH|PVMA|LAIN-LAIN DAN TIDAK|GURU BAHASA ANTARABANGSA - MANDARIN|BAHASA ANTARABANGSA - BAHASA KOREA/.test(nm); }
  function isT6(nm){ return /\bT6\b|TINGKATAN 6|PRA[- ]?U|STPM/i.test(String(nm||'')); }
  function opNm(s){ return String(s||'').replace(/^\d{3}\s*-\s*/,''); }
  function terasUP(){ var o=(window.OPSYEN_TERAS||{})[lvl]||[]; return o.map(function(x){return String(x).toUpperCase().trim();}); }
  function kumpOp(o){ if(skipJum(o)) return ''; var up=opNm(o).toUpperCase().trim();
    if(isLain(o)) return 'lain'; if(isT6(o)) return 't6';
    return terasUP().indexOf(up)>-1 ? 'teras' : 'elektif'; }
  function sekName(x){ return x.tajuk_paparan||x.sekolah_dropdown||x.id_sekolah||''; }
  function ppdName(x){ return String(x.ppd_dropdown||x.sekolah_dropdown||x.tajuk_paparan||'').replace(/^PPD\s+/i,''); }
  var petaPpd = null;
  function normNama(s){ return String(s||'').toUpperCase().replace(/\s+/g,' ').trim(); }
  function ppdPeta(){ if(petaPpd) return petaPpd; petaPpd={};
    if(window.DATA && DATA.sek && DATA.ppd){ DATA.sek.forEach(function(s){ var nm=normNama(s[2]); var p=String(DATA.ppd[s[0]]||'').replace(/^PPD\s+/i,''); if(nm&&p){ petaPpd[nm]=p; var nm2=nm.replace(/\bMENENGAH\b\s*/,'').replace(/\s+/g,' ').trim(); if(nm2&&!petaPpd[nm2]) petaPpd[nm2]=p; } }); }
    return petaPpd; }
  function sekPpd(x){ var m=ppdPeta(), nm=normNama(x.tajuk_paparan||sekName(x)); return m[nm] || m[nm.replace(/\bMENENGAH\b\s*/,'').replace(/\s+/g,' ').trim()] || '(Tiada padanan)'; }
  function ppdSenarai(){ if(window.DATA && DATA.ppd && DATA.ppd.length) return DATA.ppd.map(function(p){return String(p).replace(/^PPD\s+/i,'');}).sort(); return ppdList(); }
  function cb(x){ return num(x.C_jum)-num(x.B_keperluan); }
  function stBadge(d){ if(d<0)return '<span class="stb k">Kurang '+(-d)+'</span>'; if(d>0)return '<span class="stb l">Lebih '+d+'</span>'; return '<span class="stb c">Cukup</span>'; }
  function pct(c,b){ return b>0 ? (c/b*100) : 0; }
  function pctCell(c,b){ var p=pct(c,b); var cls=p<85?'neg':p<98?'warn':'pos'; return '<span class="'+cls+'">'+p.toFixed(2)+'%</span>'; }
  function d2(x){ return Math.round((+x||0)*100)/100; }
  function cbPPD(subjek, ppd) {
    if (!subjek) return null;
    var u = String(subjek).toUpperCase();
    var pp = (R['bskg_r_ppd']||[]).concat(R['bskg_m_ppd']||[]);
    var hit = pp.filter(function(x){ return !skipJum(x.jawatan_opsyen) && String(x.jawatan_opsyen||'').toUpperCase().indexOf(u.slice(0,6))>-1 && (!ppd || ppdName(x).toUpperCase().indexOf(String(ppd).toUpperCase().replace('PPD ',''))>-1); });
    if (!hit.length) return null;
    var s=0; hit.forEach(function(x){ s+=cb(x); }); return s;
  }
  function opsyenList(){ var pp=R['bskg_'+lvl+'_ppd']||[], seen={}, out=[]; pp.forEach(function(x){ var o=x.jawatan_opsyen||''; if(o&&!skipJum(o)&&!seen[o]){seen[o]=1;out.push(o);} }); return out; }
  function ppdList(){ var pp=R['bskg_'+lvl+'_ppd']||[], seen={}, out=[]; pp.forEach(function(x){ var p=ppdName(x); if(p&&!seen[p]){seen[p]=1;out.push(p);} }); return out.sort(); }
  function adaT6(){ return (R['bskg_'+lvl+'_ppd']||[]).some(function(x){ return !skipJum(x.jawatan_opsyen) && isT6(x.jawatan_opsyen); }); }

  function render() {
    var m = $('mainB'), cohost = USER && USER.peranan === 'cohost';
    var subs = cohost ? [['mini','Mini BSKG']] : [['mini','Mini BSKG'],['heat','Heatmap'],['kira','CalGuru']];
    if (!subs.some(function(s){return s[0]===sub;})) sub = 'mini';
    m.innerHTML = '<div class="bgrid"><aside class="bflt" id="bflt"></aside><div class="bmain">'+
      '<div class="bsub">'+subs.map(function(s){return '<button class="bsb'+(s[0]===sub?' on':'')+'" data-bs="'+s[0]+'" type="button">'+s[1]+'</button>';}).join('')+'</div>'+
      '<div id="bView"></div></div></div>';
    qa('[data-bs]',m).forEach(function(b){ b.onclick=function(){ sub=b.dataset.bs; render(); }; });
    filterPanel();
    if (!ada()) { $('bView').innerHTML='<div class="empty">'+((window.BG&&BG.aktif)?'Memuat data BSKG… sila tunggu sebentar.':'Belum ada data BSKG '+(lvl==='r'?'rendah':'menengah')+'. Muat naik 4 fail BSKG (.csv) di TETAPAN.')+'</div>'; return; }
    if (sub==='mini') mini(); else if (sub==='heat') heat(); else kira();
  }
  function lvlSeg(){ return '<div class="fld"><label>PERINGKAT DATA</label><div class="seg">'+
    [['r','Rendah'],['m','Menengah']].map(function(l){return '<button class="sgb'+(l[0]===lvl?' on':'')+'" data-bl="'+l[0]+'" type="button">'+l[1]+'</button>';}).join('')+'</div></div>'; }
  function filterPanel(){
    var h = '<h3>TAPISAN</h3>'+lvlSeg();
    if (sub==='mini'){
      var ops = opsyenList(); h+='<div class="fld"><label>SUBJEK / OPSYEN</label><select id="fmSub"><option value="">— Semua —</option>'+ops.map(function(o){return '<option value="'+esc(o)+'"'+(o===fM.subjek?' selected':'')+'>'+esc(opNm(o))+'</option>';}).join('')+'</select></div>';
      h+='<div class="fld"><label>NORMA</label><div class="chips2"><label><input type="checkbox" id="fmDN" '+(fM.dn?'checked':'')+'>Dalam Norma</label><label><input type="checkbox" id="fmLN" '+(fM.ln?'checked':'')+'>Luar Norma</label></div></div>';
      h+=selKV('Jenis','fmJen',[['semua','Semua'],['opsyen','Opsyen mengajar'],['jawatan','Guru Berjawatan']],fM.jenis);
      h+=selKV('Status','fmSt',[['semua','Semua'],['kurang','Kurang guru'],['cukup','Cukup'],['lebih','Lebih guru']],fM.status);
      h+='<div class="fld"><label>PPD</label><select id="fmPpd"><option value="">Semua PPD (ikut daerah)</option>'+ppdSenarai().map(function(p){return '<option'+(p===fM.ppd?' selected':'')+'>'+esc(p)+'</option>';}).join('')+'</select></div>';
      h+='<div class="fld"><label>CARI SEKOLAH</label><input type="search" id="fmQ" placeholder="Taip nama / kod sekolah" value="'+esc(fM.q)+'"></div>';
    } else if (sub==='heat'){
      h+='<div class="fld"><label>KATEGORI DIPAPAR</label><div class="chips2">'+
        hk('teras','Teras',fH.teras)+hk('elektif','Elektif',fH.elektif)+hk('lain','Lain-lain',fH.lain)+
        (adaT6()?hk('t6','Tingkatan 6',fH.t6):'')+'</div></div>'+
        '<p class="note2">Lalai papar <b>Teras</b> sahaja. Tanda kategori lain untuk paparkan.</p>';
    } else {
      h+='<p class="note2"><b>CalGuru</b> — agihan guru baharu (GAB) ikut <b>peratus pengisian</b>. <b>Peringkat 1:</b> masuk jumlah negeri → sistem agih ke opsyen (opsyen paling rendah % dulu). <b>Peringkat 2:</b> klik opsyen → agih ke PPD. Semua cadangan boleh diubah.</p>';
    }
    h+='<button class="reset" id="bReset" type="button">↺ Set semula tapisan</button>';
    $('bflt').innerHTML = h;
    qa('[data-bl]').forEach(function(b){ b.onclick=function(){ lvl=b.dataset.bl; cal.gb={}; cal.perOp={}; cal.op=''; fM.buka={}; render(); }; });
    $('bReset').onclick=function(){ if(sub==='mini')fM={subjek:'',dn:true,ln:true,jenis:'semua',status:'semua',ppd:'',q:'',sortC:'',sortD:1,buka:{}}; if(sub==='heat')fH={teras:true,elektif:false,lain:false,t6:false}; render(); };
    if (sub==='mini'){
      $('fmSub').onchange=function(){fM.subjek=this.value;mini();};
      $('fmDN').onchange=function(){fM.dn=this.checked;mini();}; $('fmLN').onchange=function(){fM.ln=this.checked;mini();};
      $('fmJen').onchange=function(){fM.jenis=this.value;mini();}; $('fmSt').onchange=function(){fM.status=this.value;mini();};
      $('fmPpd').onchange=function(){fM.ppd=this.value;fM.buka={};mini();}; $('fmQ').oninput=function(){fM.q=this.value;mini();};
    } else if (sub==='heat'){
      ['teras','elektif','lain','t6'].forEach(function(k){ var c=$('fh_'+k); if(c)c.onchange=function(){fH[k]=c.checked;heat();}; });
    }
  }
  function hk(k,t,on){return '<label><input type="checkbox" id="fh_'+k+'" '+(on?'checked':'')+'>'+t+'</label>';}
  function selKV(label,id,opts,val){ return '<div class="fld"><label>'+label+'</label><select id="'+id+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===val?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div>'; }

  function detTab(arr){ return '<table class="bt sub"><thead><tr><th>Opsyen / Jawatan</th><th>Keperluan</th><th>Pengisian</th><th>Status</th></tr></thead><tbody>'+
      arr.map(function(d){ return '<tr><td>'+esc(opNm(d.op))+(d.jaw?' <span class="tagn ln">berjawatan</span>':'')+'</td><td>'+d.b+'</td><td>'+d.c+'</td><td>'+stBadge(d.c-d.b)+'</td></tr>'; }).join('')+'</tbody></table>'; }
  function binaSekolah(){
    var rows = R['bskg_'+lvl+'_sek'] || [], subU = fM.subjek.toUpperCase();
    var map={}, order=[];
    rows.forEach(function(x){
      if(skipJum(x.jawatan_opsyen)) return;
      var sx=String(x.seksyen||'').toUpperCase(); if(sx!=='LN')sx='DN';
      if(sx==='DN'&&!fM.dn) return; if(sx==='LN'&&!fM.ln) return;
      var jaw=isBerjawatan(x.jawatan_opsyen);
      if(fM.jenis==='jawatan'&&!jaw) return; if(fM.jenis==='opsyen'&&jaw) return;
      if(subU && String(x.jawatan_opsyen||'').toUpperCase().indexOf(subU)<0) return;
      var k=x.id_sekolah||sekName(x);
      if(!map[k]){ map[k]={kod:x.id_sekolah||'',nama:sekName(x),ppd:sekPpd(x),dn:{b:0,c:0},ln:{b:0,c:0},dnD:[],lnD:[]}; order.push(k); }
      var g=map[k], b=num(x.B_keperluan), c=num(x.C_jum);
      if(sx==='LN'){g.ln.b+=b;g.ln.c+=c;g.lnD.push({op:x.jawatan_opsyen||'',b:b,c:c,jaw:jaw});} else {g.dn.b+=b;g.dn.c+=c;g.dnD.push({op:x.jawatan_opsyen||'',b:b,c:c,jaw:jaw});}
    });
    var list=order.map(function(k){return map[k];});
    if(fM.q){ var qU=fM.q.toUpperCase(); list=list.filter(function(s){return (s.nama+' '+s.kod).toUpperCase().indexOf(qU)>-1;}); }
    if(fM.status!=='semua') list=list.filter(function(s){ var t=(s.dn.c-s.dn.b)+(s.ln.c-s.ln.b); return fM.status==='kurang'?t<0:fM.status==='lebih'?t>0:t===0; });
    return list;
  }
  function susun(list){ var c=fM.sortC; if(!c) return list;
    function key(s){ return c==='nama'?s.nama : c==='dnb'?s.dn.b : c==='dnc'?s.dn.c : c==='dns'?(s.dn.c-s.dn.b) : c==='lnb'?s.ln.b : c==='lnc'?s.ln.c : (s.ln.c-s.ln.b); }
    return list.slice().sort(function(a,b){ var ka=key(a),kb=key(b); if(typeof ka==='string') return fM.sortD*ka.localeCompare(kb); return fM.sortD*(ka-kb); });
  }
  function thSort(c,t,grp){ var on=fM.sortC===c; return '<th class="'+(grp||'')+' sortable'+(on?' on':'')+'" data-sc="'+c+'">'+t+'<span class="sar">'+(on?(fM.sortD>0?'▲':'▼'):'')+'</span></th>'; }
  function miniHead(){ return '<colgroup><col style="width:28%"><col style="width:10%"><col style="width:10%"><col style="width:16%"><col style="width:10%"><col style="width:10%"><col style="width:16%"></colgroup><thead><tr>'+thSort('nama','Sekolah / Unit')+'<th colspan="3" class="hdn">DALAM NORMA</th><th colspan="3" class="hln">LUAR NORMA</th></tr>'+
    '<tr><th class="sortable" style="visibility:hidden"></th>'+thSort('dnb','Keperluan','grp-dn')+thSort('dnc','Pengisian','grp-dn')+thSort('dns','Status','grp-dn')+thSort('lnb','Keperluan','grp-ln')+thSort('lnc','Pengisian','grp-ln')+thSort('lns','Status','grp-ln')+'</tr></thead>'; }
  function sekBaris(s,i){ var dd=s.dn.c-s.dn.b, ld=s.ln.c-s.ln.b;
    return '<tr class="exp" data-i="'+i+'"><td class="snm">'+esc(s.nama)+' <span class="kodx">'+esc(s.kod)+'</span></td>'+
      '<td class="grp-dn clik" data-dn="'+i+'"><span class="caret"></span>'+s.dn.b+'</td><td class="grp-dn clik" data-dn="'+i+'">'+s.dn.c+'</td><td class="grp-dn clik" data-dn="'+i+'">'+stBadge(dd)+'</td>'+
      '<td class="grp-ln clik" data-ln="'+i+'"><span class="caret"></span>'+s.ln.b+'</td><td class="grp-ln clik" data-ln="'+i+'">'+s.ln.c+'</td><td class="grp-ln clik" data-ln="'+i+'">'+stBadge(ld)+'</td></tr>'+
      '<tr class="detail hide" data-dd="'+i+'"><td colspan="7"><div class="detwrap"><div class="dethd grp-dn">DALAM NORMA — '+esc(s.nama)+'</div>'+(s.dnD.length?detTab(s.dnD):'<p class="nil">Tiada butiran Dalam Norma.</p>')+'</div></td></tr>'+
      '<tr class="detail hide" data-dl="'+i+'"><td colspan="7"><div class="detwrap"><div class="dethd grp-ln">LUAR NORMA — '+esc(s.nama)+'</div>'+(s.lnD.length?detTab(s.lnD):'<p class="nil">Tiada butiran Luar Norma.</p>')+'</div></td></tr>'; }
  function wireMini(){
    qa('[data-sc]',$('bView')).forEach(function(th){ th.onclick=function(){ var c=th.dataset.sc; if(fM.sortC===c)fM.sortD=-fM.sortD; else{fM.sortC=c;fM.sortD=1;} mini(); }; });
    qa('[data-dn]',$('bView')).forEach(function(c){ c.onclick=function(){ var i=c.dataset.dn; qa('[data-dd="'+i+'"]',$('bView'))[0].classList.toggle('hide'); var row=qa('.exp[data-i="'+i+'"]',$('bView'))[0]; if(row)row.classList.toggle('dnopen'); }; });
    qa('[data-ln]',$('bView')).forEach(function(c){ c.onclick=function(){ var i=c.dataset.ln; qa('[data-dl="'+i+'"]',$('bView'))[0].classList.toggle('hide'); var row=qa('.exp[data-i="'+i+'"]',$('bView'))[0]; if(row)row.classList.toggle('lnopen'); }; });
  }
  function mini(){
    var list=binaSekolah();
    var rata=(fM.ppd || fM.q);
    if(rata){
      if(fM.ppd) list=list.filter(function(s){return s.ppd===fM.ppd;});
      list=susun(list);
      var cap=600, shown=list.slice(0,cap);
      var h='<p class="hint">'+(fM.ppd?('Daerah <b>'+esc(fM.ppd)+'</b> — '):'')+fmt(list.length)+' sekolah. Klik tajuk lajur untuk <b>susun</b>; klik bahagian Dalam/Luar Norma untuk kembang.</p>'+
        '<div style="overflow-x:auto"><table class="bt mini" style="table-layout:fixed;width:100%;min-width:900px">'+miniHead()+'<tbody>'+
        shown.map(function(s,i){return sekBaris(s,i);}).join('')+'</tbody></table></div>'+
        (list.length>cap?'<p class="nil">Dipaparkan '+cap+' sekolah pertama. Guna tapisan untuk tepat.</p>':'');
      $('bView').innerHTML=h; wireMini(); return;
    }
    var byP={}, pOrder=[];
    list.forEach(function(s){ var p=s.ppd||'(Tiada padanan)'; if(!byP[p]){byP[p]={ppd:p,dn:{b:0,c:0},ln:{b:0,c:0},sek:[]};pOrder.push(p);} var g=byP[p]; g.dn.b+=s.dn.b;g.dn.c+=s.dn.c;g.ln.b+=s.ln.b;g.ln.c+=s.ln.c; g.sek.push(s); });
    pOrder.sort();
    var h='<p class="hint">Klik <b>daerah</b> untuk lihat sekolahnya. Klik tajuk lajur untuk susun sekolah dalam daerah. '+pOrder.length+' daerah · '+fmt(list.length)+' sekolah.</p>'+
      '<div style="overflow-x:auto"><table class="bt mini" style="table-layout:fixed;width:100%;min-width:900px">'+miniHead()+'<tbody>';
    pOrder.forEach(function(p){ var g=byP[p], dd=g.dn.c-g.dn.b, ld=g.ln.c-g.ln.b, ob=!!fM.buka[p];
      h+='<tr class="dgrp'+(ob?' open':'')+'" data-dp="'+esc(p)+'"><td class="snm"><span class="caret"></span>'+esc(p)+' <span class="kodx">'+g.sek.length+' sekolah</span></td>'+
        '<td class="grp-dn">'+g.dn.b+'</td><td class="grp-dn">'+g.dn.c+'</td><td class="grp-dn">'+stBadge(dd)+'</td>'+
        '<td class="grp-ln">'+g.ln.b+'</td><td class="grp-ln">'+g.ln.c+'</td><td class="grp-ln">'+stBadge(ld)+'</td></tr>';
      if(ob){ susun(g.sek).forEach(function(s,i){ h+=sekBaris(s, p.replace(/[^A-Za-z0-9]/g,'')+'_'+i); }); }
    });
    h+='</tbody></table></div>';
    $('bView').innerHTML=h;
    qa('[data-sc]',$('bView')).forEach(function(th){ th.onclick=function(){ var c=th.dataset.sc; if(fM.sortC===c)fM.sortD=-fM.sortD; else{fM.sortC=c;fM.sortD=1;} mini(); }; });
    qa('[data-dp]',$('bView')).forEach(function(r){ r.onclick=function(){ var p=r.dataset.dp; fM.buka[p]=!fM.buka[p]; mini(); }; });
    wireMini();
  }

  function hcol(v){ if(v<=-12)return['#C0352F','#fff']; if(v<=-6)return['#E8A9A4','#5A1512']; if(v<0)return['#FBE3E0','#8A2A24']; if(v===0)return['#F1F3F5','#5B6478']; if(v<6)return['#DCF5E4','#1B6E32']; if(v<12)return['#8FDFA6','#0C3D1C']; return['#2F9E44','#fff']; }
  var KUMP=[['teras','Teras'],['elektif','Elektif'],['lain','Lain-lain'],['t6','Tingkatan 6']];
  function heat(){
    var pp=R['bskg_'+lvl+'_ppd']||[], ppds=[], cell={}, byK={};
    KUMP.forEach(function(k){ byK[k[0]]=[]; });
    var seen={};
    pp.forEach(function(x){ var o=x.jawatan_opsyen||''; if(!o||skipJum(o))return;
      var k=kumpOp(o); if(!k || !fH[k]) return;
      var p=ppdName(x); if(!p)return;
      if(!seen[o]){seen[o]=1;byK[k].push(o);} if(ppds.indexOf(p)<0)ppds.push(p);
      cell[o+'|'+p]=(cell[o+'|'+p]||0)+cb(x);
    });
    ppds.sort();
    var adaMana=KUMP.some(function(k){return byK[k[0]].length;});
    if(!adaMana){ $('bView').innerHTML='<p class="hint">Keperluan vs Pengisian (C−B) ikut opsyen × PPD.</p><div class="empty">Tiada kategori dipilih. Tanda sekurang-kurangnya satu di tapisan.</div>'; return; }
    var colTot=ppds.map(function(){return 0;});
    var body='';
    KUMP.forEach(function(kk){ var k=kk[0], arr=byK[k]; if(!arr.length) return;
      body+='<tr class="cathd"><td class="hs" colspan="'+(ppds.length+2)+'">'+kk[1]+'</td></tr>';
      arr.forEach(function(o){ var rt=0; var tds=ppds.map(function(p,j){ var v=cell[o+'|'+p]; if(v==null){return '<td></td>';} rt+=v; colTot[j]+=v; var c=hcol(v); return '<td style="background:'+c[0]+';color:'+c[1]+'" title="'+esc(opNm(o))+' · '+esc(p)+' = '+v+'">'+(v>0?'+':'')+v+'</td>'; }).join('');
        body+='<tr><td class="hs">'+esc(opNm(o))+'</td>'+tds+'<td class="tot '+(rt<0?'neg':rt>0?'pos':'zero')+'">'+(rt>0?'+':'')+rt+'</td></tr>'; });
    });
    var grand=colTot.reduce(function(a,b){return a+b;},0);
    var foot='<tr><td class="hs tot">JUMLAH</td>'+colTot.map(function(t){return '<td class="tot '+(t<0?'neg':t>0?'pos':'zero')+'">'+(t>0?'+':'')+t+'</td>';}).join('')+'<td class="tot '+(grand<0?'neg':grand>0?'pos':'zero')+'">'+(grand>0?'+':'')+grand+'</td></tr>';
    $('bView').innerHTML='<p class="hint">Keperluan vs Pengisian (C−B) ikut opsyen × PPD. Jumlah di hujung baris & di bawah. Merah = kurang guru.</p>'+
      '<div style="overflow-x:auto"><table class="htbl2"><thead><tr><th class="hs">Opsyen \\ PPD</th>'+ppds.map(function(p){return '<th>'+esc(p)+'</th>';}).join('')+'<th class="tot">Jumlah</th></tr></thead><tbody>'+body+foot+'</tbody></table></div>'+
      '<div class="legend"><span><i style="background:#C0352F"></i>sangat kurang</span><span><i style="background:#FBE3E0"></i>kurang</span><span><i style="background:#F1F3F5"></i>cukup</span><span><i style="background:#8FDFA6"></i>lebih</span><span><i style="background:#2F9E44"></i>sangat lebih</span></div>';
  }

    /* ================= CalGuru (2 peringkat: NEGERI->opsyen, opsyen->PPD) ================= */
  function gabList(){ var pp=R['bskg_'+lvl+'_ppd']||[], seen={}, out=[];
    pp.forEach(function(x){ var o=x.jawatan_opsyen||''; var k=kumpOp(o); if((k==='teras'||k==='elektif')&&!seen[o]){seen[o]=1;out.push(o);} });
    return out; }
  /* agih X unit ikut % pengisian terendah dulu (adil kepada yang kecil) */
  function agihPeratus(rows, X){ var add=rows.map(function(){return 0;});
    for(var n=0;n<X;n++){ var lo=-1, lov=Infinity;
      rows.forEach(function(r,i){ if(r.b<=0) return; var p=(r.c+add[i])/r.b; if(p<lov){lov=p;lo=i;} });
      if(lo<0) break; add[lo]++; }
    return add; }
  /* agregat negeri setiap opsyen GAB: {op,b,c} */
  function gabNegeri(){ var ops=gabList(); var pp=R['bskg_'+lvl+'_ppd']||[];
    return ops.map(function(o){ var b=0,c=0; pp.forEach(function(x){ if((x.jawatan_opsyen||'')===o && !skipJum(x.jawatan_opsyen)){ b+=f(x.B_keperluan); c+=f(x.C_jum); } }); return {op:o,b:b,c:c}; }); }

  function kira(){
    var ops=gabList();
    if(!ops.length){ $('bView').innerHTML='<div class="empty">Tiada opsyen GAB (Teras/Elektif) dalam data '+(lvl==='r'?'rendah':'menengah')+'.</div>'; return; }
    if(cal.op && ops.indexOf(cal.op)<0) cal.op='';
    if(cal.op) kira2(); else kira1();
  }

  /* colgroup muat-lebar (tiada scroll melintang) */
  var CALCOL1='<colgroup><col style="width:21%"><col style="width:8%"><col style="width:8%"><col style="width:9%"><col style="width:9%"><col style="width:8%"><col style="width:11%"><col style="width:8%"><col style="width:9%"><col style="width:9%"></colgroup>';
  var CALCOL2='<colgroup><col style="width:24%"><col style="width:9%"><col style="width:9%"><col style="width:10%"><col style="width:11%"><col style="width:9%"><col style="width:12%"><col style="width:9%"><col style="width:9%"></colgroup>';

  /* ---- PERINGKAT 1: NEGERI -> agih ke opsyen (dikelompok Teras/Elektif, klik buka) ---- */
  function kira1(){
    if(!cal.bukaK) cal.bukaK={};
    var all=gabNegeri(), X=+cal.total||0;
    var sorted=all.slice().sort(function(a,b){ var pa=a.b>0?pct(a.c,a.b):Infinity, pb=b.b>0?pct(b.c,b.b):Infinity; return pa-pb; });
    var cad=agihPeratus(sorted, X), cadMap={}; sorted.forEach(function(r,i){ cadMap[r.op]=cad[i]; if(cal.perOp[r.op]===undefined) cal.perOp[r.op]=cad[i]; });
    var CATS=[['teras','Teras'],['elektif','Elektif']], grp={teras:[],elektif:[]};
    sorted.forEach(function(r){ var k=kumpOp(r.op); if(grp[k]) grp[k].push(r); });
    var tB=0,tC=0,tGB=0; all.forEach(function(r){ tB+=r.b; tC+=r.c; tGB+=(+cal.perOp[r.op]||0); });
    function opRow(r){ var gb=+cal.perOp[r.op]||0, isi=r.c+gb, kur=r.c-r.b, cd=cadMap[r.op]||0;
      return '<tr><td class="snm" style="padding-left:22px">'+esc(opNm(r.op))+'</td><td>'+num(r.b)+'</td><td>'+num(r.c)+'</td><td class="'+(kur<0?'neg':'pos')+'">'+(kur<0?d2(kur):'+'+d2(kur))+'</td><td>'+pctCell(r.c,r.b)+'</td>'+
        '<td class="pos">'+(cd>0?'+'+cd:'—')+'</td>'+
        '<td><input class="kinp" type="number" min="0" value="'+gb+'" data-o="'+esc(r.op)+'"></td>'+
        '<td class="isix" data-isi="'+esc(r.op)+'">'+num(isi)+'</td><td class="pctx" data-pc="'+esc(r.op)+'">'+pctCell(isi,r.b)+'</td>'+
        '<td><button class="btn ghost sm" type="button" data-go="'+esc(r.op)+'">Agih →</button></td></tr>'; }
    var body='';
    CATS.forEach(function(ck){ var k=ck[0], arr=grp[k]; if(!arr.length) return;
      var gB=0,gC=0,gG=0; arr.forEach(function(r){ gB+=r.b; gC+=r.c; gG+=(+cal.perOp[r.op]||0); });
      var ob=!!cal.bukaK[k], kur=gC-gB;
      body+='<tr class="catr'+(ob?' open':'')+'" data-ck="'+k+'"><td class="snm"><span class="caret"></span>'+ck[1]+' <span class="kodx">'+arr.length+' opsyen</span></td><td>'+num(gB)+'</td><td>'+num(gC)+'</td><td class="'+(kur<0?'neg':'pos')+'">'+(kur<0?d2(kur):'+'+d2(kur))+'</td><td>'+pctCell(gC,gB)+'</td><td class="pos">—</td><td>'+num(gG)+'</td><td>'+num(gC+gG)+'</td><td>'+pctCell(gC+gG,gB)+'</td><td></td></tr>';
      if(ob) arr.forEach(function(r){ body+=opRow(r); });
    });
    var h='<p class="hint"><b>Peringkat 1 — Negeri.</b> Masuk <b>jumlah guru baharu</b> negeri; sistem agih ikut <b>% pengisian</b> (opsyen % terendah dahulu). Klik <b>Teras/Elektif</b> untuk buka opsyen &amp; ubah; klik <b>Agih →</b> untuk peringkat 2.</p>'+
      '<div class="kbar2"><div class="sasar"><label>JUMLAH GURU BAHARU (NEGERI)</label><input type="number" id="cX" min="0" value="'+X+'"></div>'+
      '<div class="match" id="cBaki"></div><button class="btn pri sm" id="cLap" type="button">📄 Laporan</button></div>'+
      '<table class="bt cal" style="table-layout:fixed;width:100%">'+CALCOL1+'<thead><tr><th>OPSYEN (GAB)</th><th>Keperluan</th><th>Pengisian</th><th>Kurang</th><th>% Awal</th><th>Cadang</th><th>Guru Baharu</th><th>Isi Akhir</th><th>% Akhir</th><th></th></tr></thead><tbody>'+body+
      '</tbody><tfoot><tr class="negeri"><td class="snm">NEGERI</td><td>'+num(tB)+'</td><td>'+num(tC)+'</td><td class="'+((tC-tB)<0?'neg':'pos')+'">'+((tC-tB)<0?d2(tC-tB):'+'+d2(tC-tB))+'</td><td>'+pctCell(tC,tB)+'</td><td class="pos">—</td><td id="cTotGB">'+num(tGB)+'</td><td id="cTotIsi">'+num(tC+tGB)+'</td><td id="cTotPct">'+pctCell(tC+tGB,tB)+'</td><td></td></tr></tfoot></table>';
    $('bView').innerHTML=h;
    $('cX').oninput=function(){ cal.total=+this.value||0; cal.perOp={}; cal.gb={}; kira1(); };
    qa('[data-ck]',$('bView')).forEach(function(tr){ tr.onclick=function(e){ if(e.target.closest('input,button')) return; var k=tr.dataset.ck; cal.bukaK[k]=!cal.bukaK[k]; kira1(); }; });
    qa('[data-o]',$('bView')).forEach(function(inp){ inp.oninput=function(){ var o=inp.dataset.o; cal.perOp[o]=Math.max(0,+inp.value||0); Object.keys(cal.gb).forEach(function(k){ if(k.indexOf(o+'|')===0) delete cal.gb[k]; }); segar1(); }; });
    qa('[data-go]',$('bView')).forEach(function(btn){ btn.onclick=function(e){ e.stopPropagation(); cal.op=btn.dataset.go; kira(); }; });
    var lp=$('cLap'); if(lp) lp.onclick=calLap;
    segar1();
    function segar1(){ var s=0, idx={}; all.forEach(function(r){ s+=(+cal.perOp[r.op]||0); idx[r.op]=r; });
      qa('[data-o]',$('bView')).forEach(function(inp){ var o=inp.dataset.o, r=idx[o]; if(!r) return; var isi=r.c+(+cal.perOp[o]||0);
        var ce=$('bView').querySelector('[data-isi="'+cssq(o)+'"]'); if(ce)ce.textContent=num(isi);
        var pe=$('bView').querySelector('[data-pc="'+cssq(o)+'"]'); if(pe)pe.innerHTML=pctCell(isi,r.b); });
      var d=(+cal.total||0)-s; var m=$('cBaki'); if(d===0){m.className='match ok';m.textContent='✓ Habis diagih ke opsyen';} else if(d>0){m.className='match no';m.textContent='Baki untuk diagih: '+d;} else {m.className='match no';m.textContent='Terlebih agih '+(-d);}
      if($('cTotGB'))$('cTotGB').textContent=num(s); if($('cTotIsi'))$('cTotIsi').textContent=num(tC+s); if($('cTotPct'))$('cTotPct').innerHTML=pctCell(tC+s,tB);
    }
  }

  /* ---- PERINGKAT 2: opsyen -> agih ke PPD ---- */
  function kira2(){
    var op=cal.op;
    var rows=(R['bskg_'+lvl+'_ppd']||[]).filter(function(x){return (x.jawatan_opsyen||'')===op && !skipJum(x.jawatan_opsyen);})
      .map(function(x){return {ppd:ppdName(x),b:f(x.B_keperluan),c:f(x.C_jum)};})
      .sort(function(a,b){ var pa=a.b>0?pct(a.c,a.b):Infinity, pb=b.b>0?pct(b.c,b.b):Infinity; return pa-pb; });
    var X=+cal.perOp[op]||0;
    var cad=agihPeratus(rows, X);
    rows.forEach(function(r,i){ r.cad=cad[i]; var key=op+'|'+r.ppd; if(cal.gb[key]===undefined)cal.gb[key]=cad[i]; });
    var tB=0,tC=0,tGB=0; rows.forEach(function(r){ tB+=r.b; tC+=r.c; tGB+=(+cal.gb[op+'|'+r.ppd]||0); });
    var h='<div class="kbar2" style="margin-bottom:8px"><button class="btn ghost sm" type="button" id="cBack">← Kembali ke ringkasan</button><div style="font-weight:700;align-self:center">Opsyen: '+esc(opNm(op))+'</div></div>'+
      '<p class="hint"><b>Peringkat 2 — PPD.</b> Agih guru baharu opsyen ini ke PPD ikut <b>% pengisian</b> (daerah paling rendah % dahulu). Boleh ubah.</p>'+
      '<div class="kbar2"><div class="sasar"><label>GURU BAHARU OPSYEN INI</label><input type="number" id="cX" min="0" value="'+X+'"></div>'+
      '<div class="match" id="cBaki"></div></div>'+
      '<table class="bt cal" style="table-layout:fixed;width:100%">'+CALCOL2+'<thead><tr><th>PPD</th><th>Keperluan</th><th>Pengisian</th><th>Kurang</th><th>% Awal</th><th>Cadang</th><th>Guru Baharu</th><th>Isi Akhir</th><th>% Akhir</th></tr></thead><tbody>'+
      rows.map(function(r){ var gb=+cal.gb[op+'|'+r.ppd]||0, isi=r.c+gb, kur=r.c-r.b;
        return '<tr><td class="snm">'+esc(r.ppd)+'</td><td>'+num(r.b)+'</td><td>'+num(r.c)+'</td><td class="'+(kur<0?'neg':'pos')+'">'+(kur<0?d2(kur):'+'+d2(kur))+'</td><td>'+pctCell(r.c,r.b)+'</td>'+
          '<td class="pos">'+(r.cad>0?'+'+r.cad:'—')+'</td>'+
          '<td><input class="kinp" type="number" min="0" value="'+gb+'" data-p="'+esc(r.ppd)+'"></td>'+
          '<td class="isix" data-isi="'+esc(r.ppd)+'">'+num(isi)+'</td><td class="pctx" data-pc="'+esc(r.ppd)+'">'+pctCell(isi,r.b)+'</td></tr>'; }).join('')+
      '</tbody><tfoot><tr class="negeri"><td class="snm">JUMLAH OPSYEN</td><td>'+num(tB)+'</td><td>'+num(tC)+'</td><td class="'+((tC-tB)<0?'neg':'pos')+'">'+((tC-tB)<0?d2(tC-tB):'+'+d2(tC-tB))+'</td><td>'+pctCell(tC,tB)+'</td><td class="pos">—</td><td id="cTotGB">'+num(tGB)+'</td><td id="cTotIsi">'+num(tC+tGB)+'</td><td id="cTotPct">'+pctCell(tC+tGB,tB)+'</td></tr></tfoot></table>';
    $('bView').innerHTML=h;
    $('cBack').onclick=function(){ cal.op=''; kira(); };
    $('cX').oninput=function(){ cal.perOp[op]=Math.max(0,+this.value||0); Object.keys(cal.gb).forEach(function(k){ if(k.indexOf(op+'|')===0) delete cal.gb[k]; }); kira2(); };
    qa('[data-p]',$('bView')).forEach(function(inp){ inp.oninput=function(){ cal.gb[op+'|'+inp.dataset.p]=Math.max(0,+inp.value||0); segar2(rows); }; });
    segar2(rows);
    function segar2(rows){ var s=0; rows.forEach(function(r){ var gb=+cal.gb[op+'|'+r.ppd]||0; s+=gb; var isi=r.c+gb;
        var ce=$('bView').querySelector('[data-isi="'+cssq(r.ppd)+'"]'); if(ce)ce.textContent=num(isi);
        var pe=$('bView').querySelector('[data-pc="'+cssq(r.ppd)+'"]'); if(pe)pe.innerHTML=pctCell(isi,r.b); });
      var d=(+cal.perOp[op]||0)-s; var m=$('cBaki'); if(d===0){m.className='match ok';m.textContent='✓ Habis diagih ke PPD';} else if(d>0){m.className='match no';m.textContent='Baki untuk diagih: '+d;} else {m.className='match no';m.textContent='Terlebih agih '+(-d);}
      if($('cTotGB'))$('cTotGB').textContent=num(s); if($('cTotIsi'))$('cTotIsi').textContent=num(tC+s); if($('cTotPct'))$('cTotPct').innerHTML=pctCell(tC+s,tB);
    }
  }
  /* ---- Laporan CalGuru (cetak/PDF, ikut peringkat semasa) ---- */
  function calLap(){
    var rows=gabNegeri().sort(function(a,b){ var pa=a.b>0?pct(a.c,a.b):Infinity, pb=b.b>0?pct(b.c,b.b):Infinity; return pa-pb; });
    var tB=0,tC=0,tGB=0; rows.forEach(function(r){ tB+=r.b; tC+=r.c; tGB+=(+cal.perOp[r.op]||0); });
    var lvlN = lvl==='r'?'RENDAH':'MENENGAH';
    var tr=rows.map(function(r){ var gb=+cal.perOp[r.op]||0, isi=r.c+gb, kur=r.c-r.b;
      return '<tr><td style="text-align:left">'+esc(opNm(r.op))+'</td><td>'+num(r.b)+'</td><td>'+num(r.c)+'</td><td>'+d2(kur)+'</td><td>'+pct(r.c,r.b).toFixed(2)+'%</td><td>'+(gb>0?'+'+gb:'0')+'</td><td>'+num(isi)+'</td><td>'+pct(isi,r.b).toFixed(2)+'%</td></tr>'; }).join('');
    var foot='<tr style="font-weight:700;background:#eef2ff"><td style="text-align:left">NEGERI</td><td>'+num(tB)+'</td><td>'+num(tC)+'</td><td>'+d2(tC-tB)+'</td><td>'+pct(tC,tB).toFixed(2)+'%</td><td>'+num(tGB)+'</td><td>'+num(tC+tGB)+'</td><td>'+pct(tC+tGB,tB).toFixed(2)+'%</td></tr>';
    var tarikh=new Date().toLocaleString('ms-MY',{dateStyle:'medium',timeStyle:'short'});
    var body='<h2 style="margin:0 0 4px">LAPORAN CALGURU — AGIHAN GURU BAHARU</h2>'+
      '<div style="font-size:13px;color:#333">Peringkat: <b>'+lvlN+'</b> &middot; Jumlah guru baharu (negeri): <b>'+(+cal.total||0)+'</b> &middot; Dijana '+esc(tarikh)+' &middot; <b style="color:#b00">SULIT</b></div>'+
      '<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;margin-top:10px;font-size:13px"><thead><tr style="background:#eef2ff"><th style="text-align:left">Opsyen (GAB)</th><th>Keperluan</th><th>Pengisian</th><th>Kurang</th><th>% Awal</th><th>Guru Baharu</th><th>Isi Akhir</th><th>% Akhir</th></tr></thead><tbody>'+tr+foot+'</tbody></table>'+
      '<p style="margin-top:14px;font-size:11px;color:#666">Dibangunkan oleh Shamil &amp; Suzaimi&trade; &middot; Sektor Pengurusan Sekolah, Jabatan Pendidikan Negeri Pahang 2026</p>';
    var w=window.open('','_blank');
    if(!w){ alert('Sila benarkan popup untuk jana laporan.'); return; }
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Laporan CalGuru '+lvlN+'</title></head><body style="font-family:system-ui,Arial,sans-serif;padding:24px;color:#111">'+body+'</body></html>');
    w.document.close(); w.focus(); setTimeout(function(){ try{ w.print(); }catch(e){} }, 400);
  }
  function cssq(s){ return String(s).replace(/"/g,'\\"'); }
  return { muat:muat, render:render, setBSKG:setBSKG, cbPPD:cbPPD };
})();

/* ============================================================
   TETAPAN (status data + muat naik + log keluar)
   ============================================================ */
var TET = (function () {
  function render() {
    var m = $('mainTet'), admin = USER && USER.peranan === 'admin';
    var ruj = META.rujukan || {};
    function baris(j, nama) { var r=ruj[j]||{}; return '<tr><td style="text-align:left">'+nama+'</td><td>'+(r.bil?fmt(r.bil):'—')+'</td><td>v'+(r.versi||0)+'</td><td>'+esc(r.tarikh||'belum ada')+'</td></tr>'; }
    var h = '<section class="tcard"><h3><svg class="ico"><use href="#i-user"/></svg>Pengguna</h3>'+
      '<dl class="tdl"><dt>Nama</dt><dd>'+esc(USER.nama||'')+'</dd><dt>Emel</dt><dd>'+esc(USER.emel||'')+'</dd><dt>Peranan</dt><dd>'+esc(USER.peranan||'')+'</dd></dl>'+
      '<div class="acts" style="margin-top:12px"><button class="btn ghost" id="tetLogout" type="button">Log keluar</button>'+
      '<button class="btn ghost" id="tetCache" type="button">Kosongkan cache peranti</button></div>'+
      '<p style="font-size:12px;color:var(--mute);margin-top:8px">Cache mempercepat muat data di pelayar ini. Ia diganti sendiri bila data baru dimuat naik; tekan butang di atas untuk kosongkan manual.</p></section>';
    h += '<section class="tcard" style="margin-top:14px"><h3><svg class="ico"><use href="#i-book"/></svg>Status data</h3>'+
      '<table class="ttab"><thead><tr><th>Jenis</th><th>Bilangan</th><th>Versi</th><th>Kemas kini</th></tr></thead><tbody>'+
      baris('guru','Maklumat Guru')+baris('pasangan','Pasangan')+baris('sejarah','Sejarah Perkhidmatan')+
      baris('bskg_r_ppd','BSKG Rendah — PPD')+baris('bskg_r_sek','BSKG Rendah — Sekolah')+
      baris('bskg_m_ppd','BSKG Menengah — PPD')+baris('bskg_m_sek','BSKG Menengah — Sekolah')+
      '</tbody></table></section>';
    if (admin) h += '<section class="tcard" style="margin-top:14px"><h3><svg class="ico"><use href="#i-up"/></svg>Muat naik data</h3>'+
      '<p style="font-size:13px;color:var(--mute)">Pilih fail — sistem kenal jenis automatik (guru/pasangan/sejarah .txt, BSKG .csv, eGTukar .xls).</p>'+
      '<label class="btn pri" for="file"><svg class="ico"><use href="#i-up"/></svg>Pilih fail</label></section>';
    m.innerHTML = h;
    var lo=$('tetLogout'); if(lo) lo.onclick=logout;
    var cc=$('tetCache'); if(cc) cc.onclick=function(){ cc.disabled=true; cc.textContent='Mengosongkan…'; idbPadam().then(function(){ location.reload(); }); };
  }
  return { render:render };
})();
function logout() { try { localStorage.removeItem('pgp_token'); localStorage.removeItem('pgp_user'); } catch(e){} location.reload(); }

/* ===== mulaSesi (webapp) — digantikan di bawah; ambil hanya rujukan ===== */

/* ---- login + boot (webapp): minta log masuk setiap kali (tiada auto-masuk) ---- */
function mulaSesi() {
  roleGate();
  var hl = $('hdLogout'); if (hl) hl.onclick = logout;
  document.body.classList.remove('locked');
  if ($('lBtn')) $('lBtn').disabled = false;
  mulaMuat();
  return muatSemua().then(function () { habisMuat(); }, function (e) { habisMuat(); throw e; });
}
$('lForm').onsubmit = function (e) {
  e.preventDefault();
  var emel = ($('lEmel').value||'').trim(), pass = $('lKod').value;
  if (!emel || !pass) { $('lMsg').style.color=''; $('lMsg').textContent='Isi emel dan kata laluan.'; return; }
  $('lBtn').disabled = true; $('lMsg').style.color='var(--mute)'; $('lMsg').textContent='Log masuk…';
  apiCall('login', { emel:emel, katalaluan:pass }).then(function (r) {
    if (!r.ok) { $('lBtn').disabled=false; $('lMsg').style.color=''; $('lMsg').textContent=r.msg||'Gagal log masuk.'; return; }
    TOKEN=r.token; USER={ emel:emel, nama:r.nama, peranan:r.peranan };
    $('lMsg').textContent='Memuat data…';
    return apiCall('meta', {}).then(function (m) {
      if (!m.ok) throw new Error(m.msg||'Gagal ambil metadata.');
      META=m; return mulaSesi();
    });
  }).catch(function (e) { $('lBtn').disabled=false; $('lMsg').style.color=''; $('lMsg').textContent='Ralat: '+(e&&e.message||e); });
};
if ($('lEmel')) $('lEmel').focus();
