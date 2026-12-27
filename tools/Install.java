import cn.jiye.DatabaseInit;
import cn.jiye.Passwords;
import java.nio.file.*;
import java.sql.*;
import java.util.Properties;

/** Windows 本地安装器。MySQL 管理凭据只用于安装和临时测试库，不进入 WAR。 */
public final class Install {
    private static final Path base = Path.of(System.getenv("LOCALAPPDATA"), "JiyeClub");

    private static Properties load(Path file) throws Exception {
        var p = new Properties();
        try (var reader=Files.newBufferedReader(file)) { p.load(reader); }
        return p;
    }

    public static void main(String[] args) throws Exception {
        var admin=load(base.resolve("mysql/admin.cnf"));
        Path configFile=base.resolve("app.properties");
        String url=load(configFile).getProperty("url");
        if (!url.startsWith("jdbc:mysql://127.0.0.1:33306/jiye_club?")) throw new IllegalStateException("Unexpected database URL");
        try (var c=DriverManager.getConnection(url,admin.getProperty("user"),admin.getProperty("password"));
             var q=c.createStatement()) {
            try (var r=q.executeQuery("SELECT @@port, @@datadir")) {
                if (!r.next() || r.getInt(1)!=33306 || !Files.isSameFile(Path.of(r.getString(2)),base.resolve("mysql/data")))
                    throw new IllegalStateException("Wrong MySQL instance");
            }
            if (args.length==0) {
                boolean created=DatabaseInit.initialize(c,configFile);
                System.out.println(created ? "First website administrator created." : "Existing accounts and records preserved.");
            } else if (args.length==2 && args[1].matches("jiyeqa[0-9a-f]{16}")) {
                testDatabase(q,url,args[0],args[1]);
            } else throw new IllegalArgumentException("Unexpected installer arguments.");
        }
    }

    // 每轮测试使用独立、一次性的数据库与用户，交给 Tomcat 从空库初始化。
    private static void testDatabase(Statement q,String url,String operation,String name) throws Exception {
        Path properties=base.resolve(name+".properties"), client=base.resolve(name+".cnf");
        String account="'"+name+"'@'127.0.0.1'";
        String jdbc=url.replace("/jiye_club?","/"+name+"?");
        if (operation.equals("--create-check")) {
            if (Files.exists(properties) || Files.exists(client)) throw new IllegalStateException("Test profile already exists.");
            String password=Passwords.random(32);
            q.execute("CREATE DATABASE "+name+" CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci");
            boolean userCreated=false;
            try {
                q.execute("CREATE USER "+account+" IDENTIFIED BY '"+password+"' REQUIRE SSL");
                userCreated=true;
                q.execute("GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,REFERENCES ON "+name+".* TO "+account);
                String setup="bootstrap.username=qa_"+Passwords.random(12)+"\nbootstrap.password="+Passwords.random(24)+"\n";
                Files.writeString(properties,"url="+jdbc+"\nusername="+name+"\npassword="+password+"\n"+setup, StandardOpenOption.CREATE_NEW);
                Files.writeString(client,"[client]\nhost=127.0.0.1\nport=33306\nprotocol=tcp\nssl-mode=REQUIRED\nuser="+name+
                    "\npassword="+password+"\ndatabase="+name+"\ndefault-character-set=utf8mb4\n",StandardOpenOption.CREATE_NEW);
            } catch (Exception e) {
                q.execute("DROP DATABASE "+name);
                if (userCreated) q.execute("DROP USER "+account);
                Files.deleteIfExists(properties);
                throw e;
            }
        } else if (operation.equals("--finish-check")) {
            var p=load(properties);
            if (!jdbc.equals(p.getProperty("url")) || !name.equals(p.getProperty("username")))
                throw new IllegalArgumentException("Refusing cleanup of an unrelated database.");
            q.execute("DROP DATABASE IF EXISTS "+name);
            q.execute("DROP USER IF EXISTS "+account);
            Files.deleteIfExists(client);
            Files.delete(properties);
            System.out.println("Removed isolated test database and profile.");
        } else throw new IllegalArgumentException("Unknown test operation.");
    }
}
