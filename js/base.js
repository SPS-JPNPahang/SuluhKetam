/* ===== base.js — prelude & global kongsi =====
   PENGURUSAN GURU PAHANG (PGP) · dipecah daripada app.js · skop global, muat ikut turutan di index.html */

/* ===== PRELUDE (webapp) ===== */
var TOKEN = null, USER = null, META = {};
function u8(s){ return new TextEncoder().encode(s); }
function strim(u, cs){ return new Response(new Blob([u]).stream().pipeThrough(cs)).arrayBuffer().then(function(b){ return new Uint8Array(b); }); }
var fmt = function(n){ return Number(n).toLocaleString('en-US'); };
function padamSemua(){ return Promise.resolve(); }
function mulaMuat(){ var o=document.getElementById('loadOv'); if(o) o.classList.add('on'); }
function habisMuat(){ var o=document.getElementById('loadOv'); if(o) o.classList.remove('on'); }


