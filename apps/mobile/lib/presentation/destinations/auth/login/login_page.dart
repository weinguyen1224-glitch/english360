import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/base/page/base_page.dart';
import 'package:flutter_template/presentation/destinations/auth/login/login_view_model.dart';

@RoutePage()
class LoginPage extends StatelessWidget {
  const LoginPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BasePage<LoginScreen, LoginScreenState, LoginViewModel>(
      viewModelProvider: loginViewModelProvider,
      screen: const LoginScreen(),
      hideDefaultLoading: true,
      body: const _LoginBody(),
    );
  }
}

class _LoginBody extends ConsumerStatefulWidget {
  const _LoginBody();

  @override
  ConsumerState<_LoginBody> createState() => _LoginBodyState();
}

class _LoginBodyState extends ConsumerState<_LoginBody> {
  final _formKey = GlobalKey<FormState>();
  final _username = TextEditingController();
  final _password = TextEditingController();
  bool _hidePassword = true;

  @override
  void dispose() {
    _username.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (ref.read(loginViewModelProvider).showLoading ||
        !_formKey.currentState!.validate()) {
      return;
    }
    FocusScope.of(context).unfocus();
    await ref
        .read(loginViewModelProvider.notifier)
        .login(_username.text, _password.text);
    if (!mounted) return;
    if (ref.read(loginViewModelProvider).session != null) {
      _password.clear();
      TextInput.finishAutofillContext(shouldSave: false);
      await context.router.replaceAll([const MainShellRoute()]);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(loginViewModelProvider);
    final session = state.session;
    final theme = Theme.of(context);
    return LayoutBuilder(builder: (context, constraints) {
      return SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: BoxConstraints(
              minHeight:
                  (constraints.maxHeight - 48).clamp(0.0, double.infinity)),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: AutofillGroup(
                child: Form(
                  key: _formKey,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Icon(
                          session == null
                              ? Icons.lock_outline
                              : Icons.check_circle_outline,
                          size: 56,
                          color: theme.colorScheme.primary),
                      const SizedBox(height: 24),
                      Text(
                          session == null
                              ? 'Đăng nhập'
                              : 'Đăng nhập thành công',
                          textAlign: TextAlign.center,
                          style: theme.textTheme.headlineMedium),
                      const SizedBox(height: 8),
                      Text(
                          session == null
                              ? 'Chào mừng bạn đến với English360'
                              : (session.displayName ?? session.username),
                          textAlign: TextAlign.center,
                          style: theme.textTheme.bodyLarge),
                      const SizedBox(height: 32),
                      if (session == null) ...[
                        TextFormField(
                          controller: _username,
                          enabled: !state.showLoading,
                          autofillHints: const [AutofillHints.username],
                          autocorrect: false,
                          enableSuggestions: false,
                          textInputAction: TextInputAction.next,
                          decoration: const InputDecoration(
                            labelText: 'Tên đăng nhập',
                            prefixIcon: Icon(Icons.person_outline),
                            border: OutlineInputBorder(),
                          ),
                          validator: (value) =>
                              value == null || value.trim().isEmpty
                                  ? 'Nhập tên đăng nhập.'
                                  : null,
                        ),
                        const SizedBox(height: 16),
                        TextFormField(
                          controller: _password,
                          enabled: !state.showLoading,
                          obscureText: _hidePassword,
                          autofillHints: const [AutofillHints.password],
                          autocorrect: false,
                          enableSuggestions: false,
                          textInputAction: TextInputAction.done,
                          onFieldSubmitted: (_) => _submit(),
                          decoration: InputDecoration(
                            labelText: 'Mật khẩu',
                            prefixIcon: const Icon(Icons.lock_outline),
                            border: const OutlineInputBorder(),
                            suffixIcon: IconButton(
                              tooltip: _hidePassword
                                  ? 'Hiện mật khẩu'
                                  : 'Ẩn mật khẩu',
                              onPressed: state.showLoading
                                  ? null
                                  : () => setState(
                                      () => _hidePassword = !_hidePassword),
                              icon: Icon(_hidePassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined),
                            ),
                          ),
                          validator: (value) => value == null || value.isEmpty
                              ? 'Nhập mật khẩu.'
                              : null,
                        ),
                        const SizedBox(height: 24),
                      ],
                      if (state.error != null) ...[
                        Semantics(
                          liveRegion: true,
                          child: Text(state.error!,
                              style: TextStyle(color: theme.colorScheme.error)),
                        ),
                        const SizedBox(height: 16),
                      ],
                      FilledButton(
                        onPressed: state.showLoading
                            ? null
                            : session == null
                                ? _submit
                                : () => ref
                                    .read(loginViewModelProvider.notifier)
                                    .logout(),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          child: state.showLoading
                              ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      semanticsLabel: 'Đang xử lý'))
                              : Text(
                                  session == null ? 'Đăng nhập' : 'Đăng xuất'),
                        ),
                      ),
                      if (session == null) ...[
                        const SizedBox(height: 12),
                        TextButton(
                          onPressed: state.showLoading
                              ? null
                              : () => context.router.push(const RegisterRoute()),
                          child: const Text('Chưa có tài khoản? Đăng ký'),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    });
  }
}
