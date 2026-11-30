const preference='avalon.bridge.sidebar.v1';

export function setupSidebar(document,window){
  const shell=document.querySelector('.app-shell'),toggle=document.getElementById('sidebar-toggle');
  const nav=document.getElementById('side-nav'),mobile=window.matchMedia('(max-width:800px)');
  let collapsed=false,mobileOpen=false;
  try{collapsed=window.localStorage.getItem(preference)==='collapsed';}catch{/* Use the default width. */}
  function sync(){
    const expanded=mobile.matches?mobileOpen:!collapsed;
    shell.classList.toggle('sidebar-collapsed',!mobile.matches&&collapsed);
    shell.classList.toggle('mobile-nav-open',mobile.matches&&mobileOpen);
    nav.hidden=mobile.matches&&!mobileOpen;
    const label=mobile.matches?(expanded?'Close navigation':'Open navigation'):(expanded?'Collapse navigation':'Expand navigation');
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.setAttribute('aria-label',label);
    toggle.title=label;
    toggle.textContent=mobile.matches?(expanded?'Close menu':'Menu'):expanded?'‹  Collapse':'›';
  }
  function closeMobile(){
    if(mobileOpen){mobileOpen=false;sync();}
  }
  toggle.addEventListener('click',()=>{
    if(mobile.matches)mobileOpen=!mobileOpen;
    else{
      collapsed=!collapsed;
      try{window.localStorage.setItem(preference,collapsed?'collapsed':'expanded');}catch{/* Keep the session choice. */}
    }
    sync();
  });
  toggle.closest('.sidebar').addEventListener('keydown',event=>{
    if(event.key==='Escape'&&mobileOpen){
      event.preventDefault();event.stopPropagation();closeMobile();toggle.focus();
    }
  });
  mobile.addEventListener('change',()=>{
    const wasInNav=nav.contains(document.activeElement);
    mobileOpen=false;sync();
    if(wasInNav&&nav.hidden)toggle.focus();
  });
  sync();
  return {closeMobile};
}
