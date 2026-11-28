import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/animations/tab_entrance_signals.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:get_it/get_it.dart';

/// Bottom nav 5 tab. Màn con (làm bài, kết quả...) push lên trên shell.
@RoutePage()
class MainShellPage extends StatefulWidget {
  const MainShellPage({super.key});

  @override
  State<MainShellPage> createState() => _MainShellPageState();
}

class _MainShellPageState extends State<MainShellPage> {
  final AuthRepository _auth = GetIt.I.get();

  @override
  void initState() {
    super.initState();
    // Refresh token hết hạn => về màn login.
    _auth.onSessionExpired = () {
      if (mounted) context.router.replaceAll([const LoginRoute()]);
    };
  }

  @override
  void dispose() {
    _auth.onSessionExpired = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AutoTabsScaffold(
      routes: [
        const HomeRoute(),
        const ExamListRoute(),
        const VocabDecksRoute(),
        ChatRoute(),
        const HistoryRoute(),
      ],
      bottomNavigationBuilder: (_, tabsRouter) => NavigationBar(
        selectedIndex: tabsRouter.activeIndex,
        onDestinationSelected: (index) {
          if (index != tabsRouter.activeIndex) {
            TabEntranceSignals.notifySelection(index);
          }
          tabsRouter.setActiveIndex(index);
        },
        destinations: const [
          NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home),
              label: 'Trang chủ'),
          NavigationDestination(
              icon: Icon(Icons.school_outlined),
              selectedIcon: Icon(Icons.school),
              label: 'Luyện thi'),
          NavigationDestination(
              icon: Icon(Icons.style_outlined),
              selectedIcon: Icon(Icons.style),
              label: 'Từ vựng'),
          NavigationDestination(
              icon: Icon(Icons.chat_outlined),
              selectedIcon: Icon(Icons.chat_bubble),
              label: 'Gia sư AI'),
          NavigationDestination(
              icon: Icon(Icons.insights_outlined),
              selectedIcon: Icon(Icons.insights),
              label: 'Tiến độ'),
        ],
      ),
    );
  }
}
