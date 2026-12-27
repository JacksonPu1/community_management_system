(() => {
  'use strict';

  if (!App.allowed || App.role !== 'leader' || !App.club) return;
  const id = Number(App.params.get('id'));
  const activity = App.db.events.find(e => e.id === id && e.clubId === App.club.id);
  if (!activity || !['已发布', '已取消'].includes(activity.status)) {
    return App.missing('当前活动没有可查看的报名名单', App.pages + 'leader.jsp');
  }

  const list = document.getElementById('participant-list');
  const query = document.getElementById('search-people');
  const filter = document.getElementById('filter-people');
  const stage = App.stage(activity);
  const live = stage === '进行中';
  document.getElementById('activity-name').textContent = activity.title;
  document.getElementById('activity-stage').innerHTML = App.status(stage);
  query.insertAdjacentHTML('beforebegin', App.icon('search'));

  // “未到场”只用于展示，保留报名原始状态。
  const state = p => stage === '已结束' && p.state === '已报名' ? '未到场' : p.state;
  const canCheckIn = p => live && p.state === '已报名';

  function updateCounts() {
    const checked = activity.people.filter(p => p.state === '已签到').length;
    let hint = '请核对姓名与学号后逐一签到。';
    if (stage === '已发布') hint = '签到将在 ' + App.fmt(activity.start) + ' 开始。';
    if (stage === '已取消' || stage === '已结束') hint = `活动${stage}，名单仅供查看。`;
    document.getElementById('roster-summary').textContent =
      `有效报名 ${App.count(activity)} 人，已签到 ${checked} 人。${hint}`;
  }

  function render() {
    const keyword = query.value.trim().toLowerCase();
    const rows = [];
    for (const person of activity.people) {
      if (filter.value && filter.value !== state(person)) continue;
      if (![person.name, person.no].some(value => value.toLowerCase().includes(keyword))) continue;

      const control = canCheckIn(person)
        ? `<button class="btn checkin" type="button" data-registration="${person.id}" data-endpoint="/club/checkin">${App.icon('tick')}签到</button>`
        : (person.time ? App.fmt(person.time) : '—');
      rows.push([App.esc(person.name), App.esc(person.no), App.status(state(person)), control]);
    }
    const message = activity.people.length ? '没有匹配的报名记录。' : '暂无报名记录。';
    App.table(list, ['姓名', '学号', '状态', '签到操作 / 时间'], rows, message);
    if (!rows.length && (keyword || filter.value)) {
      list.insertAdjacentHTML('beforeend', '<button class="link" type="button" data-clear>清除筛选</button>');
    }
  }

  list.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.hasAttribute('data-clear')) {
      query.value = '';
      filter.value = '';
      render();
      query.focus();
      return;
    }

    const person = activity.people.find(p => p.id === Number(button.dataset.registration));
    if (!person || !canCheckIn(person)) return;
    button.disabled = true;
    const data = await App.post('/club/checkin',{activityId:id,registrationId:person.id});
    if (!data) {
      button.disabled = false;
      button.textContent = '重新签到';
      return;
    }
    person.state = data.state;
    person.time = data.time;
    if (!button.isConnected) { render(); updateCounts(); return; }

    const row = button.closest('tr');
    let focus;
    if (filter.value) {
      const index = row.sectionRowIndex;
      render();
      const remaining = list.querySelectorAll('tbody tr');
      focus = (remaining[index] || remaining[index - 1])?.cells[0] || query;
    } else {
      // 仅刷新当前行，避免长名单重新排版时找不到刚完成签到的学生。
      row.cells[2].innerHTML = App.status(person.state);
      row.cells[3].textContent = App.fmt(person.time);
      row.classList.add('signed-now');
      focus = row.cells[2];
    }
    // 键盘用户可按 Tab 前进到下一人，避免连续回车误签下一行。
    if (focus !== query) focus.tabIndex = -1;
    focus.focus({preventScroll: true});
    updateCounts();
    App.notify(person.name + ' 已签到。');
  });

  query.addEventListener('input', render);
  filter.addEventListener('change', render);
  updateCounts();
  render();
})();
