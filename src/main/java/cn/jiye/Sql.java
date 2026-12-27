package cn.jiye;

import java.sql.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import javax.servlet.ServletContext;
import javax.sql.DataSource;

/** DAO 公共操作。一次事务中的所有查询和更新复用同一个 JDBC 连接。 */
final class Sql {
    static final DateTimeFormatter MINUTE=DateTimeFormatter.ofPattern("uuuu-MM-dd'T'HH:mm");
    static final ZoneId ZONE=ZoneId.of("Asia/Shanghai");
    static LocalDateTime now() { return LocalDateTime.now(ZONE); }
    static String stamp() { return now().format(MINUTE); }
    static Row row(Object... kv) {
        Row r=new Row();
        for(int i=0;i<kv.length;i+=2) r.put((String)kv[i],kv[i+1]);
        return r;
    }
    interface Work<T> { T run(Sql db) throws SQLException; }

    static <T> T transaction(ServletContext context, boolean write, Work<T> fn) throws SQLException {
        var pool=(DataSource)context.getAttribute("jiye.pool");
        if(pool==null) throw new SQLException("Jiye datasource not configured","08001");
        try(Connection conn=pool.getConnection()) {
            AppLifecycle.prepare(context,conn);
            // 读取列表与汇总时使用同一快照；写操作在获取行锁后读取最新数据。
            if (!write) conn.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
            conn.setAutoCommit(false);
            try {
                T result=fn.run(new Sql(conn));
                conn.commit();
                return result;
            } catch(SQLException|RuntimeException ex) {
                try {conn.rollback();} catch(SQLException rollback) {ex.addSuppressed(rollback);}
                throw ex;
            } finally {
                conn.setAutoCommit(true);
                if (!write) conn.setTransactionIsolation(Connection.TRANSACTION_READ_COMMITTED);
            }
        }
    }
    private final Connection conn;
    private Sql(Connection conn) {this.conn=conn;}
    private PreparedStatement prepare(String sql, int keys, Object... params) throws SQLException {
        PreparedStatement p=conn.prepareStatement(sql,keys);
        try {
            for(int i=0;i<params.length;i++) p.setObject(i+1,params[i]);
            return p;
        } catch(SQLException e) {p.close(); throw e;}
    }
    List<Row> list(String sql,Object... params) throws SQLException {
        try(var p=prepare(sql,Statement.NO_GENERATED_KEYS,params); var r=p.executeQuery()) {
            ResultSetMetaData meta=r.getMetaData();
            List<Row> rows=new ArrayList<>();
            while(r.next()) {
                Row item=new Row();
                for(int i=1;i<=meta.getColumnCount();i++) {
                    Object val=r.getObject(i);
                    if (val instanceof LocalDateTime t) val=t.format(MINUTE);
                    if (val instanceof Timestamp ts) val=r.getObject(i,LocalDateTime.class).format(MINUTE);
                    item.put(meta.getColumnLabel(i),val);
                }
                rows.add(item);
            }
            return rows;
        }
    }
    Row one(String sql,Object... params) throws SQLException {
        List<Row> result=list(sql,params);
        return result.isEmpty()?null:result.get(0);
    }
    int update(String sql,Object... params) throws SQLException {
        try(var p=prepare(sql,Statement.NO_GENERATED_KEYS,params)) {return p.executeUpdate();}
    }
    long insert(String sql,Object... params) throws SQLException {
        try(var p=prepare(sql,Statement.RETURN_GENERATED_KEYS,params)) {
            p.executeUpdate();
            try(var r=p.getGeneratedKeys()) {
                if (!r.next()) throw new SQLException("Missing generated key");
                return r.getLong(1);
            }
        }
    }
    boolean exists(String sql,Object... params) throws SQLException {return one(sql,params)!=null;}
}
