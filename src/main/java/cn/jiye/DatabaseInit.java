package cn.jiye;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import java.util.*;

/** 只负责首次建表和空库的首个站点账号。普通启动不清理、不重置、不提升任何已有账号。 */
public final class DatabaseInit {
    private static final Set<String> TABLES = Set.of("users","clubs","activities","registrations",
        "activity_reviews","leader_applications","activity_summaries");
    private DatabaseInit() {}

    private static void prepareTables(Connection c) throws SQLException {
        var existing = new HashSet<String>();
        try (var q=c.createStatement(); var r=q.executeQuery("""
             SELECT TABLE_NAME FROM information_schema.TABLES
              WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'
             """)) {
            while (r.next()) existing.add(r.getString(1));
        }
        // 预先导入过结构的站点无需 CREATE 权限。对非项目数据库拒绝主动建表。
        if (existing.containsAll(TABLES)) {
            try (var q=c.createStatement(); var r=q.executeQuery("""
                SELECT EXISTS (SELECT 1 FROM information_schema.COLUMNS
                                WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='is_leader')
                   AND EXISTS (SELECT 1 FROM information_schema.COLUMNS
                                WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leader_applications' AND COLUMN_NAME='proposed_name')
                   AND EXISTS (SELECT 1 FROM information_schema.REFERENTIAL_CONSTRAINTS
                                WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='users' AND CONSTRAINT_NAME='fk_user_leader_club')
                """)) {
                if (!r.next() || !r.getBoolean(1))
                    throw new SQLException("Incomplete Jiye schema. For a legacy site, back up and run database/upgrade-club-applications.sql before starting.");
            }
            return;
        }
        if (!TABLES.containsAll(existing))
            throw new SQLException("Use an empty Jiye database or import database/schema.sql first.");
        try (var in=DatabaseInit.class.getResourceAsStream("schema.sql"); var q=c.createStatement()) {
            if (in==null) throw new SQLException("Missing schema.sql. Rebuild the WAR with club.cmd build.");
            String ddl=new String(in.readAllBytes(),StandardCharsets.UTF_8).replaceAll("(?m)^--.*$","");
            for (String sql:ddl.split(";\\s*(?:\\r?\\n|$)")) {
                if (!sql.isBlank()) q.execute(sql);
            }
        } catch (IOException ex) {throw new SQLException("Cannot read schema.sql",ex);}
    }

    /** 使用独立的自动提交连接执行。跨进程锁避免两个 Tomcat 在同一空库并行安装。 */
    public static boolean initialize(Connection c, Path configFile) throws SQLException {
        if (!c.getAutoCommit() || c.getCatalog()==null || c.getCatalog().isBlank())
            throw new SQLException("A separate connection to the selected Jiye database is required.");
        String key="jiye:init:"+c.getCatalog();
        key=key.substring(0,Math.min(key.length(),64));
        try (var q=c.prepareStatement("SELECT GET_LOCK(?, 15)")) {
            q.setString(1,key);
            try (var r=q.executeQuery()) {
                if (!r.next() || r.getInt(1)!=1) throw new SQLException("Another Jiye instance is initializing.");
            }
        }
        try {
            prepareTables(c);
            try (var q=c.createStatement(); var r=q.executeQuery("SELECT 1 FROM users LIMIT 1")) {
                if (r.next()) return false;
            }
            // 仅在用户表为空时读取站点自己的初始化凭据。普通重启不依赖这两个配置项。
            Properties settings=new Properties();
            try (var reader=Files.newBufferedReader(configFile)) {
                settings.load(reader);
            } catch (IOException | IllegalArgumentException ex) {
                throw new SQLException("Cannot read the private Jiye bootstrap configuration.","08001",ex);
            }
            String username=settings.getProperty("bootstrap.username","").strip();
            String password=settings.getProperty("bootstrap.password","");
            if (!username.matches("[\\p{L}\\p{N}_.@-]+") || username.length()>50 ||
                password.isBlank() || password.length()<12 || password.length()>128 ||
                password.indexOf('\0')>=0 || password.equals(settings.getProperty("password"))) {
                throw new SQLException("Empty user table. Configure bootstrap.username and a separate "+
                    "bootstrap.password (12-128 characters) in the private settings file.","08001");
            }
            try (var q=c.prepareStatement("""
                INSERT INTO users(username,real_name,password_hash,role,status)
                SELECT ?,?,?,'ADMIN','ACTIVE'
                  FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM users)
                """)) {
                q.setString(1,username);
                q.setString(2,username);
                q.setString(3,Passwords.hash(password));
                return q.executeUpdate()==1;
            }
        } finally {
            try (var q=c.prepareStatement("SELECT RELEASE_LOCK(?)")) {
                q.setString(1,key);
                q.execute();
            }
        }
    }
}
