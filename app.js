(() => {
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function cover() {
const studies = [
  {
    title: 'Линия руки',
    text: 'Посмотрите на изгиб кисти у тренера и у танцовщицы. Куда ведут взгляд кончики пальцев?',
    training: ['019.webp', 'Тренер показывает группе движение кистью'],
    event: ['022.webp', 'Танцовщица вытягивает руку вверх рядом с партнёром'],
    path: 'M4 84C30 71 121 8 99 5C73 2 32 85 63 89S177 17 141 21C105 25 82 75 166 53'
  },
  {
    title: 'В паре',
    text: 'Посмотрите, как тренер помогает ученику поставить руки. А теперь сравните положение рук у пары на турнире.',
    training: ['011.webp', 'Тренер помогает ученику поставить руки'],
    event: ['012.webp', 'Двое танцоров в глубоком выпаде на паркете'],
    path: 'M6 39C51 -8 146 99 148 47C150 -3 42 21 33 60C26 96 87 95 161 17'
  },
  {
    title: 'Общий ритм',
    text: 'В группе танцоры учатся шагать в один счёт. В паре шаги разные, а ритм остаётся общим.',
    training: ['026.webp', 'Ученики выполняют шаг на групповой тренировке'],
    event: ['021.webp', 'Танцоры в чёрном идут в паре на соревнованиях'],
    path: 'M4 44C50 -28 55 87 33 78S72 -25 102 26C126 66 66 107 88 64S143 15 165 51'
  }
];
const spread = document.querySelector('.spread');
const photos = [...spread.querySelectorAll('.photo')];
const tokens = getComputedStyle(document.documentElement);
const time = key => parseFloat(tokens.getPropertyValue(key));
let page = 0;


function finishTurn() {
  spread.querySelectorAll('.outgoing').forEach(image => image.remove());
  spread.getAnimations?.({subtree:true}).forEach(animation => animation.cancel());
}

function turn(direction, instant = false) {
  finishTurn();
  page = (page + direction + studies.length) % studies.length;
  const study = studies[page];
  const copy = spread.querySelector('.copy');
  const path = spread.querySelector('.gesture path');
  const animate = !instant && !motion.matches && Boolean(copy.animate);
  const duration = time('--turn');
  const easing = tokens.getPropertyValue('--ease').trim();
  [study.training, study.event].forEach(([file, alt], i) => {
    const current = photos[i].querySelector('img');
    if (animate) {
      const previous = current.cloneNode();
      previous.className = 'outgoing';
      previous.alt = '';
      photos[i].append(previous);
      const left = (direction > 0) !== Boolean(i);
      const delay = i ? time('--follow') : 0;
      const frame = left ? '100% 0,100% 0,100% 100%,100% 100%' : '0 0,0 0,0 100%,0 100%';
      const middle = left ? '38% 0,100% 0,100% 100%,57% 100%' : '0 0,62% 0,43% 100%,0 100%';
      const animation = previous.animate([
        {clipPath:'polygon(0 0,100% 0,100% 100%,0 100%)'},
        {clipPath:'polygon(' + middle + ')'},
        {clipPath:'polygon(' + frame + ')'}
      ], {duration:duration-delay, delay, easing, fill:'both'});
      animation.onfinish = () => previous.remove();
    }
    current.src = 'assets/' + file;
    current.alt = alt;
  });
  spread.querySelector('.folio b').textContent = String(page + 1).padStart(2,'0');
  copy.querySelector('h2').textContent = study.title;
  copy.querySelector('p').textContent = study.text;
  path.setAttribute('d',study.path);
  if (!animate) return;
  path.animate([{strokeDashoffset:direction,strokeDasharray:1},{strokeDashoffset:0,strokeDasharray:1}], {duration,easing});
  copy.animate([{opacity:.25,transform:'translateX(' + direction*6 + 'px)'},{opacity:1,transform:'none'}], {duration:195,easing});
}

spread.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', event => turn(Number(button.dataset.step), event.detail === 0));
});
spread.addEventListener('keydown', event => {
  if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  turn(event.key === 'ArrowRight' ? 1 : -1,true);
});
motion.addEventListener('change',finishTurn);
swipe(spread,turn);
}
function swipe(target,onTurn) {
  let start, moved;
  target.addEventListener('pointerdown', event => {
    start = event.isPrimary && event.pointerType !== 'mouse' ? event : null;
    moved = false;
  });
  target.addEventListener('pointercancel', () => start = null);
  target.addEventListener('pointerup', event => {
    if (start?.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx)<38 || Math.abs(dx)<1.4*Math.abs(dy)) return;
    moved = true;
    onTurn(dx<0 ? 1 : -1);
  });
  target.addEventListener('click', event => {
    if (moved && event.detail) event.stopPropagation();
    moved = false;
  }, true);
}

