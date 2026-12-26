/* Tukar tema cerah/gelap — disimpan per-peranti (localStorage). Lalai: gelap. */
(function(){
  var KEY='pgp-tema';
  function kini(){ return document.documentElement.getAttribute('data-theme')==='light'?'light':'dark'; }
  function papar(t){
    var btn=document.getElementById('hdTema'); if(!btn) return;
    btn.title = t==='dark' ? 'Tukar ke tema cerah' : 'Tukar ke tema gelap';
  }
  function set(t){
    document.documentElement.setAttribute('data-theme', t);
    try{ localStorage.setItem(KEY, t); }catch(e){}
    papar(t);
  }
  document.addEventListener('DOMContentLoaded', function(){
    papar(kini());
    var btn=document.getElementById('hdTema');
    if(btn) btn.addEventListener('click', function(){ set(kini()==='dark' ? 'light' : 'dark'); });
  });
})();