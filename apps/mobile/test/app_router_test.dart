import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  late AppRouter router;
  setUp(() => router = AppRouter());
  tearDown(() => router.dispose());

  String? leaf(String path) {
    var match = router.matcher.match(path)?.last;
    while (match?.children?.isNotEmpty ?? false) {
      match = match!.children!.last;
    }
    return match?.name;
  }

  test('root path opens login', () {
    expect(leaf('/'), LoginRoute.name);
    expect(leaf('/login'), LoginRoute.name);
    expect(leaf('/register'), RegisterRoute.name);
  });

  test('main shell exposes 5 tabs', () {
    expect(router.matcher.match('/main')!.first.name, MainShellRoute.name);
    expect(leaf('/main/home'), HomeRoute.name);
    expect(leaf('/main/exam'), ExamListRoute.name);
    expect(leaf('/main/vocab'), VocabDecksRoute.name);
    expect(leaf('/main/chat'), ChatRoute.name);
    expect(leaf('/main/history'), HistoryRoute.name);
  });

  test('feature routes with params resolve', () {
    expect(leaf('/exam/reading/t1'), ReadingRoute.name);
    expect(leaf('/exam/writing/t1'), WritingRoute.name);
    expect(leaf('/exam/speaking-result/a1'), SpeakingResultRoute.name);
    expect(leaf('/grammar/present-perfect'), GrammarDetailRoute.name);
    expect(leaf('/practice/quiz/s1'), QuizRoute.name);
  });
}
