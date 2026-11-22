import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';

class LoginUseCase {
  final AuthRepository _repository;

  LoginUseCase({required AuthRepository repository}) : _repository = repository;

  Future<AuthSession> call(LoginCredentials credentials) {
    final username = credentials.username.trim();
    if (username.isEmpty || credentials.password.isEmpty) {
      throw const AuthFailure('Nhập tên đăng nhập và mật khẩu.');
    }
    return _repository.login(LoginCredentials(
      username: username,
      password: credentials.password,
    ));
  }
}
