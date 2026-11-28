import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_template/domain/entity/auth/auth_session.dart';
import 'package:flutter_template/interactor/theme/theme_interactor.dart';
import 'package:flutter_template/presentation/base/theme/theme_state.dart';
import 'package:flutter_template/presentation/base/theme/theme_view_model.dart';
import 'package:flutter_template/presentation/base/theme/theme_view_model_impl.dart';
import 'package:flutter_template/presentation/destinations/history/history_page.dart';
import 'package:flutter_template/presentation/destinations/history/history_service.dart';
import 'package:flutter_template/presentation/destinations/home/home_page.dart';
import 'package:flutter_template/presentation/destinations/home/home_service.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_page.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_service.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

Map<String, dynamic> loadFixture(String name) =>
    jsonDecode(File('test/fixtures/$name.json').readAsStringSync())
        as Map<String, dynamic>;

Dio routeFakeDio(Map<String, (int, Object)> routes,
    [List<RequestOptions>? log]) {
  final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
  dio.interceptors.add(InterceptorsWrapper(onRequest: (options, handler) {
    log?.add(options);
    final match = routes[options.path];
    if (match == null) {
      handler.reject(DioException.badResponse(
        statusCode: 404,
        requestOptions: options,
        response: Response<Object?>(
            requestOptions: options,
            statusCode: 404,
            data: {'message': 'Not found'}),
      ));
      return;
    }
    final (status, body) = match;
    final res = Response<Object?>(
        requestOptions: options, statusCode: status, data: body);
    if (status >= 400) {
      handler.reject(DioException.badResponse(
          statusCode: status, requestOptions: options, response: res));
    } else {
      handler.resolve(res);
    }
  }));
  return dio;
}

class _FakeThemeInteractor implements ThemeInteractor {
  ThemeMode _mode = ThemeMode.system;
  bool _dynamic = false;

  @override
  bool getIsDynamicEnabled() => _dynamic;

  @override
  ThemeMode getThemeMode() => _mode;

  @override
  Future setIsDynamicEnabled(bool isEnabled) async => _dynamic = isEnabled;

  @override
  Future setThemeMode(ThemeMode mode) async => _mode = mode;

  Stream<ThemeState> getThemeStateStream() => const Stream.empty();
}

class _FakeAuthRepo implements AuthRepository {
  bool loggedOut = false;

  @override
  void Function()? onSessionExpired;

  @override
  AuthSession? get session => null;

  @override
  Future<AuthSession> login(LoginCredentials credentials) async =>
      throw UnimplementedError();

  @override
  Future<AuthSession> register(RegisterCredentials credentials) async =>
      throw UnimplementedError();

  @override
  Future<void> logout() async {
    loggedOut = true;
  }

  @override
  Future<AuthSession> refresh() async => throw UnimplementedError();
}

