import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';

class RegisterUseCase {
  final AuthRepository _repository;

  RegisterUseCase({required AuthRepository repository})
      : _repository = repository;

  Future<AuthSession> call(RegisterCredentials credentials) {
    final username = credentials.username.trim();
    final hoTen = credentials.hoTen.trim();
    if (username.isEmpty || hoTen.isEmpty || credentials.password.isEmpty) {
      throw const AuthFailure('Nhập họ tên, tên đăng nhập và mật khẩu.');
    }
    if (credentials.password.length < 8) {
      throw const AuthFailure('Mật khẩu phải có ít nhất 8 ký tự.');
    }
    final email = credentials.email?.trim();
    return _repository.register(RegisterCredentials(
      username: username,
      password: credentials.password,
      hoTen: hoTen,
      soDienThoai: _optional(credentials.soDienThoai),
      email: email == null || email.isEmpty ? null : email,
    ));
  }

  String? _optional(String? value) {
    final trimmed = value?.trim();
    return trimmed == null || trimmed.isEmpty ? null : trimmed;
  }
}
