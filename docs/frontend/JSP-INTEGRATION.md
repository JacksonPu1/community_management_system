# 集野 JSP 前端交接说明

## 部署结构与接入顺序

1. `src/main/webapp` 是 Web 应用根目录。首页 `index.jsp`，其余 17 页在 `pages/`。每页使用 UTF-8。资源和站内链接使用 `${pageContext.request.contextPath}` 或由其生成的 `App.root`、`App.pages`。前端无额外标签库依赖。
2. `WEB-INF/jspf` 中有 `head.jspf`、`scripts.jspf`、`header.jspf`、`footer.jspf` 及 `sidebar.jspf`。`#top`、`#footer` 和 `#side` 的内容由 `common.js`、`footer.js` 和 `desk.js` 填充，替换数据前请保留脚本。
3. 当前提供可直接访问的 JSP 视图，便于独立预览。服务端接入后可将受限视图移到 `WEB-INF/views`，由 Servlet 鉴权后转发，同步调整 JSP 和 JS 中的页面链接。先接登录、会话与退出，再接活动、报名、负责人申请与管理。
4. `data-endpoint` 标注拟接入的接口。当前提交由前端拦截，本地联调使用 `mock.js`。逐页换成真实表单或请求后再移除模拟逻辑。正式服务应独立校验角色、身份和社团归属，按上下文转义输出，切勿向页面下发密码或密码摘要。

## 新增负责人申请接口建议

第 2 版未包含本次新增申请流程。`assets/js/leadership.js` 集中处理本地规则，`leader-apply.js` 和 `admin-applications.js` 分别处理学生、管理员视图。

| 方法和路径 | 请求及响应 |
| --- | --- |
| GET `/leader-applications/mine` | 仅当前学生的历史与任职。表单还需提供已启用的社团 ID 和名称 |
| POST `/leader-applications` | `clubId`、`reason`（1 至 300 字）、`plan`（1 至 500 字）。申请人取自会话 |
| POST `/leader-applications/withdraw` | `applicationId`，仅本人待审记录可撤回 |
| GET `/admin/leader-applications` | 管理员按 `q` 和 `status` 检索，返回列表、状态计数和现任负责人 |
| POST `/admin/leader-applications/review` | `applicationId`、`decision`、`comment`。驳回意见必填，最多 300 字 |

- 申请记录包括 `id`、`studentId`、`studentName`、`studentNo`、`clubId`、`clubName`、`priorLeaderId`、`reason`、`plan`、`status`、`createdAt`、`withdrawnAt`、`reviewerId`、`reviewerName`、`reviewedAt`、`comment`。用户信息可关联查询，时间和身份取自服务端。
- 状态「待审核、已通过、已驳回、已撤回」建议映射为 `PENDING`、`APPROVED`、`REJECTED`、`WITHDRAWN`。每个学生同时只能有一条待审申请，已任职时暂停申请。重提创建新记录并保留历史。
- 审核通过时在一个事务中核对待审状态、申请人、社团状态、任职和现任负责人。若现任已变更，应避免覆盖新任命。成功时同步更新审批记录和社团负责人，原负责人失去该社团权限，其他社团权限保留。
- 保留学生账号的 `STUDENT` 角色，依社团 `leader_id` 判断其是否也可以选择 `LEADER` 身份登录。原有独立负责人账号继续可用。审批不会自动切换会话，学生原报名记录不变。

## 18 页对照

表中除 `index.jsp` 外的页面均在 `pages/`。详情、登录和审核各用独立页面，便于直接打开、刷新和回到原活动。新增与编辑共用一个表单，危险操作使用确认框。

