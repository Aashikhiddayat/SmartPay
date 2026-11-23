package com.smartbank.security;

import org.mindrot.jbcrypt.BCrypt;

/** Passwords are hashed once on registration and never stored in plain text. */
public final class PasswordHasher {
    private PasswordHasher() { }
    public static String hash(String password) { return BCrypt.hashpw(password, BCrypt.gensalt(12)); }
    public static boolean matches(String password, String hash) { return BCrypt.checkpw(password, hash); }
}
