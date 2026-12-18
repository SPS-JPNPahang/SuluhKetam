/* ===== Logik pemprosesan data eOperasi (dikongsi oleh penjana & pelayar) ===== */
var CORE = (function () {
  var R = ['SK','SK (ASLI)','SK (KHAS)','SJK(C)','SJK(T)','SRK','SR AGAMA (SABK)','SR MODEL KHAS KOMPREHENSIF K9'];
  var M = ['SMK','SMK AGAMA','SM AGAMA (SABK)','SM AGAMA NEGERI','SM BERASRAMA PENUH','KOLEJ VOKASIONAL','SM TEKNIK','SM KHAS','KOLEJ TINGKATAN 6','SEKOLAH SUKAN'];
  var VERSI = 11;
  var KAT = ['Rendah','Menengah','Khas','Tingkatan 6'];   // 3 = Tingkatan 6 (peringkat tambahan, guru boleh juga dalam Menengah)
  var SX = /KOMPUTER|RUMAH|SUKAN|SOSIAL/;
  function rx(p, ex) { return function (s) { return p.test(s) && !(ex && ex.test(s)); }; }
  var FAM = [
    ['Bahasa Inggeris','BI', rx(/INGGERIS|ENGLISH/), rx(/INGGERIS|TESL|TESOL|TEYL|ENGLISH|LANGUAGE ARTS/)],
    ['Bahasa Melayu','BM', rx(/MELAYU|BAHASA MALAYSIA/), rx(/MELAYU|BAHASA MALAYSIA/)],
    ['Matematik','MT', rx(/MATEMATIK|MATHEMATICS/), rx(/MATEMATIK/)],
    ['Sains','SN', rx(/SAINS|FIZIK|KIMIA|BIOLOGI/, SX), rx(/SAINS|FIZIK|KIMIA|BIOLOGI/, SX)],
    ['Pendidikan Islam','PI', rx(/ISLAM|QURAN|SYARIAH|USUL|TASAWWUR|TASMIK|HIFZ|SUNNAH/), rx(/ISLAM|AGAMA|SYARIAH|USULUDDIN|DAKWAH|QURAN|SUNNAH/)],
    ['Bahasa Arab','BA', rx(/ARAB|LUGHAH/), rx(/ARAB/)],
    ['Sejarah','SJ', rx(/SEJARAH/), rx(/SEJARAH/)],
    ['Geografi','GE', rx(/GEOGRAFI/), rx(/GEOGRAFI/)],
    ['Pendidikan Jasmani & Kesihatan','PJ', rx(/JASMANI|KESIHATAN|SUKAN/), rx(/JASMANI|KESIHATAN|SUKAN/)],
    ['Pendidikan Seni Visual','PS', rx(/SENI/), rx(/SENI/)],
    ['Pendidikan Muzik','MZ', rx(/MUZIK/), rx(/MUZIK/)],
    ['Pendidikan Moral','MO', rx(/MORAL/), rx(/MORAL/)],
    ['Reka Bentuk & Teknologi','RB', rx(/REKA BENTUK|KEMAHIRAN HIDUP/), rx(/REKA ?BENTUK|KEMAHIRAN HIDUP/)],
    ['Bahasa Cina','BC', rx(/CINA/), rx(/CINA/)],
    ['Bahasa Tamil','BT', rx(/TAMIL/), rx(/TAMIL/)],
    // ---- Khusus sekolah kebangsaan rendah (dikira untuk sekolah Rendah sahaja) ----
    ['Bahasa Cina (SK)','BCSK', rx(/CINA.*\(SK\)/), rx(/CINA.*\(SK\)/), 2],
    ['Bahasa Tamil (SK)','BTSK', rx(/TAMIL.*\(SK\)/), rx(/TAMIL.*\(SK\)/), 2],
    // ---- Elektif menengah (dikira untuk sekolah Menengah & Khas sahaja) ----
    ['Fizik','FZ', rx(/FIZIK|PHYSICS/), rx(/FIZIK/), 1],
    ['Kimia','KM', rx(/KIMIA|CHEMISTRY/), rx(/KIMIA/), 1],
    ['Biologi','BL', rx(/BIOLOGI|BIOLOGY/), rx(/BIOLOGI/), 1],
    ['Matematik Tambahan','MTT', rx(/MATEMATIK TAMBAHAN/), rx(/MATEMATIK/), 1],
    ['Sains Komputer','SK', rx(/SAINS KOMPUTER|ICT/), rx(/KOMPUTER|TEKNOLOGI MAKLUMAT|ICT/), 1],
    ['Grafik Komunikasi Teknikal','GKT', rx(/GRAFIK/), rx(/LUKISAN|KEJURUTERAAN|GRAFIK/), 1],
    ['Perniagaan','PN', rx(/PERNIAGAAN/), rx(/PERNIAGAAN|PERDAGANGAN|KEUSAHAWANAN/), 1],
    ['Prinsip Perakaunan','PA', rx(/PERAKAUNAN/), rx(/PERAKAUNAN|AKAUN/), 1],
    ['Ekonomi','EK', rx(/EKONOMI/, /RUMAH/), rx(/EKONOMI/, /RUMAH/), 1],
    ['Sains Rumah Tangga','SRT', rx(/RUMAH ?TANGGA/), rx(/RUMAH ?TANGGA/), 1],
    ['Pertanian','PT', rx(/PERTANIAN/), rx(/PERTANIAN/), 1]
  ];
  var KEYS = [];
  FAM.forEach(function (f) { KEYS.push(f[1] + '|1', f[1] + '|3'); });
  var LN = ['GURU PERPUSTAKAAN DAN MEDIA','GURU PENDIDIKAN KHAS (KELAS INTEGRASI)','GURU PRASEKOLAH','GURU PEMULIHAN','GURU BIMBINGAN','GURU KAUNSELING'];
  var WAJIB = ['PPD','KOD SEKOLAH','NAMA SEKOLAH','JENIS SEKOLAH','NAMA','JAWATAN','OPSYEN DOMINAN',
               'OPSYEN 1','OPSYEN 2','OPSYEN 3','SUBJEK AJAR1','SUBJEK AJAR2','SUBJEK AJAR3'];

  function kat(j) { return R.indexOf(j) > -1 ? 0 : (M.indexOf(j) > -1 ? 1 : 2); }
  /** Guru Tingkatan 6: sekolah menengah DAN (ada status T6 ATAU mengajar subjek "T6 ..." ATAU di Kolej Tingkatan 6). */
  function t6(jenis, status, s) {
    if (kat(jenis) !== 1) return 0;
    if (jenis === 'KOLEJ TINGKATAN 6' || String(status || '').trim()) return 1;
    return s.some(function (x) { return /^T6 /.test(String(x || '').toUpperCase()); }) ? 1 : 0;
  }
  /** Tarikh "dd/mm/yyyy" -> nombor yyyymmdd (0 jika tiada / format lain). */
  function tkh(x) { var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(x || '').trim()); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0; }
  function grp(d) { return /^(PENGETUA|GURU PENOLONG KANAN)/.test(d) ? 2 : (LN.indexOf(d) > -1 ? 1 : 0); }

  /** Proses teks fail eOperasi (dipisah "|"). Pulangkan data padat. */
  function proses(teks) {
    var baris = teks.split(/\r?\n/), iH = -1;
    for (var i = 0; i < Math.min(5, baris.length); i++) {
      if (baris[i].split('|')[0].trim().toUpperCase() === 'BIL') { iH = i; break; }
    }
    if (iH < 0) throw new Error('Baris header (BIL) tidak dijumpai. Pastikan ini fail eksport eOperasi.');
    var hdr = baris[iH].split('|').map(function (h) { return h.trim().toUpperCase(); });
    var idx = {};
    hdr.forEach(function (h, k) { if (!(h in idx)) idx[h] = k; });
    var hilang = WAJIB.filter(function (n) { return !(n in idx); });
    if (hilang.length) throw new Error('Lajur tidak dijumpai: ' + hilang.join(', '));

    // ---- Data penuh semua lajur (untuk SEMAK DATA): kamus nilai + kod setiap baris ----
    var asli = baris[iH].split('|').map(function (h) { return h.trim(); });
    while (asli.length && !asli[asli.length - 1]) asli.pop();
    var lab = [], lk = {};
    asli.forEach(function (h) { var u = h.toUpperCase(); lk[u] = (lk[u] || 0) + 1; lab.push(lk[u] > 1 ? h + ' (' + lk[u] + ')' : h); });
    var NC = lab.length, kv = [], km = [], kk = [];
    for (var ci = 0; ci < NC; ci++) { kv.push(['']); km.push({ '': 0 }); kk.push([]); }
    var str = [''], si = { '': 0 };
    function S(x) { if (!(x in si)) { si[x] = str.length; str.push(x); } return si[x]; }
    var mentah = [], ppdSet = {};
    for (var r = iH + 1; r < baris.length; r++) {
      if (!baris[r].trim()) continue;
      var d = baris[r].split('|');
      var g = function (n) { var k = idx[n]; return k < d.length ? d[k].trim() : ''; };
      for (var cj = 0; cj < NC; cj++) {
        var vv = cj < d.length ? d[cj].trim() : '', mm = km[cj], cd = mm[vv];
        if (cd === undefined) { cd = mm[vv] = kv[cj].length; kv[cj].push(vv); }
        kk[cj].push(cd);
      }
      var o = [g('OPSYEN 1'), g('OPSYEN 2'), g('OPSYEN 3')].map(function (x) {
        var u = x.toUpperCase(); return (u === 'TIADA' || u === '-') ? '' : x; });
      var s = [g('SUBJEK AJAR1'), g('SUBJEK AJAR2'), g('SUBJEK AJAR3')];
      var dom = g('OPSYEN DOMINAN');
      var ks = [], op = [], lain = [];
      o.forEach(function (x) {                                                 // opsyen yang belum dipadankan dengan mana-mana subjek
        if (x && lain.indexOf(x) < 0 && !FAM.some(function (f) { return f[3](x.toUpperCase()); })) lain.push(x);
      });
      var kt = kat(g('JENIS SEKOLAH').toUpperCase());
      var jn = g('JENIS SEKOLAH').toUpperCase(), ti6 = t6(jn, idx['STATUS GURU TINGKATAN 6'] != null ? g('STATUS GURU TINGKATAN 6') : '', s);
      FAM.forEach(function (f, fi) {
        if (f[4] === 1 && kt === 0) return;                                    // elektif: bukan sekolah rendah
        if (f[4] === 2 && kt !== 0) return;                                    // BCSK/BTSK: sekolah rendah sahaja
        if (o.some(function (x) { return x && f[3](x.toUpperCase()); })) op.push(fi); // pemegang opsyen (Opsyen 1-3)
        var ajar = s.some(function (x) { return x && f[2](x.toUpperCase()); });
        if (ajar) return;                                                      // mengajar subjek itu: tidak dikira
        if (o[0] && f[3](o[0].toUpperCase())) ks.push(fi * 2);                 // Opsyen 1
        if (o.some(function (x) { return x && f[3](x.toUpperCase()); })) ks.push(fi * 2 + 1); // Opsyen 1-3
      });
      mentah.push({ ri: mentah.length, ks: ks, op: op, ppd: g('PPD'), kod: g('KOD SEKOLAH'),
        sek: g('NAMA SEKOLAH') || 'GURU POOL (TIADA SEKOLAH)', kat: jn === 'KOLEJ TINGKATAN 6' ? 3 : kt, t6: ti6, lain: lain,
        tks: idx['TARIKH KHIDMAT SEKOLAH SEMASA'] != null ? tkh(g('TARIKH KHIDMAT SEKOLAH SEMASA')) : 0,
        nama: g('NAMA'), jaw: g('JAWATAN'), dom: dom, ijazah: /^IJAZAH/i.test(g('AKADEMIK TERTINGGI')) ? 1 : 0, grp: grp(dom.toUpperCase()), o: o, s: s });
      if (g('PPD')) ppdSet[g('PPD')] = 1;
    }
    if (!mentah.length) throw new Error('Tiada rekod guru dalam fail ini.');
    var ppd = Object.keys(ppdSet).sort();
    var sek = [], sidx = {}, guru = [];
    mentah.sort(function (a, b) {
      return a.ppd < b.ppd ? -1 : a.ppd > b.ppd ? 1 : a.sek < b.sek ? -1 : a.sek > b.sek ? 1 : a.nama < b.nama ? -1 : a.nama > b.nama ? 1 : 0;
    });
    mentah.forEach(function (t) {
      if (!t.ks.length && !t.op.length && !t.lain.length) return;
      var k = t.ppd + '\u0001' + (t.kod || 'POOL') + '\u0001' + t.sek;
      if (!(k in sidx)) { sidx[k] = sek.length; sek.push([ppd.indexOf(t.ppd), t.kat, t.sek]); }
      guru.push([sidx[k], t.grp, t.ks, S(t.nama), S(t.jaw), S(t.dom), 0,
                 S(t.o[0]), S(t.o[1]), S(t.o[2]), S(t.s[0]), S(t.s[1]), S(t.s[2]), t.ijazah, t.op, t.ri, t.t6, t.lain.map(S), t.tks]);   // [15] baris data penuh (TRACER) · [16] guru T6 · [17] opsyen belum dipadankan · [18] tarikh khidmat sekolah semasa (yyyymmdd)
    });
    var raw = { versi: VERSI, n: mentah.length, lajur: lab, kol: lab.map(function (_, j) {
      var A = kv[j].length > 65535 ? Uint32Array : Uint16Array;
      return { v: kv[j], i: A.from(kk[j]) };
    }) };
    return { versi: VERSI, rekod: mentah.length, ppd: ppd, sek: sek, guru: guru, str: str, raw: raw };
  }
  return { VERSI: VERSI, proses: proses, FAM: FAM.map(function (f) { return [f[0], f[1], f[4] || 0]; }), FN: FAM, KEYS: KEYS, KAT: KAT, kat: kat, t6: t6, tkh: tkh };
})();
if (typeof module !== 'undefined') module.exports = CORE;
