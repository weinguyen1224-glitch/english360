import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_template/navigation/base/app_router.dart';

void main() {
  test('root path opens login instead of weather home', () {
    final router = AppRouter();
    addTearDown(router.dispose);
    final matches = router.matcher.match('/');
    expect(matches, isNotNull);
    expect(matches!.last.name, LoginRoute.name);
  });

  test('explicit login path opens login', () {
    final router = AppRouter();
    addTearDown(router.dispose);
    expect(router.matcher.match('/login')!.last.name, LoginRoute.name);
  });
}
