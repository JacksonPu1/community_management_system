(() => {
  'use strict';

  if (!App.allowed || App.role !== 'leader' || !App.club) return;
  const { db, club, stage, count } = App;
  const onList = document.body.dataset.page === 'leader';
  const list = document.getElementById('activity-list');
  const detailActions = document.getElementById('detail-actions');
  let filter = '全部';

  // 页面只包含当前负责社团的活动。
  const owned = id => db.events.find(e => e.clubId === club.id && e.id === Number(id));
  const canDelete = e => e.status === '草稿' && !e.revision && !e.historyCount;
  const canSubmit = e => club.active && (e.status === '草稿' || (e.status === '已驳回' && e.edited));
  const canCancel = e => e.status === '已发布' && App.now < e.start;

  function actions(e) {
    const href = (page, caption) => `<a class="link" href="${App.pages}${page}.jsp?id=${e.id}">${caption}</a>`;
    const button = (action, caption, danger = false) =>
      `<button type="button" class="link${danger ? ' warn' : ''}" data-id="${e.id}"` +
      ` data-action="${action}" data-endpoint="${action==='summary'?'/club/summary':'/activity/'+action}">${caption}</button>`;

    const links = [];
    if (e.status === '待审核' && onList) links.push(href('club-activity', '查看'));
    if (e.status === '草稿' || e.status === '已驳回') {
      links.push(href('activity-form', e.status === '草稿' ? '编辑' : '修改'));
    }
    if (canSubmit(e)) links.push(button('submit', e.status === '草稿' ? '提交审核' : '重新提交'));
    if (canDelete(e)) links.push(button('delete', '删除', true));
    if (e.status === '已发布' || e.status === '已取消') {
      const archived = ['已取消', '已结束'].includes(stage(e));
      links.push(href('participants', archived ? '查看名单' : '名单签到'));
    }
    if (canCancel(e)) links.push(button('cancel', '取消活动', true));
    if (stage(e) === '已结束') {
      if (onList) links.push(href('club-activity','活动总结'));
      else links.push(button('summary',e.summary ? '修改总结' : '提交总结'));
    }
    return links.join('');
  }

  function renderList() {
    const own = db.events.filter(e => e.clubId === club.id);
    App.overview(own);
    const events = own.filter(e => filter === '全部' || filter === e.status);
    const rows = events.map(e => [
      `<a class="leader-title" href="${App.pages}club-activity.jsp?id=${e.id}">${App.eventName(e)}</a>`,
      App.fmt(e.start),
      App.status(stage(e)),
      App.capacity(e),
      `<div class="desk-controls">${actions(e)}</div>`
    ]);
    App.table(list, ['活动名称', '活动时间', '状态', '有效报名', '操作'], rows,
      filter === '全部' ? '这个社团还没有活动。' : '此状态下暂无活动。');
  }

  function renderDetail(e) {
    if (!e) return App.missing('没有找到该社团的活动', App.pages + 'leader.jsp');
    document.title = e.title + ' · 社团工作台 · 集野';
    document.getElementById('activity-stage').innerHTML = App.status(stage(e));
    document.getElementById('activity-facts').innerHTML = App.eventFacts(e);
    const waiting = e.status === '待审核';
    const hint = waiting ? '已提交，正在等待管理员审核。' : '暂无审核记录。';
    const history = App.reviewHistory(e);
    const notice = waiting || !history ? `<p class="hint">${hint}</p>` : '';
    document.getElementById('review-history').innerHTML = history
      ? notice + history : '<h2>审核记录</h2>' + notice;
    detailActions.innerHTML = actions(e);
    detailActions.hidden = !detailActions.childElementCount;
  }

  function writeSummary(activity) {
    const dialog = App.modal('活动总结', `<p class="hint">${App.esc(activity.title)}　有效报名 ${count(activity)} 人，签到 ${activity.present} 人</p>
      <form method="post" class="account-form"><label class="field">活动回顾与改进建议
      <textarea name="summary" rows="7" maxlength="4000" required placeholder="记录现场情况、收获和下次改进的地方"></textarea></label>
      <div class="actions"><button class="btn primary" type="submit">保存总结</button></div></form>`,true);
    const form = dialog.querySelector('form');
    form.elements.summary.value = activity.summary?.body || '';
    form.elements.summary.focus();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const body = form.elements.summary.value.trim();
      if (!body) return App.fieldError(form.elements.summary,'请填写活动总结。');
      const data = await App.post('/club/summary',{id:activity.id,summary:body,summaryVersion:activity.summary?.version || ''},form);
      if (!data) return;
      activity.summary = {body,version:data.version,name:App.user.name,time:data.submittedAt};
      dialog.close();
      renderDetail(activity);
      App.notify('总结已保存，管理员可在活动详情中查看。');
    });
  }

  async function processAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    const activity = owned(button.dataset.id);
    if (!activity) return App.missing('没有找到该社团的活动', App.pages + 'leader.jsp');

    const action = button.dataset.action;
    if (action === 'summary' && stage(activity) === '已结束') return writeSummary(activity);
    let message;
    if (action === 'submit' && canSubmit(activity)) {
      // 等服务端事务提交后再改变活动状态。
      message = '活动已提交，等待管理员审核。';
    } else if (action === 'delete' && canDelete(activity)) {
      const confirmed = await App.confirm({
        title: '删除草稿？',
        message: `删除后无法恢复「${activity.title}」的草稿。`,
        ok: '确认删除', cancel: '保留草稿', danger: true
      });
      if (!confirmed || !canDelete(activity)) return;
      message = '草稿已删除。';
    } else if (action === 'cancel' && canCancel(activity)) {
      const confirmed = await App.confirm({
        title: '取消活动？',
        message: `「${activity.title}」将停止报名，已报名的 ${count(activity)} 人仍可查看取消记录。`,
        ok: '确认取消活动', cancel: '保留活动', danger: true
      });
      if (!confirmed || !canCancel(activity)) return;
      // 取消仍保留报名名单。
      message = '活动已取消，原有名单已保留。';
    } else {
      App.notify('活动状态已变更，请刷新后重试。');
      return;
    }

    button.disabled = true;
    const data = await App.post('/activity/' + action,{id:activity.id,version:activity.version});
    if (!data) { button.disabled = false; return; }
    if (action === 'delete') db.events.splice(db.events.indexOf(activity),1);
    else Object.assign(activity,{status:action==='submit'?'待审核':'已取消',version:data.version,revision:data.revision,edited:false});
    if (onList) {
      const row = button.closest('tr').sectionRowIndex;
      renderList();
      // 更新后的行可能已离开当前筛选范围，优先留在原来的列表位置。
      const names = list.querySelectorAll('.leader-title');
      const focus = names[row] || names[row - 1] || document.querySelector('#filters [aria-pressed=true]');
      focus?.focus({preventScroll: true});
    }
    else if (action === 'delete') return App.goto(App.pages + 'leader.jsp', message);
    else renderDetail(activity);
    App.notify(message);
  }

  if (onList) {
    const add = document.getElementById('new-activity');
    add.hidden = !club.active;
    add.insertAdjacentHTML('afterbegin', App.icon('plus'));
    document.getElementById('club-notice').hidden = club.active;
    App.filters(document.getElementById('filters'), value => {
      filter = value;
      renderList();
    });
    list.addEventListener('click', processAction);
  } else {
    renderDetail(owned(App.params.get('id')));
    detailActions.addEventListener('click', processAction);
  }
})();
