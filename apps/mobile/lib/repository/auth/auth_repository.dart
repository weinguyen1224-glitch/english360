import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/services/auth/auth_remote_service.dart';

abstract class AuthRepository {
  AuthSession? get session;
  Future<AuthSession> login(LoginCredentials credentials);
  Future<AuthSession> register(RegisterCredentials credentials);

  /// Đổi refresh token lấy session mới. Hết hạn => xoá session, báo
  /// [onSessionExpired], ném AuthFailure.
  Future<AuthSession> refresh();
  Future<void> logout();

  /// UI đăng ký để quay về màn login khi refresh thất bại.
  void Function()? onSessionExpired;
}

class AuthRepositoryImpl implements AuthRepository {
  final AuthRemoteService _service;
  AuthSession? _session;
  Future<AuthSession>? _refreshing;

  @override
  void Function()? onSessionExpired;

  AuthRepositoryImpl({required AuthRemoteService service}) : _service = service;

  @override
  AuthSession? get session => _session;

  @override
  Future<AuthSession> login(LoginCredentials credentials) async {
    final session = _parse(await _service.login(credentials));
    _session = session;
    return session;
  }

  @override
  Future<AuthSession> register(RegisterCredentials credentials) async {
    final session = _parse(await _service.register(credentials));
    _session = session;
    return session;
  }

  @override
  Future<AuthSession> refresh() {
    // Nhiều request 401 cùng lúc chỉ gọi refresh 1 lần (backend CAS theo jti).
    return _refreshing ??= _doRefresh().whenComplete(() => _refreshing = null);
  }

  Future<AuthSession> _doRefresh() async {
    final current = _session;
    if (current == null) {
      throw const AuthFailure('Chưa đăng nhập.');
    }
    try {
      final session = _parse(await _service.refresh(current.refreshToken));
      _session = session;
      return session;
    } on AuthFailure {
      _session = null;
      onSessionExpired?.call();
      rethrow;
    }
  }

  @override
  Future<void> logout() async {
    final current = _session;
    if (current != null) await _service.logout(current.refreshToken);
    _session = null;
  }

  AuthSession _parse(Map<String, dynamic> data) {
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
    return AuthSession(
      userId: payload['id'] as String,
      username: payload['username'] as String,
      displayName: payload['hoTen'] as String?,
      accessToken: accessToken,
      refreshToken: refreshToken,
      accessExpireAt: expires,
    );
  }
}
