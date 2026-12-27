package cn.jiye;

import java.util.LinkedHashMap;

/** SQL 列别名与返回给页面的 JSON 字段一一对应。 */
final class Row extends LinkedHashMap<String,Object> {
    String str(String key) { return get(key)==null ? "" : get(key).toString(); }
    long num(String key) { return get(key)==null ? 0L : ((Number)get(key)).longValue(); }
    boolean yes(String key) { return Boolean.TRUE.equals(get(key)) || "1".equals(str(key)); }
    Row with(String key,Object value) {put(key,value); return this;}
}
