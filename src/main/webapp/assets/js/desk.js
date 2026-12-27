/* 工作台共享组件。表格单元格和按钮允许受控标记，动态字段由调用者使用 esc 转义。 */
(() => {
  'use strict';
  const {db, user, page, role, clubs, club, allowed, icon, esc, fmt} = App;
  if (!allowed) return;

  const tones = {
    已发布:'success', 进行中:'active', 待审核:'pending', 已驳回:'error',
    已签到:'success', 已报名:'active', 启用中:'success', 已启用:'success',
    已通过:'success', 未到场:'error'
  };
  const status = label => `<span class="desk-state" data-tone="${tones[label] || 'muted'}">${esc(label)}</span>`;
  const empty = message => `<div class="desk-empty">${icon('calendar')}${esc(message)}</div>`;

  function eventName(e, showClub = false) {
    return `<span class="desk-event"><img src="${App.image(e)}" alt="" loading="lazy">
      <span>${esc(e.title)}${showClub ? `<span class="hint">${esc(e.club)}</span>` : ''}</span></span>`;
  }

  function meter(value, total, text = value) {
    const pct = total ? Math.min(100, Math.max(0, value * 100 / total)) : 0;
    return `<span class="desk-meter">${esc(text)}<i aria-hidden="true" style="--amount:${pct}%"></i></span>`;
  }

  function capacity(event) {
    const registered = App.count(event);
    return meter(registered, event.cap, `${registered}/${event.cap}`);
  }

  // 汇总与筛选相互独立。按活动是否取消区分统计范围，已签到人员仍计入有效报名。
  function totals(events) {
    const sum = {total: events.length, pending: 0, registered: 0, present: 0};
    for (const event of events) {
      if (event.status === '待审核') sum.pending += 1;
      if (event.status === '已取消') continue;
      sum.registered += App.count(event);
      sum.present += Number(event.present || 0);
    }
    return sum;
  }

  function overview(events) {
    const {total, pending, registered, present} = totals(events);
    const items = [['全部活动', total], ['待审核', pending], ['有效报名', registered], ['已签到', present]];
    document.getElementById('overview').innerHTML =
      items.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
  }
  function table(container, headers, rows, emptyMessage = '暂无记录') {
    if (!rows.length) {
      container.innerHTML = empty(emptyMessage);
      return;
    }
    const head = headers.map(h => `<th scope="col">${esc(h)}</th>`).join('');
    const body = rows.map(row => '<tr>' +
      row.map((item,i) => `<td data-name="${esc(headers[i])}">${item}</td>`).join('') + '</tr>').join('');
    container.innerHTML = `<table class="desk-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  function filters(container, callback) {
    const values = ['全部','草稿','待审核','已发布','已驳回','已取消'];
    container.classList.add('desk-tabs');
    container.setAttribute('role','group');
    container.setAttribute('aria-label','活动状态筛选');
    container.innerHTML = values.map(s => `<button type="button" aria-pressed="${s==='全部'}">${s}</button>`).join('');
    container.addEventListener('click', ev => {
      const target = ev.target.closest('button');
      if (!target) return;
      for (const button of container.children) button.setAttribute('aria-pressed', String(button===target));
      callback(target.textContent);
    });
    callback('全部');
  }

  function eventFacts(e) {
    const fields = [
      ['社团', e.club + '　' + e.cat], ['地点', e.place],
      ['活动', fmt(e.start) + ' 至 ' + fmt(e.end)], ['报名', fmt(e.open) + ' 至 ' + fmt(e.deadline)],
      ['名额', e.cap + ' 人'], ['简介', e.desc],
      ...(e.summary ? [['活动总结',e.summary.body],['提交记录',e.summary.name + '　' + fmt(e.summary.time)]] : [])
    ];
    return `<h3>${eventName(e)}</h3><dl class="desk-kv">${fields.map(([key,value]) =>
      `<dt>${key}</dt><dd>${esc(value)}</dd>`).join('')}</dl>`;
  }

  function reviewHistory(e) {
    if (!e.reviews?.length) return '';
    return `<section class="history"><h3>审核记录</h3>
      ${[...e.reviews].reverse().map(r => `<article>
        <div>${status(r.result)} <span class="hint">第 ${esc(r.revision)} 次提交　${esc(r.name)}　${fmt(r.time)}</span></div>
        ${r.comment ? `<p>${esc(r.comment)}</p>` : ''}</article>`).join('')}</section>`;
  }

  Object.assign(App, {status, empty, table, filters, eventFacts, reviewHistory, eventName, meter, capacity, totals, overview});
  const admin = role === 'admin';
  const links = admin ? [
    ['admin','待审核','calendar'], ['admin-activities','全部活动','document'], ['admin-clubs','社团管理','building'],
    ['admin-applications','负责人申请','book'], ['admin-users','用户管理','user'], ['admin-stats','数据统计','stats']
  ] : [['leader','活动管理','calendar'], ['club-profile','社团资料','document']];
  let selected = page;
  if (page === 'review') selected = App.params.get('from') === 'all' ? 'admin-activities' : 'admin';
  if (!admin && page !== 'club-profile') selected = 'leader';
  const side = document.getElementById('side');
  const chooser = clubs.length > 1 ? `<select aria-label="切换负责社团">${clubs.map(c =>
    `<option value="${c.id}" ${c.id===club.id ? 'selected':''}>${esc(c.name)}</option>`).join('')}</select>` : '';
  side.innerHTML = `<h2>${admin ? '管理后台' : esc(club.name)}</h2>${chooser}` +
    links.map(([path,label,mark]) => `<a href="${App.pages}${path}.jsp" ${selected===path?'aria-current="page"':''}>${icon(mark)}${label}</a>`).join('');
  side.querySelector('select')?.addEventListener('change', async ev => {
    const id = Number(ev.target.value);
    if (await App.post('/club/select',{clubId:id})) App.goto(App.pages + 'leader.jsp');
    else ev.target.value = String(club.id);
  });
  if (admin) {
    const link = side.querySelector('a[href$="admin-applications.jsp"]');
    function markPending() {
      const n = db.pendingApplications;
      link.classList.toggle('has-applications', n > 0);
      link.setAttribute('aria-label', n ? '负责人申请，' + n + ' 份待审核' : '负责人申请');
    }
    markPending();
    document.addEventListener('leadership-updated', markPending);
  }
})();
