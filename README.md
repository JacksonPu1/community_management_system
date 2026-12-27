# 集野社团活动管理系统

本项目用于高校社团活动管理。游客可查询活动。学生可注册、报名、取消和申请担任负责人。负责人管理社团资料、活动、签到及总结。管理员审核活动和负责人申请，维护用户、社团并核对统计。

前端采用 JSP、CSS 和 JavaScript。Tomcat 9 执行 javax.servlet 4.0 程序，JDBC 连接独立的 MySQL 8 实例。项目采用 JDK 自带的 javac 和 jar，运行依赖随 WEB-INF/lib 提供。[业务表关系图](docs/technical/业务表关系.svg) 可单独放大查看。[页面与接口对照](docs/frontend/JSP-INTEGRATION.md) 适合边读代码边查看。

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
| `.\club.cmd verify` | 汇总报名、签到，检查重复、超员和审核记录 |
| `.\club.cmd backup` | 在个人目录的 backups 下生成时间戳 SQL 备份 |
| `.\club.cmd build` | 编译 Java 并生成 target/club.war |
| `.\club.cmd test` | 启动隔离测试库和验收 Tomcat，运行 Node 集成测试后关闭测试网站 |

网站地址为 `localhost:8080/club`。业务库为 `127.0.0.1:33306/jiye_club`。本机 3306 服务不参与安装或测试。运行 `.\club.cmd test` 需要 Node.js 22 或更高版本和 PATH 中的 mysql.exe，临时站点使用 18088，正常结束后自动回收本轮随机测试库和临时账号。

## 安装环境

准备 JDK 17 或更高版本、Tomcat 9 和 MySQL Server 8.0.16 或更高的 8.0 系列。将 JAVA_HOME、CATALINA_HOME 指向各自安装根目录。如 MySQL 不在 `C:\Program Files\MySQL\MySQL Server 8.0`，调整 `tools/database.ps1` 中的 MySqlHome。如需 Java 补全，请在自己的 `.vscode/settings.json` 中为 `java.project.referencedLibraries` 添加项目的 `src/main/webapp/WEB-INF/lib/*.jar` 和 Tomcat 的 `lib/servlet-api.jar`、`lib/tomcat-dbcp.jar`。用本地信任的项目副本运行 `.\club.cmd setup`，然后执行 `.\club.cmd start`。首次初始化需确保 33306 空闲。启动器用当前子进程的 RemoteSigned 策略运行本地 PowerShell 脚本，不改变系统策略。

本机配置、数据和备份都放在当前 Windows 用户的 `%LOCALAPPDATA%\JiyeClub` 中，复制源码时不要复制这个私有目录。同一电脑上的不同项目副本默认共用同一业务库。安装器和网站监听器共用 DatabaseInit，已有用户时保留用户和业务数据，不会重置口令。

## 在宝塔上首次部署

参考 [宝塔部署步骤](docs/technical/宝塔部署步骤.md) 和 [配置模板](docs/technical/app.properties.example)。执行 `.\club.cmd build` 生成 `target/club.war`。新建一个 MySQL 8 空库，设置专用数据库账号并在站点外的私有配置文件中填写首次登录信息，再部署 WAR。应用账号有 CREATE、REFERENCES 和增删改查权限时，首次连接可自动创建七张表。也可以先通过面板导入 [纯表结构](database/schema.sql)，然后让应用仅用增删改查权限启动。空站点无需导入业务备份。

## 从零开始使用

1. 管理员先改密，在“用户管理”新增一个角色为“社团负责人”的账号。
2. 在“社团管理”新增社团并指定刚才的负责人。没有可选负责人时页面会引导你进入用户管理。
3. 负责人登录，创建活动并提交审核。管理员通过后，学生可在报名期内报名。
4. 学生自行注册。报名、签到、任职申请和活动总结在实际操作后才会产生记录。

不同角色同时演示时请使用相互独立的浏览器会话。已过期的旧浏览器模拟数据不会自动导入网站。对外使用前请配置 HTTPS，限制数据库和 Tomcat 后端端口的访问范围。

## 分发内容

Gson 2.15.0 与 MySQL Connector/J 8.4.0 位于 `src/main/webapp/WEB-INF/lib`。Tomcat 提供 Servlet、JSP 及重打包的 DBCP 连接池。依赖来源和许可见 [第三方依赖](docs/technical/依赖说明.md)。

## 公开提交前检查

在项目目录运行 `git add --dry-run .` 预览新增文件。暂存后用 `git diff --cached --name-only` 和 `git diff --cached` 查看文件名和实际修改。用 `git ls-files -ci --exclude-standard` 查找已被跟踪、现在又被忽略的文件。若有输出，先核实再发布。

配置模板只保留空字段。在仓库外保存实际的数据库配置、管理员凭据、数据库备份、内部技术文档和管理后台截图。请勿用 `git add -f` 绕过忽略规则，也不要直接拖拽整个本机工作目录到网页。若凭据曾经上传，先更换凭据，再处理历史提交。