| 页面 | JSP 文件或示例参数 | 接口或建议映射 | 需要替换的数据 |
| --- | --- | --- | --- |
| 发现活动 | `index.jsp` | GET `/activities` | 已发布活动、分类、推荐、当前筛选、余量 |
| 活动详情 | `detail.jsp?id=1` | GET `/activity?id=1`，POST `/registration/apply`、`/registration/cancel` | 活动、主办社团、我的报名状态、可用操作 |
| 登录 | `login.jsp?event=1` | POST `/login` | 选择的身份、登录错误、白名单内的站内返回目标 |
| 学生注册 | `register.jsp` | POST `/register` | 用户名与学号重复提示、非敏感输入回填 |
| 我的报名 | `my-registration.jsp` | GET `/my/registrations`，POST `/registration/cancel` | 本人记录、活动状态、签到时间 |
| 负责人申请（新增） | `leader-apply.jsp` | GET `/leader-applications/mine`，POST `/leader-applications` 和 `/leader-applications/withdraw` | 可申请社团、任职及历史 |
| 活动管理 | `leader.jsp` | GET `/club/activities`，POST `/activity/submit`、`/activity/delete`、`/activity/cancel` | 当前负责人所属社团、活动、可用操作 |
| 新建或编辑活动 | `activity-form.jsp`，编辑附 `?id=4` | GET `/club/activity?id=4` 回填，POST `/activity/create`、`/activity/update` | 表单值、驳回意见、类别 |
| 社团活动详情 | `club-activity.jsp?id=4` | GET `/club/activity?id=4`，写操作同活动管理 | 活动、审核记录、下一步操作 |
| 报名名单 | `participants.jsp?id=2` | GET `/club/participants`，POST `/club/checkin` | 本社团名单、有效人数、签到时间 |
| 社团资料 | `club-profile.jsp` | GET 和 POST `/club/profile` | 基本资料、简介、联系方式 |
| 待审核 | `admin.jsp` | GET `/admin/activities` | 默认条件 `status=PENDING` |
| 全部活动 | `admin-activities.jsp` | GET `/admin/activities` | 所有状态、关键词、有效人数 |
| 审核与历史 | `review.jsp?id=3&revision=1` | GET `/admin/activities` 获取选中项，POST `/admin/review` | 申请信息、审核历史、可审核标志 |
| 负责人审核（新增） | `admin-applications.jsp` | GET `/admin/leader-applications`，POST `/admin/leader-applications/review` | 申请、任职及审核结果 |
| 社团管理 | `admin-clubs.jsp` | GET 和 POST `/admin/clubs` | 社团、启停状态、可选负责人 |
| 用户管理 | `admin-users.jsp` | GET 和 POST `/admin/users` | 用户、角色、状态、移交对象 |
| 数据统计 | `admin-stats.jsp` | GET `/admin/stats` | 汇总、逐社团活动数、逐场报名与签到 |

全局「退出登录」对应 POST `/logout`。第 2 版未单列登录、注册、新建表单和审核详情的 GET 地址，可由组内统一约定视图入口。`from=mine`、`from=all`、`event`、`next=mine` 用于页面返回，不能用作权限判断。

## 会话与页脚

1. 未登录时默认为游客，可浏览已发布活动和详情。学生入口是「我的报名」和「负责人申请」，社团负责人进入「社团工作台」，管理员进入「管理后台」。页头只提供登录或退出操作。公开注册始终创建学生账号。
2. 登录表单新增的 `role` 有 `student`、`leader`、`admin` 三个取值，分别对应原方案的三个角色。后端校验凭据、启用状态和角色是否匹配，以数据库里的用户及角色建立会话。退出时销毁该会话。每个写接口都需重新核实角色、社团归属、资源状态与时段。
3. `next` 只接受 `common.js` 的 `returnPages` 中与登录角色匹配的页面名，按服务端映射表生成站内路径。学生从公开活动登录时保留 `event` 和筛选项。拒绝任意 URL 跳转。无合法目标时，学生回首页，负责人进活动管理，管理员进审核队列。
4. 本地联调版使用 `sessionStorage` 的 `jiye.strata.session` 保存身份，业务样本使用 `localStorage` 的 `jiye.campus.strata.v1`。接入真实服务时，移除这些模拟读写和本机校验提示，勿把浏览器端的身份值作为授权依据。
5. 所有页面在公共样式之后引入 `assets/css/footer.css`，在 `common.js` 之后引入 `assets/js/footer.js`。接入共用 JSP 页脚时，保留 `#footer`、服务链接及三个帮助对话框。按当前会话输出相应入口，按实际数据保存方式改写隐私提示。首页的 `#find` 用于跳到搜索和筛选区。

## 表单与数据

活动广场使用 `view=list` 表示列表布局，未指定时显示卡片。通过登录页返回活动时，一并传递白名单内的 `q`、`cat`、`sort`、`feature`、`view`。学生端进度条在报名期表示剩余名额，工作台「有效报名」列表示已用名额。

共用颜色、阴影、圆角、按钮、表单与对话框在 `assets/css/common.css`。首页另载 `home.css`，学生页另载 `public.css`，工作台另载 `desk.css` 及对应模块样式。样式表中的相对链接依赖 `assets/images/` 的同级目录关系，迁移时保留该层级。封面选择逻辑见 `common.js` 的 `image()`，正式接入可使用活动 ID 选择海报并保留分类默认图。

