// Apply a saved choice before the stylesheet paints. The default is always dark.
(() => {
  const key='site-theme';
  const root=document.documentElement;
  let button;
  function read() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function apply(value) {
    const light=value==='light';
    root.dataset.theme=light?'light':'dark';
    document.querySelector('meta[name="theme-color"]').content=light?'#faf9f5':'#10151c';
    button?.setAttribute('aria-label',light?'Switch to dark mode':'Switch to light mode');
  }
  apply(read());
  document.addEventListener('DOMContentLoaded',()=>{
    button=document.getElementById('theme');
    apply(root.dataset.theme);
    button?.addEventListener('click',()=>{
      apply(root.dataset.theme==='light'?'dark':'light');
      try { localStorage.setItem(key,root.dataset.theme); } catch { /* In-page toggling still works. */ }
    });
  });
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===null) apply(read());
  });
  window.addEventListener('pageshow',e=>{if(e.persisted) apply(read())});
})();
