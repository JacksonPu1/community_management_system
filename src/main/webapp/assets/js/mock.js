/* 仅用于离线演示。接入 JSP 时移除此文件，数据以服务器为准。 */
(() => {
  'use strict';

  const key = 'jiye.campus.strata.v1';
  const now = '2026-12-17T16:00';
  const viewer = {name: '林一禾', no: '20260108'};
  const accounts = [
    ['lin_yihe', viewer.name, 'student', viewer.no],
    ['xu_xinghe', '许星河', 'leader'],
    ['qin_jian', '秦简', 'admin'],
    ['he_nan', '何南', 'leader'],
    ['zheng_lan', '郑岚', 'leader'],
    ['du_ning', '杜宁', 'leader'],
    ['li_cheng', '李橙', 'leader'],
    ['wang_yixuan', '王一轩', 'leader'],
    ['tao_xiao', '陶晓', 'leader']
  ];
  const users = accounts.map(([username, name, role, no = ''], index) =>
    ({id: index + 1, username, name, role, no, active: true}));

  const clubs = [
    ['天文社', 2, '学术', '一起认识星空，交流观测与摄影心得。'],
    ['音乐社', 4, '文艺', '让不同乐器和人声在校园相遇。'],
    ['篮球社', 5, '运动', '每周练习运球、投篮和团队配合。'],
    ['摄影社', 6, '文艺', '用镜头记录校园生活。'],
    ['志愿者协会', 7, '公益', '从一件校园小事开始参与志愿服务。'],
    ['远足社', 8, '户外', '学习路线规划，结伴探索校园周边。'],
    ['物理社', 9, '学术', '一起做简单有趣的物理实验。']
  ].map(([name, leaderId, cat, desc], index) => ({
    id: index + 1, name, leaderId, cat, desc, active: true, contact: '学生活动中心 ' + (302 + index) + ' 室'
  }));

  const names = ['周雨辰','许漫','方子清','沈安','周墨','叶知夏','陈果','钱琦','江远',
    '马小文','何洋','何默','王陶陶','徐春晓','付悦','张岚','罗蓁','庄橙','丁星'];
  const students = names.map((name, i) => ({
    id: i + 10, name, no: String(i === 18 ? 20260339 : 20260310 + i),
    username: 'stu_' + (i + 1), role: 'student', active: true
  }));
  users.push(...students);

  const T = (day, hour) => `2026-12-${day}T${String(hour).padStart(2, '0')}:00`;
  function sample(id, title, club, cat, place, day, hour, cap, n, pic, desc, status = '已发布', comment = '') {
    const parent = clubs.find(c => c.name === club);
    const people = students.slice(0, n).map(({name, no}) => ({name, no, state: '已报名', time: ''}));
    const reviews = [];
    if (['已发布', '已驳回'].includes(status)) {
      reviews.push({revision: 1, result: status === '已发布' ? '已通过' : '已驳回',
        name: '秦简', comment, time: T(10, 7)});
    }
    return {
      id, title, club, clubId: parent.id, cat, place, start: T(day, hour), end: T(day, +hour + 2),
      open: T(10, 8), deadline: T(day, hour - 1), cap, pic, desc, status, comment, people,
      reviews, revision: status === '草稿' ? 0 : 1, edited: false
    };
  }

  const events = [
    sample(1,'山野观星夜', '天文社', '户外', '北山观景台', 19,'19',30,18,0,'一起找出冬季大三角，再用望远镜看月面的环形山。18:40 在北门集合，步行至观景台。山上风大，请带好保暖外套和手电筒。'),
    sample(2,'天文台开放日', '天文社', '学术', '理科楼天文台', 17,'15', 12,2,4,'跟随社员参观天文台，认识望远镜的结构。请从理科楼东侧楼梯上楼，出示学生证签到。'),
    sample(3,'冬季星图课', '天文社', '学术', '理科楼 302', 22,'19', 25,0,4,'学习用活动星图定位猎户座，分组画一张属于自己的冬季星图。星图和铅笔由天文社提供。', '待审核'),
    sample(4,'月面摄影实践', '天文社', '文艺', '理科楼平台', 24,'19', 16,0,3,'用手机和望远镜拍摄月面，学习固定设备与曝光控制。', '已驳回', '请补充夜间入场的集合地点和带队安排。'),
    sample(5,'星空故事会', '天文社', '学术', '图书馆报告厅', 25,'18', 20,0,4,'每人带一个星座故事，在暖黄的灯光下一起分享。', '草稿'),
    sample(6,'冬日不插电音乐会', '音乐社', '文艺', '大礼堂', 19,'19',50,16,1,'把插头留在排练室。吉他、木箱鼓和人声将陪我们度过一个冬夜。请提前 15 分钟入场，自由选座。'),
    sample(7,'三人篮球挑战赛', '篮球社', '运动', '东区篮球场', 19,'19', 18,17,2,'个人报名，现场抽签组队。请自备运动鞋和饮用水，18:45 到东区篮球场集合。'),
    sample(8,'胶片摄影漫游', '摄影社', '文艺', '校园各处', 19,'19', 12,12,3,'从图书馆门前开始，在冬日晚风里寻找校园的光影。手机和胶片相机都可以参加。'),
    sample(9,'一平方米小花园', '志愿者协会', '公益', '南区花圃', 20,'10', 20,6,5,'松土、移栽、制作植物名牌。活动提供工具和手套，请穿方便劳作的鞋子。'),
    sample(10,'山径徒步练习', '远足社', '户外', '西门广场', 20,'13', 18,9,6,'从西门出发，沿林间小径练习辨认路标和分配体能。请带饮用水与防滑鞋。'),
    sample(11,'行星轨道小实验', '物理社', '学术', '实验楼 A102', 21,'14', 24,0,4,'用纸片和细线模拟行星轨道，现场观察离心率对轨道形状的影响。'),
    sample(12,'旧书整理日', '志愿者协会', '公益', '图书馆一楼', 16,'10', 20,4,5,'大家一起修补、整理和分类捐赠的书籍。')

  ];
  events[1].people.push(
    {...viewer, state: '已报名', time: ''},
    {name: '丁星', no: '20260339', state: '已取消报名', time: ''}
  );
  events[10].open = T(18, 9);
  events[9].deadline = T(17, 12);
  events[11].people.slice(0, 3).forEach(p => Object.assign(p, {state: '已签到', time: T(16, 10)}));
  events[11].people.push({...viewer, state: '已签到', time: '2026-12-16T10:03'});
  events.forEach(e => e.people.forEach(p => { p.registeredAt = T(12, 12); }));

  const initial = {users, clubs, events, leadershipApplications: []};
  // 学籍和社团任职分开处理。学生仍可使用学生入口查看任职前后的报名。
  function hasRole(account, role, associations = db.clubs) {
    return Boolean(account && (account.role === role ||
      (role === 'leader' && account.role === 'student' && associations.some(c => c.leaderId === account.id))));
  }
  const sessionKey = 'jiye.strata.session';
  let session = null;
  let source = null;
  let db = initial;
  let storageReady = true;
  try {
    source = localStorage.getItem(key);
    if (source) {
      const data = JSON.parse(source);
      if (['events','clubs','users'].every(k => Array.isArray(data[k]))) db = data;
      // 只更新旧版内置账号的初始用户名。保留用户自己修改过的名称及原有报名记录。
      const previous = ['lin','leader','admin','music','ball','photo','green','hike','physics'];
      previous.forEach((name,i) => {
        const account = db.users.find(u => u.id === i+1 && u.username === name+'_demo');
        const updated = accounts[i][0];
        if (account && !db.users.some(u => u.username.toLowerCase() === updated)) account.username = updated;
      });
    }
    // 不从旧版本 localStorage 恢复登录身份。关闭标签页即结束当前会话。
    session = sessionStorage.getItem(sessionKey);
    const state = JSON.parse(session || '{}');
    db.currentId = db.users.find(u => u.id === state.currentId && u.active && hasRole(u, state.role))?.id ?? null;
    db.sessionRole = db.currentId ? state.role : null;
    db.selectedClubId = db.currentId ? state.selectedClubId : null;
  } catch {
    db.currentId = db.sessionRole = db.selectedClubId = null;
    storageReady = false;
  }

  if (!Array.isArray(db.leadershipApplications)) db.leadershipApplications = [];

  // 不覆盖其他标签页刚保存的改动。正式版由服务端事务复核状态和名额。
  function changed() {
    try { return storageReady && (localStorage.getItem(key) !== source || sessionStorage.getItem(sessionKey) !== session); }
    catch { return false; }
  }

  // 只清除此标签页的登录状态，退出不覆盖其他页面刚写入的数据。
  function endSession() {
    try {
      sessionStorage.removeItem(sessionKey);
      session = db.currentId = db.sessionRole = db.selectedClubId = null;
      return true;
    } catch { return false; }
  }

  window.addEventListener('storage', event => {
    if ((event.key !== null && event.key !== key) || !db.currentId) return;
    try {
      const next = JSON.parse(event.newValue || '{}');
      const account = next.users?.find(u => u.id === db.currentId);
      if (!account?.active || !hasRole(account, db.sessionRole, next.clubs || [])) {
        endSession();
        location.reload();
      } else if (db.sessionRole === 'leader' && db.clubs.some(c =>
        c.leaderId === db.currentId && !next.clubs?.some(n => n.id === c.id && n.leaderId === db.currentId))) {
        location.reload();
      }
    } catch { /* 不应用损坏的其他页面数据 */ }
  });

  function save() {
    if (changed()) {
      window.alert('另一个页面已更新数据，本次修改未保存。请刷新后再试。');
      location.reload();
      return false;
    }
    try {
      const {currentId, sessionRole, selectedClubId, ...records} = db;
      const value = JSON.stringify(records);
      if (value !== source) localStorage.setItem(key, value);
      source = value;
      const account = db.users.find(u => u.id === currentId && u.active);
      const role = hasRole(account, sessionRole) ? sessionRole : account?.role;
      session = account ? JSON.stringify({currentId, role, selectedClubId}) : null;
      if (session) sessionStorage.setItem(sessionKey, session);
      else sessionStorage.removeItem(sessionKey);
      return true;
    } catch {
      window.alert('浏览器存储不可用，当前操作未保存。请允许本地存储后重试。');
      location.reload();
      return false;
    }
  }

  // 仅供本机静态联调，JSP 版本由服务端管理密码与认证会话。
  async function fingerprint(password, salt) {
    const data = new TextEncoder().encode(salt + password);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }
  async function credentials(password) {
    const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
    return {salt, fingerprint: await fingerprint(password, salt)};
  }
  window.JiyeDemo = {db, now, save, endSession, changed, storageReady, fingerprint, credentials, hasRole};
})();
