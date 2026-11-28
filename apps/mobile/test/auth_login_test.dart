import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_template/domain/auth/login_use_case.dart';
import 'package:flutter_template/domain/auth/register_use_case.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/presentation/destinations/auth/login/login_view_model.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:flutter_template/services/auth/auth_remote_service.dart';

void main() {
  late Dio dio;
  late AuthRepository repository;
  late LoginViewModel viewModel;
  late List<RequestOptions> requests;
  var status = 201;
  Object? response;
  Completer<void>? pending;

  setUp(() {
    status = 201;
    pending = null;
    requests = [];
    response = {
      'success': true,
      'data': {
        'payload': {'id': 'user-1', 'username': 'admin', 'hoTen': 'Admin'},
        'accessToken': 'access-token',
        'refreshToken': 'refresh-token',
        'accessExpireAt': 2000000000,
      },
    };
    dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
    dio.interceptors
        .add(InterceptorsWrapper(onRequest: (options, handler) async {
      requests.add(options);
      if (pending != null) await pending!.future;
      final result = Response<Object?>(
          requestOptions: options, statusCode: status, data: response);
      if (status >= 400) {
        handler.reject(DioException(
            requestOptions: options,
            response: result,
            type: DioExceptionType.badResponse));
      } else {
        handler.resolve(result);
      }
    }));
    repository = AuthRepositoryImpl(service: AuthRemoteService(dio: dio));
    viewModel = LoginViewModel(
        login: LoginUseCase(repository: repository), repository: repository);
  });

  tearDown(() {
    viewModel.dispose();
    dio.close(force: true);
  });

  test(
      'login sends trimmed username, unchanged password and stores session in memory',
      () async {
    await viewModel.login(' admin ', ' password ');
    expect(requests.single.path, 'auth/login');
    expect(
        requests.single.data, {'username': 'admin', 'password': ' password '});
    expect(viewModel.state.session?.username, 'admin');
    expect(repository.session?.accessToken, 'access-token');
    expect(viewModel.state.error, isNull);
    expect(viewModel.state.showLoading, isFalse);
  });

  test(
      'registration sends the contract fields and starts an authenticated session',
      () async {
    final register = RegisterUseCase(repository: repository);
    await register(const RegisterCredentials(
      username: ' learner ',
      password: 'secure-pass',
      hoTen: '  Learner Name ',
      email: ' learner@example.com ',
      soDienThoai: ' 0900000000 ',
    ));

    expect(requests.single.path, 'auth/register');
    expect(requests.single.data, {
      'username': 'learner',
      'password': 'secure-pass',
      'hoTen': 'Learner Name',
      'email': 'learner@example.com',
      'soDienThoai': '0900000000',
    });
    expect(repository.session?.username, 'admin');
    expect(repository.session?.accessToken, 'access-token');
  });

  test('registration rejects passwords shorter than API minimum', () async {
    final register = RegisterUseCase(repository: repository);
    expect(
      () => register(const RegisterCredentials(
        username: 'learner',
        password: 'short',
        hoTen: 'Learner Name',
      )),
      throwsA(isA<AuthFailure>()),
    );
    expect(requests, isEmpty);
  });

  test('registration reports duplicate or invalid details safely', () async {
    status = 400;
    response = {'message': 'private server detail'};
    final register = RegisterUseCase(repository: repository);
    await expectLater(
      register(const RegisterCredentials(
        username: 'learner',
        password: 'secure-pass',
        hoTen: 'Learner Name',
      )),
      throwsA(
        isA<AuthFailure>().having(
          (failure) => failure.message,
          'message',
          'Tên đăng nhập hoặc email đã được sử dụng, hoặc thông tin không hợp lệ.',
        ),
      ),
    );
  });

  test('empty credentials never reach network', () async {
    await viewModel.login(' ', 'password');
    expect(requests, isEmpty);
    expect(viewModel.state.error, isNotNull);
    expect(repository.session, isNull);
  });

  test('401 shows safe error without retaining session', () async {
    status = 401;
    response = {'message': 'private server detail'};
    await viewModel.login('admin', 'wrong');
    expect(viewModel.state.error, 'Tên đăng nhập hoặc mật khẩu không đúng.');
    expect(repository.session, isNull);
    expect(viewModel.state.showLoading, isFalse);
  });

  test('malformed payload never authenticates user', () async {
    response = {
      'success': true,
      'data': {'accessToken': 'invalid'}
    };
    await viewModel.login('admin', 'password');
    expect(viewModel.state.error, 'Phản hồi đăng nhập không hợp lệ.');
    expect(repository.session, isNull);
  });

  test('duplicate submit is ignored while login is pending', () async {
    pending = Completer<void>();
    final first = viewModel.login('admin', 'password');
    await viewModel.login('admin', 'password');
    expect(viewModel.state.showLoading, isTrue);
    pending!.complete();
    await first;
    expect(requests, hasLength(1));
  });

  test('failed logout retains session; successful logout clears session',
      () async {
    await viewModel.login('admin', 'password');
    status = 500;
    await viewModel.logout();
    expect(repository.session, isNotNull);
    expect(viewModel.state.error, isNotNull);
    status = 204;
    response = null;
    await viewModel.logout();
    expect(requests.last.path, 'auth/logout');
    expect(requests.last.data, {'refreshToken': 'refresh-token'});
    expect(repository.session, isNull);
    expect(viewModel.state.session, isNull);
  });

  test('disposing during login does not update disposed view model', () async {
    final model = LoginViewModel(
        login: LoginUseCase(repository: repository), repository: repository);
    pending = Completer<void>();
    final login = model.login('admin', 'password');
    model.dispose();
    pending!.complete();
    await expectLater(login, completes);
  });

  test('invalid credential use case reports domain failure', () {
    expect(
        () => LoginUseCase(repository: repository)(
            const LoginCredentials(username: '', password: '')),
        throwsA(isA<AuthFailure>()));
  });
}
