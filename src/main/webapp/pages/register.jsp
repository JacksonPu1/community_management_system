<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>学生注册 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/public.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/auth.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="register">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="auth-page">
    <section class="auth-ticket reveal" aria-labelledby="heading">
      <div class="auth-picture">
        <img src="${pageContext.request.contextPath}/assets/images/outdoors.webp" alt="">
        <div class="auth-stub">
          <strong>加入集野</strong>
          <span>注册后可报名社团活动</span>
        </div>
      </div>
      <div class="auth-body">
        <h1 id="heading" class="marker">学生注册</h1>
        <p class="hint">账号保存在本机，请使用虚构的姓名、学号与密码。</p>
        <form id="credentials" method="post" data-endpoint="/register" novalidate autocomplete="off">
          <label class="field">用户名
            <input name="username" type="text" maxlength="50" required placeholder="请输入用户名" autocomplete="off">
          </label>
          <label class="field">姓名
            <input name="realName" maxlength="50" required placeholder="请输入姓名">
          </label>
          <label class="field">学号
            <input name="studentNo" maxlength="30" required placeholder="请输入学号">
          </label>
          <div class="field">
            <label for="password">密码</label>
            <div class="password-wrap">
              <input id="password" name="password" type="password" required autocomplete="new-password" minlength="8" maxlength="128" placeholder="请设置 8 至 128 个字符的密码">
              <button type="button" id="show-password" aria-label="显示密码" aria-pressed="false" aria-controls="password">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.25"/><path class="slash" d="M4 4L20 20"/>
                </svg>
              </button>
            </div>
          </div>
          <button class="btn primary full" type="submit">注册并登录 <span data-icon="right"></span></button>
        </form>
        <p class="center"><a class="link" id="switch-auth" href="${pageContext.request.contextPath}/pages/login.jsp">已有账号，去登录</a></p>

      </div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
