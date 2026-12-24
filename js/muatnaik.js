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
  // header 2-baris dikesan ikut COLSPAN>=2 (sel kumpulan spt "MATAPELAJARAN AJAR" yg merentang sub-lajar).
  // rowspan TIDAK digunakan: fail KELUAR ada 1 sel rowspan tunggal yg dulu tersilap picu mod 2-baris
  // lalu baris DATA pertama dimakan sbg sub-header → semua lajur tersasar.
  var r0 = egtCells(trs[0]), two = r0.some(function (c) { return c[1] >= 2; }), hdr = [], grpEnd = -1, ds;
  if (two) {
    var r1 = egtCells(trs[1]), j1 = 0;
    r0.forEach(function (c) {
      if (c[1] >= 2) { for (var k = 0; k < c[1]; k++) { hdr.push((c[0] + ' ' + ((r1[j1] || [''])[0])).trim()); j1++; } grpEnd = hdr.length; }
      else { hdr.push(c[0]); }
    });
    ds = 2;
  } else { hdr = r0.map(function (c) { return c[0]; }); grpEnd = hdr.length; ds = 1; }
  function drow(tr) { var o = [], re2 = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, mm; while ((mm = re2.exec(tr))) o.push(dec(mm[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()); return o; }
  var data = []; for (var i = ds; i < trs.length; i++) { var d = drow(trs[i]); if (d.length) data.push(d); }
  // Header 2-baris sudah dikembang (grup Mata Pelajaran). Data kadang ada lajur TAMBAHAN yang
  // tiada dalam header (cth blok alamat sekolah selepas PPD ASAL dalam fail MASUK) — jadi JANGAN
  // sisip placeholder. Guna ANJAKAN (offset) ikut kedudukan NO. PERMOHONAN: lajur selepas NAMA
  // dialih mengikut offset, lajur sebelum NAMA (BIL/kod/sekolah/PPD asal) kekal.
  function ix(name) { name = name.toUpperCase(); var i; for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase() === name) return i; for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase().indexOf(name) > -1) return i; var ns = name.replace(/\s+/g, ''); for (i = 0; i < hdr.length; i++) if (hdr[i].toUpperCase().replace(/\s+/g, '').indexOf(ns) > -1) return i; return -1; }
  var iNo = ix('NO. PERMOHONAN'), iNa = ix('NAMA'), iKp = ix('NOMBOR KP BARU'), iSek = ix('NAMA SEKOLAH'), iPpd = ix('PPD ASAL'), iDari = ix('DARI PPD'), iKodS = ix('KOD SEKOLAH'), iJaw = ix('JAWATAN UTAMA'), iDom = ix('OPSYEN DOM'), iSub = ix('MATA PELAJARAN AKADEMIK 1');
  if (iSub < 0) iSub = ix('MATAPELAJARAN AJAR');
  var iPd = ix('PPD DIPOHON'), iKePpd = ix('KE PPD'), iPsj = ix('PERSETUJUAN TUKAR PPD'), iAla = ix('ALASAN 1'), iPasKp = ix('NO_KP PASANGAN'), iPasNm = ix('NAMA PASANGAN'), iTl = ix('TARIKH LANTIKAN PERTAMA'), iJG = ix('JENIS GURU'), iKeNeg = ix('KE NEGERI');
  if (iPasKp < 0) iPasKp = ix('NOKP PASANGAN');
  if (iPsj < 0) iPsj = ix('PERSETUJUAN');
  // medan tambahan utk panel eGTukar (semua ikut anchor+offset, selamat utk keluar/masuk/antara)
  var iGred = ix('GRED JAWATAN'), iJSek = ix('JENIS SEK'), iWaj = ix('WAJARAN'), iCat = ix('CATATAN'),
      iSKwn = ix('STATUS KAHWIN'), iTKwn = ix('TARIKH KAHWIN'), iPekPas = ix('PEKERJAAN'),
      iNegKj = ix('NEGERI KERJA'), iBerasing = ix('TEMPOH BERASINGAN'), iSesiP = ix('SESI PERTUKARAN'),
      iTamat = ix('TARIKH TAMAT PERMOHONAN'), iSetujuPsg = ix('SETUJU BAWA'),
      iKePd2 = ix('PPD DIPOHON 2'), iLamaN = ix('LAMA BERTUGAS NEGERI'), iLamaD = ix('LAMA BERTUGAS DAERAH'),
      iOp1 = ix('OPSYEN AKADEMIK I'), iOp2 = ix('OPSYEN AKADEMIK 2'), iPeng = ix('PENGKHUSUSAN'), iKelul = ix('KELULUSAN IKHTISAS'),
      iJant = ix('JANTINA'), iBangsa = ix('BANGSA'), iAgama = ix('AGAMA'), iDariN = ix('DARI NEGERI');
  if (iKePd2 < 0) iKePd2 = ix('KE PPD 2'); if (iKePd2 < 0) iKePd2 = ix('PPD POHON 2');
  if (iLamaN < 0) iLamaN = ix('BERTUGAS DINEGERI'); if (iLamaD < 0) iLamaD = ix('BERTUGAS DIDAERAH');
  if (iOp2 < 0) iOp2 = ix('OPSYEN AKAMDEMIK 2');
  var stat = []; hdr.forEach(function (h, i) { if (/STATUS|SOKONGAN|ULASAN|DILULUSKAN|PENGESAH/i.test(h) && h) stat.push([h, i]); });
  function cariKP(d) { for (var j=0;j<d.length;j++) if (/^\d{12}$/.test(d[j]) || /^(RF|T|G|TT|PL)\d{5,}$/i.test(d[j])) return j; return -1; }
  function cariNo(d) { for (var j=0;j<d.length;j++) if (/^[A-Za-z]\d{7,}$/.test(d[j])) return j; return -1; }
  /* ANCHOR IKUT NILAI — medan ekor (blok pasangan + tarikh tamat) kerap tersasar sebab eksport KPM
     gugurkan sel kosong di blok 'DILULUSKAN'. Cari ikut corak nilai supaya tahan anjakan lajur. */
  function cariPas(d) {   // pusat pada STATUS KAHWIN (berkahwin sahaja); cari jiran ikut jenis — tahan beza susunan keluar/masuk
    for (var s = 0; s < d.length; s++) {
      if (!/^(BERKAHWIN|DUDA|JANDA|KAHWIN SEMULA)/i.test(d[s] || '')) continue;
      var kp = '', nama = '', tk = '', tempoh = '', jj = -1;
      for (var j = s - 1; j >= 0 && j >= s - 5; j--) { var dig = String(d[j] || '').replace(/\D/g, ''); if (dig.length >= 11 && dig.length <= 13 && /^\d+$/.test(String(d[j]).replace(/[\s-]/g, ''))) { kp = dig; jj = j; break; } }
      if (jj >= 0) { if (/[A-Za-z]{3,}/.test(d[jj - 1] || '') && !/^\d/.test(d[jj - 1] || '')) nama = d[jj - 1]; else if (/[A-Za-z]{3,}/.test(d[jj + 1] || '')) nama = d[jj + 1]; }
      for (var k = Math.max(0, s - 2); k <= Math.min(d.length - 1, s + 2); k++) if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(d[k] || '')) { tk = d[k]; break; }
      for (var t = s + 1; t <= Math.min(d.length - 1, s + 3); t++) if (/^\d{1,3}$/.test(d[t] || '')) { tempoh = d[t]; break; }
      if (kp || nama) return { nama: nama, kp: kp, tkahwin: tk, skahwin: d[s], tempoh: tempoh, s: s };
    }
    return null;
  }
  function cariSKahwin(d) { for (var j = 0; j < d.length; j++) if (/^(BERKAHWIN|BUJANG|BELUM|DUDA|JANDA|KAHWIN)/i.test(d[j] || '')) return d[j]; return ''; }
  function cariTamat(d) { for (var j = 0; j < d.length; j++) { if (/@/.test(d[j] || '')) { for (var k = j - 1; k >= 0 && k >= j - 4; k--) if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(d[k] || '')) return d[k]; } } return ''; }
  function at(d, i, off) { if (i < 0) return ''; var di = (iNa >= 0 && i >= iNa) ? i + off : i; return d[di] || ''; }
  function katRow(d, off) {   // kategori ikut DATA: kod CB=rendah/CE=menengah; jika tidak, ikut jawatan
    var ku = String(at(d, iKodS, off) || '').toUpperCase();
    if (/^CB/.test(ku)) return 'r'; if (/^CE/.test(ku)) return 'm';
    var jw = String(at(d, iJaw, off) || '').toUpperCase();
    if (/SEKOLAH RENDAH|PRASEKOLAH|PEMULIHAN/.test(jw)) return 'r';
    if (/SEKOLAH MENENGAH|TINGKATAN ENAM/.test(jw)) return 'm';
    return '';
  }
  var out = [];
  data.forEach(function (d) {
    var nj = cariNo(d);
    var pb = cariPas(d), ttamat = cariTamat(d), skahwin = cariSKahwin(d);
    // offset tempatan di sekitar blok pasangan (STATUS KAHWIN jadi penanda) utk medan berdekatan: Pekerjaan & Negeri bertugas pasangan
    var locOff = (pb && iSKwn >= 0) ? (pb.s - iSKwn) : null;
    function atLoc(i) { if (i < 0 || locOff === null) return ''; var di = i + locOff; return (di >= 0 && di < d.length) ? (d[di] || '') : ''; }
    var no = (iNo >= 0 && /^[A-Za-z]\d{7,}$/.test(d[iNo] || '')) ? d[iNo] : (nj >= 0 ? d[nj] : (iNo >= 0 ? d[iNo] : ''));
    if (!no) return;
    var off = (nj >= 0 && iNo >= 0) ? (nj - iNo) : 0; if (off < 0) off = 0;   // lajur tambahan sebelum NO. PERMOHONAN
    var nama = at(d, iNa, off), kp = at(d, iKp, off), kj = cariKP(d);
    if (kj >= 0) { kp = d[kj]; if (kj > 0 && /[A-Za-z]{3,}/.test(d[kj-1]) && !/^\d/.test(d[kj-1])) nama = d[kj-1]; }
    var st = {}; stat.forEach(function (p) { st[p[0]] = at(d, p[1], off); });
    var semua = {}; for (var hi = 0; hi < hdr.length; hi++) { var hn = hdr[hi]; if (hn && !(hn in semua)) semua[hn] = at(d, hi, off); }
    out.push({ no_permohonan: no, jenis: jenis, status: st, semua: semua, _kd: katRow(d, off),
      data: { nama: nama, kp: kp, kod_sekolah: at(d, iKodS, off), sekolah_asal: at(d, iSek, off),
        ppd_asal: at(d, iPpd, off) || at(d, iDari, off), subjek: at(d, iSub, off), opsyen: at(d, iDom, off),
        ppd_dipohon: at(d, iPd, off) || at(d, iKePpd, off), persetujuan_ppd: at(d, iPsj, off),
        ke_negeri: at(d, iKeNeg, off), alasan: at(d, iAla, off), jenis_guru: at(d, iJG, off),
        pasangan_kp: pb ? pb.kp : '', pasangan_nama: pb ? pb.nama : '',
        tarikh_lantik: at(d, iTl, off),
        gred: at(d, iGred, off), jawatan_utama: at(d, iJaw, off), jenis_sek: at(d, iJSek, off),
        wajaran: at(d, iWaj, off), catatan: at(d, iCat, off),
        status_kahwin: skahwin || at(d, iSKwn, off), tarikh_kahwin: pb ? pb.tkahwin : '', pasangan_kerja: atLoc(iPekPas),
        pasangan_negeri_kerja: atLoc(iNegKj), tempoh_berasingan: pb ? pb.tempoh : '',
        sesi: at(d, iSesiP, off), tarikh_tamat: ttamat || at(d, iTamat, off), setuju_bawa: at(d, iSetujuPsg, off),
        ke_ppd2: at(d, iKePd2, off), lama_negeri: at(d, iLamaN, off), lama_daerah: at(d, iLamaD, off),
        opsyen1: at(d, iOp1, off), opsyen2: at(d, iOp2, off), pengkhususan: at(d, iPeng, off), kelulusan: at(d, iKelul, off),
        jantina: at(d, iJant, off), bangsa: at(d, iBangsa, off), agama: at(d, iAgama, off), dari_negeri: at(d, iDariN, off) } });
  });
  // kategori: ikut baris; baris kosong ambil majoriti fail (1 fail = 1 kategori)
  var vr = 0, vm = 0; out.forEach(function (o) { if (o._kd === 'r') vr++; else if (o._kd === 'm') vm++; });
  var maj = vm > vr ? 'm' : 'r';
  out.forEach(function (o) { o.kategori = o._kd || maj; delete o._kd; });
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