function showDialog(node) {
  const close = node.querySelector('.close');
  node.showModal();
  close.focus({preventScroll:true});
  node.scrollTop = 0;
}
document.querySelectorAll('dialog').forEach(node => {
  node.querySelector('.close').onclick = () => node.close();
  node.addEventListener('click', event => {
    if (event.target !== node) return;
    const rect=node.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) node.close();
  });
});
const menu = document.querySelector('[data-menu]');
const contents = document.querySelector('#contents');
menu.onclick = () => {
  menu.setAttribute('aria-expanded','true');
  showDialog(contents);
};
contents.onclose = () => menu.setAttribute('aria-expanded','false');
contents.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>contents.close()));

function album(box) {
  const controls = [...document.querySelectorAll('[data-photo]')];
  const frame = box.querySelector('.frame');
  const wide = box.querySelector('[data-wide]');
  let index = 0;
  function paint(step) {
    index = (index+step+controls.length)%controls.length;
    const image=controls[index].querySelector('img').cloneNode();
    image.removeAttribute('width');
    image.removeAttribute('height');
    image.loading='eager';
    frame.replaceChildren(image);
    box.querySelector('.legend p').textContent=image.alt;
    box.querySelector('[data-counter]').textContent=(index+1)+' из '+controls.length;
    if (step && !motion.matches && image.animate) {
      image.animate([{clipPath:step>0?'inset(0 0 0 100%)':'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],{duration:270,easing:'ease-out'});
    }
  }
  function expand(value) {
    box.classList.toggle('wide',value);
    wide.setAttribute('aria-pressed',String(value));
    wide.textContent=value?'Свернуть':'На весь экран';
  }
  wide.onclick=()=>expand(!box.classList.contains('wide'));
  controls.forEach((opener,i)=>opener.addEventListener('click',()=>{
    index=i;
    paint(0);
    expand(false);
    showDialog(box);
  }));
  box.querySelectorAll('[data-next]').forEach(button=>{
    button.hidden=controls.length<2;
    button.onclick=()=>paint(Number(button.dataset.next));
  });
  box.addEventListener('keydown', event=>{
    if (event.key==='ArrowRight' || event.key==='ArrowLeft') {
      event.preventDefault();
      paint(event.key==='ArrowRight'?1:-1);
    }
  });
  swipe(frame,paint);
}

function refreshWeek() {
  const select=document.querySelector('[name=day]');
  const choices=document.querySelectorAll('[data-day]');
  function mark() {
    choices.forEach(day => day.setAttribute('aria-pressed', String(select.value===day.dataset.day)));
  }
  choices.forEach(day=>day.onclick=()=>{
    select.value=select.value===day.dataset.day?'':day.dataset.day;
    select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  select.addEventListener('change',mark);
  select.form.addEventListener('reset',mark);
  window.addEventListener('popstate',()=>setTimeout(mark,0));
  window.addEventListener('pageshow',mark);
  mark();
}

function preview(section) {
  const image = section.querySelector('img');
  if (!image) return;
  const caption = section.querySelector('figcaption');
  section.querySelectorAll('[data-picture]').forEach(anchor=>{
    function change() {
      const file = 'assets/'+anchor.dataset.picture;
      if (image.getAttribute('src')===file) return;
      image.src = file;
      caption.textContent=anchor.firstChild.textContent.trim();
      if (!motion.matches && image.animate) {
        image.getAnimations().forEach(a=>a.cancel());
        image.animate([{opacity:.7,clipPath:'inset(0 0 15% 0)'},{opacity:1,clipPath:'inset(0)'}],{duration:230,easing:'ease-out'});
      }
    }
    anchor.addEventListener('pointerenter',event=>{ if(event.pointerType==='mouse') change() });
    anchor.addEventListener('focus',change);
  });
}

if (document.querySelector('.spread')) cover();
const box=document.querySelector('[data-lightbox]');
if (box) album(box);
if (document.querySelector('[data-day]')) refreshWeek();
document.querySelectorAll('.collection').forEach(preview);
const enlarge=document.querySelector('[data-text]');
if (enlarge) enlarge.onclick=()=>{
  const large=document.querySelector('.story').classList.toggle('large');
  enlarge.setAttribute('aria-pressed',String(large));
  enlarge.firstChild.textContent=large?'Обычный размер ':'Крупнее ';
};
const topics=document.querySelectorAll('[data-topic]');
topics.forEach(button=>button.onclick=()=>{
  topics.forEach(other=>other.setAttribute('aria-pressed',String(button===other)));
  let count=0;
  document.querySelectorAll('[data-kind]').forEach(entry=>{
    entry.hidden=Boolean(button.dataset.topic && button.dataset.topic!==entry.dataset.kind);
    if (!entry.hidden) count++;
  });
  document.querySelector('[data-found]').textContent='В архиве · '+count;
});
})();
