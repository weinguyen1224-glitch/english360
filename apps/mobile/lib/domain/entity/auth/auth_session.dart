class LoginCredentials {
  final String username;
  final String password;

  const LoginCredentials({required this.username, required this.password});
}

class RegisterCredentials {
  final String username;
  final String password;
  final String hoTen;
  final String? soDienThoai;
  final String? email;

  const RegisterCredentials({
    required this.username,
    required this.password,
    required this.hoTen,
    this.soDienThoai,
    this.email,
  });
}

class AuthSession {
  final String userId;
  final String username;
  final String? displayName;
  final String accessToken;
  final String refreshToken;
  final int accessExpireAt;

  const AuthSession({
    required this.userId,
    required this.username,
    this.displayName,
    required this.accessToken,
    required this.refreshToken,
    required this.accessExpireAt,
  });
}

class AuthFailure implements Exception {
  final String message;

  const AuthFailure(this.message);
}
