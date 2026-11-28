// ignore_for_file: unnecessary_import

import 'package:auto_route/auto_route.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/destinations/auth/login/login_page.dart';
import 'package:flutter_template/presentation/destinations/auth/register/register_page.dart';
import 'package:flutter_template/presentation/destinations/chat/chat_page.dart';
import 'package:flutter_template/presentation/destinations/daily/daily_page.dart';
import 'package:flutter_template/presentation/destinations/exam/list/exam_list_page.dart';
import 'package:flutter_template/presentation/destinations/exam/listening/listening_page.dart';
import 'package:flutter_template/presentation/destinations/exam/reading/reading_page.dart';
import 'package:flutter_template/presentation/destinations/exam/result/exam_result_page.dart';
import 'package:flutter_template/presentation/destinations/exam/speaking/speaking_page.dart';
import 'package:flutter_template/presentation/destinations/exam/speaking_result/speaking_result_page.dart';
import 'package:flutter_template/presentation/destinations/exam/writing/writing_page.dart';
import 'package:flutter_template/presentation/destinations/exam/writing_result/writing_result_page.dart';
import 'package:flutter_template/presentation/destinations/grammar/detail/grammar_detail_page.dart';
import 'package:flutter_template/presentation/destinations/grammar/list/grammar_list_page.dart';
import 'package:flutter_template/presentation/destinations/history/history_page.dart';
import 'package:flutter_template/presentation/destinations/home/home_page.dart';
import 'package:flutter_template/presentation/destinations/millionaire/millionaire_page.dart';
import 'package:flutter_template/presentation/destinations/practice/quiz/quiz_page.dart';
import 'package:flutter_template/presentation/destinations/practice/setup/practice_setup_page.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_page.dart';
import 'package:flutter_template/presentation/destinations/shell/main_shell_page.dart';
import 'package:flutter_template/presentation/destinations/vocab/decks/vocab_decks_page.dart';
import 'package:flutter_template/presentation/destinations/vocab/study/vocab_study_page.dart';

part 'app_router.gr.dart';

/// Route của CẢ nhóm khai báo sẵn ở đây để không ai phải sửa file này (tránh conflict
/// app_router.gr.dart). Cần route mới => nhắn Duy.
@AutoRouterConfig()
class AppRouter extends _$AppRouter {
  @override
  List<AutoRoute> get routes => [
        RedirectRoute(path: '/', redirectTo: '/login'),
        AutoRoute(path: '/login', page: LoginRoute.page, initial: true),
        CustomRoute(
          path: '/register',
          page: RegisterRoute.page,
          transitionsBuilder: _fadeSlideTransition,
          durationInMilliseconds: 320,
        ),
        AutoRoute(path: '/main', page: MainShellRoute.page, children: [
          AutoRoute(path: 'home', page: HomeRoute.page, initial: true),
          AutoRoute(path: 'exam', page: ExamListRoute.page),
          AutoRoute(path: 'vocab', page: VocabDecksRoute.page),
          AutoRoute(path: 'chat', page: ChatRoute.page),
          AutoRoute(path: 'history', page: HistoryRoute.page),
        ]),
        // Đăng (A2–A5)
        CustomRoute(
          path: '/exam/reading/:testId',
          page: ReadingRoute.page,
          transitionsBuilder: _fadeSlideTransition,
          durationInMilliseconds: 320,
        ),
        CustomRoute(
          path: '/exam/listening/:testId',
          page: ListeningRoute.page,
          transitionsBuilder: _fadeSlideTransition,
          durationInMilliseconds: 320,
        ),
        CustomRoute(
          path: '/exam/result/:attemptId',
          page: ExamResultRoute.page,
          transitionsBuilder: _fadeSlideTransition,
          durationInMilliseconds: 320,
        ),
        CustomRoute(
          path: '/practice/setup',
          page: PracticeSetupRoute.page,
          transitionsBuilder: _fadeSlideTransition,
          durationInMilliseconds: 320,
        ),
        CustomRoute(
          path: '/practice/quiz/:sessionId',
          page: QuizRoute.page,
          transitionsBuilder: _fadeSlideTransition,
          durationInMilliseconds: 320,
        ),
        // Duy (D5, D7)
        AutoRoute(path: '/exam/writing/:testId', page: WritingRoute.page),
        AutoRoute(
            path: '/exam/writing-result/:attemptId',
            page: WritingResultRoute.page),
        AutoRoute(path: '/exam/speaking/:testId', page: SpeakingRoute.page),
        AutoRoute(
            path: '/exam/speaking-result/:attemptId',
            page: SpeakingResultRoute.page),
        AutoRoute(path: '/millionaire', page: MillionaireRoute.page),
        // Doanh (O2–O4)
        AutoRoute(path: '/vocab/study/:deckId', page: VocabStudyRoute.page),
        AutoRoute(path: '/daily', page: DailyRoute.page),
        AutoRoute(path: '/grammar', page: GrammarListRoute.page),
        AutoRoute(path: '/grammar/:slug', page: GrammarDetailRoute.page),
        // Thắng (T6)
        AutoRoute(path: '/settings', page: SettingsRoute.page),
      ];
}

Widget _fadeSlideTransition(
      BuildContext context,
      Animation<double> animation,
      Animation<double> secondaryAnimation,
      Widget child,
) {
      final curved = CurvedAnimation(
        parent: animation,
        curve: Curves.easeOutCubic,
        reverseCurve: Curves.easeInCubic,
      );
      return FadeTransition(
        opacity: curved,
        child: SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(0.06, 0),
            end: Offset.zero,
          ).animate(curved),
          child: child,
        ),
      );
}
