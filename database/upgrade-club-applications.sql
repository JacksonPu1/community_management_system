-- 仅用于原版七表旧站。停站并备份后，在选定的项目库中一次执行整个脚本。
-- 使用同一个维护连接，需 DML、CREATE、ALTER、REFERENCES 和 CREATE TEMPORARY TABLES 权限。
-- 遇错须停止执行，不可用 --force。MySQL 的 DDL 会自动提交，中途失败应先恢复备份。
-- 新库直接导入 schema.sql。升级后运行 verify.sql 核对，再启动新版本。
--
-- 有结果时先核实人员。旧负责人须补齐本人的真实、唯一学号。
-- 已有同一人的学生账号时先核对并合并其业务关系，不要伪造学号。
-- 所有社团都应归属已启用的学生或旧负责人，包括暂停运行的社团。
SELECT u.id AS account_without_student_no
  FROM users u
 WHERE u.role IN ('STUDENT','LEADER') AND COALESCE(TRIM(u.student_no),'')='';
SELECT c.id AS club_to_reassign,c.leader_id
  FROM clubs c LEFT JOIN users u ON u.id=c.leader_id
 WHERE u.id IS NULL OR u.role NOT IN ('STUDENT','LEADER') OR u.status<>'ACTIVE';

-- 原版角色约束通常叫 users_chk_1，依据列名和三个枚举值定位，兼容字符集前缀及转义引号。
SET @jiye_old_role_check=(
    SELECT MIN(t.CONSTRAINT_NAME)
      FROM information_schema.TABLE_CONSTRAINTS t
      JOIN information_schema.CHECK_CONSTRAINTS k
        ON k.CONSTRAINT_SCHEMA=t.CONSTRAINT_SCHEMA AND k.CONSTRAINT_NAME=t.CONSTRAINT_NAME
     WHERE t.CONSTRAINT_SCHEMA=DATABASE() AND t.TABLE_NAME='users' AND t.CONSTRAINT_TYPE='CHECK'
       AND LOWER(k.CHECK_CLAUSE) LIKE '%role%'
       AND UPPER(k.CHECK_CLAUSE) LIKE '%STUDENT%'
       AND UPPER(k.CHECK_CLAUSE) LIKE '%LEADER%'
       AND UPPER(k.CHECK_CLAUSE) LIKE '%ADMIN%'
    HAVING COUNT(*)=1
);

-- 先检查旧结构和人员数据。任何一项不满足即触发具名检查错误，不改业务表。
CREATE TEMPORARY TABLE IF NOT EXISTS jiye_upgrade_checks (
    legacy_schema BOOLEAN NOT NULL,
    accounts_ready BOOLEAN NOT NULL,
    CONSTRAINT chk_jiye_expected_original_schema CHECK (legacy_schema=1),
    CONSTRAINT chk_jiye_fix_student_numbers_and_club_leaders CHECK (accounts_ready=1)
);
INSERT INTO jiye_upgrade_checks (legacy_schema,accounts_ready)
SELECT @jiye_old_role_check IS NOT NULL
   AND (SELECT COUNT(*) FROM information_schema.TABLES
         WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'
           AND TABLE_NAME IN ('users','clubs','activities','registrations','activity_reviews',
                              'leader_applications','activity_summaries'))=7
   AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA=DATABASE() AND (
                       (TABLE_NAME='users' AND COLUMN_NAME IN ('leader_club_id','is_leader'))
                       OR (TABLE_NAME='leader_applications' AND COLUMN_NAME='proposed_name'))),
       NOT EXISTS (SELECT 1 FROM users WHERE role IN ('STUDENT','LEADER') AND COALESCE(TRIM(student_no),'')='')
   AND NOT EXISTS (SELECT 1 FROM clubs c LEFT JOIN users u ON u.id=c.leader_id
                    WHERE u.id IS NULL OR u.role NOT IN ('STUDENT','LEADER') OR u.status<>'ACTIVE');

ALTER TABLE clubs ADD UNIQUE KEY uq_club_leader (id,leader_id);
ALTER TABLE users
    ADD COLUMN leader_club_id BIGINT NULL AFTER status,
    ADD COLUMN is_leader BOOLEAN GENERATED ALWAYS AS (leader_club_id IS NOT NULL) STORED AFTER leader_club_id,
    ADD CONSTRAINT chk_user_leader CHECK (NOT is_leader OR (role='STUDENT' AND status='ACTIVE')),
    ADD CONSTRAINT fk_user_leader_club FOREIGN KEY (leader_club_id,id) REFERENCES clubs(id,leader_id);

-- 保留账号、凭据和报名。兼任时以最早的社团为主，其余归属仍保存在 clubs。
-- 无任职的旧负责人迁为普通学生，更新权限版本使原会话失效。
UPDATE users u LEFT JOIN (
    SELECT leader_id,MIN(id) AS primary_club FROM clubs GROUP BY leader_id
) c ON c.leader_id=u.id
   SET u.role='STUDENT',u.leader_club_id=c.primary_club,
       u.auth_version=u.auth_version+1,u.version=u.version+1
 WHERE u.role='LEADER' OR c.primary_club IS NOT NULL;

SET @jiye_role_sql=CONCAT(
    'ALTER TABLE users DROP CHECK `',REPLACE(@jiye_old_role_check,'`','``'),
    '`, ADD CONSTRAINT chk_user_role CHECK (role IN (''STUDENT'',''ADMIN''))'
);
PREPARE jiye_role FROM @jiye_role_sql;
EXECUTE jiye_role;
DEALLOCATE PREPARE jiye_role;

-- 已有申请保持原社团及原负责人，新增的建社申请在批准前没有社团编号。
ALTER TABLE leader_applications
    MODIFY COLUMN club_id BIGINT NULL,
    MODIFY COLUMN prior_leader_id BIGINT NULL,
    ADD COLUMN proposed_name VARCHAR(100) AFTER prior_leader_id,
    ADD COLUMN proposed_category VARCHAR(50) AFTER proposed_name,
    ADD COLUMN proposed_description TEXT AFTER proposed_category,
    ADD COLUMN proposed_contact VARCHAR(100) AFTER proposed_description,
    ADD CHECK (
        (proposed_name IS NULL AND club_id IS NOT NULL AND prior_leader_id IS NOT NULL)
        OR (proposed_name IS NOT NULL AND proposed_category IS NOT NULL AND prior_leader_id IS NULL
            AND ((status='APPROVED') = (club_id IS NOT NULL)))
    );
