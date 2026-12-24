(() => {
  'use strict';
  if (!App.allowed) return;
  const {user, db, fmt, image, stage} = App;
  const {record, state, paint, cancel} = Registration;
  const list = document.getElementById('records');
  const filters = document.querySelector('.mine-filters');
  const buttons = [...filters.querySelectorAll('button')];
  let filter = 'all';
  document.getElementById('account').textContent = user.name + '　' + user.no;

  // 现场签到优先，其次为未来最近的行程。已签到、已结束和取消的活动归档。
  const current = e => e.status === '已发布' && e.end > App.now && record(e).state === '已报名';
  function row(e) {
    const node = document.getElementById('record').content.firstElementChild.cloneNode(true);
    const me = record(e);
    const s = state(e);
    const phase = stage(e) === '已发布' ? '即将开始' : stage(e) === '已取消' ? '活动已取消' : stage(e);
    const result = phase === '已结束' && me.state === '已报名' ? '未到场' : me.state;
    node.dataset.event = e.id;
    node.querySelector('img').src = image(e);
    node.querySelector('h2').textContent = e.title;
    const time = node.querySelector('time');
    time.textContent = fmt(e.start);
    time.dateTime = e.start;
    node.querySelector('.mine-meta span').textContent = e.place;
    node.querySelector('.day').textContent = e.start.slice(5,10).replace('-', ' / ');
    paint(node.querySelector('.status'), {
      label: phase + ' · ' + result,
      tone: me.state === '已取消报名' ? '' : s.tone
    });
    if (me.time) {
      const checked = node.querySelector('.checked');
      checked.hidden = false;
      checked.textContent = '签到时间　' + fmt(me.time);
    }

    const actions = node.querySelector('.actions');
    if (e.status === '已发布') {
      const link = document.createElement('a');
      link.className = current(e) ? 'btn primary' : 'btn';
      link.href = App.pages + 'detail.jsp?id=' + e.id + '&from=mine';
      link.textContent = s.action === '重新报名' ? s.action : '查看详情';
      actions.append(link);
      if (s.action === '取消报名') {
        const button = document.createElement('button');
        button.className = 'link dangerText';
        button.textContent = s.action;
        button.dataset.endpoint = '/registration/cancel';
        button.addEventListener('click', () => cancel(e, () => {
          render();
          const updated = [...list.children].find(item => item.dataset.event === String(e.id));
          (updated?.querySelector('a') || filters.querySelector('[aria-pressed=true]')).focus();
        }));
        actions.append(button);
      }
    }
    return node;
  }

  function render() {
    const all = db.events.filter(record);
    const active = all.filter(current).sort((a,b) => a.start.localeCompare(b.start));
    const past = all.filter(e => !current(e)).sort((a,b) => b.start.localeCompare(a.start));
    const groups = {all: [...active,...past], active, past};
    filters.hidden = !all.length;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.state === filter));
      button.querySelector('span').textContent = groups[button.dataset.state].length;
    }
    App.unwatch(list.children);
    list.replaceChildren(...groups[filter].map(row));
    App.reveal(list.children);
    if (!list.childElementCount) {
      const text = !all.length ? '还没有报名记录' : filter === 'active' ? '暂无待参加的活动' : '暂无历史记录';
      list.innerHTML = '<div class="empty">' + text + '<a class="btn" href="' + App.home + '">发现活动</a></div>';
    }
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.state;
    render();
  }));
  render();
})();
