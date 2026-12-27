# 集野 JSP 与 Servlet 接口

应用地址为 `http://localhost:8080/club`。本页路径均相对应用根目录。`/club/checkin` 的完整地址为 `http://localhost:8080/club/club/checkin`，第一个 club 是项目名。应用内 JavaScript 从 `data-context-path` 取前缀。

## 数据如何进入页面

1. Gate 过滤器检查 Session、账号状态、权限版本和受限页面的角色。Catalog 查询当前用户允许查看的字段，未登录访客只能查询已发布活动。JSP 首次渲染时无需等待二次加载。
2. 公共片段 WEB-INF/jspf/scripts.jspf 在类型为 application/json 的 page-data 节点中放入已转义的数据。common.js 读取该节点，构建 App。其他模块使用 App.user、App.role、App.db.events 等字段渲染页面。数据源为服务器，不从浏览器恢复身份。
3. App.post 发送 URL 编码的表单、同源 Cookie 及 X-CSRF-Token 请求头。App.read 读取 JSON。接口成功返回 ok、data 和可选的 csrf，失败返回 ok、message 及可定位到表单控件的 field。首次直接使用接口时可 GET /session 取得令牌，并保留同一次会话的 JSESSIONID。
4. 只有事务成功才更新界面。登录更新 Session ID 和令牌，修改密码后需重新登录。退出销毁会话。jiye_role Cookie 只记录上次选择的入口，不携带密码或授权信息。sessionStorage 仅存导航提示，数据变更不写 localStorage。

## 18 页对照

| 页面 | JSP 与模块 | 服务端接口 |
| --- | --- | --- |
| 活动广场 | index.jsp，home.js | GET /activities，q、cat、date、available |
| 活动详情 | detail.jsp，detail.js | GET /activity?id=1，POST /registration/apply 与 /registration/cancel |
| 学生注册 | register.jsp，auth.js | POST /register |
| 登录 | login.jsp，auth.js | POST /login |
| 我的报名 | my-registration.jsp，mine.js | GET /my/registrations，POST /registration/cancel |
| 创建或接任社团 | leader-apply.jsp，leader-apply.js | GET /leader-applications/mine，POST /leader-applications 与 /leader-applications/withdraw |
| 负责人活动管理 | leader.jsp，leader.js | GET /club/activities，POST /activity/submit、/activity/delete、/activity/cancel |
| 活动表单 | activity-form.jsp，leader-form.js | POST /activity/create、/activity/update |
| 负责人活动详情 | club-activity.jsp，leader.js | GET /club/activity?id=13，POST /club/summary |
| 报名名单 | participants.jsp，leader-roster.js | GET /club/participants?activityId=2，POST /club/checkin |
| 社团资料 | club-profile.jsp，leader-form.js | GET 或 POST /club/profile |
| 待审核 | admin.jsp，admin-review.js | GET /admin/activities?status=PENDING |
| 全部活动 | admin-activities.jsp，admin-review.js | GET /admin/activities |
| 活动审核 | review.jsp，admin-review.js | GET /admin/review?id=3，POST /admin/review |
| 社团申请审核 | admin-applications.jsp，admin-applications.js | GET /admin/leader-applications，POST /admin/leader-applications/review |
| 社团管理 | admin-clubs.jsp，admin-directory.js | GET 或 POST /admin/clubs |
| 用户管理 | admin-users.jsp，admin-directory.js | GET 或 POST /admin/users |
| 数据统计 | admin-stats.jsp，admin-stats.js | GET /admin/stats，可选 clubId |

除首页之外，JSP 文件在 pages 目录。脚本在 assets/js 目录。首页和列表在已授权数据上做即时筛选；表内的 GET 接口允许单独查询相同的页面数据。菜单退出 POST /logout，点击姓名修改密码 POST /account/password，多社团负责人切换工作台 POST /club/select。

## 提交约定

