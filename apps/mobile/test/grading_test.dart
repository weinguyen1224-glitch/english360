import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/destinations/exam/speaking_result/speaking_result_page.dart';
import 'package:flutter_template/presentation/destinations/exam/writing/writing_page.dart';
import 'package:flutter_template/presentation/destinations/exam/writing_result/writing_result_page.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/grading/grading_models.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

const essay =
    'Nowadays people has access to the internet, which is very very important for education.';

Map<String, dynamic> fixture(String name) =>
    (jsonDecode(File('test/fixtures/$name.json').readAsStringSync())
        as Map<String, dynamic>)['data'] as Map<String, dynamic>;

/// Dio giả: trả [status]/[body] cho mọi request, ghi lại request.
(Dio, List<RequestOptions>) fakeDio(int status, Object body) {
  final reqs = <RequestOptions>[];
  final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
  dio.interceptors.add(InterceptorsWrapper(onRequest: (o, h) {
    reqs.add(o);
    final res =
        Response<Object?>(requestOptions: o, statusCode: status, data: body);
    if (status >= 400) {
      h.reject(DioException.badResponse(
          statusCode: status, requestOptions: o, response: res));
    } else {
      h.resolve(res);
    }
  }));
  return (dio, reqs);
}

final store = GradingResultStore();

