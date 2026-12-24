<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>负责人申请 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/admin-review.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/admin-applications.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/leadership.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/admin-applications.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="admin-applications" data-role="admin">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">负责人申请</h1>
        <label class="admin-search">
          <span data-icon="search" aria-hidden="true"></span>
          <input type="search" id="search" name="q" placeholder="搜索姓名、学号或社团" aria-label="搜索姓名、学号或社团">
        </label>
      </div>
      <dl class="desk-total overview" id="application-counts" aria-label="全部申请概览"></dl>
      <div class="desk-tabs" id="application-filters" role="group" aria-label="申请状态"></div>
      <div id="application-list" data-endpoint="/admin/leader-applications" aria-live="polite"></div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
  <template id="application-review">
    <form id="review" method="post" data-endpoint="/admin/leader-applications/review">
      <input name="applicationId" type="hidden">
      <label class="field">审核意见
        <textarea name="comment" rows="3" maxlength="300" placeholder="驳回时请说明原因，最多 300 字"></textarea>
      </label>
      <p class="field-error" role="alert"></p>
      <div class="actions">
        <button type="submit" name="decision" value="已驳回" class="btn danger">驳回</button>
        <button type="submit" name="decision" value="已通过" class="btn primary">通过申请</button>
      </div>
    </form>
  </template>
</body>
</html>
