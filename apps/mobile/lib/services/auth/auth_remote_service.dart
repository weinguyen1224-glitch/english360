import 'package:dio/dio.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/flavors/flavor_config.dart';

class AuthRemoteService {
  final Dio _dio;

  AuthRemoteService({required Dio dio}) : _dio = dio;

  /// Dio riêng, KHÔNG gắn AuthInterceptor: tránh refresh đệ quy khi chính `auth/refresh` trả 401.
  factory AuthRemoteService.fromEnvironment() {
    return AuthRemoteService(
      dio: Dio(BaseOptions(
        baseUrl: FlavorConfig.values.apiBaseUrl,
        // Render free ngủ sau 15 phút, đánh thức mất ~50s.
        connectTimeout: const Duration(seconds: 60),
        sendTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 15),
        contentType: Headers.jsonContentType,
      )),
    );
  }

  Future<Map<String, dynamic>> login(LoginCredentials credentials) async {
    try {
      final response = await _dio.post<Object?>('auth/login', data: {
        'username': credentials.username,
        'password': credentials.password,
      });
      return _authData(response.data, 'Phản hồi đăng nhập không hợp lệ.');
    } on DioException catch (error) {
      throw _failure(error);
    }
  }

  Future<Map<String, dynamic>> register(RegisterCredentials credentials) async {
    try {
      final response = await _dio.post<Object?>('auth/register', data: {
        'username': credentials.username,
        'password': credentials.password,
        'hoTen': credentials.hoTen,
        if (credentials.soDienThoai != null)
          'soDienThoai': credentials.soDienThoai,
        if (credentials.email != null) 'email': credentials.email,
      });
      return _authData(response.data, 'Phản hồi đăng ký không hợp lệ.');
    } on DioException catch (error) {
      if (error.response?.statusCode == 400 ||
          error.response?.statusCode == 409) {
        throw const AuthFailure(
            'Tên đăng nhập hoặc email đã được sử dụng, hoặc thông tin không hợp lệ.');
      }
      throw _failure(error);
    }
  }

  /// Trả `data` giống login (payload + token mới). 401 => AuthFailure (phiên hết hạn).
  Future<Map<String, dynamic>> refresh(String refreshToken) async {
    try {
      final response = await _dio
          .post<Object?>('auth/refresh', data: {'refreshToken': refreshToken});
      final body = response.data;
      if (body is! Map<String, dynamic> ||
          body['success'] != true ||
          body['data'] is! Map<String, dynamic>) {
        throw const AuthFailure('Phản hồi làm mới phiên không hợp lệ.');
      }
      return body['data'] as Map<String, dynamic>;
    } on DioException catch (error) {
      if (error.response?.statusCode == 401) {
        throw const AuthFailure('Phiên đăng nhập đã hết hạn.');
      }
      throw _failure(error);
    }
  }

  Future<void> logout(String refreshToken) async {
    try {
      await _dio
          .post<void>('auth/logout', data: {'refreshToken': refreshToken});
    } on DioException catch (error) {
      // Expired or revoked sessions are already logged out on the server.
      if (error.response?.statusCode != 401) throw _failure(error);
    }
  }

  AuthFailure _failure(DioException error) {
    final status = error.response?.statusCode;
    if (status == 401) {
      return const AuthFailure('Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    if (status == 429) {
      return const AuthFailure('Quá nhiều yêu cầu. Vui lòng thử lại sau.');
    }
    if (status == 400) {
      return const AuthFailure('Thông tin đăng nhập không hợp lệ.');
    }
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.sendTimeout ||
        error.type == DioExceptionType.receiveTimeout) {
      return const AuthFailure('Kết nối hết thời gian chờ. Vui lòng thử lại.');
    }
    if (error.type == DioExceptionType.connectionError) {
      return const AuthFailure(
          'Không kết nối được máy chủ. Kiểm tra mạng và địa chỉ backend.');
    }
    return const AuthFailure('Không thể xử lý yêu cầu. Vui lòng thử lại.');
  }

  Map<String, dynamic> _authData(Object? body, String errorMessage) {
    if (body is! Map<String, dynamic> ||
        body['success'] != true ||
        body['data'] is! Map<String, dynamic>) {
      throw AuthFailure(errorMessage);
    }
    return body['data'] as Map<String, dynamic>;
  }
}
