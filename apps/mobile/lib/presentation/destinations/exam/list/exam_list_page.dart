import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/theme/color/color_palette.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/services/exam/exam_models.dart';
import 'package:flutter_template/services/exam/exam_service.dart';
import 'package:flutter_template/presentation/destinations/exam/common_rl/state_views.dart';

const _skillMeta = {
  'reading': (
    label: 'Reading',
    icon: Icons.menu_book_rounded,
    color: Warm.sage
  ),
  'listening': (
    label: 'Listening',
    icon: Icons.headphones_rounded,
    color: Warm.clay
  ),
  'writing': (
    label: 'Writing',
    icon: Icons.edit_note_rounded,
    color: Warm.terracotta
  ),
  'speaking': (label: 'Speaking', icon: Icons.mic_rounded, color: Warm.mustard),
};

@RoutePage()
class ExamListPage extends StatefulWidget {
  const ExamListPage({super.key});

  @override
  State<ExamListPage> createState() => _ExamListPageState();
}

class _ExamListPageState extends State<ExamListPage> {
  final _service = ExamService();
  final _scroll = ScrollController();

  String? _skill;
  String? _level;
  final _items = <TestSummary>[];
  int _page = 0;
  bool _hasMore = true;
  bool _loading = false;
  String? _error;

  /// Tăng mỗi lần đổi bộ lọc để bỏ response cũ về muộn.
  int _gen = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 400) _loadMore();
    });
    _refresh();
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    _gen++;
    setState(() {
      _items.clear();
      _page = 0;
      _hasMore = true;
      _error = null;
      _loading = false;
    });
    await _loadMore();
  }

  Future<void> _loadMore() async {
    if (_loading || !_hasMore) return;
    final gen = _gen;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await _service.listTests(
          skill: _skill, level: _level, page: _page + 1);
      if (!mounted || gen != _gen) return;
      setState(() {
        _items.addAll(page.items);
        _page = page.page;
        _hasMore = page.hasMore;
      });
    } on ExamFailure catch (e) {
      if (mounted && gen == _gen) setState(() => _error = e.message);
    } finally {
      if (mounted && gen == _gen) setState(() => _loading = false);
    }
  }

  void _open(TestSummary t) {
    final route = switch (t.skill) {
      'reading' => ReadingRoute(testId: t.id) as PageRouteInfo,
      'listening' => ListeningRoute(testId: t.id),
      'writing' => WritingRoute(testId: t.id),
      _ => SpeakingRoute(testId: t.id),
    };
    context.router.push(route);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Luyện thi')),
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: CustomScrollView(
          controller: _scroll,
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              sliver: SliverToBoxAdapter(child: _practiceCards()),
            ),
            SliverToBoxAdapter(child: _filters()),
            ..._listSlivers(),
          ],
        ),
      ),
    );
  }

  Widget _practiceCards() {
    final cs = Theme.of(context).colorScheme;
    return Row(children: [
      Expanded(
        child: _FeatureCard(
          icon: Icons.bolt_rounded,
          title: 'Luyện quiz',
          subtitle: 'Câu hỏi nhanh, giải thích ngay',
          bg: cs.primaryContainer,
          fg: cs.onPrimaryContainer,
          onTap: () => context.router.push(PracticeSetupRoute()),
        ),
      ),
      const SizedBox(width: 12),
      Expanded(
        child: _FeatureCard(
          icon: Icons.emoji_events_rounded,
          title: 'Ai là triệu phú',
          subtitle: '15 câu, 3 quyền trợ giúp',
          bg: cs.tertiaryContainer,
          fg: cs.onTertiaryContainer,
          onTap: () => context.router.push(const MillionaireRoute()),
        ),
      ),
    ]);
  }

  Widget _filters() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              for (final s in [null, ...examSkills])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    avatar: s == null ? null : Icon(_skillMeta[s]!.icon),
                    label: Text(s == null ? 'Tất cả' : _skillMeta[s]!.label),
                    selected: _skill == s,
                    onSelected: (_) {
                      _skill = s;
                      _refresh();
                    },
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 8),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              for (final l in [null, ...cefrLevels])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: FilterChip(
                    label: Text(l ?? 'Mọi trình độ'),
                    selected: _level == l,
                    onSelected: (_) {
                      _level = l;
                      _refresh();
                    },
                  ),
                ),
            ]),
          ),
        ],
      ),
    );
  }

  List<Widget> _listSlivers() {
    if (_items.isEmpty) {
      final Widget child;
      if (_error != null) {
        child = ErrorStateView(message: _error!, onRetry: _refresh);
      } else if (_loading || _hasMore) {
        child = const LoadingStateView();
      } else {
        child = EmptyStateView(
          icon: Icons.search_off_rounded,
          title: 'Chưa có đề',
          message: 'Không có đề'
              '${_skill == null ? '' : ' ${_skillMeta[_skill]!.label}'}'
              '${_level == null ? '' : ' trình độ $_level'}. Thử bộ lọc khác.',
        );
      }
      return [SliverFillRemaining(hasScrollBody: false, child: child)];
    }
    return [
      SliverPadding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
        sliver: SliverList.separated(
          itemCount: _items.length,
          separatorBuilder: (_, __) => const SizedBox(height: 10),
          itemBuilder: (context, i) {
            final test = _items[i];
            return TweenAnimationBuilder<double>(
              key: ValueKey(test.id),
              tween: Tween(begin: 0, end: 1),
              duration: const Duration(milliseconds: 320),
              curve: Curves.easeOutCubic,
              builder: (context, value, child) => Opacity(
                opacity: value,
                child: Transform.translate(
                  offset: Offset(0, 12 * (1 - value)),
                  child: child,
                ),
              ),
              child: _TestTile(test: test, onTap: () => _open(test)),
            );
          },
        ),
      ),
      SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Center(
            child: _error != null
                ? TextButton.icon(
                    onPressed: _loadMore,
                    icon: const Icon(Icons.refresh_rounded),
                    label: Text('$_error Thử lại'),
                  )
                : _loading
                    ? const CircularProgressIndicator()
                    : _hasMore
                        ? const SizedBox.shrink()
                        : Text('Đã hiển thị tất cả ${_items.length} đề',
                            style: Theme.of(context).textTheme.bodySmall),
          ),
        ),
      ),
    ];
  }
}

