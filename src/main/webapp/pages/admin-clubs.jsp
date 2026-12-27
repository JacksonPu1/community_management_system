<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>社团管理 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/admin-directory.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/admin-directory.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="admin-clubs" data-role="admin">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">社团管理</h1>
        <button class="btn primary" id="add-entry" type="button">
          <span data-icon="plus" aria-hidden="true"></span>新增社团
        </button>
      </div>
      <form id="filters" class="directory-filters" role="search" data-endpoint="/admin/clubs">
        <label class="directory-search">
          <span data-icon="search" aria-hidden="true"></span>
          <input type="search" name="q" placeholder="搜索社团或负责人" aria-label="搜索社团或负责人">
        </label>
        <select name="category" aria-label="按社团类别筛选">
          <option value="">全部类别</option>
        </select>
        <select name="status" aria-label="按社团状态筛选">
          <option value="">全部状态</option>
          <option value="active">已启用</option>
          <option value="inactive">已停用</option>
        </select>
        <button type="button" class="link" id="clear-filters">清除筛选</button>
      </form>
      <div id="directory" aria-live="polite"></div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>

  <%-- JSP 接入时将新增、编辑与启停操作提交给 /admin/clubs，服务端复核学生身份、账号及申请状态。 --%>
  <template id="editor">
    <form class="desk-grid directory-editor" method="post" data-endpoint="/admin/clubs">
      <input type="hidden" name="id">
      <label class="field">社团名称
        <input name="name" required maxlength="100" placeholder="输入社团名称">
      </label>
      <label class="field">社团类别
        <select name="category" required>
          <option value="">请选择类别</option>
        </select>
      </label>
      <label class="field">社团负责人
        <select name="leaderId" required>
          <option value="">选择已有学生账号</option>
        </select>
      </label>
      <label class="field">联系方式
        <input name="contact" maxlength="100" placeholder="邮箱、电话或办公地点">
      </label>
      <fieldset class="desk-grid desk-wide" data-new-leader hidden disabled>
        <legend>新建学生账号并任命为负责人</legend>
        <label class="field">负责人姓名
          <input name="realName" required maxlength="50" placeholder="输入学生姓名">
        </label>
        <label class="field">学号
          <input name="studentNo" required maxlength="30" placeholder="输入唯一学号">
        </label>
        <label class="field">用户名
          <input name="username" required maxlength="50" autocomplete="off" placeholder="用于登录的唯一账号">
        </label>
        <label class="field">初始密码
          <input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="8 至 128 个字符">
        </label>
      </fieldset>
      <p class="hint desk-wide" data-pending hidden>有待审申请的学生暂不可选，请先处理<a class="link" href="${pageContext.request.contextPath}/pages/admin-applications.jsp">社团申请</a>。</p>
      <label class="field desk-wide">社团简介
        <textarea name="description" rows="3" maxlength="4000" placeholder="介绍社团方向和日常活动"></textarea>
      </label>
      <div class="actions">
        <button type="button" class="btn" data-cancel>取消</button>
        <button type="submit" class="btn primary">保存社团</button>
      </div>
    </form>
  </template>
</body>
</html>
