package cn.jiye;

/** 预期业务错误。响应只包含可展示的说明，底层异常由容器日志记录。 */
final class Problem extends RuntimeException {
    final int status;
    final String field;
    Problem(int code,String text) {this(code,text,"");}
    Problem(int code,String text,String field) {super(text);this.status=code;this.field=field;}
    static Problem bad(String key,String msg) {return new Problem(400,msg,key);}
    static Problem missing(String what) {return new Problem(404,what+"不存在或不可访问。");}
    static Problem conflict(String msg) {return new Problem(409,msg);}
    static Problem denied() {return new Problem(403,"没有权限执行此操作。");}
    static void require(boolean allowed) {if (!allowed) throw denied();}
    static void sameVersion(Row current, Input in) {
        if (in.id("version")!=current.num("version")) throw conflict("这条记录已更新，请刷新页面后重试。");
    }
}
