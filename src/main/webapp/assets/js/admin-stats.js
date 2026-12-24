/* 统计以活动为单位。签到率按总人数加权，逐场明细保留已取消活动的原始记录。 */
(() => {
  'use strict';
  if (!App.allowed || App.role !== 'admin') return;

  const {db, count, esc, table} = App;
  const el = id => document.getElementById(id);
  const select = el('club-filter');
  const rate = (present, total) => total ? Number((present * 100 / total).toFixed(1)) + '%' : '—';

  function render() {
    const matches = id => !select.value || id === Number(select.value);
    const clubs = db.clubs.filter(c => matches(c.id));
    const events = db.events.filter(e => matches(e.clubId));
    const {total, pending, registered, present} = App.totals(events);
    const rows = events.map(e => {
      const active = count(e);
      const checked = e.people.filter(p => p.state === '已签到').length;
      const checkInRate = active ? App.meter(checked, active, rate(checked, active)) : '—';
      return [App.eventName(e), esc(e.club), App.status(App.stage(e)), active, checked, checkInRate];
    });
    el('total').textContent = total;
    el('pending').textContent = pending;
    el('registered').textContent = registered;
    el('present').textContent = present;
    el('rate').textContent = rate(present, registered);
    el('rate').style.setProperty('--progress', registered ? rate(present, registered) : '0%');
    table(el('event-stats'), ['活动名称', '社团', '状态', '有效报名', '签到人数', '签到率'], rows, '暂无活动。');

    const overview = clubs.map(c => {
      const own = events.filter(e => e.clubId === c.id);
      return [esc(c.name), App.meter(own.length, events.length), own.filter(e => e.status === '已发布').length,
        own.filter(e => e.status === '已取消').length];
    });
    table(el('club-stats'), ['社团', '全部活动', '已发布', '已取消'], overview, '暂无社团。');
  }

  db.clubs.forEach(c => select.add(new Option(c.name, c.id)));
  select.addEventListener('change', render);
  render();
})();