| 场景 | HTML 字段或约定 | 接入注意事项 |
| --- | --- | --- |
| 注册、登录 | `username`、`password`，注册另含 `realName`、`studentNo`，登录另含 `role` | 公开注册固定为学生。登录时选择的身份须与账号实际角色一致。 |
| 搜索 | 首页输入框 `keyword` 对应静态地址参数 `q`。分类 `cat`，排序 `sort` 为 `soon`、`seats`、`open` | 保留关键词、类别和排序。`feature` 只用于恢复推荐票。 |
| 活动表单 | `title`、`category`、`location`、`capacity`、`signupStart`、`signupDeadline`、`startTime`、`endTime`、`description` | 编辑另带 `id`。时间输入为 `YYYY-MM-DDTHH:mm`，由服务端按项目时区解释。 |
| 报名、取消与签到 | 报名传 `activityId`，取消和签到建议传 `registrationId` | 演示版通过学号匹配记录。正式版学生身份取自会话，名单操作按报名记录 ID 复核归属。 |
| 审核 | `activityId`、`result`、`comment`、`revision` | 通过为 `APPROVED`，驳回为 `REJECTED`，驳回意见必填。`revision` 是演示版本号，第 2 版未定义该列，接入时可用服务端版本标志或更新时间。 |
| 社团资料 | `description`、`contact` | 管理员表单另含 `id`、`name`、`category`、`leaderId`。 |
| 用户维护 | `id`、`username`、`realName`、`role`、`studentNo`，新建用户另含初始 `password`，移交带 `leaderId` | 启停需提供目标标识和目标状态。角色小写值对应 `STUDENT`、`LEADER`、`ADMIN`。 |

演示对象内部使用简称。`cat / place / cap / desc` 分别对应 `category / location / capacity / description`。`open / deadline / start / end` 对应活动表单的四个时间字段。`people`、`reviews` 在联调版嵌套在活动中，正式页面按所需范围获取。`active` 布尔值对应 `ACTIVE` 和 `INACTIVE`。

## 联调验收

- **活动**　草稿、待审核、已发布、已驳回、已取消分别对应 `DRAFT`、`PENDING`、`PUBLISHED`、`REJECTED`、`CANCELLED`。进行中和已结束由时间推算。仅无提交和关联记录的草稿可删除。仅开始前可取消已发布活动。
- **时间和名额**　报名开始 < 报名截止 ≤ 活动开始 < 活动结束。报名与取消都含开始时刻、不含截止时刻。已满员时，已报名者仍能在报名时段取消。重新报名恢复原记录，避免重复计数。
- **签到和统计**　仅在活动开始后（含开始时刻）、结束前签到。有效报名为 `REGISTERED` 加 `PRESENT`，签到数为 `PRESENT`。活动结束时仍处于 `REGISTERED` 的记录显示「未到场」。个人取消记录 `CANCELLED` 保留。汇总剔除已取消活动，签到率分母为零时显示「—」。
- **身份和归属**　社团停用后暂停新建、提交、发布与新报名，保留既有活动和名单。正式接口要复核用户状态、角色、社团归属、申请状态与版本、活动时段和容量。页面隐藏按钮只影响展示。
- **上线前移除**　`mock.js`、固定日期、本地密码校验及所有 `demo` 参数分支。`common.js`、`desk.js` 和各页面脚本依赖演示数据，按前文拆出所需交互即可。真实账号、密码和会话凭据不要写入演示库。

## 复现异常反馈

在本地打开对应页面后修改地址栏参数即可。示例基于初始数据，仅改变演示反馈，不发送网络请求。

| 相对地址 | 操作与结果 |
| --- | --- |
| `index.jsp?demo=load-error&q=音乐社` | 加载失败后选择「重新加载」，仍按音乐社筛选。 |
| `pages/detail.jsp?id=1&demo=signup-timeout` | 用注册学生身份点击「立即报名」，模拟结果未知，引导查看个人记录，不写入新报名。 |
| `pages/participants.jsp?id=2&demo=checkin-error` | 用社团负责人身份签到，首次失败保留原状态，选择「重新签到」后更新人数。 |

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
3. 演示版在 home.js 中用活动 ID 1 识别「山野观星夜」。正式接入时请替换为小组分配的活动标识。显示这张票时给 #ticket 设置 data-scene="observing"，其他票设置为空字符串或移除属性。不要仅凭封面文件名判断，多个活动可以共用图片。
4. 观星视角由指针和触摸控制。不要将相机更新绑定到滚动事件。推荐图滚出可视区、切换为版画或窗口失焦后应停止绘制。
5. 如果只部署其中一层，保留上述四张校园渲染图和原观星插画。保留 terrain.css 及 terrain.js 中计算移动端票孔位置的逻辑。替换其他推荐活动无需改动校园模型。
