package cn.jiye;

import java.time.LocalDateTime;
import java.time.format.*;
import java.util.*;
import javax.servlet.http.HttpServletRequest;

/** 仅接收显式声明的表单字段。不把请求对象直接映射到数据库实体。 */
final class Input {
    final HttpServletRequest req;
    Input(HttpServletRequest req) {this.req=req;}
    String raw(String key) {
        String[] values=req.getParameterValues(key);
        if (values==null) return "";
        if (values.length!=1 || values[0].indexOf('\0')>=0) throw Problem.bad(key,"参数格式有误。");
        return values[0];
    }
    String get(String key) {return raw(key).strip();}
    String text(String key,String label,int max,boolean required) {
        String s=get(key);
        if (required && s.isEmpty()) throw Problem.bad(key,"请填写"+label+"。");
        if (s.length()>max) throw Problem.bad(key,label+"最多 "+max+" 个字符。");
        return s;
    }
    String need(String key,String label,int max) {return text(key,label,max,true);}
    String password(boolean creating) {
        String s=raw("password");
        if (s.isBlank() || s.length()>128 || (creating && s.length()<8)) {
            throw Problem.bad("password",creating?"请使用 8 至 128 个字符的密码。":"请输入有效密码。");
        }
        return s;
    }
    long id(String key) {
        try {
            long value=Long.parseLong(get(key));
            if (value>0 && value<=9007199254740991L) return value;
        } catch(NumberFormatException ignored) {}
        throw Problem.bad(key,"缺少有效的编号或版本，请刷新后重试。");
    }
    long optionalId(String key) {return get(key).isEmpty()?0:id(key);}
    String role() {
        String role=get("role").toUpperCase(Locale.ROOT);
        if (!Set.of("STUDENT","LEADER","ADMIN").contains(role)) throw Problem.bad("role","请选择有效的身份。");
        return role;
    }
    String category() {
        String s=get("category");
        if (!List.of("文艺","运动","学术","公益","户外").contains(s)) throw Problem.bad("category","请选择活动类别。");
        return s;
    }
    String time(String key) {
        try {
            String value=get(key);
            LocalDateTime date=LocalDateTime.parse(value,Sql.MINUTE.withResolverStyle(ResolverStyle.STRICT));
            if (date.getYear()<1000 || date.getYear()>9999) throw Problem.bad(key,"日期年份超出范围。");
            return date.format(Sql.MINUTE);
        } catch (DateTimeParseException ex) { throw Problem.bad(key,"请按分钟填写有效日期和时间。"); }
    }
    String decision(String key) {
        String result=get(key).toUpperCase(Locale.ROOT);
        if (!Set.of("APPROVED","REJECTED").contains(result)) throw Problem.bad(key,"请选择通过或驳回。");
        return result;
    }
}
