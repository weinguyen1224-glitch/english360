import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/animations/staggered_entrance.dart';
import 'package:flutter_template/presentation/base/animations/tab_entrance_signals.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/presentation/destinations/vocab/vocab_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/widgets/state_views.dart';

@RoutePage()
class VocabDecksPage extends StatefulWidget {
  const VocabDecksPage({super.key});

  @override
  State<VocabDecksPage> createState() => _VocabDecksPageState();
}

class _VocabDecksPageState extends State<VocabDecksPage> {
  final _service = VocabService();
  List<VocabDeck>? _decks;
  int _due = 0;
  String? _error;
  bool _loading = true;
  int _entranceCycle = 0;

  @override
  void initState() {
    super.initState();
    TabEntranceSignals.vocabulary.addListener(_onTabEntrance);
    _load();
  }

  void _onTabEntrance() {
    if (mounted) setState(() => _entranceCycle++);
  }

  @override
  void dispose() {
    TabEntranceSignals.vocabulary.removeListener(_onTabEntrance);
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = _decks == null;
      _error = null;
    });
    try {
      final results = await Future.wait<Object>(
          [_service.fetchDecks(), _service.fetchDueTotal()]);
      if (!mounted) return;
      setState(() {
        _decks = results[0] as List<VocabDeck>;
        _due = results[1] as int;
      });
    } on ApiFailure catch (e) {
      if (!mounted) return;
      setState(() => _error = e.message);
      if (_decks != null) _snack(e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _snack(String msg) =>
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));

  Future<void> _openStudy(VocabDeck deck) => _study(deck.id);

  Future<void> _study(String deckId) async {
    await context.router.push(VocabStudyRoute(deckId: deckId));
    if (mounted) _load();
  }

  Future<void> _generate() async {
    final deck = await showDialog<VocabDeck>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _GenerateDeckDialog(service: _service),
    );
    if (deck == null || !mounted) return;
    _snack('Đã tạo bộ "${deck.title}" với ${deck.cards.length} thẻ.');
    _openStudy(deck);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Từ vựng')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _generate,
        icon: const Icon(Icons.auto_awesome),
        label: const Text('Tạo bộ bằng AI'),
      ),
      body: ValueListenableBuilder<bool>(
        valueListenable: animationsEnabledNotifier,
        builder: (context, animationsEnabled, _) => RefreshIndicator(
          onRefresh: _load,
          child: _body(animationsEnabled),
        ),
      ),
    );
  }

  Widget _body(bool animationsEnabled) {
    if (_loading && _decks == null) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_decks == null) {
      return MessageView.error(
          message: _error ?? 'Đã xảy ra lỗi.', onRetry: _load);
    }
    final decks = _decks!;
    final theme = Theme.of(context);

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
      children: [
        _stagger(
          child: _DueHeader(
            due: _due,
            deckCount: decks.length,
            onReview: _due == 0 ? null : () => _study('due'),
          ),
          index: 0,
          enabled: animationsEnabled,
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _stagger(
                child: _QuickTile(
                  icon: Icons.wb_sunny_outlined,
                  title: 'Bài học hôm nay',
                  onTap: () => context.router.push(const DailyRoute()),
                ),
                index: 1,
                enabled: animationsEnabled,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _stagger(
                child: _QuickTile(
                  icon: Icons.menu_book_outlined,
                  title: 'Ngữ pháp',
                  onTap: () => context.router.push(const GrammarListRoute()),
                ),
                index: 2,
                enabled: animationsEnabled,
              ),
            ),
          ],
        ),
        const SizedBox(height: 20),
        Text('Bộ thẻ của bạn', style: theme.textTheme.titleMedium),
        const SizedBox(height: 8),
        if (decks.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 40),
            child: Column(
              children: [
                Icon(Icons.style_outlined,
                    size: 56, color: theme.colorScheme.outline),
                const SizedBox(height: 12),
                Text(
                  'Chưa có bộ thẻ nào.\nBấm "Tạo bộ bằng AI" để bắt đầu.',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodyLarge,
                ),
              ],
            ),
          )
        else
          GridView(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 260,
              mainAxisExtent: 200,
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
            ),
            children: [
              for (var i = 0; i < decks.length; i++)
                _stagger(
                  child: _DeckTile(
                    deck: decks[i],
                    onTap: () => _openStudy(decks[i]),
                  ),
                  index: 3 + i,
                  enabled: animationsEnabled,
                  key: decks[i].id,
                ),
            ],
          ),
      ],
    );
  }

  Widget _stagger({
    required Widget child,
    required int index,
    required bool enabled,
    String? key,
  }) {
    final delayIndex = index < 8 ? index : 8;
    return StaggeredEntrance(
      key: ValueKey('$_entranceCycle:${key ?? index}'),
      enabled: enabled,
      delay: Duration(milliseconds: delayIndex * 55),
      beginOffset: const Offset(0, 0.08),
      child: child,
    );
  }
}

class _DueHeader extends StatelessWidget {
  final int due;
  final int deckCount;
  final VoidCallback? onReview;
  const _DueHeader({required this.due, required this.deckCount, this.onReview});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Card(
      elevation: 0,
      color: colors.primaryContainer,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            CircleAvatar(
              radius: 26,
              backgroundColor: colors.primary,
              child: Icon(Icons.replay_rounded, color: colors.onPrimary),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Cần ôn hôm nay: $due',
                    style: theme.textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: colors.onPrimaryContainer,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    due == 0
                        ? 'Tuyệt vời! Bạn đã ôn xong tất cả.'
                        : 'Trong $deckCount bộ thẻ. Ôn đều mỗi ngày để nhớ lâu.',
                    style: theme.textTheme.bodyMedium
                        ?.copyWith(color: colors.onPrimaryContainer),
                  ),
                ],
              ),
            ),
            if (onReview != null) ...[
              const SizedBox(width: 12),
              FilledButton(onPressed: onReview, child: const Text('Ôn ngay')),
            ],
          ],
        ),
      ),
    );
  }
}

