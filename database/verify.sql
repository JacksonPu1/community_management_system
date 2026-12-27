-- 在独立实例的 jiye_club 库中运行。以下查询均只读。
SELECT DATABASE() AS current_schema, @@port AS server_port, NOW() AS business_time;
SELECT 'users' AS object_name, COUNT(*) AS total FROM users
UNION ALL SELECT 'clubs',COUNT(*) FROM clubs
UNION ALL SELECT 'activities',COUNT(*) FROM activities
UNION ALL SELECT 'registrations',COUNT(*) FROM registrations
UNION ALL SELECT 'activity_reviews',COUNT(*) FROM activity_reviews
UNION ALL SELECT 'leader_applications',COUNT(*) FROM leader_applications
UNION ALL SELECT 'activity_summaries',COUNT(*) FROM activity_summaries;

-- 以活动为单位，取消报名不占名额。已取消活动保留明细，但汇总时排除。
SELECT a.id, a.title, a.status, a.capacity,
       COUNT(CASE WHEN r.status IN ('REGISTERED','PRESENT') THEN 1 END) AS registered,
       COUNT(CASE WHEN r.status='PRESENT' THEN 1 END) AS present,
       ROUND(100.0 * COUNT(CASE WHEN r.status='PRESENT' THEN 1 END)
             / NULLIF(COUNT(CASE WHEN r.status IN ('REGISTERED','PRESENT') THEN 1 END),0),1) AS pct
  FROM activities a LEFT JOIN registrations r ON r.activity_id=a.id
 GROUP BY a.id,a.title,a.status,a.capacity ORDER BY a.id;

-- 汇总与管理员统计页比对。没有报名时比率为 NULL，页面显示破折号。
SELECT COUNT(*) AS registered, COALESCE(SUM(r.status='PRESENT'),0) AS present,
       ROUND(100.0*SUM(r.status='PRESENT')/NULLIF(COUNT(*),0),1) AS pct
  FROM activities a JOIN registrations r ON r.activity_id=a.id
 WHERE a.status<>'CANCELLED' AND r.status IN ('REGISTERED','PRESENT');

-- 以下查询正常时都应返回空集。任职依据是社团归属，参加活动不产生任职。
SELECT u.id,u.role,u.status,u.is_leader,u.leader_club_id
  FROM users u LEFT JOIN clubs c ON c.id=u.leader_club_id AND c.leader_id=u.id
 WHERE u.role NOT IN ('STUDENT','ADMIN')
    OR u.is_leader <> (u.leader_club_id IS NOT NULL)
    OR (u.is_leader AND (c.id IS NULL OR u.role<>'STUDENT' OR u.status<>'ACTIVE'));
SELECT c.id AS club_id,c.leader_id
  FROM clubs c LEFT JOIN users u ON u.id=c.leader_id
 WHERE u.id IS NULL OR NOT u.is_leader OR u.role<>'STUDENT' OR u.status<>'ACTIVE';
SELECT a.id,a.status,a.club_id
  FROM leader_applications a
 WHERE a.proposed_name IS NOT NULL AND ((a.status='APPROVED') <> (a.club_id IS NOT NULL));

SELECT activity_id,student_id,COUNT(*) AS copies
  FROM registrations GROUP BY activity_id,student_id HAVING COUNT(*)>1;
SELECT a.id,a.title,a.capacity,COUNT(*) AS registered
  FROM activities a JOIN registrations r ON a.id=r.activity_id
 WHERE r.status IN ('REGISTERED','PRESENT')
 GROUP BY a.id,a.title,a.capacity HAVING COUNT(*)>a.capacity;
SELECT a.id,a.title,a.revision,a.status FROM activities a
  LEFT JOIN activity_reviews v ON a.id=v.activity_id AND a.revision=v.revision
 WHERE (a.status='PUBLISHED' AND COALESCE(v.result,'')<>'APPROVED')
    OR (a.status='REJECTED' AND COALESCE(v.result,'')<>'REJECTED');
