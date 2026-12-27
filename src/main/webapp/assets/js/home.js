(() => {
  'use strict';
  const {db, params, image, fmt, now, count} = App;
  const $ = selector => document.querySelector(selector);
  const events = db.events.filter(e => e.status === '已发布');
  const search = $('#find').elements.keyword;
  const sort = $('#find').elements.sort;
  const date = $('#find').elements.date;
  const available = $('#find').elements.available;
  const advanced = $('#advanced');
  const more = $('#more-filters');
  const tabs = [...document.querySelectorAll('.cats button')];
  const cards = $('#cards');
  const ticket = $('#ticket');
  const sky = $('.sky');
  const slides = $('.slides');
  const views = [...document.querySelectorAll('[data-view]')];
  let layout = params.get('view') === 'list' ? 'list' : 'grid';
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(([entry]) => {
      ticket.classList.toggle('offscreen', !entry.isIntersecting);
    });
    visibility.observe(ticket);
  }
  date.value = /^\d{4}-\d\d-\d\d$/.test(params.get('date') || '') ? params.get('date') : '';
  available.checked = params.get('available') === '1';
  function expand(open) {
    advanced.hidden = !open;
    more.setAttribute('aria-expanded',String(open));
  }
  expand(Boolean(date.value || available.checked));
  more.addEventListener('click',() => expand(advanced.hidden));
  let category = App.categories.includes(params.get('cat')) ? params.get('cat') : '全部';
  search.value = params.get('q') || '';
  sort.value = ['soon','seats','open'].includes(params.get('sort')) ? params.get('sort') : 'soon';

  // 优先显示可报名、即将开始的活动，推荐位只由实际发布数据产生。
  const featured = events.filter(e => now < e.start &&
    db.clubs.some(c => c.id === e.clubId && c.active))
    .sort((a,b) => Number(!!Registration.state(b,false).action) - Number(!!Registration.state(a,false).action)
      || a.start.localeCompare(b.start) || a.id-b.id).slice(0,3);
  let current = Math.max(0, featured.findIndex(e => e.id === Number(params.get('feature'))));

  // 每张推荐票只加载一次封面；换票独立于下方列表，不重建活动卡片。
  const posters = featured.map((e, i) => {
    const poster = i ? new Image() : $('#poster');
    poster.alt = '';
    poster.draggable = false;
    poster.src = image(e);
    if (i) sky.insertBefore(poster, $('.stars'));
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', '第 ' + (i + 1) + ' 张，' + e.title);
    dot.addEventListener('click', () => changeTicket(i));
    slides.append(dot);
    return poster;
  });

  function filters() {
    const p = new URLSearchParams();
    if (category !== '全部') p.set('cat', category);
    if (search.value.trim()) p.set('q', search.value.trim());
    if (sort.value !== 'soon') p.set('sort', sort.value);
    if (date.value) p.set('date', date.value);
    if (available.checked) p.set('available','1');
    if (current > 0) p.set('feature', featured[current].id);
    if (layout === 'list') p.set('view', layout);
    return p;
  }

  function detailUrl(id) {
    const p = filters();
    return App.pages + 'detail.jsp?id=' + id + (p.size ? '&' + p : '');
  }

  function updateLinks() {
    if (featured.length) $('#feature-link').href = detailUrl(featured[current].id);
    const p = filters();
    try { history.replaceState(null, '', location.pathname + (p.size ? '?' + p : '') + location.hash); }
    catch { /* file 协议下仍可通过详情的返回按钮保留筛选 */ }
  }

  function showTicket() {
    if (!featured.length) {
      ticket.hidden = true;
      return;
    }
    ticket.hidden = false;
    const e = featured[current];
    ticket.dataset.pic = e.pic;
    ticket.dataset.scene = /观星|天文观测|星空观测/.test(e.title) ? 'observing' : '';
    posters.forEach((poster, i) => {
      poster.classList.toggle('selected', i === current);
      slides.children[i].setAttribute('aria-pressed', String(i === current));
    });
    $('#headline').textContent = e.title;
    $('#headline').classList.toggle('long', e.title.length > 6);
    $('#organizer').textContent = e.club;
    $('#time').textContent = fmt(e.start);
    $('#time').dateTime = e.start;
    $('#place').textContent = e.place;
    slides.hidden = $('.switches').hidden = featured.length < 2;
    updateLinks();
  }

  function changeTicket(next) {
    if (featured.length < 2) return;
    const index = (next + featured.length) % featured.length;
    if (index === current) return;
    const direction = Math.sign(next - current);
    current = index;
    showTicket();
    for (const item of cards.querySelectorAll('.event')) item.href = detailUrl(item.dataset.id);
    const copy = $('.ticket-copy');
    const seal = $('.seal');
    stopTicketMotion();
    if (App.reduced.matches || !ticket.animate) return;
    copy.animate([
      {opacity:0, transform:'translateX(' + direction * 15 + 'px)'},
      {opacity:1, transform:'none'}
    ], {duration:300, easing:'cubic-bezier(.2,.72,.2,1)'});
    seal.animate([
      {opacity:0, transform:'scale(1.1) rotate(-5deg)'},
      {opacity:1, transform:'scale(.94)', offset:.72},
      {transform:'scale(1)'}
    ], {duration:340, delay:80, fill:'backwards'});
  }

  function stopTicketMotion() {
    for (const node of [$('.ticket-copy'), $('.seal')]) {
      node.getAnimations?.().forEach(anim => anim.cancel());
    }
  }

  // 保留系统的纵向滚动和缩放，只有明确的横向滑动才翻页。
  const art = $('.art');
  let start;
  art.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary || ev.button !== 0 || ev.target.closest('button')) return;
    start = {x:ev.clientX, y:ev.clientY};
    art.setPointerCapture(ev.pointerId);
  });
  art.addEventListener('pointercancel', () => { start = null; });
  art.addEventListener('pointerup', ev => {
    if (!start || !ev.isPrimary) return;
    const dx = ev.clientX - start.x;
    const dy = ev.clientY - start.y;
    start = null;
    if (Math.abs(dx) > Math.max(40, 1.6 * Math.abs(dy))) changeTicket(current - Math.sign(dx));
  });
  ticket.addEventListener('keydown', ev => {
    if (!['ArrowLeft','ArrowRight'].includes(ev.key) || ev.altKey || ev.ctrlKey) return;
    ev.preventDefault();
    changeTicket(current + (ev.key === 'ArrowLeft' ? -1 : 1));
    if (slides.contains(ev.target)) slides.children[current].focus({preventScroll: true});
  });

  // 只移动装饰层，保证按钮和文字的位置始终稳定。
  const pointer = matchMedia('(hover:hover) and (pointer:fine)');
  let frame;
  function resetDepth() {
    cancelAnimationFrame(frame);
    sky.style.removeProperty('--dx');
    sky.style.removeProperty('--dy');
  }
  art.addEventListener('pointermove', ev => {
    if (!pointer.matches || App.reduced.matches || art.classList.contains('model')) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = art.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const offset = ratio => Math.max(-1, Math.min(1, 2 * ratio - 1));
      sky.style.setProperty('--dx', (offset((ev.clientX - r.left) / r.width) * 6).toFixed(2) + 'px');
      sky.style.setProperty('--dy', (offset((ev.clientY - r.top) / r.height) * 4).toFixed(2) + 'px');
    });
  });
  art.addEventListener('pointerleave', resetDepth);
  App.reduced.addEventListener('change', () => {
    resetDepth();
    stopTicketMotion();
    cards.getAnimations?.().forEach(anim => anim.cancel());
  });

  function card(e) {
    const node = $('#card').content.firstElementChild.cloneNode(true);
    node.dataset.id = e.id;
    node.href = detailUrl(e.id);
    node.querySelector('img').src = image(e);
    node.querySelector('.calendar span').textContent = Number(e.start.slice(5,7)) + '月';
    node.querySelector('.calendar b').textContent = e.start.slice(8,10);
    node.querySelector('.jump').innerHTML = App.icon('right');
    const seats = node.querySelector('.seats');
    const valid = count(e);
    const closed = now >= e.deadline;
    const amount = closed ? valid : Math.max(0, e.cap - valid);
    seats.textContent = closed ? valid + ' 人报名' : '剩余 ' + amount + ' 名';
    seats.style.setProperty('--amount', Math.min(100, amount * 100 / e.cap) + '%');
    node.querySelector('strong').textContent = e.title;
    node.querySelector('strong').title = e.title;
    Registration.paint(node.querySelector('.status'), Registration.state(e));
    node.querySelector('.caption span').textContent = e.club;
    node.querySelector('time').textContent = fmt(e.start);
    node.querySelector('time').dateTime = e.start;
    node.querySelector('.caption span:last-child').textContent = e.place;
    return node;
  }

  function compare(a,b) {
    const stage = e => now >= e.end ? 2 : now >= e.start ? 1 : 0;
    const open = e => Registration.state(e,false).action ? 0 : 1;
    if (sort.value !== 'soon' && open(a) !== open(b)) return open(a) - open(b);
    if (sort.value === 'seats' && !open(a) && !open(b)) {
      const diff = (b.cap - count(b)) - (a.cap - count(a));
      if (diff) return diff;
    }
    return stage(a) - stage(b) || a.start.localeCompare(b.start) ||
      a.id - b.id;
  }

  function render() {
    updateLinks();
    tabs.forEach(btn => btn.setAttribute('aria-pressed', String(btn.textContent === category)));
    App.unwatch(cards.children);
    updateView();
    const q = search.value.trim().toLowerCase();
    const active = Number(Boolean(date.value)) + Number(available.checked);
    const badge = more.querySelector('span');
    badge.hidden = !active;
    badge.textContent = active;
    const rows = events.filter(e => (category === '全部' || e.cat === category) &&
      (!date.value || e.start.slice(0,10) === date.value) &&
      (!available.checked || Boolean(Registration.state(e,false).action)) &&
      (e.title + ' ' + e.club).toLowerCase().includes(q)).sort(compare);
    cards.replaceChildren(...rows.map(card));
    $('.found').textContent = rows.length + ' 场活动';
    App.reveal(cards.children);
    if (!rows.length) {
      cards.innerHTML = events.length ?
        '<div class="empty">没有找到符合条件的活动<button class="btn" type="button">清除筛选</button></div>' :
        '<div class="empty">暂无已发布的活动</div>';
      cards.querySelector('button')?.addEventListener('click', clearAll);
    }
  }

  function clearAll() {
    search.value = date.value = '';
    available.checked = false;
    sort.value = 'soon';
    category = '全部';
    render();
    search.focus();
  }
  date.addEventListener('change', render);
  available.addEventListener('change', render);
  $('#clear-all').addEventListener('click', clearAll);

  function updateView() {
    cards.classList.toggle('as-list', layout === 'list');
    views.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.view === layout)));
  }
  views.forEach(btn => btn.addEventListener('click', () => {
    if (layout === btn.dataset.view) return;
    layout = btn.dataset.view;
    updateView();
    updateLinks();
    for (const item of cards.querySelectorAll('.event')) item.href = detailUrl(item.dataset.id);
    if (!App.reduced.matches && cards.animate) {
      cards.animate([{opacity:.55, transform:'translateY(5px)'},{opacity:1, transform:'none'}],
        {duration:220, easing:'ease-out'});
    }
  }));
  document.querySelectorAll('[data-step]').forEach(btn => btn.addEventListener('click', () => {
    changeTicket(current + Number(btn.dataset.step));
  }));
  tabs.forEach(btn => btn.addEventListener('click', () => { category = btn.textContent; render(); }));
  $('#find').addEventListener('submit', ev => { ev.preventDefault(); render(); });
  search.addEventListener('input', render);
  sort.addEventListener('change', render);
  showTicket();
  render();
})();
