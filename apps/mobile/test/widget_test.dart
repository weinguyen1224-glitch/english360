import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_template/domain/auth/login_use_case.dart';
import 'package:flutter_template/presentation/destinations/auth/login/login_page.dart';
import 'package:flutter_template/presentation/destinations/auth/login/login_view_model.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:mocktail/mocktail.dart';

import 'presentation/base/widget_tester_ext.dart';

class _AuthRepository extends Mock implements AuthRepository {}

void main() {
  testWidgets('Login shows credential fields and rejects empty submission',
      (tester) async {
    final repository = _AuthRepository();
    when(() => repository.session).thenReturn(null);

    await tester.loadPage(
      widget: const LoginPage(),
      viewModelProvider: loginViewModelProvider,
      fakeViewModelGenerator: (_) => LoginViewModel(
        login: LoginUseCase(repository: repository),
        repository: repository,
      ),
    );

    expect(find.widgetWithText(TextFormField, 'Tên đăng nhập'), findsOneWidget);
    expect(find.widgetWithText(TextFormField, 'Mật khẩu'), findsOneWidget);
    expect(find.text('Chưa có tài khoản? Đăng ký'), findsOneWidget);
    expect(tester.widgetList<TextFormField>(find.byType(TextFormField)),
        hasLength(2));

    await tester.tap(find.widgetWithText(FilledButton, 'Đăng nhập'));
    await tester.pumpAndSettle();

    expect(find.text('Nhập tên đăng nhập.'), findsOneWidget);
    expect(find.text('Nhập mật khẩu.'), findsOneWidget);
  });
}
