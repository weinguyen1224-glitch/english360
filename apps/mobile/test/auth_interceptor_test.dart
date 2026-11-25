import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:flutter_template/services/auth/auth_remote_service.dart';
import 'package:flutter_template/services/base/dio/interceptors/auth_interceptor.dart';
import 'package:flutter_test/flutter_test.dart';

Map<String, dynamic> _tokens(String access) => {
      'success': true,
      'data': {
        'payload': {'id': 'u1', 'username': 'a'},
        'accessToken': access,
        'refreshToken': 'refresh-$access',
        'accessExpireAt': 2000000000,
      },
    };

/// Fake server: auth/* và GET /me. /me chỉ chấp nhận token "valid".
Dio _server(
    {required int Function() refreshStatus, required List<String> log}) {
  final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
  dio.httpClientAdapter = _Adapter((options) {
    log.add('${options.path} ${options.headers['Authorization'] ?? '-'}');
    switch (options.path) {
      case 'auth/login':
        return (201, _tokens('expired'));
      case 'auth/refresh':
        final s = refreshStatus();
        return (s, s == 201 ? _tokens('valid') : {'success': false});
      default:
        final ok = options.headers['Authorization'] == 'Bearer valid';
        return (ok ? 200 : 401, {'ok': ok});
    }
  });
  return dio;
}

void main() {
  late List<String> log;
  late AuthRepository auth;
  late Dio api;
  var refreshStatus = 201;
  var expiredCalls = 0;

  setUp(() async {
    log = [];
    refreshStatus = 201;
    expiredCalls = 0;
    final authDio = _server(refreshStatus: () => refreshStatus, log: log);
    auth = AuthRepositoryImpl(service: AuthRemoteService(dio: authDio))
      ..onSessionExpired = () => expiredCalls++;
    await auth.login(const LoginCredentials(username: 'a', password: 'b'));
    api = _server(refreshStatus: () => refreshStatus, log: log);
    api.interceptors.add(AuthInterceptor(auth: () => auth, dio: () => api));
    log.clear();
  });

  test('401 => refresh rồi gửi lại request với token mới', () async {
    final res = await api.get<Map<String, dynamic>>('me');
    expect(res.data, {'ok': true});
    expect(log, [
      'me Bearer expired',
      'auth/refresh -',
      'me Bearer valid',
    ]);
    expect(auth.session!.accessToken, 'valid');
  });

  test('nhiều 401 song song chỉ refresh 1 lần', () async {
    await Future.wait([api.get('me'), api.get('me'), api.get('me')]);
    expect(log.where((l) => l.startsWith('auth/refresh')).length, 1);
  });

  test('refresh hết hạn => xoá session, báo expired, trả 401 gốc', () async {
    refreshStatus = 401;
    await expectLater(
      api.get('me'),
      throwsA(isA<DioException>()
          .having((e) => e.response?.statusCode, 'status', 401)),
    );
    expect(auth.session, isNull);
    expect(expiredCalls, 1);
  });
}

class _Adapter implements HttpClientAdapter {
  final (int, Object) Function(RequestOptions) handle;
  _Adapter(this.handle);

  @override
  Future<ResponseBody> fetch(
      RequestOptions options, Stream<List<int>>? _, Future<void>? __) async {
    final (status, body) = handle(options);
    return ResponseBody.fromString(jsonEncode(body), status, headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType]
    });
  }

  @override
  void close({bool force = false}) {}
}
