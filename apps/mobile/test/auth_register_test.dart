import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_template/domain/auth/register_use_case.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:flutter_template/presentation/destinations/auth/register/register_page.dart';
import 'package:get_it/get_it.dart';
import 'package:mocktail/mocktail.dart';

class _AuthRepository extends Mock implements AuthRepository {}

void main() {
  setUpAll(() {
    registerFallbackValue(const RegisterCredentials(
      username: '',
      password: '',
      hoTen: '',
    ));
  });

  tearDown(GetIt.I.reset);

  testWidgets('registration validates required fields before making a request',
      (tester) async {
    final repository = _AuthRepository();
    GetIt.I.registerFactory<RegisterUseCase>(
        () => RegisterUseCase(repository: repository));

    await tester.pumpWidget(
      const MaterialApp(home: RegisterPage()),
    );

    final submit = find.widgetWithText(FilledButton, 'Tạo tài khoản');
    await tester.ensureVisible(submit);
    await tester.tap(submit);
    await tester.pumpAndSettle();

    expect(find.text('Nhập họ và tên.'), findsOneWidget);
    expect(find.text('Nhập tên đăng nhập.'), findsOneWidget);
    expect(find.text('Nhập mật khẩu.'), findsOneWidget);
    expect(find.text('Nhập lại mật khẩu.'), findsOneWidget);
    verifyNever(() => repository.register(any()));
  });
}
