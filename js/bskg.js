/* ===== bskg.js — BSKG — Mini / Heatmap / CalGuru + pemilih opsyen =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */


/* ============================================================
   BSKG (Mini BSKG + heatmap + KIRA GURU)
   ============================================================ */
var BSKG = (function () {
  var R = {}, sub = 'mini', lvl = 'r';
  var fM = { subMul:{}, dn:true, ln:true, jenis:'semua', status:'semua', ppd:'', q:'', sortC:'', sortD:1, buka:{} };
  var fH = { teras:true, elektif:false, lain:false, t6:false };
  var cal = { op:'', total:0, perOp:{}, gb:{} };
  var cxT;   /* pemasa debounce input jumlah guru (cX) — benarkan taip penuh dulu */
  var cacheSek = {};
  function qa(s,e){ return [].slice.call((e||document).querySelectorAll(s)); }
  function num(x){ return Math.round(+x||0); }
  function f(x){ return +String(x==null?'':x).replace(/,/g,'')||0; }
  /* ---- format NILAI TEPAT (tiada pembulatan hilang data) ---- */
  function f2(x){ return (Math.round((+x||0)*100)/100).toFixed(2); }        /* keperluan: sentiasa 2dp */
  function fi(x){ var n=Math.round((+x||0)*100)/100; return (n===Math.round(n))?String(Math.round(n)):n.toFixed(2); }  /* pengisian: integer bila bulat, 2dp bila pecahan */
  function fkur(x){ var n=Math.round((+x||0)*100)/100; return (n<0?'':'+')+n.toFixed(2); }  /* kurang: bertanda, 2dp */
  function muat(ruj) {
    var jobs = CFG_BSKG.filter(function (j) { return (ruj[j]||{}).len; })
      .map(function (j) { return muatRujukan(j, ruj[j].len, ruj[j].versi).then(function (d) { R[j] = d || []; }); });
    return Promise.all(jobs);
  }
  function setBSKG(jenis, rows) { R[jenis] = rows; cacheSek = {}; petaPpd = null; }
  function ada() { return (R['bskg_'+lvl+'_sek']||[]).length || (R['bskg_'+lvl+'_ppd']||[]).length; }
  /* buang baris JUMLAH / JUMLAH KESELURUHAN / JUMLAH TINGKATAN 6 (bukan opsyen) */
  function skipJum(o){ return /JUMLAH/i.test(String(o||'')); }
  /* #6: "Guru Berjawatan" = jawatan pentadbiran/lantikan */
  function isBerjawatan(nm){ nm=String(nm).toUpperCase(); var m=nm.match(/^(\d{3})-/); if(m && ['001','002','003','004','005','006','007'].indexOf(m[1])>-1) return true; return /GURU BESAR|PENGETUA|PENOLONG KANAN|PENYELARAS/.test(nm); }
  /* "Lain-lain" = jawatan + sokongan (bukan GAB akademik) */
  function isLain(nm){ nm=String(nm).toUpperCase(); if(isBerjawatan(nm)) return true;
    return /KAUNSELING|PENDIDIKAN KHAS|PERPUSTAKAAN|BIMBINGAN|PEMULIHAN|PRASEKOLAH|GURU MPV|JURULATIH|PK RENDAH|PVMA|LAIN-LAIN DAN TIDAK|GURU BAHASA ANTARABANGSA - MANDARIN|BAHASA ANTARABANGSA - BAHASA KOREA/.test(nm); }
  /* Tingkatan 6 (hanya wujud di menengah) */
  function isT6(nm){ return /\bT6\b|TINGKATAN 6|PRA[- ]?U|STPM/i.test(String(nm||'')); }
  /* #7: nama opsyen tanpa kod (012-, 013- …) */
  function opNm(s){ return String(s||'').replace(/^\d{3}\s*-\s*/,''); }
  function terasUP(){ var o=(window.OPSYEN_TERAS||{})[lvl]||[]; return o.map(function(x){return String(x).toUpperCase().trim();}); }
  /* kumpulan opsyen: '' (JUMLAH/skip), 'lain', 't6', 'teras', 'elektif' */
  function kumpOp(o){ if(skipJum(o)) return ''; var up=opNm(o).toUpperCase().trim();
    if(isLain(o)) return 'lain'; if(isT6(o)) return 't6';
    return terasUP().indexOf(up)>-1 ? 'teras' : 'elektif'; }
  function sekName(x){ return x.tajuk_paparan||x.sekolah_dropdown||x.id_sekolah||''; }
  function ppdName(x){ return String(x.ppd_dropdown||x.sekolah_dropdown||x.tajuk_paparan||'').replace(/^PPD\s+/i,''); }
  /* #3: peta nama sekolah -> daerah (PPD) daripada data guru (DATA.sek = [ppdIdx,kat,nama]) */
  var petaPpd = null;
  function normNama(s){ return String(s||'').toUpperCase().replace(/\s+/g,' ').trim(); }
  function ppdPeta(){ if(petaPpd) return petaPpd; petaPpd={};
    if(window.DATA && DATA.sek && DATA.ppd){ DATA.sek.forEach(function(s){ var nm=normNama(s[2]); var p=String(DATA.ppd[s[0]]||'').replace(/^PPD\s+/i,''); if(nm&&p){ petaPpd[nm]=p; var nm2=nm.replace(/\bMENENGAH\b\s*/,'').replace(/\s+/g,' ').trim(); if(nm2&&!petaPpd[nm2]) petaPpd[nm2]=p; } }); }
    return petaPpd; }
  function sekPpd(x){ var m=ppdPeta(), nm=normNama(x.tajuk_paparan||sekName(x)); return m[nm] || m[nm.replace(/\bMENENGAH\b\s*/,'').replace(/\s+/g,' ').trim()] || '(Tiada padanan)'; }
  function ppdSenarai(){ if(window.DATA && DATA.ppd && DATA.ppd.length) return DATA.ppd.map(function(p){return String(p).replace(/^PPD\s+/i,'');}).sort(); return ppdList(); }
  function cb(x){ return f(x.C_jum)-f(x.B_keperluan); }   /* tepat: tiada pembulatan */
  function hv(x){ var n=Math.round((+x||0)*100)/100; return (n>0?'+':'')+(n===Math.round(n)?Math.round(n):n.toFixed(2)); }   /* heatmap: bertanda, 2dp bila pecahan */
  function stBadge(d){ var n=Math.round((+d||0)*100)/100; var t=(n>0?'+':'')+n.toFixed(2); if(n<0)return '<span class="stb k">'+t+'</span>'; if(n>0)return '<span class="stb l">'+t+'</span>'; return '<span class="stb c">'+t+'</span>'; }
  function pct(c,b){ return b>0 ? (c/b*100) : 0; }
  function pctCell(c,b){ var p=pct(c,b); var cls=p<85?'neg':p<98?'warn':'pos'; return '<span class="'+cls+'">'+p.toFixed(2)+'%</span>'; }
  function d2(x){ return Math.round((+x||0)*100)/100; }
  /* C-B satu subjek di satu PPD (untuk impak eGTukar) */
  // padan NAMA OPSYEN PENUH (bukan 6-huruf) + tapis PERINGKAT (lvl2 = kategori rekod; lalai = lvl modul)
  function cbPPD(subjek, ppd, lvl2) {
    if (!subjek) return null;
    var u = opNm(String(subjek)).toUpperCase().trim();
    var L = (lvl2 === 'r' || lvl2 === 'm') ? lvl2 : lvl;
    var pp = R['bskg_' + L + '_ppd'] || [];
    var hit = pp.filter(function(x){ return !skipJum(x.jawatan_opsyen) && opNm(x.jawatan_opsyen).toUpperCase().trim() === u && (!ppd || ppdName(x).toUpperCase().indexOf(String(ppd).toUpperCase().replace('PPD ','').trim())>-1); });
    if (!hit.length) return null;
    var s=0; hit.forEach(function(x){ s+=cb(x); }); return s;
  }
  function bcPPD(subjek, ppd, lvl2) {   // {b,c} dijumlah — untuk laporan eGTukar (% sebelum/selepas)
    if (!subjek) return null;
    var u = opNm(String(subjek)).toUpperCase().trim();
    var L = (lvl2 === 'r' || lvl2 === 'm') ? lvl2 : lvl;
    var pp = R['bskg_' + L + '_ppd'] || [];
    var hit = pp.filter(function(x){ return !skipJum(x.jawatan_opsyen) && opNm(x.jawatan_opsyen).toUpperCase().trim() === u && (!ppd || ppdName(x).toUpperCase().indexOf(String(ppd).toUpperCase().replace('PPD ','').trim())>-1); });
    if (!hit.length) return null;
    var b=0,c=0; hit.forEach(function(x){ b+=f(x.B_keperluan); c+=f(x.C_jum); }); return {b:b,c:c};
  }
  function opsyenList(){ var pp=R['bskg_'+lvl+'_ppd']||[], seen={}, out=[]; pp.forEach(function(x){ var o=x.jawatan_opsyen||''; if(o&&!skipJum(o)&&!seen[o]){seen[o]=1;out.push(o);} }); return out; }
  function ppdList(){ var pp=R['bskg_'+lvl+'_ppd']||[], seen={}, out=[]; pp.forEach(function(x){ var p=ppdName(x); if(p&&!seen[p]){seen[p]=1;out.push(p);} }); return out.sort(); }
  function adaT6(){ return (R['bskg_'+lvl+'_ppd']||[]).some(function(x){ return !skipJum(x.jawatan_opsyen) && isT6(x.jawatan_opsyen); }); }

  /* ===== Pemilih opsyen (CalGuru & Heatmap) — simpan peranti, per-lvl, per-emel ===== */
  function pickKey(kind){ return 'pgp_'+kind+'_'+lvl+'_'+((USER&&USER.emel)||''); }
  function pickLoad(kind){ try{ var s=localStorage.getItem(pickKey(kind)); if(s){ var o=JSON.parse(s); if(o&&typeof o==='object') return o; } }catch(e){} return null; }
  function pickSave(kind,o){ try{ localStorage.setItem(pickKey(kind), JSON.stringify(o||{})); }catch(e){} }
  function calPick(){ var s=pickLoad('calpick'); if(s) return s; var d={}; gabList().forEach(function(o){ if(kumpOp(o)==='teras') d[o]=1; }); return d; }   /* lalai: Teras */
  function heatPick(){ return pickLoad('heatpick') || {}; }   /* lalai: kosong */
  function gabPick(){ var p=calPick(); return gabList().filter(function(o){ return p[o]; }); }
  function catOf(kind){ return kind==='cal'?[['teras','Teras'],['elektif','Elektif']]:[['teras','Teras'],['elektif','Elektif'],['lain','Lain-lain'],['t6','Tingkatan 6']]; }
  function opsAll(kind){ var out=opsyenList(); if(kind==='cal') out=out.filter(function(o){ var k=kumpOp(o); return k==='teras'||k==='elektif'; }); return out; }
  function pickerUI(kind){
    var p = kind==='cal'?calPick():heatPick(), ops=opsAll(kind), cats=catOf(kind), bil=0;
    var body='';
    cats.forEach(function(ck){ var arr=ops.filter(function(o){return kumpOp(o)===ck[0];}); if(!arr.length) return;
      var allon=arr.every(function(o){return p[o];});
      body+='<div class="pkgrp"><label class="pkall"><input type="checkbox" data-pall="'+ck[0]+'"'+(allon?' checked':'')+'><b>'+ck[1]+'</b> <small>'+arr.length+'</small></label>';
      arr.forEach(function(o){ if(p[o])bil++; body+='<label class="pkitem"><input type="checkbox" data-pick="'+esc(o)+'"'+(p[o]?' checked':'')+'><span>'+esc(opNm(o))+'</span></label>'; });
      body+='</div>';
    });
    return '<div class="fld"><label>PILIH OPSYEN <span class="pkcnt">'+bil+' dipilih</span></label>'+
      '<input type="search" id="pkSrch" placeholder="Cari opsyen…" autocomplete="off">'+
      '<div class="picklist">'+(body||'<p class="nil" style="padding:6px">Tiada opsyen.</p>')+'</div>'+
      '<div class="pkbtn"><button class="btn ghost sm" type="button" id="pkAll">Tanda semua</button><button class="btn ghost sm" type="button" id="pkNone">Kosongkan</button></div></div>';
  }
  function pickerWire(kind){
    var redraw = kind==='cal'?kira:heat;
    function cur(){ return kind==='cal'?calPick():heatPick(); }
    qa('[data-pick]',$('bflt')).forEach(function(c){ c.onchange=function(){ var p=cur(); if(c.checked)p[c.dataset.pick]=1; else delete p[c.dataset.pick]; pickSave(kind+'pick',p); refreshPall(kind); redraw(); }; });
    qa('[data-pall]',$('bflt')).forEach(function(c){ c.onchange=function(){ var cat=c.dataset.pall, p=cur(); opsAll(kind).forEach(function(o){ if(kumpOp(o)===cat){ if(c.checked)p[o]=1; else delete p[o]; } }); pickSave(kind+'pick',p); qa('[data-pick]',$('bflt')).forEach(function(x){ if(kumpOp(x.dataset.pick)===cat) x.checked=c.checked; }); redraw(); }; });
    var sa=$('pkAll'); if(sa) sa.onclick=function(){ var p={}; opsAll(kind).forEach(function(o){p[o]=1;}); pickSave(kind+'pick',p); filterPanel(); redraw(); };
    var sn=$('pkNone'); if(sn) sn.onclick=function(){ pickSave(kind+'pick',{}); filterPanel(); redraw(); };
    var s=$('pkSrch'); if(s) s.oninput=function(){ var q=this.value.toUpperCase(); qa('.pkitem',$('bflt')).forEach(function(l){ l.style.display = l.textContent.toUpperCase().indexOf(q)>-1?'':'none'; }); };
  }
  function refreshPall(kind){ var p=kind==='cal'?calPick():heatPick(); catOf(kind).forEach(function(ck){ var arr=opsAll(kind).filter(function(o){return kumpOp(o)===ck[0];}); if(!arr.length)return; var c=$('bflt').querySelector('[data-pall="'+ck[0]+'"]'); if(c) c.checked=arr.every(function(o){return p[o];}); });
    var cnt=$('bflt').querySelector('.pkcnt'); if(cnt){ var n=0; opsAll(kind).forEach(function(o){ if(p[o])n++; }); cnt.textContent=n+' dipilih'; } }

  /* ---- render rangka: tapisan kiri + kandungan ---- */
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
      var ops = opsyenList(), nsel=Object.keys(fM.subMul).length;
      h+='<div class="fld"><button class="btn ghost sm" id="fmSubTgl" type="button" style="width:100%;text-align:left;font-weight:700">'+(fM.showOps?'▾':'▸')+' SUBJEK / OPSYEN'+(nsel?' ('+nsel+' dipilih)':'')+'</button>'+
        (fM.showOps?('<div class="pkhead" style="margin-top:8px"><button class="btn ghost sm" id="fmSubAll" type="button">Tanda semua</button><button class="btn ghost sm" id="fmSubNone" type="button">Kosongkan</button></div>'+
        '<input type="search" id="fmSubQ" placeholder="Cari opsyen…" autocomplete="off">'+
        '<div class="picklist" id="fmSubList">'+(ops.length?ops.map(function(o){return '<label class="pkitem"><input type="checkbox" data-sub="'+esc(o)+'"'+(fM.subMul[o]?' checked':'')+'><span>'+esc(opNm(o))+'</span></label>';}).join(''):'<p class="nil" style="padding:6px">Tiada opsyen.</p>')+'</div>'+
        '<p class="note2" style="margin:4px 0 0">Tiada tanda = semua opsyen. Tanda satu atau lebih untuk tapis.</p>'):'')+'</div>';
      h+=selKV('Jenis','fmJen',[['semua','Semua'],['opsyen','Opsyen mengajar'],['jawatan','Guru Berjawatan']],fM.jenis);
      h+=selKV('Status','fmSt',[['semua','Semua'],['kurang','Kurang guru'],['cukup','Cukup'],['lebih','Lebih guru']],fM.status);
      h+='<div class="fld"><label>PPD</label><select id="fmPpd"><option value="">Semua PPD (ikut daerah)</option>'+ppdSenarai().map(function(p){return '<option'+(p===fM.ppd?' selected':'')+'>'+esc(p)+'</option>';}).join('')+'</select></div>';
      h+='<div class="fld"><label>CARI SEKOLAH</label><input type="search" id="fmQ" placeholder="Taip nama / kod sekolah" value="'+esc(fM.q)+'"></div>';
    } else if (sub==='heat'){
      h+='<p class="note2">Tanda opsyen yang hendak dipapar dalam heatmap. Tetapan disimpan di peranti ini.</p>'+pickerUI('heat');
    } else {
      h+='<p class="note2"><b>CalGuru</b> — pilih subjek dulu, baru kira. Hanya subjek bertanda dipapar &amp; dikira. Tetapan disimpan di peranti ini.</p>'+pickerUI('cal');
    }
    h+='<button class="reset" id="bReset" type="button">↺ Set semula tapisan</button>';
    $('bflt').innerHTML = h;
    qa('[data-bl]').forEach(function(b){ b.onclick=function(){ lvl=b.dataset.bl; cal.gb={}; cal.perOp={}; cal.op=''; fM.buka={}; render(); }; });
    $('bReset').onclick=function(){ if(sub==='mini'){fM={subMul:{},dn:true,ln:true,jenis:'semua',status:'semua',ppd:'',q:'',sortC:'',sortD:1,buka:{}};} if(sub==='heat'){ pickSave('heatpick',{}); } if(sub==='kira'){ try{localStorage.removeItem(pickKey('calpick'));}catch(e){} } render(); };
    if (sub==='mini'){
      var stg=$('fmSubTgl'); if(stg) stg.onclick=function(){ fM.showOps=!fM.showOps; filterPanel(); };
      qa('[data-sub]',$('bflt')).forEach(function(c){ c.onchange=function(){ if(c.checked)fM.subMul[c.dataset.sub]=1; else delete fM.subMul[c.dataset.sub]; mini(); }; });
      var sq=$('fmSubQ'); if(sq) sq.oninput=function(){ var q=this.value.toUpperCase(); qa('.pkitem',$('bflt')).forEach(function(l){ l.style.display=l.textContent.toUpperCase().indexOf(q)>-1?'':'none'; }); };
      var sAll=$('fmSubAll'); if(sAll) sAll.onclick=function(){ opsyenList().forEach(function(o){fM.subMul[o]=1;}); filterPanel(); mini(); };
      var sNone=$('fmSubNone'); if(sNone) sNone.onclick=function(){ fM.subMul={}; filterPanel(); mini(); };
      $('fmJen').onchange=function(){fM.jenis=this.value;mini();}; $('fmSt').onchange=function(){fM.status=this.value;mini();};
      $('fmPpd').onchange=function(){fM.ppd=this.value;fM.buka={};mini();}; $('fmQ').oninput=function(){fM.q=this.value;mini();};
    } else if (sub==='heat'){ pickerWire('heat'); }
    else if (sub==='kira'){ pickerWire('cal'); }
  }
  function hk(k,t,on){return '<label><input type="checkbox" id="fh_'+k+'" '+(on?'checked':'')+'>'+t+'</label>';}
  function selKV(label,id,opts,val){ return '<div class="fld"><label>'+label+'</label><select id="'+id+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===val?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div>'; }

  /* ================= Mini BSKG — eOperasi (baris JUMLAH; seksyen=baris; Waran+HAD) ================= */
  /* seksyen aktif (tab): 'all' | 'dn' | 't6' | 'ln' */
  function miniSecList(){ return (lvl==='m')
    ? [['all','Keseluruhan'],['dn','Dalam Norma'],['t6','Tingkatan 6'],['ln','Luar Norma']]
    : [['all','Keseluruhan'],['dn','Dalam Norma'],['ln','Luar Norma']]; }
  function secNama(k){ return k==='all'?'Keseluruhan':k==='dn'?'Dalam Norma':k==='t6'?'Tingkatan 6':'Luar Norma'; }
  function pctA(c,a){ var p=a>0?(c/a*100):0; var cls=p<85?'neg':p<98?'warn':'pos'; return '<span class="'+cls+'">'+p.toFixed(2)+'%</span>'; }
  function hadCell(a,c){ var n=Math.round((c-a)*100)/100; var t=(n>0?'+':'')+(n===Math.round(n)?Math.round(n):n.toFixed(2)); var cls=n>0?'pos':n<0?'neg':'zero'; return '<span class="had '+cls+'">'+t+'</span>'; }
  function addS(t,s){ if(!s)return; t.a+=s.a; t.b+=s.b; t.c+=s.c; }
  function newS(){ return {a:0,b:0,c:0}; }
  /* agregat PPD: tiada tapisan opsyen/jenis -> baca baris JUMLAH (100% eOperasi); ada tapisan -> jumlah baris opsyen (subset) */
  function miniAgg(){
    var pp=R['bskg_'+lvl+'_ppd']||[];
    var selU=Object.keys(fM.subMul||{}).map(function(s){return opNm(s).toUpperCase().trim();});
    var jenF=fM.jenis||'semua';
    var useJumlah = (!selU.length && jenF==='semua');
    var byP={}, order=[];
    function slot(p){ if(!byP[p]){ byP[p]={ppd:p, ln:null, t6:null, dn:null, all:null }; order.push(p); } return byP[p]; }
    if(useJumlah){
      /* baca baris JUMLAH seksyen sahaja (LN, TINGKATAN 6, DN). KESELURUHAN diabai — lajur Keperluannya kosong dalam eksport */
      pp.forEach(function(x){
        var jo=String(x.jawatan_opsyen||'').toUpperCase().trim(), sec;
        if(jo==='JUMLAH TINGKATAN 6') sec='t6';
        else if(jo==='JUMLAH') sec=(String(x.seksyen||'').toUpperCase()==='LN')?'ln':'dn';
        else return;
        slot(ppdName(x))[sec]={a:f(x.A_penyata_sijil), b:f(x.B_keperluan), c:f(x.C_jum)};
      });
    } else {
      pp.forEach(function(x){
        if(skipJum(x.jawatan_opsyen)) return;
        var jaw=isBerjawatan(x.jawatan_opsyen);
        if(jenF==='jawatan'&&!jaw) return; if(jenF==='opsyen'&&jaw) return;
        if(selU.length){ var oU=opNm(x.jawatan_opsyen).toUpperCase().trim(); if(selU.indexOf(oU)<0) return; }
        var g=slot(ppdName(x));
        var sx=(String(x.seksyen||'').toUpperCase()==='LN')?'ln':(isT6(x.jawatan_opsyen)?'t6':'dn');
        if(!g[sx]) g[sx]=newS(); addS(g[sx], {a:f(x.A_penyata_sijil), b:f(x.B_keperluan), c:f(x.C_jum)});
      });
    }
    /* Keseluruhan = LN + T6 + DN (kedua-dua mod) — konsisten & padan eOperasi */
    order.forEach(function(p){ var g=byP[p], t=newS(); addS(t,g.ln); addS(t,g.t6); addS(t,g.dn); g.all=t; });
    return {byP:byP, order:order, useJumlah:useJumlah};
  }
  /* butiran sekolah (per PPD, per seksyen) — jumlah baris opsyen fail SEKOLAH; indikatif (peta nama) */
  function miniSchools(){
    var rows=R['bskg_'+lvl+'_sek']||[], byP={};
    var selU=Object.keys(fM.subMul||{}).map(function(s){return opNm(s).toUpperCase().trim();});
    var jenF=fM.jenis||'semua';
    rows.forEach(function(x){
      if(skipJum(x.jawatan_opsyen)) return;
      var jaw=isBerjawatan(x.jawatan_opsyen);
      if(jenF==='jawatan'&&!jaw) return; if(jenF==='opsyen'&&jaw) return;
      if(selU.length){ var oU=opNm(x.jawatan_opsyen).toUpperCase().trim(); if(selU.indexOf(oU)<0) return; }
      var p=sekPpd(x), k=x.id_sekolah||sekName(x);
      var sx=(String(x.seksyen||'').toUpperCase()==='LN')?'ln':(isT6(x.jawatan_opsyen)?'t6':'dn');
      if(!byP[p]) byP[p]={};
      if(!byP[p][k]) byP[p][k]={kod:x.id_sekolah||'', nama:sekName(x), ln:newS(), t6:newS(), dn:newS(), det:[]};
      addS(byP[p][k][sx], {a:f(x.A_penyata_sijil), b:f(x.B_keperluan), c:f(x.C_jum)});
      byP[p][k].det.push({op:x.jawatan_opsyen||'', sx:sx, b:f(x.B_keperluan), c:f(x.C_jum)});
    });
    return byP;
  }
  function schAll(o){ var t=newS(); addS(t,o.ln); addS(t,o.t6); addS(t,o.dn); return t; }
  function schDet(s,sc){ var d=s.det||[]; if(sc!=='all') d=d.filter(function(x){return x.sx===sc;}); return d.filter(function(x){return x.b||x.c;}); }
  function detTab(arr){ if(!arr.length) return '<p class="nil" style="margin:4px 0">Tiada butiran opsyen.</p>';
    var dc=fM.dsortC||'op', dd=fM.dsortD||1;
    arr=arr.slice().sort(function(a,b){
      if(dc!=='op'){ function mv(d){ switch(dc){ case 'b':return d.b; case 'c':return d.c; case 'pct':return d.b>0?d.c/d.b:0; case 'st':return d.c-d.b; } return 0; }
        var x=(mv(a)-mv(b))*dd; if(x) return x; }
      return opNm(a.op).localeCompare(opNm(b.op))*(dc==='op'?dd:1);
    });
    function ar(c){ return dc===c?'<span class="sar">'+(dd>0?'\u25B2':'\u25BC')+'</span>':''; }
    return '<table class="bt sub"><thead><tr><th class="sortable" data-dsort="op">Opsyen'+ar('op')+'</th><th class="num sortable" data-dsort="b">Keperluan'+ar('b')+'</th><th class="num sortable" data-dsort="c">Pengisian'+ar('c')+'</th><th class="num sortable" data-dsort="pct">%'+ar('pct')+'</th><th class="num sortable" data-dsort="st">Status'+ar('st')+'</th></tr></thead><tbody>'+
      arr.map(function(d){ return '<tr><td class="snm">'+esc(opNm(d.op))+'</td><td class="num">'+f2(d.b)+'</td><td class="num">'+fi(d.c)+'</td><td class="num">'+pctCell(d.c,d.b)+'</td><td class="num">'+stBadge(d.c-d.b)+'</td></tr>'; }).join('')+
      '</tbody></table>'; }
  /* sel agregat (Waran/Keperluan/Pengisian/%/Status/HAD). noW=subset opsyen: eOperasi tiada Waran per-opsyen -> '—', % guna isi/keperluan */
  function aggCells(s, noW){ s=s||newS();
    return (noW?'<td class="num mut">—</td>':'<td class="num">'+fi(s.a)+'</td>')+
      '<td class="num">'+f2(s.b)+'</td><td class="num">'+fi(s.c)+'</td>'+
      '<td class="num">'+(noW?pctCell(s.c,s.b):pctA(s.c,s.a))+'</td>'+
      '<td class="num">'+stBadge(s.c-s.b)+'</td>'+
      (noW?'<td class="num mut">—</td>':'<td class="num">'+hadCell(s.a,s.c)+'</td>'); }
  /* sel sekolah (% isi-keperluan; tiada HAD) */
  function schCells(s){ s=s||newS(); return '<td class="num">'+fi(s.a)+'</td><td class="num">'+f2(s.b)+'</td><td class="num">'+fi(s.c)+'</td><td class="num">'+pctCell(s.c,s.b)+'</td><td class="num">'+stBadge(s.c-s.b)+'</td><td class="num mut">—</td>'; }
  function miniHead(){ function ar(c){ return fM.sortC===c?'<span class="sar">'+(fM.sortD>0?'\u25B2':'\u25BC')+'</span>':''; }
    var SUB='<span style="display:block;font-weight:400;font-size:9px;opacity:.7">';
    return '<colgroup><col style="width:34%"><col style="width:11%"><col style="width:13%"><col style="width:12%"><col style="width:10%"><col style="width:11%"><col style="width:9%"></colgroup>'+
    '<thead><tr><th class="sortable" data-sortc="nm">Unit / Seksyen'+ar('nm')+'</th><th class="num sortable" data-sortc="a">Waran'+ar('a')+'</th><th class="num sortable" data-sortc="b">Keperluan'+ar('b')+'</th><th class="num sortable" data-sortc="c">Pengisian'+ar('c')+'</th><th class="num sortable" data-sortc="pct">% '+SUB+'(Isi / Waran)</span>'+ar('pct')+'</th><th class="num sortable" data-sortc="st">Status '+SUB+'(Perlu - Isi)</span>'+ar('st')+'</th><th class="num sortable" data-sortc="had">HAD '+SUB+'(Waran - Isi)</span>'+ar('had')+'</th></tr></thead>'; }
  function tabBar(){ return '<div class="bsec">'+miniSecList().map(function(s){return '<button class="bscb'+(s[0]===fM.sec?' on':'')+'" data-sec="'+s[0]+'" type="button">'+s[1]+'</button>';}).join('')+'</div>'; }
  function miniRowsSchool(ppd, sek, sc){ /* baris sekolah untuk satu PPD+seksyen */
    var list=Object.keys(sek||{}).map(function(k){return sek[k];});
    list=list.filter(function(s){ var v=(sc==='all')?schAll(s):s[sc]; return v && (v.a||v.b||v.c); });
    list.sort(function(a,b){
      if(fM.sortC && fM.sortC!=='nm'){
        var va=(sc==='all')?schAll(a):(a[sc]||newS()), vb=(sc==='all')?schAll(b):(b[sc]||newS());
        function mv(v){ switch(fM.sortC){ case 'a':return v.a; case 'b':return v.b; case 'c':return v.c; case 'pct':return v.a>0?v.c/v.a:0; case 'st':return v.c-v.b; case 'had':return v.a-v.c; } return 0; }
        var d=(mv(va)-mv(vb))*fM.sortD; if(d) return d;
      }
      return (a.nama||'').localeCompare(b.nama||'')*(fM.sortC==='nm'?fM.sortD:1);
    });
    return list.map(function(s){ var v=(sc==='all')?schAll(s):s[sc];
      var id=ppd+'|'+(s.kod||s.nama)+'|'+sc, ob=!!fM.bukaSekD[id];
      var row='<tr class="sekr'+(ob?' open':'')+'" data-skd="'+esc(id)+'"><td class="snm sek"><span class="caret"></span>'+esc(s.nama)+'</td>'+schCells(v)+'</tr>';
      if(ob){ row+='<tr class="skdet"><td colspan="7"><div class="skdwrap"><div class="skdhd">'+esc(s.nama)+' \u2014 subjek</div>'+detTab(schDet(s,sc))+'</div></td></tr>'; }
      return row; }).join('');
  }
  function mini(){
    if(!fM.sec) fM.sec='all'; if(!fM.bukaSek) fM.bukaSek={}; if(!fM.bukaSekD) fM.bukaSekD={};
    var A=miniAgg(), sc=fM.sec, SEK=miniSchools(), noW=!A.useJumlah;
    /* carian sekolah (rata) bila taip di kotak CARI SEKOLAH */
    if(fM.q){
      var q=fM.q.toUpperCase(), hits=[];
      Object.keys(SEK).forEach(function(p){ var sm=SEK[p]; Object.keys(sm).forEach(function(k){ var s=sm[k];
        if((s.nama+' '+s.kod).toUpperCase().indexOf(q)>-1){ var v=(sc==='all')?schAll(s):s[sc]; if(v&&(v.a||v.b||v.c)) hits.push({p:p,s:s,v:v}); } }); });
      hits.sort(function(a,b){ return (a.s.nama||'').localeCompare(b.s.nama||''); });
      var hh='<p class="hint">Carian sekolah: <b>'+esc(fM.q)+'</b> — '+hits.length+' padanan · seksyen <b>'+secNama(sc)+'</b>.</p>'+tabBar()+
        '<div style="overflow-x:auto"><table class="bt mini mini2" style="table-layout:fixed;width:100%;min-width:720px">'+miniHead()+'<tbody>'+
        (hits.length?hits.map(function(h){ return '<tr class="sekr"><td class="snm sek"><span class="ind2"></span>'+esc(h.s.nama)+' <span class="kodx">'+esc(h.s.kod)+' · '+esc(h.p)+'</span></td>'+schCells(h.v)+'</tr>'; }).join(''):'<tr><td class="snm">—</td><td class="num" colspan="6"><span class="nil">Tiada sekolah sepadan.</span></td></tr>')+
        '</tbody></table></div>';
      $('bView').innerHTML=hh; wireMini(); return;
    }
    var order=A.order.slice();
    if(fM.ppd) order=order.filter(function(p){ return p===fM.ppd; });
    if(fM.status!=='semua') order=order.filter(function(p){ var g=A.byP[p].all||newS(); var t=g.c-g.b; return fM.status==='kurang'?t<0:fM.status==='lebih'?t>0:t===0; });
    var adaBuka=Object.keys(fM.buka||{}).some(function(p){ return fM.buka[p]; });
    if(fM.sortC && !adaBuka){ order.sort(function(p1,p2){ if(fM.sortC==='nm') return p1.localeCompare(p2)*fM.sortD;
        var g1=A.byP[p1][sc]||newS(), g2=A.byP[p2][sc]||newS();
        function mv(g){ switch(fM.sortC){ case 'a':return g.a; case 'b':return g.b; case 'c':return g.c; case 'pct':return g.a>0?g.c/g.a:0; case 'st':return g.c-g.b; case 'had':return g.a-g.c; } return 0; }
        return (mv(g1)-mv(g2))*fM.sortD; });
    } else order.sort();
    /* Negeri (jumlah semua PPD, per seksyen) */
    var NEG={ln:newS(),t6:newS(),dn:newS(),all:newS()};
    A.order.forEach(function(p){ var g=A.byP[p]; ['ln','t6','dn','all'].forEach(function(kk){ addS(NEG[kk], g[kk]); }); });
    var modNota = A.useJumlah ? '' : '<span class="tagn ln" style="margin-left:6px">subset tapisan — bukan jumlah eOperasi</span>';
    var h='<p class="hint">Klik <b>daerah</b> untuk buka seksyen; klik <b>seksyen</b> untuk lihat sekolah. Angka ikut <b>eOperasi</b>. '+order.length+' daerah.'+modNota+'</p>'+
      tabBar()+
      '<div style="overflow-x:auto"><table class="bt mini mini2" style="table-layout:fixed;width:100%;min-width:720px">'+miniHead()+'<tbody>';
    order.forEach(function(p){
      var g=A.byP[p], shown=g[sc]||newS(), obP=!!fM.buka[p];
      h+='<tr class="dgrp'+(obP?' open':'')+'" data-dp="'+esc(p)+'"><td class="snm"><span class="caret"></span>'+esc(p)+'</td>'+aggCells(shown,noW)+'</tr>';
      if(!obP) return;
      if(sc==='all'){
        /* kembang: baris seksyen (LN/T6/DN/Keseluruhan) */
        var secs=(lvl==='m')?['ln','t6','dn','all']:['ln','dn','all'];
        secs.forEach(function(k){
          var sr=g[k]||newS(), leaf=(k==='all'), obS=!!fM.bukaSek[p+'|'+k];
          h+='<tr class="secr'+(obS?' open':'')+'"'+(leaf?'':' data-sp="'+esc(p)+'" data-sc2="'+k+'"')+'><td class="snm sec">'+(leaf?'':'<span class="caret"></span>')+secNama(k)+'</td>'+aggCells(sr,noW)+'</tr>';
          if(!leaf && obS){ var sk=miniRowsSchool(p,(SEK[p]||{}),k); h+= sk || '<tr class="sekr"><td class="snm sek"><span class="ind2"></span><span class="nil">Tiada butiran sekolah.</span></td><td colspan="6"></td></tr>'; }
        });
      } else {
        /* kembang terus ke sekolah untuk seksyen tab */
        var sk2=miniRowsSchool(p,(SEK[p]||{}),sc); h+= sk2 || '<tr class="sekr"><td class="snm sek"><span class="ind2"></span><span class="nil">Tiada butiran sekolah.</span></td><td colspan="6"></td></tr>';
      }
    });
    h+='<tr class="jum"><td class="snm">NEGERI PAHANG</td>'+aggCells(NEG[sc],noW)+'</tr>';
    h+='</tbody></table></div><p class="note2" style="margin-top:8px">Nota: angka diambil terus dari CSV eOperasi. Jumlah peringkat <b>Negeri</b> mungkin berbeza sedikit daripada paparan eOperasi — untuk kepastian, sila rujuk eOperasi.</p>';
    $('bView').innerHTML=h;
    wireMini();
  }
  function wireMini(){
    qa('[data-sec]',$('bView')).forEach(function(b){ b.onclick=function(){ fM.sec=b.dataset.sec; mini(); }; });
    qa('[data-dp]',$('bView')).forEach(function(r){ r.onclick=function(){ var p=r.dataset.dp; fM.buka[p]=!fM.buka[p]; mini(); }; });
    qa('[data-sp]',$('bView')).forEach(function(r){ r.onclick=function(){ var key=r.dataset.sp+'|'+r.dataset.sc2; fM.bukaSek[key]=!fM.bukaSek[key]; mini(); }; });
    qa('[data-skd]',$('bView')).forEach(function(r){ r.onclick=function(){ var id=r.dataset.skd; fM.bukaSekD[id]=!fM.bukaSekD[id]; mini(); }; });
    qa('[data-sortc]',$('bView')).forEach(function(th){ th.onclick=function(){ var c=th.dataset.sortc; if(fM.sortC===c){ fM.sortD=-fM.sortD; } else { fM.sortC=c; fM.sortD=1; } mini(); }; });
    qa('[data-dsort]',$('bView')).forEach(function(th){ th.onclick=function(e){ e.stopPropagation(); var c=th.dataset.dsort; if(fM.dsortC===c){ fM.dsortD=-(fM.dsortD||1); } else { fM.dsortC=c; fM.dsortD=1; } mini(); }; });
  }

  /* ================= Heatmap ================= */
  function hcol(v){ if(v<=-12)return['#C0352F','#fff']; if(v<=-6)return['#E8A9A4','#5A1512']; if(v<0)return['#FBE3E0','#8A2A24']; if(v===0)return['#F1F3F5','#5B6478']; if(v<6)return['#DCF5E4','#1B6E32']; if(v<12)return['#8FDFA6','#0C3D1C']; return['#2F9E44','#fff']; }
  var KUMP=[['teras','Teras'],['elektif','Elektif'],['lain','Lain-lain'],['t6','Tingkatan 6']];
  function heat(){
    var pick=heatPick(), pset={}, npick=0; Object.keys(pick).forEach(function(o){ if(pick[o]){pset[o]=1;npick++;} });
    if(!npick){ $('bView').innerHTML='<p class="hint">Keperluan vs Pengisian (C−B) ikut opsyen × PPD.</p><div class="empty">Sila <b>pilih opsyen</b> di panel tapisan (kiri) untuk papar heatmap.</div>'; return; }
    var pp=R['bskg_'+lvl+'_ppd']||[], ppds=[], cell={}, byK={};
    KUMP.forEach(function(k){ byK[k[0]]=[]; });
    var seen={};
    pp.forEach(function(x){ var o=x.jawatan_opsyen||''; if(!o||skipJum(o)||!pset[o])return;
      var k=kumpOp(o)||'lain'; if(!byK[k])byK[k]=[];
      var p=ppdName(x); if(!p)return;
      if(!seen[o]){seen[o]=1;byK[k].push(o);} if(ppds.indexOf(p)<0)ppds.push(p);
      cell[o+'|'+p]=(cell[o+'|'+p]||0)+cb(x);
    });
    ppds.sort();
    var adaMana=KUMP.some(function(k){return (byK[k[0]]||[]).length;});
    if(!adaMana){ $('bView').innerHTML='<p class="hint">Keperluan vs Pengisian (C−B) ikut opsyen × PPD.</p><div class="empty">Opsyen dipilih tiada dalam data '+(lvl==='r'?'rendah':'menengah')+' ini.</div>'; return; }
    var colTot=ppds.map(function(){return 0;});
    var body='';
    KUMP.forEach(function(kk){ var k=kk[0], arr=byK[k]; if(!arr.length) return;
      body+='<tr class="cathd"><td class="hs" colspan="'+(ppds.length+2)+'">'+kk[1]+'</td></tr>';
      arr.forEach(function(o){ var rt=0; var tds=ppds.map(function(p,j){ var v=cell[o+'|'+p]; if(v==null){return '<td></td>';} rt+=v; colTot[j]+=v; var c=hcol(v); return '<td style="background:'+c[0]+';color:'+c[1]+'" title="'+esc(opNm(o))+' · '+esc(p)+' = '+hv(v)+'">'+hv(v)+'</td>'; }).join('');
        body+='<tr><td class="hs">'+esc(opNm(o))+'</td>'+tds+'<td class="tot '+(rt<0?'neg':rt>0?'pos':'zero')+'">'+hv(rt)+'</td></tr>'; });
    });
    var grand=colTot.reduce(function(a,b){return a+b;},0);
    var foot='<tr><td class="hs tot">JUMLAH</td>'+colTot.map(function(t){return '<td class="tot '+(t<0?'neg':t>0?'pos':'zero')+'">'+hv(t)+'</td>';}).join('')+'<td class="tot '+(grand<0?'neg':grand>0?'pos':'zero')+'">'+hv(grand)+'</td></tr>';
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
  function gabNegeri(){ var ops=gabPick(); var pp=R['bskg_'+lvl+'_ppd']||[];
    return ops.map(function(o){ var b=0,c=0; pp.forEach(function(x){ if((x.jawatan_opsyen||'')===o && !skipJum(x.jawatan_opsyen)){ b+=f(x.B_keperluan); c+=f(x.C_jum); } }); return {op:o,b:b,c:c}; }); }

  function kira(){
    if(!gabList().length){ $('bView').innerHTML='<div class="empty">Tiada opsyen GAB (Teras/Elektif) dalam data '+(lvl==='r'?'rendah':'menengah')+'.</div>'; return; }
    var ops=gabPick();
    if(!ops.length){ $('bView').innerHTML='<div class="empty">Sila <b>pilih subjek</b> di panel tapisan (kiri) dahulu — tanda subjek yang hendak dikira, atau tekan <b>Tanda semua</b>.</div>'; return; }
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
      return '<tr><td class="snm" style="padding-left:22px">'+esc(opNm(r.op))+'</td><td>'+f2(r.b)+'</td><td>'+fi(r.c)+'</td><td class="'+(kur<0?'neg':'pos')+'">'+fkur(kur)+'</td><td>'+pctCell(r.c,r.b)+'</td>'+
        '<td class="pos">'+(cd>0?'+'+cd:'—')+'</td>'+
        '<td><input class="kinp" type="number" min="0" value="'+gb+'" data-o="'+esc(r.op)+'"></td>'+
        '<td class="isix" data-isi="'+esc(r.op)+'">'+fi(isi)+'</td><td class="pctx" data-pc="'+esc(r.op)+'">'+pctCell(isi,r.b)+'</td>'+
        '<td><button class="btn ghost sm" type="button" data-go="'+esc(r.op)+'">Agih →</button></td></tr>'; }
    var body='';
    CATS.forEach(function(ck){ var k=ck[0], arr=grp[k]; if(!arr.length) return;
      var gB=0,gC=0,gG=0; arr.forEach(function(r){ gB+=r.b; gC+=r.c; gG+=(+cal.perOp[r.op]||0); });
      var ob=!!cal.bukaK[k], kur=gC-gB;
      body+='<tr class="catr'+(ob?' open':'')+'" data-ck="'+k+'"><td class="snm"><span class="caret"></span>'+ck[1]+' <span class="kodx">'+arr.length+' opsyen</span></td><td>'+f2(gB)+'</td><td>'+fi(gC)+'</td><td class="'+(kur<0?'neg':'pos')+'">'+fkur(kur)+'</td><td>'+pctCell(gC,gB)+'</td><td class="pos">—</td><td>'+fi(gG)+'</td><td>'+fi(gC+gG)+'</td><td>'+pctCell(gC+gG,gB)+'</td><td></td></tr>';
      if(ob) arr.forEach(function(r){ body+=opRow(r); });
    });
    var h='<p class="hint"><b>Peringkat 1 — Negeri.</b> Masuk <b>jumlah guru baharu</b> negeri; sistem agih ikut <b>% pengisian</b> (opsyen % terendah dahulu). Klik <b>Teras/Elektif</b> untuk buka opsyen &amp; ubah; klik <b>Agih →</b> untuk peringkat 2.</p>'+
      '<div class="kbar2"><div class="sasar"><label>JUMLAH GURU BAHARU (NEGERI)</label><input type="number" id="cX" min="0" value="'+X+'"></div>'+
      '<div class="match" id="cBaki"></div><button class="btn pri sm" id="cLap" type="button">📄 Laporan</button></div>'+
      '<table class="bt cal" style="table-layout:fixed;width:100%">'+CALCOL1+'<thead><tr><th>OPSYEN (GAB)</th><th>Keperluan</th><th>Pengisian</th><th>Kurang</th><th>% Awal</th><th>Cadang</th><th>Guru Baharu</th><th>Isi Akhir</th><th>% Akhir</th><th></th></tr></thead><tbody>'+body+
      '</tbody><tfoot><tr class="negeri"><td class="snm">NEGERI</td><td>'+f2(tB)+'</td><td>'+fi(tC)+'</td><td class="'+((tC-tB)<0?'neg':'pos')+'">'+fkur(tC-tB)+'</td><td>'+pctCell(tC,tB)+'</td><td class="pos">—</td><td id="cTotGB">'+fi(tGB)+'</td><td id="cTotIsi">'+fi(tC+tGB)+'</td><td id="cTotPct">'+pctCell(tC+tGB,tB)+'</td><td></td></tr></tfoot></table>';
    $('bView').innerHTML=h;
    $('cX').oninput=function(){ cal.total=+this.value||0; cal.perOp={}; cal.gb={}; clearTimeout(cxT); cxT=setTimeout(function(){ kira1(); var e=$('cX'); if(e){ e.focus(); try{ e.setSelectionRange(e.value.length,e.value.length); }catch(_){} } },450); };
    qa('[data-ck]',$('bView')).forEach(function(tr){ tr.onclick=function(e){ if(e.target.closest('input,button')) return; var k=tr.dataset.ck; cal.bukaK[k]=!cal.bukaK[k]; kira1(); }; });
    qa('[data-o]',$('bView')).forEach(function(inp){ inp.oninput=function(){ var o=inp.dataset.o; cal.perOp[o]=Math.max(0,+inp.value||0); Object.keys(cal.gb).forEach(function(k){ if(k.indexOf(o+'|')===0) delete cal.gb[k]; }); segar1(); }; });
    qa('[data-go]',$('bView')).forEach(function(btn){ btn.onclick=function(e){ e.stopPropagation(); cal.op=btn.dataset.go; kira(); }; });
    var lp=$('cLap'); if(lp) lp.onclick=calLap;
    segar1();
    function segar1(){ var s=0, idx={}; all.forEach(function(r){ s+=(+cal.perOp[r.op]||0); idx[r.op]=r; });
      qa('[data-o]',$('bView')).forEach(function(inp){ var o=inp.dataset.o, r=idx[o]; if(!r) return; var isi=r.c+(+cal.perOp[o]||0);
        var ce=$('bView').querySelector('[data-isi="'+cssq(o)+'"]'); if(ce)ce.textContent=fi(isi);
        var pe=$('bView').querySelector('[data-pc="'+cssq(o)+'"]'); if(pe)pe.innerHTML=pctCell(isi,r.b); });
      var d=(+cal.total||0)-s; var m=$('cBaki'); if(d===0){m.className='match ok';m.textContent='✓ Habis diagih ke opsyen';} else if(d>0){m.className='match no';m.textContent='Baki untuk diagih: '+d;} else {m.className='match no';m.textContent='Terlebih agih '+(-d);}
      if($('cTotGB'))$('cTotGB').textContent=fi(s); if($('cTotIsi'))$('cTotIsi').textContent=fi(tC+s); if($('cTotPct'))$('cTotPct').innerHTML=pctCell(tC+s,tB);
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
        return '<tr><td class="snm">'+esc(r.ppd)+'</td><td>'+f2(r.b)+'</td><td>'+fi(r.c)+'</td><td class="'+(kur<0?'neg':'pos')+'">'+fkur(kur)+'</td><td>'+pctCell(r.c,r.b)+'</td>'+
          '<td class="pos">'+(r.cad>0?'+'+r.cad:'—')+'</td>'+
          '<td><input class="kinp" type="number" min="0" value="'+gb+'" data-p="'+esc(r.ppd)+'"></td>'+
          '<td class="isix" data-isi="'+esc(r.ppd)+'">'+fi(isi)+'</td><td class="pctx" data-pc="'+esc(r.ppd)+'">'+pctCell(isi,r.b)+'</td></tr>'; }).join('')+
      '</tbody><tfoot><tr class="negeri"><td class="snm">JUMLAH OPSYEN</td><td>'+f2(tB)+'</td><td>'+fi(tC)+'</td><td class="'+((tC-tB)<0?'neg':'pos')+'">'+fkur(tC-tB)+'</td><td>'+pctCell(tC,tB)+'</td><td class="pos">—</td><td id="cTotGB">'+fi(tGB)+'</td><td id="cTotIsi">'+fi(tC+tGB)+'</td><td id="cTotPct">'+pctCell(tC+tGB,tB)+'</td></tr></tfoot></table>';
    $('bView').innerHTML=h;
    $('cBack').onclick=function(){ cal.op=''; kira(); };
    $('cX').oninput=function(){ cal.perOp[op]=Math.max(0,+this.value||0); Object.keys(cal.gb).forEach(function(k){ if(k.indexOf(op+'|')===0) delete cal.gb[k]; }); clearTimeout(cxT); cxT=setTimeout(function(){ kira2(); var e=$('cX'); if(e){ e.focus(); try{ e.setSelectionRange(e.value.length,e.value.length); }catch(_){} } },450); };
    qa('[data-p]',$('bView')).forEach(function(inp){ inp.oninput=function(){ cal.gb[op+'|'+inp.dataset.p]=Math.max(0,+inp.value||0); segar2(rows); }; });
    segar2(rows);
    function segar2(rows){ var s=0; rows.forEach(function(r){ var gb=+cal.gb[op+'|'+r.ppd]||0; s+=gb; var isi=r.c+gb;
        var ce=$('bView').querySelector('[data-isi="'+cssq(r.ppd)+'"]'); if(ce)ce.textContent=fi(isi);
        var pe=$('bView').querySelector('[data-pc="'+cssq(r.ppd)+'"]'); if(pe)pe.innerHTML=pctCell(isi,r.b); });
      var d=(+cal.perOp[op]||0)-s; var m=$('cBaki'); if(d===0){m.className='match ok';m.textContent='✓ Habis diagih ke PPD';} else if(d>0){m.className='match no';m.textContent='Baki untuk diagih: '+d;} else {m.className='match no';m.textContent='Terlebih agih '+(-d);}
      if($('cTotGB'))$('cTotGB').textContent=fi(s); if($('cTotIsi'))$('cTotIsi').textContent=fi(tC+s); if($('cTotPct'))$('cTotPct').innerHTML=pctCell(tC+s,tB);
    }
  }
  /* ---- Laporan CalGuru (cetak/PDF, ikut peringkat semasa) ---- */
  function calLap(){
    var rows=gabNegeri().sort(function(a,b){ var pa=a.b>0?pct(a.c,a.b):Infinity, pb=b.b>0?pct(b.c,b.b):Infinity; return pa-pb; });
    var tB=0,tC=0,tGB=0; rows.forEach(function(r){ tB+=r.b; tC+=r.c; tGB+=(+cal.perOp[r.op]||0); });
    var lvlN = lvl==='r'?'RENDAH':'MENENGAH';
    var tr=rows.map(function(r){ var gb=+cal.perOp[r.op]||0, isi=r.c+gb, kur=r.c-r.b;
      return '<tr><td style="text-align:left">'+esc(opNm(r.op))+'</td><td>'+f2(r.b)+'</td><td>'+fi(r.c)+'</td><td>'+fkur(kur)+'</td><td>'+pct(r.c,r.b).toFixed(2)+'%</td><td>'+(gb>0?'+'+gb:'0')+'</td><td>'+fi(isi)+'</td><td>'+pct(isi,r.b).toFixed(2)+'%</td></tr>'; }).join('');
    var foot='<tr style="font-weight:700;background:#eef2ff"><td style="text-align:left">NEGERI</td><td>'+f2(tB)+'</td><td>'+fi(tC)+'</td><td>'+fkur(tC-tB)+'</td><td>'+pct(tC,tB).toFixed(2)+'%</td><td>'+fi(tGB)+'</td><td>'+fi(tC+tGB)+'</td><td>'+pct(tC+tGB,tB).toFixed(2)+'%</td></tr>';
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
  return { muat:muat, render:render, setBSKG:setBSKG, cbPPD:cbPPD, bcPPD:bcPPD };
})();