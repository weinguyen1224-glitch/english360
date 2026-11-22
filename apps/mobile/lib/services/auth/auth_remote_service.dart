import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';

class AuthRemoteService {
  final Dio _dio;

  AuthRemoteService({required Dio dio}) : _dio = dio;

  factory AuthRemoteService.fromEnvironment() {
    const override = String.fromEnvironment('BACKEND_BASE_URL');
    final configured =
        override.isNotEmpty ? override : dotenv.maybeGet('BACKEND_BASE_URL');
    final fallback = !kIsWeb && defaultTargetPlatform == TargetPlatform.android
        ? 'http://10.0.2.2:3000'
        : 'http://localhost:3000';
    final baseUrl = configured ?? (kReleaseMode ? '' : fallback);
    final uri = Uri.tryParse(baseUrl);
    if (uri == null ||
        !uri.hasAuthority ||
        uri.host.isEmpty ||
        !['http', 'https'].contains(uri.scheme) ||
        uri.userInfo.isNotEmpty ||
        uri.hasQuery ||
        uri.hasFragment ||
        (kReleaseMode && uri.scheme != 'https')) {
      throw const AuthFailure(
          'Cấu hình BACKEND_BASE_URL không hợp lệ. Bản release cần HTTPS.');
    }
    return AuthRemoteService(
      dio: Dio(BaseOptions(
        baseUrl: baseUrl.endsWith('/') ? baseUrl : '$baseUrl/',
        connectTimeout: const Duration(seconds: 10),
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
      final body = response.data;
      if (body is! Map<String, dynamic> ||
          body['success'] != true ||
          body['data'] is! Map<String, dynamic>) {
        throw const AuthFailure('Phản hồi đăng nhập không hợp lệ.');
      }
      return body['data'] as Map<String, dynamic>;
    } on DioException catch (error) {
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
}
