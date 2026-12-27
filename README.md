# 集野社团活动管理系统

集野用于高校社团建社、活动发布、报名与签到。网站只设 **学生** 和 **管理员** 两个登录入口。学生可以申请创建或接任社团，管理员通过后，申请人用原账号进入社团工作台。报名记录与负责的社团分开管理。

前端使用 JSP、CSS 和原生 JavaScript。后端使用 Java 17、Servlet 4.0、Tomcat 9 和 JDBC，数据存入 MySQL 8。项目用 JDK 自带的 `javac` 和 `jar` 构建 WAR。

[更新日志](CHANGELOG.md) · [技术文档](docs/technical/技术文档.md) · [业务表关系图](docs/technical/业务表关系.svg) · [页面与接口](docs/frontend/JSP-INTEGRATION.md) · [宝塔部署](docs/technical/宝塔部署步骤.md)

> **旧站升级**　原来有独立负责人登录入口的站点，请先停站、备份，按[旧库升级步骤](docs/technical/技术文档.md#旧库升级)核对学号和任职后再更新。新建空库可直接启动。

## 在 Windows 启动

1. 首次使用时先按下方的[安装环境](#安装环境)准备 JDK、Tomcat 和 MySQL。在 VS Code 打开本目录，确认左侧有 `src`、`database` 和 `club.cmd`。
2. 按 **Ctrl+Shift+B** 或在项目根目录的 PowerShell 运行 `.\club.cmd start`。
3. 用浏览器打开 [活动广场](http://localhost:8080/club/index.jsp)。首次启动显示“暂无已发布的活动”属于正常情况。进入 [登录页](http://localhost:8080/club/pages/login.jsp)，选择 **管理员**。

## 首次登录

**每个新站点使用独立的登录凭据。** Windows 启动器在首次安装时生成随机的网站管理员用户名和密码。请在当前用户的 `%LOCALAPPDATA%\JiyeClub\app.properties` 中查看 `bootstrap.username` 和 `bootstrap.password`。该文件也含有数据库密码，只在本机查看，勿上传、粘贴到聊天或截图分享。

登录后点击“修改密码”，保存并重新登录，再从私有配置中移除两行 `bootstrap.*`。保留数据库连接使用的 `url`、`username` 和 `password`。已有站点用原账号登录，重新部署不会生成额外管理员，也不会覆盖已修改的密码。

通过 WAR 部署时请在服务器单独配置这两个初始化参数。空库缺少有效凭据时网站会暂停处理请求，不会开放首名管理员注册。完成配置后再启动。公开注册只能创建学生账号。

## 使用 VS Code 的 Servers 扩展

启动器仅监听本机。若单独使用 VS Code 的 Servers 扩展，请先停止脚本启动的 Tomcat，在项目根目录执行 `.\club.cmd prepare`，再右键 Tomcat 9.x 选择 Start Server。请将 Tomcat 的 `conf\Catalina\localhost\club.xml` 中的 docBase 指向项目的 `src/main/webapp` 绝对路径。两种方式共用 8080，请勿同时启动。修改 Java 后重新编译并重启正在使用的 Tomcat。

## 本机运维

| PowerShell 命令 | 用途 |
| --- | --- |
| `.\club.cmd status` | 查看端口、库表和网站响应 |
| `.\club.cmd start` | 启动独立数据库和本机网站，首次运行会初始化 |
| `.\club.cmd restart` | 重新编译并重启启动器管理的 Tomcat |
| `.\club.cmd stop` | 只关闭启动器管理的网站 |
| `.\club.cmd db` | 只启动数据库，已有数据会保留 |
| `.\club.cmd stopdb` | 单独关闭集野 MySQL，先停网站 |
| `.\club.cmd console` | 进入独立库的本机管理终端，使用 exit 退出 |
| `.\club.cmd verify` | 汇总报名和签到，核对任职、建社申请、超员及审核记录 |
| `.\club.cmd backup` | 在个人目录的 backups 下生成时间戳 SQL 备份 |
| `.\club.cmd build` | 编译 Java 并生成 target/club.war |
| `.\club.cmd test` | 启动隔离测试库和验收 Tomcat，运行 Node 集成测试后关闭测试网站 |

网站地址为 `localhost:8080/club`。业务库为 `127.0.0.1:33306/jiye_club`。本机 3306 服务不参与安装或测试。运行 `.\club.cmd test` 需要 Node.js 22 或更高版本和 PATH 中的 mysql.exe，临时站点使用 18088，正常结束后自动回收本轮随机测试库和临时账号。

## 安装环境

准备 JDK 17 或更高版本、Tomcat 9 和 MySQL Server 8.0.16 或更高的 8.0 系列。将 JAVA_HOME、CATALINA_HOME 指向各自安装根目录。如 MySQL 不在 `C:\Program Files\MySQL\MySQL Server 8.0`，调整 `tools/database.ps1` 中的 MySqlHome。如需 Java 补全，请在自己的 `.vscode/settings.json` 中为 `java.project.referencedLibraries` 添加项目的 `src/main/webapp/WEB-INF/lib/*.jar` 和 Tomcat 的 `lib/servlet-api.jar`、`lib/tomcat-dbcp.jar`。用本地信任的项目副本运行 `.\club.cmd setup`，然后执行 `.\club.cmd start`。首次初始化需确保 33306 空闲。启动器用当前子进程的 RemoteSigned 策略运行本地 PowerShell 脚本，不改变系统策略。

本机配置、数据和备份都放在当前 Windows 用户的 `%LOCALAPPDATA%\JiyeClub` 中，复制源码时不要复制这个私有目录。同一电脑上的不同项目副本默认共用同一业务库。安装器和网站监听器共用 DatabaseInit，已有用户时保留用户和业务数据，不会重置口令。

## 在宝塔上首次部署

参考 [宝塔部署步骤](docs/technical/宝塔部署步骤.md) 和 [配置模板](docs/technical/app.properties.example)。执行 `.\club.cmd build` 生成 `target/club.war`。新建一个 MySQL 8 空库，在站点目录外填写私有配置，再部署 WAR。自动建表时，专用账号需要增删改查权限和临时的 CREATE、ALTER、REFERENCES 权限。也可以由维护人员先导入 [七张表的结构](database/schema.sql)，应用账号只需增删改查权限。

## 从零开始使用

1. 学生注册并进入 **社团申请 → 创建新社团**，填写社团资料、申请理由和工作计划。空站也能提交。
2. 管理员在 **管理后台 → 社团申请** 中审核。通过后，系统创建社团并任命申请人。驳回时需写明原因，学生可修改后重提。
3. 学生在申请页点击 **刷新进度 → 进入社团工作台**，新建活动并送审。管理员通过活动审核后，其他同学可在报名期内报名。
4. 活动期间，负责人在名单中登记签到。活动结束后提交总结。学生在 **我的报名** 查看自己的参加记录。

管理员也可以在 **社团管理 → 新增社团** 中直接指定已启用的学生，或选择 **新建学生账号** 同时建社。有待审申请的学生先走审批流程。需要更换负责人时，学生可申请接任已有社团，管理员也可在社团管理中移交。

学生和管理员同时演示时，请使用相互独立的浏览器会话。完整操作可参考[页面验收](docs/frontend/README.md)。对外使用前请配置 HTTPS，限制数据库和 Tomcat 后端端口的访问范围。

## 分发内容

Gson 2.15.0 与 MySQL Connector/J 8.4.0 位于 `src/main/webapp/WEB-INF/lib`。Tomcat 提供 Servlet、JSP 及重打包的 DBCP 连接池。依赖来源和许可见 [第三方依赖](docs/technical/依赖说明.md)。

## 公开提交前检查

在项目目录运行 `git add --dry-run .` 预览新增文件。暂存后用 `git diff --cached --name-only` 和 `git diff --cached` 查看文件名和实际修改。用 `git ls-files -ci --exclude-standard` 查找已被跟踪、现在又被忽略的文件。若有输出，先核实再发布。

配置模板只保留空字段。在仓库外保存实际的数据库配置、管理员凭据、数据库备份、内部技术文档和管理后台截图。请勿用 `git add -f` 绕过忽略规则，也不要直接拖拽整个本机工作目录到网页。若凭据曾经上传，先更换凭据，再处理历史提交。
