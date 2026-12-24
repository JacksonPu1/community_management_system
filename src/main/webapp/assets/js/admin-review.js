/* 管理员活动检索与审核。正式接入时由服务端按活动 ID 和提交版本复核。 */
(() => {
  'use strict';
  if (!App.allowed || App.role !== 'admin') return;

  const {db, esc, params, stage, status} = App;
  const el = id => document.getElementById(id);

  function initList() {
    const pending = App.page === 'admin';
    const search = el('search');
    let filter = pending ? '待审核' : '全部';
    App.overview(db.events);

    function render() {
      const query = search.value.trim().toLowerCase();
      const events = db.events.filter(e =>
        (filter === '全部' || filter === e.status) &&
        (e.title + ' ' + e.club).toLowerCase().includes(query)
      );
      const rows = events.map(e => {
        const url = new URLSearchParams({id: e.id, revision: e.revision});
        if (!pending) url.set('from', 'all');
        const action = e.status === '待审核' ? '审核' : '查看';
        return [
          App.eventName(e, true),
          App.fmt(e.start),
          status(stage(e)),
          App.capacity(e),
          `<a class="link" href="${App.pages}review.jsp?${esc(url)}">${action}</a>`
        ];
      });
      const empty = query ? '没有找到符合条件的活动。' :
        pending ? '已处理完全部待审核活动。' : '此状态下暂无活动。';
      App.table(el('activity-list'), ['活动名称', '活动时间', '状态', '有效报名', '操作'], rows, empty);
      if (pending) el('all-link').hidden = Boolean(query || rows.length);
    }

    search.addEventListener('input', render);
    if (pending) render();
    else App.filters(el('filters'), value => {
      filter = value;
      render();
    });
  }

  function initReview() {
    const back = params.get('from') === 'all' ? App.pages + 'admin-activities.jsp' : App.pages + 'admin.jsp';
    const activity = db.events.find(e => e.id === Number(params.get('id')));
    if (!activity) return App.missing('没有找到该活动', back);

    const revision = activity.revision;
    const pending = activity.status === '待审核';
    const heading = pending ? '审核活动' : '活动详情';
    document.title = heading + ' · ' + activity.title + ' · 集野';
    el('heading').textContent = heading;
    el('back').href = back;
    el('facts').innerHTML = App.eventFacts(activity);
    el('stage').innerHTML = status(stage(activity)) +
      (revision ? `<span class="hint">第 ${revision} 次提交</span>` : '');
    el('history').innerHTML = App.reviewHistory(activity) ||
      (pending ? '' : '<h3>审核记录</h3><p class="hint">暂无审核记录。</p>');
    if (!pending) return;
    if (params.has('revision') && Number(params.get('revision')) !== revision) {
      return App.missing('活动已重新提交，请从列表打开最新版本', back);
    }

    const form = el('review');
    const club = db.clubs.find(c => c.id === activity.clubId);
    form.hidden = false;
    form.elements.activityId.value = activity.id;
    form.elements.revision.value = revision;
    el('inactive').hidden = Boolean(club?.active);
    form.querySelector('[value="APPROVED"]').disabled = !club?.active;

    form.addEventListener('submit', event => {
      event.preventDefault();
      const result = event.submitter?.value;
      if (!['APPROVED', 'REJECTED'].includes(result)) return;
      const approve = result === 'APPROVED';
      if (activity.status !== '待审核' || revision !== activity.revision || JiyeDemo.changed()) {
        return App.missing('申请或账号信息已更新，请返回列表重新核对', back);
      }
      if (approve && !club?.active) return App.notify('社团已停用，无法发布。');
      const comment = form.elements.comment.value.trim();
      if (!approve && !comment) {
        return App.fieldError(form.elements.comment, '请填写驳回意见，说明需要修改的内容。');
      }

      form.querySelectorAll('button').forEach(button => { button.disabled = true; });
      activity.status = approve ? '已发布' : '已驳回';
      activity.comment = comment;
      activity.reviews.push({
        revision, result: approve ? '已通过' : '已驳回', name: App.user.name, time: App.now, comment
      });
      if (App.save()) App.goto(back, approve ? '审核通过，活动已发布。' : '已驳回，负责人可查看意见。');
    });
  }

  if (App.page === 'review') initReview();
  else initList();
})();
