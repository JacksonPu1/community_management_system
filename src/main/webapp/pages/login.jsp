<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>登录 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/public.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/auth.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="login">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="auth-page">
    <section class="auth-ticket reveal" aria-labelledby="heading">
      <div class="auth-picture">
        <img src="${pageContext.request.contextPath}/assets/images/stargazing.webp" alt="">
        <div class="auth-stub">
          <strong>山野观星夜</strong>
          <span>天文社　·　北山观景台</span>
        </div>
      </div>
      <div class="auth-body">
        <h1 id="heading" class="marker">登录集野</h1>
        <form id="credentials" method="post" data-endpoint="/login" novalidate>
          <div class="login-roles" role="radiogroup" aria-label="登录身份" aria-describedby="role-hint">
            <label><input type="radio" name="role" value="student" checked><span><i data-icon="user"></i>学生</span></label>
            <label><input type="radio" name="role" value="leader"><span><i data-icon="building"></i>负责人</span></label>
            <label><input type="radio" name="role" value="admin"><span><i data-icon="grid"></i>管理员</span></label>
          </div>
          <p class="hint" id="role-hint" aria-live="polite">报名校园活动，查看报名与签到记录。</p>
          <label class="field">用户名
            <input name="username" type="text" maxlength="50" required placeholder="请输入用户名" autocomplete="username">
          </label>
          <div class="field">
            <label for="password">密码</label>
            <div class="password-wrap">
              <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="请输入密码">
              <button type="button" id="show-password" aria-label="显示密码" aria-pressed="false" aria-controls="password">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.25"/><path class="slash" d="M4 4L20 20"/>
                </svg>
              </button>
            </div>
          </div>
          <button class="btn primary full" type="submit">登录 <span data-icon="right"></span></button>
        </form>
        <div class="auth-links">
          <a class="link" id="switch-auth" href="${pageContext.request.contextPath}/pages/register.jsp">注册学生账号</a>
          <a class="link" id="apply-path" href="${pageContext.request.contextPath}/pages/login.jsp?next=leader-apply" hidden>申请成为社团负责人</a>
          <a class="link" id="guest-path" href="${pageContext.request.contextPath}/index.jsp">以游客身份浏览<span data-icon="right"></span></a>
        </div>
      </div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
