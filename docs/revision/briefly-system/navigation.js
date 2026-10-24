// Keep the kit's four 89 × 44 slots, 1px gaps and curved background.
// A localized label and its icon belong to the same actual button.
function mountNavigation(canvas, view, navigate) {
  const source = [...canvas.querySelectorAll('[data-name="_Button/Vertical Stack"]')];
  if (source.length !== 4) throw new Error(`Expected four kit navigation slots, got ${source.length}`);
  const bounds = source.map(e => e.getBoundingClientRect());
  const origin = canvas.getBoundingClientRect();
  source.forEach(e => { e.hidden = true; e.setAttribute('aria-hidden', 'true'); });
  canvas.append(createNavigation(view,navigate,bounds[0].left-origin.left,bounds[0].top-origin.top));
}
function createNavigation(view,navigate,left=8,top=0){
  const items = [
    {label:'오늘', route:'home', icon:'essentional-ui/home-smile--1440-46054.svg'},
    {label:'이슈', route:'feed', icon:'notes/notes--1440-56627.svg'},
    {label:'듣기', route:'edition', icon:'electronic-devices/headphones-round--1440-37874.svg'},
    {label:'설정', route:'settings', icon:'settings-fine-tuning/settings--1440-50457.svg'}
  ];
  const selected = ({search:'home', mini:'edition'})[view] || view;
  const nav = document.createElement('nav');
  nav.className = 'primary-navigation';
  nav.setAttribute('aria-label', '주요 메뉴');
  nav.style.left = left+'px';
  nav.style.top = top+'px';
  for (const item of items) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'navigation-item';
    button.dataset.route = item.route;
    button.setAttribute('aria-label', item.label);
    if (selected === item.route) button.setAttribute('aria-current', 'page');
    const icon = document.createElement('img');
    icon.src = '/kit/icons/linear/'+item.icon;
    icon.width = icon.height = 24;
    icon.alt = '';
    const label = document.createElement('span');
    label.textContent = item.label;
    button.append(icon, label);
    button.onclick = () => navigate(item.route);
    nav.append(button);
  }
  return nav;
}