void main() {
  tearDown(GetIt.I.reset);

  group('T4 HomePage', () {
    testWidgets('renders today card, 4 skill bands, shortcuts from fixtures',
        (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      final dio = routeFakeDio({
        'daily/today': (200, loadFixture('daily_today')),
        'stats/me': (200, loadFixture('stats_me')),
      });
      GetIt.I.registerSingleton(HomeRemoteService(dio: dio));

      await tester.pumpWidget(const MaterialApp(home: HomePage()));
      await tester.pumpAndSettle();

      expect(find.text('Hôm nay'), findsOneWidget);
      expect(find.text('7 ngày'), findsOneWidget);
      expect(find.text('10'), findsOneWidget);
      expect(find.text('5'), findsOneWidget);
      expect(find.text('Overall 6.5 · B2'), findsOneWidget);
      expect(find.text('Reading'), findsOneWidget);
      expect(find.text('Listening'), findsOneWidget);
      expect(find.text('Writing'), findsOneWidget);
      expect(find.text('Speaking'), findsOneWidget);
      expect(find.text('Thi thử'), findsOneWidget);
      expect(find.text('Quiz'), findsOneWidget);
      expect(find.text('Flashcard'), findsOneWidget);
      expect(find.text('Chat AI'), findsOneWidget);
    });

    testWidgets('shows error state and retries successfully', (tester) async {
      var fail = true;
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      dio.interceptors.add(InterceptorsWrapper(onRequest: (o, h) {
        if (fail) {
          h.reject(DioException.badResponse(
            statusCode: 500,
            requestOptions: o,
            response: Response<Object?>(requestOptions: o, statusCode: 500),
          ));
          return;
        }
        final data = o.path == 'daily/today'
            ? loadFixture('daily_today')
            : loadFixture('stats_me');
        h.resolve(
            Response<Object?>(requestOptions: o, statusCode: 200, data: data));
      }));

      GetIt.I.registerSingleton(HomeRemoteService(dio: dio));
      await tester.pumpWidget(const MaterialApp(home: HomePage()));
      await tester.pumpAndSettle();

      expect(find.text('Thử lại'), findsOneWidget);

      fail = false;
      await tester.tap(find.text('Thử lại'));
      await tester.pumpAndSettle();

      expect(find.text('Hôm nay'), findsOneWidget);
    });
  });

  group('T5 HistoryPage', () {
    testWidgets('renders charts, weak tags, attempts from fixtures',
        (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      final dio = routeFakeDio({
        'stats/me': (200, loadFixture('stats_me')),
        'attempts': (200, loadFixture('attempts_mine')),
      });
      GetIt.I.registerSingleton(HistoryRemoteService(dio: dio));

      await tester.pumpWidget(const MaterialApp(home: HistoryPage()));
      await tester.pumpAndSettle();

      expect(find.byType(LineChart), findsOneWidget);
      expect(find.byType(RadarChart), findsOneWidget);
      expect(find.text('True / False / Not Given'), findsOneWidget);
      expect(
          find.text('Urban Farming and Vertical Agriculture'), findsOneWidget);
    });

    testWidgets('shows empty state with guidance when no data', (tester) async {
      final dio = routeFakeDio({
        'stats/me': (
          200,
          {
            'success': true,
            'data': {
              'skills': {
                'reading': 0,
                'listening': 0,
                'writing': 0,
                'speaking': 0
              },
              'bandHistory': [],
              'weakTags': [],
            }
          }
        ),
        'attempts': (200, {'success': true, 'data': []}),
      });
      GetIt.I.registerSingleton(HistoryRemoteService(dio: dio));

      await tester.pumpWidget(const MaterialApp(home: HistoryPage()));
      await tester.pumpAndSettle();

      expect(find.text('Chưa có dữ liệu tiến độ'), findsOneWidget);
      expect(find.text('Làm bài thi thử ngay'), findsOneWidget);
    });
  });

  group('T6 SettingsPage & UserSettingsStore', () {
    test('persists and reloads settings in SharedPreferences', () async {
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();
      final store = UserSettingsStore(prefs);

      const updated = UserSettings(
        explainLang: 'en',
        targetBand: 7.5,
        dailyWords: 20,
        dailyQuestions: 10,
        reminderHour: 21,
        reminderMinute: 30,
        animationsEnabled: false,
      );
      await store.save(updated);

      final reloaded = UserSettingsStore(prefs).load();
      expect(reloaded.explainLang, 'en');
      expect(reloaded.targetBand, 7.5);
      expect(reloaded.dailyWords, 20);
      expect(reloaded.dailyQuestions, 10);
      expect(reloaded.reminderHour, 21);
      expect(reloaded.reminderMinute, 30);
      expect(reloaded.animationsEnabled, isFalse);
      expect(animationsEnabledNotifier.value, isFalse);
    });

    testWidgets('updates explainLang and syncs PATCH /users/me',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();
      final reqs = <RequestOptions>[];
      final dio = routeFakeDio({
        'users/me': (200, {'success': true, 'data': {}}),
      }, reqs);

      GetIt.I
        ..registerSingleton(UserSettingsStore(prefs))
        ..registerSingleton(SettingsRemoteService(dio: dio))
        ..registerSingleton<AuthRepository>(_FakeAuthRepo());

      await tester.pumpWidget(ProviderScope(
        overrides: [
          themeViewModelProvider.overrideWith(
            (_) => ThemeViewModelImpl(themeInteractor: _FakeThemeInteractor()),
          ),
        ],
        child: const MaterialApp(home: SettingsPage()),
      ));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Anh'));
      await tester.pumpAndSettle();

      expect(prefs.getString(UserSettingsStore.keyExplainLang), 'en');
      expect(reqs.single.method, 'PATCH');
      expect(reqs.single.path, 'users/me');
      expect((reqs.single.data as Map)['explainLang'], 'en');

      final animationSwitch = find.byType(SwitchListTile);
      await tester.scrollUntilVisible(
        find.text('Hiệu ứng chuyển động'),
        300,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(animationSwitch);
      await tester.pumpAndSettle();

      expect(prefs.getBool(UserSettingsStore.keyAnimationsEnabled), isFalse);
      expect(animationsEnabledNotifier.value, isFalse);
      expect(reqs, hasLength(1));
    });
  });
}
