<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>用户管理 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/admin-directory.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/admin-directory.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="admin-users" data-role="admin">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">用户管理</h1>
        <button class="btn primary" id="add-entry" type="button">
          <span data-icon="plus" aria-hidden="true"></span>新增用户
        </button>
      </div>
      <form id="filters" class="directory-filters" role="search" data-endpoint="/admin/users">
        <label class="directory-search">
          <span data-icon="search" aria-hidden="true"></span>
          <input type="search" name="q" placeholder="搜索用户名、姓名或学号" aria-label="搜索用户名、姓名或学号">
        </label>
        <select name="role" aria-label="按用户角色筛选">
          <option value="">全部角色</option>
          <option value="student">注册学生</option>
          <option value="leader">社团负责人</option>
          <option value="admin">系统管理员</option>
        </select>
        <select name="status" aria-label="按账号状态筛选">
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

  <%-- JSP 接入时，账号由服务端创建；禁止回传密码和密码哈希。 --%>
  <template id="editor">
    <form class="desk-grid directory-editor" method="post" data-endpoint="/admin/users">
      <input type="hidden" name="id">
      <label class="field">用户名
        <input name="username" maxlength="50" required autocomplete="off" placeholder="用于登录的唯一账号">
      </label>
      <label class="field">姓名
        <input name="realName" maxlength="50" required placeholder="输入姓名">
      </label>
      <label class="field">用户角色
        <select name="role" required>
          <option value="student">注册学生</option>
          <option value="admin">系统管理员</option>
        </select>
      </label>
      <label class="field">学号
        <input name="studentNo" maxlength="30" required placeholder="输入唯一学号">
      </label>
      <label class="field">初始密码
        <input name="password" type="password" autocomplete="new-password" required minlength="8" maxlength="128" placeholder="8 至 128 个字符">
      </label>
      <p class="desk-note" data-account-note>学生可在「社团申请」提交建社或接任申请。审批通过后，该学生账号即可管理对应社团。</p>
      <div class="actions">
        <button type="button" class="btn" data-cancel>取消</button>
        <button type="submit" class="btn primary">保存用户</button>
      </div>
    </form>
  </template>

  <template id="transfer">
    <form class="desk-grid directory-editor" method="post" data-endpoint="/admin/users">
      <p class="desk-note warn" data-managed></p>
      <label class="field desk-wide">接替负责人
        <select name="leaderId" required>
          <option value="">选择接替人</option>
        </select>
      </label>
      <div class="actions">
        <button type="button" class="btn" data-cancel>返回</button>
        <button type="submit" class="btn danger">确认移交并停用</button>
      </div>
    </form>
  </template>
</body>
</html>
