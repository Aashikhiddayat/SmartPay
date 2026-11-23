package com.smartbank.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.smartbank.config.AppConfig;
import java.time.Instant;
import java.util.Date;

public final class JwtService {
    private final Algorithm algorithm;
    public JwtService(AppConfig config) { this.algorithm = Algorithm.HMAC256(config.jwtSecret()); }
    public String create(long userId, long customerId, String role) {
        Instant expiry = Instant.now().plusSeconds(60 * 60 * 8);
        return JWT.create().withSubject(String.valueOf(userId)).withClaim("customerId", customerId)
                .withClaim("role", role).withExpiresAt(Date.from(expiry)).sign(algorithm);
    }
    public Session verify(String token) {
        try {
            DecodedJWT jwt = JWT.require(algorithm).build().verify(token);
            return new Session(Long.parseLong(jwt.getSubject()), jwt.getClaim("customerId").asLong(), jwt.getClaim("role").asString());
        } catch (JWTVerificationException exception) { throw new SecurityException("Invalid or expired login token."); }
    }
    public record Session(long userId, long customerId, String role) { }
}
