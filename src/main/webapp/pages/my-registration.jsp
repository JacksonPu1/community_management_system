<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>我的报名 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/public.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/registration.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/mine.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="my-registration" data-role="student">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="my-tickets" data-endpoint="/my/registrations">
    <div class="mine-head">
      <h1 class="marker">我的报名</h1>
      <span class="hint account"><span data-icon="user"></span><span id="account"></span></span>
    </div>
    <div class="mine-filters" role="group" aria-label="按行程筛选" hidden>
      <button type="button" data-state="all" aria-pressed="true">全部<span></span></button>
      <button type="button" data-state="active" aria-pressed="false">待参加<span></span></button>
      <button type="button" data-state="past" aria-pressed="false">历史记录<span></span></button>
    </div>
    <section id="records" aria-live="polite" aria-label="报名记录"></section>
    <template id="record">
      <article class="mineRow">
        <div class="mine-art"><img alt=""></div>
        <div class="mineBody">
          <span class="status"></span>
          <h2></h2>
          <p class="mine-meta"><time></time><span></span></p>
          <p class="checked" hidden></p>
        </div>
        <div class="mine-stub">
          <strong class="day" aria-hidden="true"></strong>
          <div class="actions"></div>
        </div>
      </article>
    </template>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
