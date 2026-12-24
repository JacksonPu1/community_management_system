/* 与页头共用会话和弹窗。接入 JSP 后按登录身份输出对应的服务链接。 */
(() => {
  'use strict';

  const footer = document.getElementById('footer');
  const { role, root, home, pages, loginUrl, esc, icon, modal } = App;
  const services = {
    guest: [['账号登录', loginUrl], ['学生注册', loginUrl.replace('login.jsp', 'register.jsp')], ['申请成为社团负责人', pages + 'login.jsp?next=leader-apply']],
    student: [['报名中优先', home + '?sort=open#find'], ['我的报名', pages + 'my-registration.jsp'], ['申请成为社团负责人', pages + 'leader-apply.jsp']],
    leader: [['活动管理', pages + 'leader.jsp'], ['社团资料', pages + 'club-profile.jsp']],
    admin: [['活动审核', pages + 'admin.jsp'], ['负责人申请', pages + 'admin-applications.jsp'], ['数据统计', pages + 'admin-stats.jsp']]
  };
  const help = {
    '登录帮助': [
      ['浏览活动', '无需登录即可查看已发布的活动。选择感兴趣的海报，查看活动时间、地点和报名要求。'],
      ['学生账号', '首次使用可先注册学生账号。登录时选择学生身份，填写用户名和密码。'],
      ['社团负责人', '使用学生账号登录后，进入「负责人申请」提交材料并查看审核进度。获批后退出，用原账号选择负责人身份重新登录。已有负责人账号可直接登录。'],
      ['系统管理员', '请使用已分配的账号，并在登录时选择管理员身份。']
    ],
    '报名与签到': [
      ['报名', '使用学生账号登录，在报名期内打开活动详情，选择「立即报名」。报名成功后可在「我的报名」查看记录。'],
      ['取消报名', '在报名截止前可取消报名。取消后名额会立即释放，如需再次报名，请先确认剩余名额。'],
      ['现场签到', '活动开始后，请到现场找社团负责人核对姓名和学号，由负责人登记签到。']
    ],
    '隐私提示': [
      ['个人信息', '报名后，社团负责人可以在活动名单中核对你的姓名、学号及签到状态。请勿公开分享含个人信息的名单或截图。'],
      ['本机存储', '账号及报名信息保存在当前浏览器中，清除站点数据会删除这些记录。请勿使用真实个人信息或其他平台的密码。'],
      ['退出登录', '离开共用设备前，请点击页面顶部的退出按钮。退出登录不会删除已保存的记录。']
    ]
  };

  footer.innerHTML = `
    <div class="span foot-content">
      <div class="foot-brand">
        <a class="logo" href="${home}" aria-label="集野首页">
          <img src="${root}assets/images/mark.svg" alt="">集野
        </a>
        <p>校园社团活动平台</p>
        <button class="btn" type="button" data-campus-view>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
            <path d="M2 4q10 3 20 0v16q-10-3-20 0Z M2 16l5-5 4.5 4.5L17 10l5 5"/>
            <circle cx="11.5" cy="9.6" r="1.1"/>
          </svg>
          校园全景
        </button>
      </div>
      <nav aria-label="活动服务">
        <h2>活动服务</h2>
        <a href="${home}#find">活动广场</a>
        ${services[role].map(([label, url]) => `<a href="${esc(url)}">${label}</a>`).join('')}
      </nav>
      <section>
        <h2>使用帮助</h2>
        ${Object.keys(help).map(title => `<button type="button" aria-haspopup="dialog" data-guide>${title}</button>`).join('')}
      </section>
      <section class="foot-campus">
        <h2>校园信息</h2>
        <a href="https://www.neuq.edu.cn/" target="_blank" rel="noopener noreferrer">
          ${icon('building')}东北大学秦皇岛分校 ${icon('up')}
        </a>
        <p>${icon('pin')}<span>河北省秦皇岛经济技术开发区<wbr>泰山路 143 号</span></p>
        <p>${icon('document')}邮编 066004</p>
      </section>
    </div>
    <p class="span foot-credit">© ${new Date().getFullYear()} 集野 · 校园社团活动平台</p>`;

  footer.querySelectorAll('[data-guide]').forEach(button => {
    button.addEventListener('click', () => {
      const title = button.textContent;
      modal(title, `<dl class="foot-guide">${help[title].map(([heading, copy]) =>
        `<dt>${heading}</dt><dd>${copy}</dd>`).join('')}</dl>`);
    });
  });
})();