void main() {
  /// Màn cao để ListView build hết widget.
  Future<void> tall(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  setUpAll(() => GetIt.I.registerSingleton(store));
  tearDownAll(GetIt.I.reset);

  test('countWords', () {
    expect(countWords('  a  b\nc\t'), 3);
    expect(countWords(''), 0);
  });

  test('parse fixture writing + speaking', () {
    final w = WritingGrade.fromJson(fixture('writing_grade'), essay: essay);
    expect(w.overall, 6);
    expect(w.criteria.map((c) => c.name), ['TR', 'CC', 'LR', 'GRA']);
    expect(essay.substring(w.errors[0].start, w.errors[0].end), 'people has');

    final s = SpeakingGrade.fromJson(fixture('speaking_grade'));
    expect(s.pronunciation!.words, hasLength(3));
    expect(s.criteria.last.name, 'P');
    expect(
        SpeakingGrade.fromJson(
                {...fixture('speaking_grade'), 'pronunciation': null})
            .pronunciation,
        isNull);
  });

  group('GradingRemoteService', () {
    test('gradeWriting gửi đúng body, trả model', () async {
      final (dio, reqs) =
          fakeDio(200, {'success': true, 'data': fixture('writing_grade')});
      final g = await GradingRemoteService(dio: dio).gradeWriting(
          taskType: 'task2', prompt: 'P', essay: essay, explainLang: 'vi');
      expect(reqs.single.path, 'ai/grade/writing');
      expect((reqs.single.data as Map)['essay'], essay);
      expect(g.errors, hasLength(2));
    });

    test('lỗi 400 => GradingFailure mang message backend', () async {
      final (dio, _) = fakeDio(400, {
        'statusCode': 400,
        'message': {'message': 'Bài viết cần ít nhất 50 từ (hiện có 2)'},
      });
      expect(
        () => GradingRemoteService(dio: dio).gradeWriting(
            taskType: 'task2', prompt: 'P', essay: 'x', explainLang: 'vi'),
        throwsA(isA<GradingFailure>()
            .having((e) => e.message, 'message', contains('50 từ'))),
      );
    });

    test('429 => message thân thiện', () async {
      final (dio, _) = fakeDio(429, {'message': 'ThrottlerException'});
      expect(
        () => GradingRemoteService(dio: dio).gradeWriting(
            taskType: 'task2', prompt: 'P', essay: 'x', explainLang: 'vi'),
        throwsA(isA<GradingFailure>()
            .having((e) => e.message, 'message', contains('1 phút'))),
      );
    });
  });

  testWidgets('WritingResult: tô màu lỗi, chạm mở giải thích', (tester) async {
    final g = WritingGrade.fromJson(fixture('writing_grade'), essay: essay);
    await tester.pumpWidget(
        MaterialApp(home: WritingResultPage(attemptId: store.put(g))));
    expect(find.text('6.0'), findsWidgets);

    await tester.tap(find.text('Lỗi (2)'));
    await tester.pumpAndSettle();
    final rich = tester.widget<RichText>(find.byWidgetPredicate(
        (w) => w is RichText && w.text.toPlainText() == essay));
    final spans = <TextSpan>[];
    rich.text.visitChildren((s) {
      if (s is TextSpan && s.recognizer != null) spans.add(s);
      return true;
    });
    expect(spans.map((s) => s.text), ['people has', 'very very important']);

    (spans.first.recognizer! as dynamic).onTap();
    await tester.pumpAndSettle();
    expect(find.text('people have'), findsOneWidget);
    expect(find.textContaining('plural'), findsOneWidget);
  });

  testWidgets('HighlightedEssay bỏ span chồng lấn / ngoài phạm vi',
      (tester) async {
    const e = WritingError(
        quote: '', start: 0, end: 5, type: 't', fix: '', explanation: '');
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: HighlightedEssay(essay: 'Hello world', errors: [
          e,
          WritingError(
              quote: '', start: 3, end: 8, type: 't', fix: '', explanation: ''),
          WritingError(
              quote: '',
              start: 6,
              end: 99,
              type: 't',
              fix: '',
              explanation: ''),
        ]),
      ),
    ));
    expect(find.text('Hello world', findRichText: true), findsOneWidget);
  });

  testWidgets('SpeakingResult: transcript tô màu theo điểm + warning',
      (tester) async {
    await tall(tester);
    final g = SpeakingGrade.fromJson(
        {...fixture('speaking_grade'), 'warning': 'Không chấm được phát âm'});
    await tester.pumpWidget(
        MaterialApp(home: SpeakingResultPage(attemptId: store.put(g))));
    expect(find.text('Không chấm được phát âm'), findsOneWidget);
    expect(tester.widget<Text>(find.text('Hanoi')).style!.color, wordColor(40));
    expect(tester.widget<Text>(find.text('I')).style!.color, wordColor(95));
    expect(find.text('Pronunciation'), findsOneWidget);
  });

  group('WritingPage nháp', () {
    setUp(() async {
      SharedPreferences.setMockInitialValues(
          {'draft:writing:t1': 'saved draft text'});
      final prefs = await SharedPreferences.getInstance();
      final (dio, _) = fakeDio(200, {});
      GetIt.I
        ..registerSingleton(prefs)
        ..registerSingleton(GradingRemoteService(dio: dio));
    });
    tearDown(() {
      GetIt.I
        ..unregister<SharedPreferences>()
        ..unregister<GradingRemoteService>();
    });

    testWidgets(
        'khôi phục nháp, gõ thì tự lưu sau 1s, nút nộp khóa khi < 50 từ',
        (tester) async {
      await tall(tester);
      await tester
          .pumpWidget(const MaterialApp(home: WritingPage(testId: 't1')));
      expect(find.text('saved draft text'), findsOneWidget);
      expect(find.textContaining('3 từ'), findsOneWidget);
      final submit =
          find.widgetWithText(FilledButton, 'Nộp bài & chấm bằng AI');
      expect(tester.widget<FilledButton>(submit).onPressed, isNull);

      await tester.enterText(
          find.byKey(const Key('essay')), List.filled(60, 'w').join(' '));
      await tester.pump(const Duration(milliseconds: 1100));
      expect(GetIt.I<SharedPreferences>().getString('draft:writing:t1'),
          startsWith('w w'));
      expect(tester.widget<FilledButton>(submit).onPressed, isNotNull);

      await tester.pumpWidget(const SizedBox()); // dispose: huỷ timer
    });
  });
}
