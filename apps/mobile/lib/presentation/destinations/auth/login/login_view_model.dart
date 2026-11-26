import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_template/domain/auth/login_use_case.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/presentation/base/view_model_provider/base_view_model.dart';
import 'package:flutter_template/presentation/entity/base/ui_toolbar.dart';
import 'package:flutter_template/presentation/entity/screen/screen.dart';
import 'package:flutter_template/presentation/entity/screen/screen_state.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:get_it/get_it.dart';

final loginViewModelProvider =
    StateNotifierProvider.autoDispose<LoginViewModel, LoginScreenState>(
  (ref) => GetIt.I.get<LoginViewModel>(),
);

class LoginScreen implements Screen {
  const LoginScreen();
}

class LoginScreenState implements ScreenState {
  @override
  final bool showLoading;
  final String? error;
  final AuthSession? session;

  const LoginScreenState({this.showLoading = false, this.error, this.session});

  @override
  UIToolbar get toolbar => UIToolbar(title: 'English360', hasBackButton: false);
}

class LoginViewModel extends BaseViewModel<LoginScreen, LoginScreenState> {
  final LoginUseCase _login;
  final AuthRepository _repository;

  LoginViewModel(
      {required LoginUseCase login, required AuthRepository repository})
      : _login = login,
        _repository = repository,
        super(LoginScreenState(session: repository.session));

  @override
  void onInit() {}

  Future<void> login(String username, String password) async {
    if (state.showLoading) return;
    state = const LoginScreenState(showLoading: true);
    try {
      final session = await _login(
          LoginCredentials(username: username, password: password));
      if (mounted) state = LoginScreenState(session: session);
    } on AuthFailure catch (error) {
      if (mounted) state = LoginScreenState(error: error.message);
    } catch (_) {
      if (mounted) {
        state = const LoginScreenState(
            error: 'Đăng nhập thất bại. Vui lòng thử lại.');
      }
    }
  }

  Future<void> logout() async {
    if (state.showLoading) return;
    final session = state.session;
    state = LoginScreenState(showLoading: true, session: session);
    try {
      await _repository.logout();
      if (mounted) state = const LoginScreenState();
    } on AuthFailure catch (error) {
      if (mounted) {
        state = LoginScreenState(session: session, error: error.message);
      }
    } catch (_) {
      if (mounted) {
        state = LoginScreenState(
            session: session, error: 'Đăng xuất thất bại. Vui lòng thử lại.');
      }
    }
  }
}
