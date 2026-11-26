import 'package:dio/dio.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';

/// Gắn `Authorization: Bearer <access>`. Gặp 401 => refresh 1 lần rồi gửi lại request.
/// Refresh thất bại => AuthRepository xoá session + gọi onSessionExpired, lỗi 401 gốc đi tiếp.
class AuthInterceptor extends Interceptor {
  static const _retriedKey = 'auth_retried';

  final AuthRepository Function() _auth;
  final Dio Function() _dio;

  /// Lazy getter để tránh vòng DI (Dio -> interceptor -> repository -> service).
  AuthInterceptor({
    required AuthRepository Function() auth,
    required Dio Function() dio,
  })  : _auth = auth,
        _dio = dio;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final token = _auth().session?.accessToken;
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }

  @override
  Future<void> onError(
      DioException err, ErrorInterceptorHandler handler) async {
    final options = err.requestOptions;
    final auth = _auth();
    if (err.response?.statusCode != 401 ||
        options.extra[_retriedKey] == true ||
        auth.session == null) {
      return handler.next(err);
    }
    try {
      final session = await auth.refresh();
      options
        ..extra[_retriedKey] = true
        ..headers['Authorization'] = 'Bearer ${session.accessToken}';
      handler.resolve(await _dio().fetch<dynamic>(options));
    } on AuthFailure {
      handler.next(err);
    } on DioException catch (e) {
      handler.next(e);
    }
  }
}
