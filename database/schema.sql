-- 集野，MySQL 8.0.16+。在空库中按顺序执行；重复执行不清空现有记录。
CREATE TABLE IF NOT EXISTS users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    real_name VARCHAR(50) NOT NULL,
    student_no VARCHAR(30) UNIQUE,
    role VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
    leader_club_id BIGINT NULL,
    is_leader BOOLEAN GENERATED ALWAYS AS (leader_club_id IS NOT NULL) STORED,
    auth_version INT NOT NULL DEFAULT 1,
    version INT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_user_role CHECK (role IN ('STUDENT','ADMIN')),
    CONSTRAINT chk_user_leader CHECK (NOT is_leader OR (role='STUDENT' AND status='ACTIVE')),
    CHECK (role <> 'STUDENT' OR student_no IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS clubs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    category VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    contact VARCHAR(100) NOT NULL,
    leader_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
    version INT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_club_leader (id,leader_id),
    FOREIGN KEY (leader_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 主社团必须属于本人。兼任的其他社团按 clubs.leader_id 查询，与报名记录无关。
-- 先建两张表，再补反向外键。重复导入时跳过已存在的外键。
SET @jiye_fk_sql = IF(
    EXISTS (SELECT 1 FROM information_schema.REFERENTIAL_CONSTRAINTS
             WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='users'
               AND CONSTRAINT_NAME='fk_user_leader_club'),
    'DO 0',
    'ALTER TABLE users ADD CONSTRAINT fk_user_leader_club FOREIGN KEY (leader_club_id,id) REFERENCES clubs(id,leader_id)'
);
PREPARE jiye_fk FROM @jiye_fk_sql;
EXECUTE jiye_fk;
DEALLOCATE PREPARE jiye_fk;

CREATE TABLE IF NOT EXISTS activities (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    club_id BIGINT NOT NULL,
    title VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(200) NOT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    signup_start DATETIME NOT NULL,
    signup_deadline DATETIME NOT NULL,
    capacity INT NOT NULL CHECK (capacity > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
      CHECK (status IN ('DRAFT','PENDING','PUBLISHED','REJECTED','CANCELLED')),
    revision INT NOT NULL DEFAULT 0,
    version INT NOT NULL DEFAULT 1,
    edited BOOLEAN NOT NULL DEFAULT FALSE,
    cover_index TINYINT NOT NULL DEFAULT 0 CHECK (cover_index BETWEEN 0 AND 6),
    created_by BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_activity_times CHECK (
        signup_start < signup_deadline AND signup_deadline <= start_time AND start_time < end_time
    ),
    INDEX idx_activity_status_start (status, start_time),
    INDEX idx_club_status (club_id, status),
    FOREIGN KEY (club_id) REFERENCES clubs(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS registrations (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    activity_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'REGISTERED' CHECK (status IN ('REGISTERED','CANCELLED','PRESENT')),
    registered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    checked_in_at DATETIME,
    checked_in_by BIGINT,
    cancelled_at DATETIME,
    UNIQUE KEY uq_activity_student (activity_id,student_id),
    INDEX idx_member_status (student_id,status),
    INDEX idx_roster (activity_id,status),
    FOREIGN KEY (activity_id) REFERENCES activities(id),
    FOREIGN KEY (student_id) REFERENCES users(id),
    FOREIGN KEY (checked_in_by) REFERENCES users(id),
    CHECK ((status='PRESENT') = (checked_in_at IS NOT NULL)),
    CHECK ((status='CANCELLED') = (cancelled_at IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS activity_reviews (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    activity_id BIGINT NOT NULL,
    revision INT NOT NULL,
    reviewer_id BIGINT NOT NULL,
    result VARCHAR(20) NOT NULL CHECK (result IN ('APPROVED','REJECTED')),
    comment VARCHAR(500) NOT NULL DEFAULT '',
    reviewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_review_revision (activity_id,revision),
    FOREIGN KEY (activity_id) REFERENCES activities(id),
    FOREIGN KEY (reviewer_id) REFERENCES users(id),
    CHECK (result='APPROVED' OR CHAR_LENGTH(TRIM(comment))>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leader_applications (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    student_id BIGINT NOT NULL,
    club_id BIGINT NULL,
    prior_leader_id BIGINT NULL,
    proposed_name VARCHAR(100),
    proposed_category VARCHAR(50),
    proposed_description TEXT,
    proposed_contact VARCHAR(100),
    reason VARCHAR(300) NOT NULL,
    plan VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','APPROVED','REJECTED','WITHDRAWN')),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    withdrawn_at DATETIME,
    reviewer_id BIGINT,
    reviewed_at DATETIME,
    comment VARCHAR(300) NOT NULL DEFAULT '',
    pending_student BIGINT GENERATED ALWAYS AS
        (IF(status='PENDING',student_id,NULL)) STORED,
    UNIQUE KEY uq_pending_student (pending_student),
    INDEX idx_applications (status,created_at),
    FOREIGN KEY (student_id) REFERENCES users(id),
    FOREIGN KEY (club_id) REFERENCES clubs(id),
    FOREIGN KEY (prior_leader_id) REFERENCES users(id),
    CHECK (
        (proposed_name IS NULL AND club_id IS NOT NULL AND prior_leader_id IS NOT NULL)
        OR (proposed_name IS NOT NULL AND proposed_category IS NOT NULL AND prior_leader_id IS NULL
            AND ((status='APPROVED') = (club_id IS NOT NULL)))
    ),
    FOREIGN KEY (reviewer_id) REFERENCES users(id),
    CHECK (status<>'REJECTED' OR CHAR_LENGTH(TRIM(comment))>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS activity_summaries (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    activity_id BIGINT NOT NULL UNIQUE,
    summary TEXT NOT NULL,
    submitted_by BIGINT NOT NULL,
    submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version INT NOT NULL DEFAULT 1,
    FOREIGN KEY (activity_id) REFERENCES activities(id),
    FOREIGN KEY (submitted_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
