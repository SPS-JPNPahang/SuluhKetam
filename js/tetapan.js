/* ===== tetapan.js — Tetapan (status data, muat naik, log keluar, cache) =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */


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
      '</tbody></table>'+
      '<div id="egtStat" class="sub" style="margin-top:10px">Memuat status eGTukar…</div></section>';
    if (admin) h += '<section class="tcard" style="margin-top:14px"><h3><svg class="ico"><use href="#i-brief"/></svg>Subjek layak TOKEN (eGTukar)</h3>'+
      '<p style="font-size:12px;color:var(--mute);margin-bottom:6px">Tick opsyen yang layak jadi TOKEN (aset runding). Asing rendah &amp; menengah. Jika tiada ditick, semua opsyen dibenarkan.</p>'+
      '<div id="tokBox" class="sub">Memuat opsyen…</div>'+
      '<div class="acts" style="margin-top:8px"><button class="btn pri" id="tokSave" type="button">Simpan subjek token</button></div></section>';
    if (admin) h += '<section class="tcard" style="margin-top:14px"><h3><svg class="ico"><use href="#i-user"/></svg>Pengurusan Pengguna</h3>'+
      '<p style="font-size:12px;color:var(--mute);margin-bottom:6px">Luluskan pendaftaran, tetapkan level, nyahaktif, atau buka kunci akaun.</p>'+
      '<div id="pgBox" class="sub">Memuat senarai pengguna…</div></section>';
    if (admin) h += '<section class="tcard" style="margin-top:14px"><h3><svg class="ico"><use href="#i-up"/></svg>Muat naik data</h3>'+
      '<p style="font-size:13px;color:var(--mute)">Pilih fail — sistem kenal jenis automatik (guru/pasangan/sejarah .txt, BSKG .csv, eGTukar .xls).</p>'+
      '<label class="btn pri" for="file"><svg class="ico"><use href="#i-up"/></svg>Pilih fail</label></section>';
    m.innerHTML = h;
    var lo=$('tetLogout'); if(lo) lo.onclick=logout;
    var cc=$('tetCache'); if(cc) cc.onclick=function(){ cc.disabled=true; cc.textContent='Mengosongkan…'; idbPadam().then(function(){ location.reload(); }); };
    var tsv=$('tokSave'); if(tsv) tsv.onclick=function(){ ['r','m'].forEach(function(kt){ var sel=[]; var cbs=document.querySelectorAll('#tokBox input[data-kt="'+kt+'"]:checked'); for(var i=0;i<cbs.length;i++) sel.push(cbs[i].value); try{ localStorage.setItem('pgp_egt_token_subj_'+kt, sel.join('\n')); }catch(e){} }); tsv.textContent='Disimpan ✓'; setTimeout(function(){tsv.textContent='Simpan subjek token';},1500); };
    apiCall('egtukar',{}).then(function(r){ var s=(r&&r.ok?r.senarai:[])||[];
      function c(j,kt){ return s.filter(function(x){ return x.jenis===j && (x.kategori||'r')===kt; }).length; }
      var el=$('egtStat'); if(el){ if(!s.length) el.textContent='eGTukar: tiada data lagi.';
        else el.innerHTML='<b>eGTukar</b> — Rendah: Keluar '+c('keluar','r')+' · Masuk '+c('masuk','r')+' · Antara '+c('antara daerah','r')+' &nbsp;|&nbsp; Menengah: Keluar '+c('keluar','m')+' · Masuk '+c('masuk','m')+' · Antara '+c('antara daerah','m'); }
      var tb=$('tokBox'); if(tb){
        function opsK(kt){ var set={}; s.forEach(function(x){ if((x.kategori||'r')===kt){ var o=(x.data&&(x.data.opsyen||x.data.subjek))||''; if(o) set[o]=1; } }); return Object.keys(set).sort(); }
        function saved(kt){ try{ return (localStorage.getItem('pgp_egt_token_subj_'+kt)||'').split('\n').map(function(z){return z.trim();}).filter(Boolean); }catch(e){ return []; } }
        function grp(kt,label){ var ops=opsK(kt), sv=saved(kt); if(!ops.length) return '<div style="margin-bottom:8px"><b>'+label+':</b> tiada opsyen (upload fail '+label+' dulu)</div>';
          return '<div style="margin-bottom:10px"><div style="font-weight:700;font-size:12px;margin:6px 0 4px">'+label+'</div>'+ops.map(function(o){ return '<label class="egchk" style="margin-bottom:4px"><input type="checkbox" data-kt="'+kt+'" value="'+esc(o)+'"'+(sv.indexOf(o)>-1?' checked':'')+'> '+esc(o)+'</label>'; }).join('')+'</div>'; }
        tb.innerHTML = grp('r','Rendah')+grp('m','Menengah');
      } });
    if (admin) muatPengguna_();
  }

  /* ----- Pengurusan Pengguna (admin) ----- */
  function muatPengguna_() {
    var box = $('pgBox'); if (!box) return;
    apiCall('pengguna', { op:'senarai' }).then(function (r) {
      if (!r || !r.ok) { box.textContent = 'Gagal muat senarai pengguna.'; return; }
      var sen = r.senarai || [];
      var pend  = sen.filter(function(u){ return u.status==='pending'; });
      var aktif = sen.filter(function(u){ return u.status==='aktif'; });
      var lain  = sen.filter(function(u){ return u.status==='ditolak'||u.status==='nyahaktif'; });
      function selLvl(u){ return '<select class="pgsel" data-emel="'+esc(u.emel)+'"><option value="cohost"'+(u.peranan==='cohost'?' selected':'')+'>Cohost (lihat)</option><option value="admin"'+(u.peranan==='admin'?' selected':'')+'>Admin</option></select>'; }
      function info(u, extra){ return '<div class="pginfo"><b>'+esc(u.nama||'(tiada nama)')+'</b><span>'+esc(u.emel)+(extra?(' · '+extra):'')+'</span></div>'; }
      var h = '';
      h += '<div class="pggrp"><div class="pght">⏳ Menunggu Kelulusan ('+pend.length+')</div>';
      h += pend.length ? pend.map(function(u){ return '<div class="pgrow">'+info(u)+'<div class="pgctl">'+selLvl(u)+'<button class="btn pri sm" data-op="lulus" data-emel="'+esc(u.emel)+'">Luluskan</button><button class="btn del sm" data-op="tolak" data-emel="'+esc(u.emel)+'">Tolak</button></div></div>'; }).join('') : '<p class="nil" style="padding:4px 0">Tiada pendaftaran baru.</p>';
      h += '</div>';
      h += '<div class="pggrp"><div class="pght">✓ Pengguna Aktif ('+aktif.length+')</div>';
      h += aktif.length ? aktif.map(function(u){ var me=(USER&&u.emel===USER.emel);
        return '<div class="pgrow">'+info(u, u.dikunci?'🔒 dikunci':'')+'<div class="pgctl">'+
          (me ? '<span class="stb l">Anda ('+esc(u.peranan)+')</span>'
              : selLvl(u)+'<button class="btn ghost sm" data-op="peranan" data-emel="'+esc(u.emel)+'">Simpan level</button><button class="btn ghost sm" data-op="nyahaktif" data-emel="'+esc(u.emel)+'">Nyahaktif</button>')+
          (u.dikunci ? '<button class="btn pri sm" data-op="bukakunci" data-emel="'+esc(u.emel)+'">Buka kunci</button>' : '')+
          '</div></div>'; }).join('') : '<p class="nil" style="padding:4px 0">Tiada.</p>';
      h += '</div>';
      if (lain.length) { h += '<div class="pggrp"><div class="pght">Ditolak / Nyahaktif ('+lain.length+')</div>'+
        lain.map(function(u){ return '<div class="pgrow">'+info(u, u.status)+'<div class="pgctl"><button class="btn ghost sm" data-op="aktif" data-emel="'+esc(u.emel)+'">Aktifkan</button></div></div>'; }).join('')+'</div>'; }
      box.innerHTML = h;
      var btns = box.querySelectorAll('button[data-op]');
      for (var i=0;i<btns.length;i++) btns[i].onclick = function(){ pgTindak_(this); };
    }, function(){ box.textContent = 'Ralat rangkaian.'; });
  }

  function pgTindak_(btn) {
    var op = btn.getAttribute('data-op'), emel = btn.getAttribute('data-emel');
    var p = { op:op, emel:emel };
    if (op==='lulus' || op==='peranan') { var sel = document.querySelector('.pgsel[data-emel="'+emel+'"]'); p.peranan = sel ? sel.value : 'cohost'; }
    if (op==='tolak' && !confirm('Tolak pendaftaran '+emel+'?')) return;
    if (op==='nyahaktif' && !confirm('Nyahaktif akaun '+emel+'?')) return;
    btn.disabled = true; btn.textContent = '…';
    apiCall('pengguna', p).then(function(r){ if(r&&!r.ok&&r.msg) alert(r.msg); muatPengguna_(); }, function(){ muatPengguna_(); });
  }

  return { render:render };
})();
