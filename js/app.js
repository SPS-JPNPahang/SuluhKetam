/* ===== app.js — Boot: tukar tab, API backend, cache IndexedDB, muat data, login =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */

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
    if (hit && versi != null && hit.versi === versi && hit.b64) return gunzB64(hit.b64);   /* CACHE HIT: tiada muat turun */
    return turunRujukan(jenis).then(function (buf) {
      idbSet(jenis, { versi:(versi==null?0:versi), b64:buf }).catch(function(){});           /* simpan cache (auto-ganti bila versi berubah) */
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


function logout() { try { localStorage.removeItem('pgp_token'); localStorage.removeItem('pgp_user'); if (window.EGT && EGT.reset) EGT.reset(); } catch(e){} location.reload(); }
function kemaskini() {
  var b = $('hdUpd'); if (b) { b.classList.add('loading'); b.disabled = true; }
  function siap(){ if (b) { b.classList.remove('loading'); b.disabled = false; } }
  apiCall('meta', {}).then(function (m) {
    if (!m || !m.ok) { siap(); return; }
    var oldR = (META && META.rujukan) || {}, newR = m.rujukan || {};
    var berubah = Object.keys(newR).some(function (k) { return !oldR[k] || oldR[k].versi !== newR[k].versi; });
    META = m;
    if (berubah) {
      mulaMuat();
      muatSemua().then(function(){ habisMuat(); siap(); }, function(){ habisMuat(); siap(); });
    } else {
      if (TAB === 'B') BSKG.render(); else if (TAB === 'E') EGT.render(); else if (TAB === 'Tet') TET.render(); else { segar(); if (TAB === 'T') TR.render(); }
      siap();
    }
  }, siap);
}

/* ---- login + boot (webapp): minta log masuk setiap kali (tiada auto-masuk) ---- */
function mulaSesi() {
  roleGate();
  var hl = $('hdLogout'); if (hl) hl.onclick = logout;
  var hu = $('hdUpd'); if (hu) hu.onclick = kemaskini;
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
  mulaMuat();
  apiCall('login', { emel:emel, katalaluan:pass }).then(function (r) {
    if (!r.ok) { habisMuat(); $('lBtn').disabled=false; $('lMsg').style.color=''; $('lMsg').textContent=r.msg||'Gagal log masuk.'; return; }
    TOKEN=r.token; USER={ emel:emel, nama:r.nama, peranan:r.peranan };
    $('lMsg').textContent='Memuat data…';
    return apiCall('meta', {}).then(function (m) {
      if (!m.ok) throw new Error(m.msg||'Gagal ambil metadata.');
      META=m; return mulaSesi();
    });
  }).catch(function (e) { habisMuat(); $('lBtn').disabled=false; $('lMsg').style.color=''; $('lMsg').textContent='Ralat: '+(e&&e.message||e); });
};
if ($('lEmel')) $('lEmel').focus();

/* --- Daftar akaun baru (pendaftaran sendiri) --- */
(function(){
  function papar(reg){
    ['lIntro','lForm','lMsg','toReg'].forEach(function(id){ var e=$(id); if(e) e.hidden=reg; });
    ['rForm','toLogin'].forEach(function(id){ var e=$(id); if(e) e.hidden=!reg; });
    var rm=$('rMsg'); if(rm){ rm.hidden=true; rm.textContent=''; }
  }
  var tr=$('toReg'); if(tr) tr.onclick=function(){ papar(true); var e=$('rNama'); if(e) e.focus(); };
  var tl=$('toLogin'); if(tl) tl.onclick=function(){ papar(false); var e=$('lEmel'); if(e) e.focus(); };
  var rf=$('rForm'); if(rf) rf.onsubmit=function(ev){
    ev.preventDefault();
    var nama=($('rNama').value||'').trim(), emel=($('rEmel').value||'').trim(), kl=$('rKod').value;
    var rm=$('rMsg'); rm.hidden=false;
    if(!nama||!emel||!kl){ rm.style.color=''; rm.textContent='Lengkapkan semua ruang.'; return; }
    var rb=$('rBtn'); rb.disabled=true; rm.style.color='var(--mute)'; rm.textContent='Menghantar…';
    apiCall('daftar',{ nama:nama, emel:emel, katalaluan:kl }).then(function(r){
      rb.disabled=false;
      if(!r.ok){ rm.style.color=''; rm.textContent=r.msg||'Gagal daftar.'; return; }
      rm.style.color='var(--ln-t)'; rm.textContent=r.msg||'Pendaftaran diterima. Tunggu kelulusan admin.';
      $('rForm').reset();
    }, function(err){ rb.disabled=false; rm.style.color=''; rm.textContent='Ralat: '+(err&&err.message||err); });
  };
})();