- 账号注册提交 username、realName、studentNo、password。公开注册固定为学生。登录提交 username、password、role，身份仅可取 `student` 或 `admin`。学生任职后仍使用 student，`user.isLeader` 表示是否负责社团，`selectedClubId` 表示页面当前操作的社团。修改密码提交 previous、password。
- 活动表单提交 title、category、location、capacity、signupStart、signupDeadline、startTime、endTime、description。日期使用业务时区 UTC+8 的 YYYY-MM-DDTHH:mm。新建携带 clubId，编辑及删除、送审、取消携带 id 和 version。审核提交 activityId、revision、result、comment，结果取 APPROVED 或 REJECTED。两类版本用途不同，version 保护一次编辑，revision 标记一轮送审。
- 报名和取消只提交 activityId。名单签到提交 activityId、registrationId。提交总结携带活动 id、summary 和可选 summaryVersion，首次留空。签到率按签到人数除以有效报名人数计算，零分母显示破折号。
- 建社申请提交 `kind=create`、clubName、category、description、reason、plan，可选 contact。接任申请提交 `kind=transfer`、clubId、reason、plan。申请人由会话确定。撤回使用 applicationId。管理员审批提交 applicationId、decision、comment，decision 取 APPROVED 或 REJECTED，驳回时必须填写意见。建社申请通过后才有 clubId。接任要求社团仍启用且负责人未变更。
- 维护账号或社团时，action=save 对应新增和编辑，action=status 对应启用或停用，状态取 ACTIVE 或 INACTIVE。编辑、切换状态携带 id、version，停用仍有任职的账号时同时指定 replacementId。用户列表的“社团负责人”筛选只检查 isLeader。新增或编辑账号只可指定学生或管理员。
- 社团表单提交 name、category、description、contact、leaderId。选择已有学生时，leaderId 为该学生的用户编号。仅在新增社团时可传 `leaderId=new`，同时提交 username、realName、studentNo、password。学生须启用且没有待审核申请。负责人维护资料只提交 clubId、version、description、contact。
- 返回码 400 表示字段格式或业务输入有误，401 表示未登录或登录失败，403 表示无权操作或页面令牌失效，404 表示记录不可见，409 表示状态冲突或名额不足。

## 初始数据与权限

新建空库的第一次连接由 AppLifecycle 调用 DatabaseInit。空用户表仅用站点私有配置中的初始化参数创建一名网站管理员。安装方式见[项目说明](../../README.md)。新站没有预置社团、活动或报名。表中的活动编号只演示请求格式，调试时应使用实际记录编号。初始化和普通重启均不会覆盖已有用户、密码或活动。

## 固定校园背景与全景

1. 在页面业务样式后加载 `assets/css/terrain.css`，使用 `defer` 加载 `assets/js/terrain.js`。用 JSP 应用上下文路径引用文件。所有页面的 `body` 起始处只保留一个背景容器。

```html
<div id="terrain" aria-hidden="true"><canvas></canvas></div>
```

2. 在首页保留 `body[data-page="index"]`、`#top` 及推荐票上方的 `.campus-window`。相机以导航和取景区域的尺寸确定工学馆的位置。请勿将滚动位置传给相机，也不要在背景祖先上使用影响固定定位的变换。
3. 首页和页脚的全景按钮使用 `type="button" data-campus-view`。打开时将原画布移入原生对话框，关闭后还原，避免多建 WebGL 上下文。平时只在初始化、尺寸变化与上下文恢复后绘制。全景模式允许用户拖动或按键改变视点。
4. `terrain.js` 内的 `campus()` 生成工学馆、树木、草坪和题字石的三角网格，材质使用本地着色器和字体纹理。无需外部三维引擎或在线图片。请保留 images 目录的 `terrain.webp`、`terrain-mobile.webp`、`campus-home.webp`、`campus-home-mobile.webp`。改动构图时同步更新这四张校景渲染图。
5. 磨砂玻璃参数在 `terrain.css`。筛选和侧栏用 `--glass`，活动卡与推荐票用 `--card-glass`，表单与工作台用 `--frost`，输入框和次级控件用 `--field` 与 `--wash`，浮层用 `--floating`。透明度只作用于背景，保留文字和图标的不透明度。

## 首页观星场景的接入

1. 仅在发现活动页面加载 assets/css/observing.css 与 assets/js/observing.js，分别放在 terrain.css 和 terrain.js 之后。脚本使用 defer。两个模型独立，无需引入外部框架。
2. 保留首页 .art 中的 .sky、#scene 画布、#dim-switch 按钮和轮播控件。活动标题、时间、地点和详情链接继续使用常规 HTML，画布只负责装饰。保持按钮和原图可供键盘及无图形加速的设备使用。
3. home.js 只推荐已发布、未开始且社团已启用的活动。优先展示可报名的活动，最多三条。推荐项为空时隐藏整张票。观星场景按活动标题中的观星、天文观测、星空观测关键词触发，不依赖固定的活动编号。
4. 观星视角由指针和触摸控制。不要将相机更新绑定到滚动事件。推荐图滚出可视区、切换为版画或窗口失焦后应停止绘制。
5. 如果只部署其中一层，保留上述四张校园渲染图和原观星插画。保留 terrain.css 及 terrain.js 中计算移动端票孔位置的逻辑。替换其他推荐活动无需改动校园模型。
