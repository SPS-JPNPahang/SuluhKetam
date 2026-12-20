/* ===== egtukar.js — Modul eGTukar =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */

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
