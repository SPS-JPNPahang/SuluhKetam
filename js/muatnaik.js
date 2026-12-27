/* ===== muatnaik.js — Sumber data & muat naik (guru/pasangan/sejarah/BSKG/eGTukar) =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */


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
function dec(s) { return String(s).replace(/&#x([0-9a-f]+);/gi, function (m, n) { return String.fromCharCode(parseInt(n, 16)); }).replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }).replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&apos;/gi, "'").replace(/&amp;/gi, '&'); }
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
function parseEgt(teks, jenisHint) {
  var trs = [], re = /<tr[^>]*>([\s\S]*?)<\/tr>/gi, m;
  while ((m = re.exec(teks))) trs.push(m[1]);
  if (trs.length < 2) throw new Error('Jadual eGTukar tidak dijumpai.');

  // ---- Header: baris 0 sahaja, kembang ikut COLSPAN (1 header = 1 lajur logik) ----
  var hdr = [];
  egtCells(trs[0]).forEach(function (c) { for (var k = 0; k < c[1]; k++) hdr.push(c[0]); });

  // ---- Kenal pasti JENIS fail ikut lajur unik header (bukan nama fail) ----
  var HU = hdr.join(' | ').toUpperCase();
  var jenis = /ANTARA DAERAH/.test(HU) ? 'antara daerah' : (/TINDAKAN PENGESAH/.test(HU) ? 'keluar' : 'masuk');

  // ---- Cari lajur ikut NAMA header (tepat → awalan → nyahruang), toleransi ejaan KPM ----
  function ix() {
    var i, j, u;
    for (j = 0; j < arguments.length; j++) { u = arguments[j].toUpperCase(); for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase() === u) return i; }
    for (j = 0; j < arguments.length; j++) { u = arguments[j].toUpperCase().replace(/\s+/g, ''); for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase().replace(/\s+/g, '').indexOf(u) === 0) return i; }
    for (j = 0; j < arguments.length; j++) { u = arguments[j].toUpperCase().replace(/\s+/g, ''); for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase().replace(/\s+/g, '').indexOf(u) > -1) return i; }
    return -1;
  }
  var hKP = ix('NOMBOR KP BARU', 'NOMBOR KP'), hNama = ix('NAMA'),
      hNo = ix('NO. PERMOHONAN'), hSek = ix('NAMA SEKOLAH'), hKodS = ix('KOD SEKOLAH'),
      hPpd = ix('PPD ASAL', 'DARI PPD'), hPdp = ix('PPD DIPOHON', 'KE PPD'), hKePd2 = ix('KE PPD 2', 'PPD DIPOHON 2', 'PPD POHON 2'),
      hPsj = ix('PERSETUJUAN TUKAR PPD', 'PERSETUJUAN'), hDariN = ix('DARI NEGERI'), hKeN = ix('KE NEGERI'),
      hJant = ix('JANTINA'), hBangsa = ix('BANGSA'), hAgama = ix('AGAMA'),
      hGred = ix('GRED JAWATAN'), hJaw = ix('JAWATAN UTAMA'), hJG = ix('JENIS GURU'),
      hDom = ix('OPSYEN DOM'), hOp1 = ix('OPSYEN AKADEMIK I'), hOp2 = ix('OPSYEN AKADEMIK 2', 'OPSYEN AKAMDEMIK 2'),
      hPeng = ix('PENGKHUSUSAN'), hKelul = ix('KELULUSAN IKHTISAS'),
      hSub = ix('MATA PELAJARAN AKADEMIK 1', 'MATAPELAJARAN AJAR', 'MATAPELAJARAN'),
      hSub2 = ix('MATA PELAJARAN AKADEMIK 2'), hSub3 = ix('MATA PELAJARAN AKADEMIK 3'),
      hJSekD = ix('JENIS SEK. DIPOHON'),
      hTl = ix('TARIKH LANTIKAN PERTAMA'), hLamaN = ix('LAMA BERTUGAS NEGERI', 'BERTUGAS DINEGERI'),
      hLamaD = ix('LAMA BERTUGAS DAERAH', 'BERTUGAS DIDAERAH'),
      hAla = ix('ALASAN 1', 'ALASAN'), hWaj = ix('WAJARAN'), hCat = ix('CATATAN'),
      hSesi = ix('SESI PERTUKARAN'), hSetuju = ix('SETUJU BAWA'), hJSek = ix('JENIS SEK. ASAL', 'JENIS SEK');
  // blok pasangan — offset diambil dari susunan header fail itu (tahan beza susunan antara fail)
  var hPK = ix('NOKP PASANGAN', 'NO_KP PASANGAN'), hPN = ix('NAMA PASANGAN'),
      hPJ = ix('PEKERJAAN SUAMI', 'PEKERJAAN ISTERI', 'PEKERJAAN PASANGAN'),
      hSK = ix('STATUS KAHWIN'), hTK = ix('TARIKH KAHWIN'), hTB = ix('TEMPOH BERASINGAN');
  // blok status rasmi (pantau)
  var stat = []; hdr.forEach(function (h, i) { if (/STATUS KELULUSAN|STATUS SOKONGAN|ULASAN|DILULUSKAN|PENGESAH|PENYEMAK|PELULUS/i.test(h) && h) stat.push([h, i]); });

  function drow(tr) { var o = [], r2 = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, mm; while ((mm = r2.exec(tr))) o.push(dec(mm[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()); return o; }
  function isKP(v) { return /^\d{12}$/.test(String(v || '').trim()); }
  function isTkh(v) { return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(v || '').trim()); }
  var reKawinKetat = /^(BERKAHWIN|BELUM BERKAHWIN|BUJANG|DUDA|JANDA|KAHWIN SEMULA)$/i;
  var reMarried = /^(BERKAHWIN|DUDA|JANDA|KAHWIN SEMULA)$/i;

  var out = [];
  for (var r = 1; r < trs.length; r++) {
    var d = drow(trs[r]); if (!d.length) continue;
    var kps = []; for (var q = 0; q < d.length; q++) if (isKP(d[q])) kps.push(q);
    if (!kps.length) continue;                       // baris bukan data
    var dKP = kps[0], shift = (hKP >= 0) ? (dKP - hKP) : 0;

    function P(hi) { if (hi < 0) return ''; var di = (hNama >= 0 && hi >= hNama) ? hi + shift : hi; return (di >= 0 && di < d.length) ? d[di] : ''; }
    // Blok pasangan: anchor pada sel STATUS KAHWIN (vocab ketat, unik dlm baris) — pulih kes NOKP bukan 12-digit (polis/tentera/warga asing)
    var sIdx = -1; for (var si = 0; si < d.length; si++) if (reKawinKetat.test(d[si])) { sIdx = si; break; }
    function S(hi) { if (hi < 0 || sIdx < 0 || hSK < 0) return ''; var di = sIdx + (hi - hSK); return (di >= 0 && di < d.length) ? d[di] : ''; }
    var skwn = (sIdx >= 0) ? d[sIdx] : '';
    var berkahwin = reMarried.test(skwn);
    var ttamat = '', reEmel = /\S+@\S+\.\S+/;
    for (var e = d.length - 1; e >= 0; e--) if (reEmel.test(d[e])) { for (var p = e - 1; p >= 0 && p >= e - 4; p--) if (isTkh(d[p])) { ttamat = d[p]; break; } break; }
    if (!ttamat) { var ht = ix('TARIKH TAMAT PERMOHONAN'); if (ht >= 0 && isTkh(P(ht))) ttamat = P(ht); }

    var no = P(hNo);
    if (!/^[A-Za-z]\d{6,}$/.test(String(no).trim())) { for (var n2 = 0; n2 < d.length; n2++) if (/^[A-Za-z]\d{7,}$/.test(d[n2])) { no = d[n2]; break; } }
    if (!no) continue;

    var st = {}; stat.forEach(function (pr) { st[pr[0]] = P(pr[1]); });
    var kodS = P(hKodS), jaw = P(hJaw), ku = kodS.toUpperCase(), ju = jaw.toUpperCase();
    function levSek(x){ x = String(x || '').toUpperCase().trim(); if (/^(SK|SJK|SRK|SR\b|SA\b|SABK|PRA)/.test(x)) return 'r'; if (/^(SM|KV|KOLEJ|SBP|SEKOLAH MENENGAH)/.test(x)) return 'm'; return ''; }
    var kat = /^CB/.test(ku) ? 'r' : (/^CE/.test(ku) ? 'm' : '');
    if (!kat) kat = levSek(P(hJSek)) || levSek(P(hJSekD));        // JENIS SEK. ASAL / DIPOHON
    if (!kat && /^[A-Z]B/.test(ku)) kat = 'r';                      // kod luar negeri: huruf+B = rendah
    if (!kat && /^[A-Z]E/.test(ku)) kat = 'm';                      // huruf+E = menengah
    if (!kat) kat = /SEKOLAH RENDAH|PRASEKOLAH|PEMULIHAN/.test(ju) ? 'r' : (/SEKOLAH MENENGAH|TINGKATAN ENAM/.test(ju) ? 'm' : '');

    out.push({ no_permohonan: no, jenis: jenis, status: st, _kd: kat,
      data: {
        nama: P(hNama), kp: (dKP >= 0 ? d[dKP] : P(hKP)),
        kod_sekolah: kodS, sekolah_asal: P(hSek), ppd_asal: P(hPpd),
        subjek: [P(hSub), (hSub2>=0?P(hSub2):(hSub>=0&&hdr[hSub+1]===hdr[hSub]?P(hSub+1):'')), (hSub3>=0?P(hSub3):(hSub>=0&&hdr[hSub+2]===hdr[hSub]?P(hSub+2):''))].filter(Boolean).join(', '), opsyen: P(hDom), opsyen1: P(hOp1), opsyen2: P(hOp2),
        pengkhususan: P(hPeng), kelulusan: P(hKelul),
        ppd_dipohon: P(hPdp), ke_ppd2: P(hKePd2), persetujuan_ppd: P(hPsj),
        dari_negeri: P(hDariN), ke_negeri: P(hKeN),
        jantina: P(hJant), bangsa: P(hBangsa), agama: P(hAgama),
        gred: P(hGred), jawatan_utama: jaw, jenis_guru: P(hJG), jenis_sek: P(hJSek),
        tarikh_lantik: P(hTl), lama_negeri: P(hLamaN), lama_daerah: P(hLamaD),
        alasan: P(hAla), wajaran: P(hWaj), catatan: P(hCat), sesi: P(hSesi), setuju_bawa: P(hSetuju),
        pasangan_kp: S(hPK), pasangan_nama: S(hPN), pasangan_kerja: S(hPJ),
        status_kahwin: skwn, tarikh_kahwin: S(hTK), tempoh_berasingan: S(hTB),
        tarikh_tamat: ttamat
      } });
  }
  var vr = 0, vm = 0; out.forEach(function (o) { if (o._kd === 'r') vr++; else if (o._kd === 'm') vm++; });
  var maj = vm > vr ? 'm' : 'r';
  out.forEach(function (o) { o.kategori = o._kd || maj; delete o._kd; });
  return out;
}
function muatEgt(f, teks) {
  var nm = f.name.toLowerCase();
  var jenis = /masuk/.test(nm) ? 'masuk' : (/antara_daerah|keseluruhan|antara daerah/.test(nm) ? 'antara daerah' : (/keluar/.test(nm) ? 'keluar' : 'eGTukar'));
  var baris;
  try { baris = parseEgt(teks, jenis); if (baris.length && baris[0].jenis) jenis = baris[0].jenis; }
  catch (e) { dialog('<h3>Gagal baca eGTukar</h3><p>' + esc(e.message) + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; return; }
  if (!baris.length) { dialog('<h3>Tiada permohonan</h3><p>Tiada baris dengan NO. PERMOHONAN.</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; return; }
  var sList = (typeof META !== 'undefined' && META && META.sesiEgt) ? META.sesiEgt : [];
  var lastSesi = '';
  try { lastSesi = localStorage.getItem('pgp_egt_sesi') || ''; } catch (e) {}
  if (!lastSesi && sList.length) lastSesi = sList[0];
  var sDL = '<datalist id="egtSesiDL">' + sList.map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>';
  dialog('<h3>Muat naik eGTukar?</h3><p><b>' + esc(f.name) + '</b></p><p>Jenis: ' + esc(jenis) + ' · ' + fmt(baris.length) + ' permohonan</p>' +
    '<div class="fld" style="margin:10px 0"><label>Sesi / kitaran (wajib)</label>' +
    '<input id="egtSesi" type="text" list="egtSesiDL" placeholder="cth: November 2027" value="' + esc(lastSesi) + '" autocomplete="off" style="text-align:left;letter-spacing:normal">' + sDL + '</div>' +
    '<p style="color:var(--mute)">Pilih sesi sedia ada dari senarai, atau taip nama baharu. Dikemas kini ikut NO. PERMOHONAN; keputusan SPS tidak disentuh.</p>' +
    '<div class="acts"><button class="btn ghost" id="no" type="button">Batal</button><button class="btn pri" id="ya" type="button">Muat naik</button></div>');
  $('no').onclick = tutup;
  $('ya').onclick = function () {
    var sesi = ($('egtSesi') ? $('egtSesi').value : '').trim();
    if (!sesi) { alert('Sila isi nama Sesi dahulu.'); return; }
    try { localStorage.setItem('pgp_egt_sesi', sesi); } catch (e) {}
    dialog('<div class="spin"></div><h3>Menghantar eGTukar…</h3>');
    apiCall('import', { jenis: 'egtukar', baris: baris, sesi: sesi }).then(function (r) {
      if (!r.ok) { dialog('<h3>Gagal</h3><p>' + esc(r.msg || '') + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>'); $('ok').onclick = tutup; return; }
      EGT.reset(); selepasMuat();
      dialog('<h3>eGTukar dikemas kini</h3><p>Sesi: <b>' + esc(r.sesi || sesi) + '</b> · Baharu: ' + fmt(r.baharu || 0) + ' · Dikemas kini: ' + fmt(r.kemas || 0) + ' · Perlu semak semula: ' + fmt(r.semakSemula || 0) + '</p><div class="acts"><button class="btn pri" id="ok" type="button">OK</button></div>');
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


