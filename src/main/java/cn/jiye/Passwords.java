package cn.jiye;

import java.security.*;
import java.util.*;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** 登录密码只在服务端校验。随机盐和迭代次数随哈希值一起存放。 */
public final class Passwords {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int ITERATIONS = 600_000;
    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private Passwords() {}

    public static String random(int size) {
        byte[] bytes = new byte[size];
        RANDOM.nextBytes(bytes);
        return ENCODER.encodeToString(bytes);
    }
    private static byte[] derive(String password, String salt, int rounds) {
        var spec = new PBEKeySpec(password.toCharArray(), Base64.getUrlDecoder().decode(salt), rounds, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("JDK does not support PBKDF2WithHmacSHA256", e);
        } finally { spec.clearPassword(); }
    }
    public static String hash(String password) {
        String salt = random(16);
        return "pbkdf2-sha256$" + ITERATIONS + "$" + salt + "$" + ENCODER.encodeToString(derive(password, salt, ITERATIONS));
    }
    public static boolean verify(String password, String hash) {
        if (hash == null) return false;
        String[] parts = hash.split("\\$");
        if (parts.length != 4 || !parts[0].equals("pbkdf2-sha256")) return false;
        int iterations = Integer.parseInt(parts[1]);
        return MessageDigest.isEqual(Base64.getUrlDecoder().decode(parts[3]), derive(password, parts[2], iterations));
    }
}
