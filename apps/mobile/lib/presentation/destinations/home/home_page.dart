import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/home/home_models.dart';
import 'package:flutter_template/presentation/destinations/home/home_service.dart';

@RoutePage()
class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  late final HomeRemoteService _service = HomeRemoteService.fromGetIt();

  bool _loading = true;
  String? _error;
  HomeDashboardData? _data;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = _data == null;
      _error = null;
    });
    try {
      final data = await _service.fetchDashboard();
      if (!mounted) return;
      setState(() {
        _data = data;
        _loading = false;
      });
    } on HomeFailure catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Đã xảy ra lỗi không xác định.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        title: const Text('English360'),
        actions: [
          IconButton(
            tooltip: 'Cài đặt',
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => context.router.push(const SettingsRoute()),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _buildBody(context, theme),
      ),
    );
  }

  Widget _buildBody(BuildContext context, ThemeData theme) {
    if (_loading && _data == null) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null && _data == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 64),
          Icon(Icons.cloud_off_outlined,
              size: 56, color: theme.colorScheme.error),
          const SizedBox(height: 16),
          Text(
            _error!,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyLarge,
          ),
          const SizedBox(height: 16),
          Center(
            child: FilledButton.icon(
              onPressed: _load,
              icon: const Icon(Icons.refresh),
              label: const Text('Thử lại'),
            ),
          ),
        ],
      );
    }

    final data = _data!;
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      children: [
        if (data.isSampleFallback)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Material(
              color: theme.colorScheme.secondaryContainer,
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                child: Row(
                  children: [
                    Icon(Icons.info_outline,
                        size: 18,
                        color: theme.colorScheme.onSecondaryContainer),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Đang hiển thị dữ liệu mẫu (API backend chưa kích hoạt).',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSecondaryContainer,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        _TodayCard(daily: data.daily),
        const SizedBox(height: 16),
        _SkillBandsCard(stats: data.stats),
        const SizedBox(height: 16),
        Text('Lối tắt luyện tập', style: theme.textTheme.titleMedium),
        const SizedBox(height: 10),
        _ShortcutsGrid(),
      ],
    );
  }
}

class _TodayCard extends StatelessWidget {
  final DailyTodaySummary daily;
  const _TodayCard({required this.daily});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Card(
      elevation: 0,
      color: colors.primaryContainer.withValues(alpha: 0.45),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.wb_sunny_outlined, color: colors.primary),
                const SizedBox(width: 8),
                Text('Hôm nay', style: theme.textTheme.titleMedium),
                const Spacer(),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.orange.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.local_fire_department,
                          size: 16, color: Colors.deepOrange),
                      const SizedBox(width: 4),
                      Text(
                        '${daily.streak} ngày',
                        style: theme.textTheme.labelMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Colors.deepOrange,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _MetricTile(
                    icon: Icons.style_outlined,
                    value: '${daily.wordsCount}',
                    label: 'Từ vựng hôm nay',
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _MetricTile(
                    icon: Icons.quiz_outlined,
                    value: '${daily.questionsCount}',
                    label: 'Câu hỏi luyện tập',
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () => context.router.push(const DailyRoute()),
                icon: Icon(
                  daily.done ? Icons.check_circle_outline : Icons.play_arrow,
                ),
                label: Text(
                  daily.done
                      ? 'Đã hoàn thành hôm nay'
                      : 'Bắt đầu bài học hằng ngày',
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MetricTile extends StatelessWidget {
  final IconData icon;
  final String value;
  final String label;

  const _MetricTile({
    required this.icon,
    required this.value,
    required this.label,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(icon, color: theme.colorScheme.primary),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(value,
                    style: theme.textTheme.titleLarge
                        ?.copyWith(fontWeight: FontWeight.bold)),
                Text(label,
                    style: theme.textTheme.bodySmall,
                    overflow: TextOverflow.ellipsis),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SkillBandsCard extends StatelessWidget {
  final SkillBands stats;
  const _SkillBandsCard({required this.stats});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text('Band hiện tại', style: theme.textTheme.titleMedium),
                const Spacer(),
                Chip(
                  label: Text(
                    'Overall ${stats.overallBand.toStringAsFixed(1)} · ${stats.cefr}',
                    style: theme.textTheme.labelMedium
                        ?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              childAspectRatio: 2.4,
              children: [
                _SkillBadge('Reading', stats.reading, Icons.menu_book_outlined),
                _SkillBadge(
                    'Listening', stats.listening, Icons.headphones_outlined),
                _SkillBadge('Writing', stats.writing, Icons.edit_note_outlined),
                _SkillBadge(
                    'Speaking', stats.speaking, Icons.mic_none_outlined),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _SkillBadge extends StatelessWidget {
  final String label;
  final double band;
  final IconData icon;

  const _SkillBadge(this.label, this.band, this.icon);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(icon, size: 20, color: theme.colorScheme.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(label, style: theme.textTheme.bodyMedium),
          ),
          Text(
            band.toStringAsFixed(1),
            style: theme.textTheme.titleMedium
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
        ],
      ),
    );
  }
}

class _ShortcutsGrid extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final items = [
      (
        'Thi thử',
        '4 kỹ năng IELTS',
        Icons.school_outlined,
        () => context.router.navigate(const ExamListRoute()),
      ),
      (
        'Quiz',
        'Luyện trắc nghiệm',
        Icons.bolt_outlined,
        () => context.router.push(PracticeSetupRoute()),
      ),
      (
        'Flashcard',
        'Ôn từ vựng SRS',
        Icons.style_outlined,
        () => context.router.navigate(const VocabDecksRoute()),
      ),
      (
        'Chat AI',
        'Gia sư tiếng Anh',
        Icons.chat_bubble_outline,
        () => context.router.navigate(ChatRoute()),
      ),
      (
        'Ngữ pháp',
        'Chủ điểm & bài tập',
        Icons.menu_book_outlined,
        () => context.router.push(const GrammarListRoute()),
      ),
      (
        'Bài học hôm nay',
        'Từ mới & câu hỏi',
        Icons.today_outlined,
        () => context.router.push(const DailyRoute()),
      ),
    ];

    return Column(children: [
      _grid(context, items),
      const SizedBox(height: 10),
      Card(
        clipBehavior: Clip.antiAlias,
        color: const Color(0xFF0D1B4C),
        child: ListTile(
          onTap: () => context.router.push(const MillionaireRoute()),
          leading: const Icon(Icons.emoji_events, color: Color(0xFFFFC107)),
          title: const Text('Ai là triệu phú',
              style:
                  TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
          subtitle: const Text('15 câu hỏi · 3 quyền trợ giúp',
              style: TextStyle(color: Colors.white70)),
          trailing: const Icon(Icons.chevron_right, color: Colors.white70),
        ),
      ),
    ]);
  }

  Widget _grid(BuildContext context,
      List<(String, String, IconData, VoidCallback)> items) {
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 1.85,
      children: items
          .map(
            (item) => Card(
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: item.$4,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(item.$3,
                          color: Theme.of(context).colorScheme.primary),
                      const SizedBox(height: 6),
                      Text(item.$1,
                          style: Theme.of(context)
                              .textTheme
                              .titleSmall
                              ?.copyWith(fontWeight: FontWeight.w600)),
                      Text(item.$2,
                          style: Theme.of(context).textTheme.bodySmall,
                          overflow: TextOverflow.ellipsis),
                    ],
                  ),
                ),
              ),
            ),
          )
          .toList(),
    );
  }
}