class _QuickTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final VoidCallback onTap;
  const _QuickTile(
      {required this.icon, required this.title, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
          child: Row(
            children: [
              Icon(icon, color: theme.colorScheme.primary),
              const SizedBox(width: 10),
              Expanded(
                child: Text(title,
                    style: theme.textTheme.titleSmall
                        ?.copyWith(fontWeight: FontWeight.w600)),
              ),
              const Icon(Icons.chevron_right),
            ],
          ),
        ),
      ),
    );
  }
}

class _DeckTile extends StatelessWidget {
  final VocabDeck deck;
  final VoidCallback onTap;
  const _DeckTile({required this.deck, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final (icon, tint) = _topicArt(deck.topic);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [tint, Color.lerp(tint, Colors.black, 0.45)!],
                  ),
                ),
                child: Stack(
                  children: [
                    Positioned(
                      right: -14,
                      bottom: -18,
                      child: Icon(icon,
                          size: 96,
                          color: Colors.white.withValues(alpha: 0.22)),
                    ),
                    Center(child: Icon(icon, size: 40, color: Colors.white)),
                    Positioned(
                      top: 8,
                      right: 8,
                      child: _badge(colors),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    deck.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.titleSmall
                        ?.copyWith(fontWeight: FontWeight.w700),
                  ),
                  Text(
                    [
                      if (deck.topic.isNotEmpty) deck.topic,
                      '${deck.cardCount} thẻ'
                    ].join(' · '),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall
                        ?.copyWith(color: colors.outline),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _badge(ColorScheme colors) {
    if (deck.dueCount + deck.newCount == 0) {
      return const Icon(Icons.check_circle, size: 20, color: Colors.white);
    }
    return Badge(
      label: Text(deck.dueCount > 0
          ? '${deck.dueCount} cần ôn'
          : '${deck.newCount} mới'),
      backgroundColor: colors.error,
      padding: const EdgeInsets.symmetric(horizontal: 8),
    );
  }
}

// ponytail: minh hoạ bằng icon + gradient theo chủ đề, không cần asset/mạng.
// Muốn ảnh thật: thêm cột imageUrl cho vocab_deck rồi dùng Image.network.
const _topicArts = <String, (IconData, Color)>{
  'urban': (Icons.location_city_rounded, Color(0xFFB07D62)),
  'culture': (Icons.museum_rounded, Color(0xFFC8553D)),
  'education': (Icons.school_rounded, Color(0xFF8A5A6B)),
  'environment': (Icons.eco_rounded, Color(0xFF7A8B6F)),
  'health': (Icons.favorite_rounded, Color(0xFFC96B5A)),
  'media': (Icons.newspaper_rounded, Color(0xFF9C6B4E)),
  'science': (Icons.science_rounded, Color(0xFF5F7A6E)),
  'society': (Icons.groups_rounded, Color(0xFFD39A35)),
  'technology': (Icons.memory_rounded, Color(0xFF6B5D52)),
  'work': (Icons.work_rounded, Color(0xFF8C8A4E)),
};

const _fallbackArts = [
  (Icons.auto_stories_rounded, Color(0xFFB07D62)),
  (Icons.lightbulb_rounded, Color(0xFFD39A35)),
  (Icons.travel_explore_rounded, Color(0xFF7A8B6F)),
  (Icons.psychology_rounded, Color(0xFF9C6B4E)),
];

(IconData, Color) _topicArt(String topic) {
  final key = topic.trim().toLowerCase();
  return _topicArts[key] ??
      _fallbackArts[
          key.codeUnits.fold(0, (a, b) => a + b) % _fallbackArts.length];
}

class _GenerateDeckDialog extends StatefulWidget {
  final VocabService service;
  const _GenerateDeckDialog({required this.service});

  @override
  State<_GenerateDeckDialog> createState() => _GenerateDeckDialogState();
}

class _GenerateDeckDialogState extends State<_GenerateDeckDialog> {
  final _topic = TextEditingController();
  int _count = 10;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _topic.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final deck = await widget.service
          .generateDeck(topic: _topic.text.trim(), count: _count);
      if (mounted) Navigator.of(context).pop(deck);
    } on ApiFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return AlertDialog(
      title: const Text('Tạo bộ bằng AI'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          TextField(
            controller: _topic,
            enabled: !_busy,
            textInputAction: TextInputAction.done,
            decoration: const InputDecoration(
              labelText: 'Chủ đề (không bắt buộc)',
              hintText: 'vd: Environment, Travel...',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 16),
          Text('Số thẻ', style: theme.textTheme.labelLarge),
          const SizedBox(height: 8),
          SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 5, label: Text('5')),
              ButtonSegment(value: 10, label: Text('10')),
              ButtonSegment(value: 20, label: Text('20')),
              ButtonSegment(value: 30, label: Text('30')),
            ],
            selected: {_count},
            onSelectionChanged:
                _busy ? null : (s) => setState(() => _count = s.first),
          ),
          if (_busy) ...[
            const SizedBox(height: 20),
            const LinearProgressIndicator(),
            const SizedBox(height: 8),
            Text('AI đang soạn thẻ, có thể mất vài chục giây...',
                style: theme.textTheme.bodySmall),
          ],
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!,
                style: theme.textTheme.bodySmall
                    ?.copyWith(color: theme.colorScheme.error)),
          ],
        ],
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(),
          child: const Text('Hủy'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: const Text('Tạo'),
        ),
      ],
    );
  }
}