class _FeatureCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Color bg;
  final Color fg;
  final VoidCallback onTap;

  const _FeatureCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.bg,
    required this.fg,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Card(
      elevation: 0,
      color: bg,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, color: fg, size: 30),
              const SizedBox(height: 12),
              Text(title,
                  style: text.titleMedium
                      ?.copyWith(color: fg, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(subtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: text.bodySmall?.copyWith(color: fg)),
            ],
          ),
        ),
      ),
    );
  }
}

class _TestTile extends StatelessWidget {
  final TestSummary test;
  final VoidCallback onTap;
  const _TestTile({required this.test, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final meta = _skillMeta[test.skill];
    final skillColor = meta?.color ?? cs.secondary;
    return Card(
      elevation: 0,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: cs.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: skillColor.withValues(alpha: .15),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(meta?.icon ?? Icons.quiz_outlined, color: skillColor),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(test.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: text.titleSmall
                          ?.copyWith(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 6),
                  Wrap(spacing: 12, runSpacing: 4, children: [
                    if (meta != null) _Meta(icon: meta.icon, text: meta.label),
                    _Meta(
                        icon: Icons.timer_outlined,
                        text: '${test.durationMin} phút'),
                    _Meta(
                        icon: Icons.format_list_numbered_rounded,
                        text: '${test.questionCount} câu'),
                  ]),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: cs.primaryContainer,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(test.level,
                  style: text.labelMedium?.copyWith(
                      color: cs.onPrimaryContainer,
                      fontWeight: FontWeight.w700)),
            ),
          ]),
        ),
      ),
    );
  }
}

class _Meta extends StatelessWidget {
  final IconData icon;
  final String text;
  const _Meta({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) {
    final color = Theme.of(context).colorScheme.onSurfaceVariant;
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(icon, size: 14, color: color),
      const SizedBox(width: 4),
      Text(text,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(color: color)),
    ]);
  }
}
