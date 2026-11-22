import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/services/auth/auth_remote_service.dart';

abstract class AuthRepository {
  AuthSession? get session;
  Future<AuthSession> login(LoginCredentials credentials);
  Future<void> logout();
}

class AuthRepositoryImpl implements AuthRepository {
  final AuthRemoteService _service;
  AuthSession? _session;

  AuthRepositoryImpl({required AuthRemoteService service}) : _service = service;

  @override
  AuthSession? get session => _session;

  @override
  Future<AuthSession> login(LoginCredentials credentials) async {
    final data = await _service.login(credentials);
    final payload = data['payload'];
    final accessToken = data['accessToken'];
    final refreshToken = data['refreshToken'];
    final expires = data['accessExpireAt'];
    if (payload is! Map<String, dynamic> ||
        payload['id'] is! String ||
        (payload['id'] as String).isEmpty ||
        payload['username'] is! String ||
        (payload['username'] as String).isEmpty ||
        (payload['hoTen'] != null && payload['hoTen'] is! String) ||
        accessToken is! String ||
        accessToken.isEmpty ||
        refreshToken is! String ||
        refreshToken.isEmpty ||
        expires is! int ||
        expires <= 0) {
      throw const AuthFailure('Phản hồi đăng nhập không hợp lệ.');
    }
    final session = AuthSession(
      userId: payload['id'] as String,
      username: payload['username'] as String,
      displayName: payload['hoTen'] as String?,
      accessToken: accessToken,
      refreshToken: refreshToken,
      accessExpireAt: expires,
    );
    _session = session;
    return session;
  }

  @override
  Future<void> logout() async {
    final current = _session;
    if (current != null) await _service.logout(current.refreshToken);
    _session = null;
  }
}
