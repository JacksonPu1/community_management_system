(() => {
  'use strict';
  const {db, role, fmt, count, esc, icon, params} = App;
  const e = db.events.find(x => x.id === Number(params.get('id') || 1) && x.status === '已发布');
  if (!e) {
    App.missing('活动不存在或暂未公开');
    return;
  }
  const $ = id => document.getElementById(id);
  const back = new URLSearchParams(params);
  back.delete('id');
  back.delete('demo');
  if (params.get('from') === 'mine' && role === 'student') {
    $('back').href = App.pages + 'my-registration.jsp';
    $('back').innerHTML = icon('left') + '返回我的报名';
  } else if (back.size) {
    $('back').href = App.home + '?' + back;
  }
  document.title = e.title + ' · 集野';
  $('title').textContent = e.title;
  $('artwork').src = App.image(e);
  $('when').textContent = fmt(e.start) + ' – ' +
    (e.start.slice(0,10) === e.end.slice(0,10) ? e.end.slice(11) : fmt(e.end));
  $('where').textContent = e.place;
  $('deadline').textContent = fmt(e.deadline);
  $('sponsor').textContent = e.club + ' · ' + e.cat;
  $('description').textContent = e.desc;

  function render() {
    const seats = Math.max(0, e.cap - count(e));
    const available = document.createElement('strong');
    available.textContent = seats;
    $('remaining').replaceChildren(available, ' / ' + e.cap + ' 人');
    $('meter').style.setProperty('--available', e.cap > 0 ? seats / e.cap : 0);
    const s = Registration.state(e);
    Registration.paint($('status'), s);
    $('reason').textContent = s.note;
    const area = $('signup');
    if (!s.action) {
      area.innerHTML = `<button class="btn" disabled>${esc(s.label)}</button>`;
    } else if (role === 'guest') {
      area.innerHTML = `<a class="btn primary" href="${esc(App.loginUrl)}">登录后报名 ${icon('right')}</a>`;
    } else if (role !== 'student') {
      area.innerHTML = '<button class="btn" disabled>仅注册学生可报名</button>';
    } else if (s.action === '取消报名') {
      area.innerHTML = '<button class="btn dangerText" data-endpoint="/registration/cancel">取消报名</button>';
      area.firstElementChild.addEventListener('click', () => Registration.cancel(e, () => {
        render();
        area.firstElementChild.focus({preventScroll:true});
      }));
    } else {
      area.innerHTML = `<button class="btn primary" data-endpoint="/registration/apply">${s.action} ${icon('right')}</button>`;
      area.firstElementChild.addEventListener('click', submit);
    }
  }

  function submit(ev) {
    const button = ev.currentTarget;
    button.disabled = true;
    button.textContent = '正在报名…';
    button.setAttribute('aria-busy','true');
    // 演示等待与防重复提交状态，正式版替换为请求完成后的反馈。
    setTimeout(() => {
      // 模拟响应超时。先核对已有记录，避免在结果未知时反复提交。
      if (params.get('demo') === 'signup-timeout') {
        $('reason').textContent = '暂时无法确认报名结果，请先查看我的报名。';
        $('signup').innerHTML = `<a class="btn primary" href="${App.pages}my-registration.jsp">查看我的报名</a>`;
        $('signup').firstElementChild.focus();
        return;
      }
      if (!Registration.register(e)) { render(); return; }
      render();
      const success = App.modal('报名成功', `<div class="receipt">
        <img src="${esc(App.image(e))}" alt="">
        <div class="receipt-stub">
          <h3 class="limit">${esc(e.title)}</h3>
          <p>${icon('clock')}${fmt(e.start)}</p>
          <p>${icon('pin')}${esc(e.place)}</p>
        </div>
        </div>
        <div class="actions">
          <a class="btn" href="${esc($('back').getAttribute('href'))}">继续浏览</a>
          <a class="btn primary" href="${App.pages}my-registration.jsp">查看我的报名 ${icon('right')}</a>
        </div>`);
      success.classList.add('success-dialog');
      success.querySelector('h2').insertAdjacentHTML('afterbegin', icon('tick'));
      success.addEventListener('close', () => $('signup').firstElementChild.focus());
    }, 320);
  }
  render();
})();
