package com.example.eyear.service;

import com.example.eyear.dto.ApiDtos.AuthResponse;
import com.example.eyear.dto.ApiDtos.LoginRequest;
import com.example.eyear.dto.ApiDtos.SignupRequest;
import com.example.eyear.dto.ApiDtos.UserDto;
import com.example.eyear.entity.*;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories;
import com.example.eyear.repository.Repositories.AppUserRepository;
import com.example.eyear.repository.Repositories.AuthTokenRepository;
import com.example.eyear.repository.Repositories.HomeRepository;
import com.example.eyear.repository.Repositories.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AuthService {
    private static final int PBKDF2_ITERATIONS = 210_000;
    private static final Duration TOKEN_TTL = Duration.ofDays(7);
    private static final Duration CODE_TTL = Duration.ofSeconds(60);   // 추가: 코드 유효시간 60초
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository users;
    private final AuthTokenRepository tokens;
    private final HomeRepository homes;
    private final RoomRepository rooms;
    private final Repositories.AuthCodeRepository codes;

    /** 가입과 동시에 기본 집과 공간을 만들어 바로 기기를 등록할 수 있게 한다. */
    @Transactional
    public AuthResponse signup(SignupRequest req) {
        return issueToken(createUser(req));        // 앱 폼 가입: 예전처럼 토큰 바로 발급
    }

    @Transactional
    public String signupAndIssueCode(SignupRequest req) {
        return issueCode(createUser(req));         // 웹 페이지 가입: 코드 발급
    }

    /** 가입한 사람에게 "○○○ 홈"을 하나 만들어 준다 (방은 사용자가 직접 추가) */
    private void createDefaultHome(AppUser user) {
        homes.save(new Home(user.getName() + " 홈", user));
    }

    /** 검사 → 유저 저장 → 기본 집/방 생성 (기존 signup 내용 그대로) */
    private AppUser createUser(SignupRequest req) {
        String email = normalizeEmail(req.email());
        if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw ApiException.badRequest("올바른 이메일을 입력해 주세요.");
        }
        String name = Validation.requireName(req.name(), "이름");
        if (req.password() == null || req.password().length() < 8) {
            throw ApiException.badRequest("비밀번호는 8자 이상이어야 합니다.");
        }
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("이미 가입된 이메일입니다.");
        }

        AppUser user = users.save(new AppUser(email, name, hashPassword(req.password())));
        createDefaultHome(user);

        return user;

    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        return issueToken(verifyCredentials(req));   // 확인하고 → 바로 토큰 발급 (하는 일은 예전과 똑같음)
    }


    /** 이메일/비번이 맞으면 유저를 돌려주고, 틀리면 에러 */
    private AppUser verifyCredentials(LoginRequest req) {
        ApiException failure = new ApiException(HttpStatus.UNAUTHORIZED, "이메일 또는 비밀번호가 올바르지 않습니다.");
        if (req.password() == null) { // 로그인할 때 비밀번호가 아예 안 들어온 경우
            throw failure;
        }
        AppUser user = users.findByEmail(normalizeEmail(req.email())).orElseThrow(() -> failure);
        if (user.getPasswordHash() == null) {    // ← 추가: 소셜 가입자는 비번 로그인 불가
            throw failure;                         // ← 추가
        }
        if (!verifyPassword(req.password(), user.getPasswordHash())) {
            throw failure;
        }
        return user;
    }

    /** 웹 로그인 페이지용: 비번 확인 후 60초짜리 1회용 코드 발급 */
    @Transactional
    public String loginAndIssueCode(LoginRequest req) {
        return issueCode(verifyCredentials(req));
    }

    /** 소셜 로그인: 이미 가입했으면 그 사람, 처음이면 새로 가입시키고 코드 발급 */
    @Transactional
    public String socialLoginAndIssueCode(String provider, String providerId, String nickname) {
        AppUser user = users.findByProviderAndProviderId(provider, providerId)
                .orElseGet(() -> {
                    String name = (nickname == null || nickname.isBlank()) ? "사용자" : nickname;
                    if (name.length() > 30) name = name.substring(0, 30);
                    AppUser created = users.save(AppUser.social(provider, providerId, name));
                    createDefaultHome(created);    // "○○○ 홈" 생성 (방금 만든 것 재사용)
                    return created;
                });
        return issueCode(user);
    }

    /** 60초짜리 1회용 코드 발급 (로그인, 가입 둘 다 씀) */
    private String issueCode(AppUser user) {
        String code = randomToken();
        codes.save(new AuthCode(sha256(code), user, Instant.now().plus(CODE_TTL)));
        return code;
    }
    /** 앱용: 코드를 받아서 토큰으로 교환 */
    @Transactional
    public AuthResponse exchangeCode(String code) {
        if (code == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "유효하지 않은 코드입니다.");
        }
        AuthCode found = codes.findById(sha256(code))           // 코드 해시로 DB 조회
                .filter(c -> c.getExpiresAt().isAfter(Instant.now()))   // 만료 안 된 것만 통과
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "유효하지 않은 코드입니다."));
        codes.delete(found);                                    // 1회용이니 바로 삭제
        return issueToken(found.getUser());                     // 그 코드 주인에게 토큰 발급 (기존 메서드)
    }
    @Transactional
    public void logout(String rawToken) {
        tokens.deleteById(sha256(rawToken));
    }

    /** 유효한 토큰이면 사용자 ID를 돌려주고, 만료된 토큰은 삭제한다. */
    @Transactional
    public Optional<Long> authenticate(String rawToken) {
        Optional<AuthToken> found = tokens.findById(sha256(rawToken));
        if (found.isEmpty()) {
            return Optional.empty();
        }
        if (found.get().getExpiresAt().isBefore(Instant.now())) {
            tokens.delete(found.get());
            return Optional.empty();
        }
        return Optional.of(found.get().getUser().getId());
    }

    @Transactional(readOnly = true)
    public UserDto me(Long userId) {
        return toDto(users.findById(userId).orElseThrow(() -> ApiException.notFound("사용자")));
    }

    public String hashPassword(String password) {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        byte[] hash = pbkdf2(password, salt, PBKDF2_ITERATIONS);
        Base64.Encoder b64 = Base64.getEncoder();
        return PBKDF2_ITERATIONS + ":" + b64.encodeToString(salt) + ":" + b64.encodeToString(hash);
    }

    private boolean verifyPassword(String password, String stored) {
        String[] parts = stored.split(":");
        byte[] salt = Base64.getDecoder().decode(parts[1]);
        byte[] expected = Base64.getDecoder().decode(parts[2]);
        return MessageDigest.isEqual(expected, pbkdf2(password, salt, Integer.parseInt(parts[0])));
    }

    private byte[] pbkdf2(String password, byte[] salt, int iterations) {
        try {
            PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, iterations, 256);
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private AuthResponse issueToken(AppUser user) {
        String raw = randomToken();                             // 바뀐 부분: 랜덤 생성을 아래 메서드에 맡김
        tokens.save(new AuthToken(sha256(raw), user, Instant.now().plus(TOKEN_TTL)));
        return new AuthResponse(raw, toDto(user));
    }

    /** 32바이트 랜덤 문자열 (토큰, 코드 둘 다 이걸로 만듦) */
    private static String randomToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static UserDto toDto(AppUser user) {
        return new UserDto(user.getId(), user.getEmail(), user.getName());
    }


}
