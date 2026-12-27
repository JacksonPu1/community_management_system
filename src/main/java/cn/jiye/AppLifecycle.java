package cn.jiye;

import java.nio.file.*;
import java.sql.*;
import java.util.Properties;
import javax.servlet.*;
import javax.servlet.annotation.WebListener;
import org.apache.tomcat.dbcp.dbcp2.BasicDataSource;

/** 一个 Web 应用持有一个连接池。配置文件不在应用目录或 WAR 内。 */
@WebListener
public final class AppLifecycle implements ServletContextListener {
    private BasicDataSource pool;
    // 首次连接失败时保留连接池。数据库恢复后，下一次请求会重试，初始化成功前不能注册或登录。
    static void prepare(ServletContext context, Connection conn) throws SQLException {
        if (context.getAttribute("jiye.ready") != null) return;
        boolean created=DatabaseInit.initialize(conn,(Path)context.getAttribute("jiye.configFile"));
        context.setAttribute("jiye.ready",Boolean.TRUE);
        context.log(created ? "Jiye initialized with its first website administrator." : "Jiye database ready. Existing accounts kept.");
    }

    @Override public void contextInitialized(ServletContextEvent event) {
        var context = event.getServletContext();
        var defaults = Path.of(System.getenv().getOrDefault("LOCALAPPDATA",System.getProperty("user.home")), "JiyeClub","app.properties");
        Path file = Path.of(System.getProperty("jiye.config",defaults.toString()));
        Properties config = new Properties();
        try (var reader = Files.newBufferedReader(file)) {
            config.load(reader);
            pool = new BasicDataSource();
            pool.setDriverClassLoader(getClass().getClassLoader());
            pool.setDriverClassName("com.mysql.cj.jdbc.Driver");
            pool.setUrl(config.getProperty("url"));
            pool.setUsername(config.getProperty("username"));
            pool.setPassword(config.getProperty("password"));
            pool.setMaxTotal(12);
            pool.setMaxIdle(5);
            pool.setMaxWait(java.time.Duration.ofSeconds(6));
            pool.setValidationQuery("SELECT 1");
            pool.setValidationQueryTimeout(java.time.Duration.ofSeconds(3));
            pool.setTestOnBorrow(true);
            pool.setDefaultTransactionIsolation(Connection.TRANSACTION_READ_COMMITTED);
            pool.setConnectionInitSqls(java.util.List.of("SET time_zone = '+08:00'","SET SESSION innodb_lock_wait_timeout = 6"));
            context.setAttribute("jiye.configFile",file);
            context.setAttribute("jiye.pool",pool);
            try (Connection c=pool.getConnection()) {
                prepare(context,c);
            } catch (SQLException ex) {
                context.log("Jiye initialization failed. Check bootstrap settings and database permissions. Will retry on request.",ex);
            }
        } catch (Exception error) {
            context.log("Cannot read Jiye database settings from "+file,error);
        }
    }
    @Override public void contextDestroyed(ServletContextEvent event) {
        try { if (pool != null) pool.close(); }
        catch (SQLException ex) { event.getServletContext().log("Error closing pool",ex); }
        var loader = getClass().getClassLoader();
        DriverManager.drivers().filter(d -> d.getClass().getClassLoader()==loader).forEach(d -> {
            try { DriverManager.deregisterDriver(d); }
            catch (SQLException ex) { event.getServletContext().log("Error releasing JDBC driver",ex); }
        });
        com.mysql.cj.jdbc.AbandonedConnectionCleanupThread.checkedShutdown();
    }
}
