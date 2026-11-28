import 'dart:math' as math;

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/theme/color/color_palette.dart';
import 'package:flutter_template/presentation/destinations/vocab/vocab_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/widgets/flip_card.dart';
import 'package:flutter_template/presentation/destinations/vocab/widgets/state_views.dart';

@RoutePage()
class VocabStudyPage extends StatefulWidget {
  final String deckId;
  const VocabStudyPage({
    super.key,
    @PathParam('deckId') required this.deckId,
  });

  @override
  State<VocabStudyPage> createState() => _VocabStudyPageState();
}

class _Grade {
  final String label;
  final int value;
  final Color color;
  const _Grade(this.label, this.value, this.color);
}

const _grades = [
  _Grade('Again', 1, Warm.terracotta),
  _Grade('Hard', 3, Warm.mustard),
  _Grade('Good', 4, Warm.sage),
  _Grade('Easy', 5, Warm.olive),
];

class _VocabStudyPageState extends State<VocabStudyPage> {
  final _service = VocabService();

  bool _loading = true;
  String? _error;
  String _title = 'Học thẻ';
  List<VocabCard> _allCards = const [];

  /// Hàng đợi phiên học; thẻ "Again" được xếp lại cuối hàng.
  final List<VocabCard> _queue = [];
  final Set<String> _doneIds = {};
  int _total = 0;
  bool _flipped = false;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      // 'due' = ôn thẻ đến hạn của mọi bộ.
      if (widget.deckId == 'due') {
        final due = await _service.fetchDue(limit: 100);
        if (!mounted) return;
        setState(() {
          _title = 'Ôn tập hôm nay';
          _allCards = due;
          _startSession(due);
        });
        return;
      }
      final results = await Future.wait<Object>([
        _service.fetchDeck(widget.deckId),
        _service.fetchDue(deckId: widget.deckId),
      ]);
      if (!mounted) return;
      final deck = results[0] as VocabDeck;
      final due = results[1] as List<VocabCard>;
      setState(() {
        _title = deck.title.isEmpty ? 'Học thẻ' : deck.title;
        _allCards = deck.cards;
        _startSession(due);
      });
    } on ApiFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _startSession(List<VocabCard> cards) {
    _queue
      ..clear()
      ..addAll(cards);
    _doneIds.clear();
    _total = cards.length;
    _flipped = false;
  }

  Future<void> _grade(_Grade g) async {
    if (_queue.isEmpty || _submitting) return;
    final card = _queue.first;
    setState(() => _submitting = true);
    try {
      await _service.review(card.id, g.value);
      if (!mounted) return;
      setState(() {
        _queue.removeAt(0);
        if (g.value == 1) {
          _queue.add(card);
        } else {
          _doneIds.add(card.id);
        }
        _flipped = false;
      });
    } on ApiFailure catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(e.message),
        action: SnackBarAction(label: 'Thử lại', onPressed: () => _grade(g)),
      ));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  /// ponytail: ước lượng theo SM-2 lần đầu, không biết repetitions thật;
  /// backend trả interval chính xác sau khi chấm.
  String _intervalGuess(VocabCard card, int grade) {
    if (grade < 3) return '< 1 ngày';
    if (grade == 3) return '1 ngày';
    if (card.isNew) return grade == 4 ? '1 ngày' : '4 ngày';
    return grade == 4 ? '~6 ngày' : '~10 ngày';
  }

  @override
  Widget build(BuildContext context) {
    final showProgress = !_loading && _error == null && _total > 0;
    return Scaffold(
      appBar: AppBar(
        title: Text(_title),
        bottom: showProgress
            ? PreferredSize(
                preferredSize: const Size.fromHeight(4),
                child: LinearProgressIndicator(value: _doneIds.length / _total),
              )
            : null,
      ),
      body: _body(),
    );
  }

  Widget _body() {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return RefreshIndicator(
        onRefresh: _load,
        child: MessageView.error(message: _error!, onRetry: _load),
      );
    }
    if (_total == 0) {
      return RefreshIndicator(
        onRefresh: _load,
        child: MessageView(
          icon: Icons.task_alt,
          message: _allCards.isEmpty
              ? 'Bộ thẻ này chưa có thẻ nào.'
              : 'Không có thẻ nào cần ôn lúc này.\nBạn vẫn có thể ôn lại toàn bộ.',
          actionLabel: 'Ôn lại toàn bộ',
          onAction: _allCards.isEmpty
              ? null
              : () => setState(() => _startSession(_allCards)),
        ),
      );
    }
    if (_queue.isEmpty) {
      return _Congrats(
        count: _total,
        onBack: () => context.router.maybePop(),
      );
    }

    final card = _queue.first;
    final theme = Theme.of(context);
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Row(
              children: [
                Text('Đã thuộc ${_doneIds.length}/$_total',
                    style: theme.textTheme.labelLarge),
                const Spacer(),
                Text('Còn ${_queue.length} lượt',
                    style: theme.textTheme.labelLarge
                        ?.copyWith(color: theme.colorScheme.outline)),
              ],
            ),
            const SizedBox(height: 12),
            Expanded(
              child: Center(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 250),
                  transitionBuilder: (child, anim) => FadeTransition(
                    opacity: anim,
                    child: SlideTransition(
                      position:
                          Tween(begin: const Offset(0.15, 0), end: Offset.zero)
                              .animate(anim),
                      child: child,
                    ),
                  ),
                  child: FlipCard(
                    // Đổi key theo số lượt để thẻ "Again" lặp lại vẫn reset mặt trước.
                    key: ValueKey(
                        '${card.id}-${_queue.length}-${_doneIds.length}'),
                    word: card.word,
                    ipa: card.ipa,
                    pos: card.pos,
                    cefr: card.cefr,
                    meaningVi: card.meaningVi,
                    example: card.example,
                    height: 360,
                    onFlipChanged: (back) {
                      if (back && !_flipped) setState(() => _flipped = true);
                    },
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
            AnimatedCrossFade(
              duration: const Duration(milliseconds: 200),
              crossFadeState: _flipped
                  ? CrossFadeState.showSecond
                  : CrossFadeState.showFirst,
              firstChild: SizedBox(
                width: double.infinity,
                child: FilledButton.tonalIcon(
                  onPressed: null,
                  icon: const Icon(Icons.touch_app_outlined),
                  label: const Text('Lật thẻ để đánh giá'),
                ),
              ),
              secondChild: Row(
                children: [
                  for (final g in _grades)
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4),
                        child: _GradeButton(
                          grade: g,
                          hint: _intervalGuess(card, g.value),
                          onPressed: _submitting ? null : () => _grade(g),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _GradeButton extends StatelessWidget {
  final _Grade grade;
  final String hint;
  final VoidCallback? onPressed;
  const _GradeButton(
      {required this.grade, required this.hint, required this.onPressed});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return FilledButton(
      style: FilledButton.styleFrom(
        backgroundColor: grade.color.withValues(alpha: 0.14),
        foregroundColor: grade.color,
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      onPressed: onPressed,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(grade.label,
              style: theme.textTheme.labelLarge
                  ?.copyWith(fontWeight: FontWeight.bold)),
          const SizedBox(height: 2),
          Text(hint,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.labelSmall),
        ],
      ),
    );
  }
}

class _Congrats extends StatefulWidget {
  final int count;
  final VoidCallback onBack;
  const _Congrats({required this.count, required this.onBack});

  @override
  State<_Congrats> createState() => _CongratsState();
}

class _CongratsState extends State<_Congrats>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2600),
  )..forward();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Stack(
      children: [
        Positioned.fill(
          child: IgnorePointer(
            child: CustomPaint(painter: _ConfettiPainter(_c)),
          ),
        ),
        Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ScaleTransition(
                  scale: CurvedAnimation(
                    parent: _c,
                    curve: const Interval(0, 0.35, curve: Curves.elasticOut),
                  ),
                  child: const Icon(Icons.emoji_events_rounded,
                      size: 96, color: Warm.mustard),
                ),
                const SizedBox(height: 16),
                Text('Chúc mừng!',
                    style: theme.textTheme.headlineMedium
                        ?.copyWith(fontWeight: FontWeight.bold)),
                const SizedBox(height: 8),
                Text(
                  'Bạn đã ôn xong ${widget.count} thẻ.\nHẹn gặp lại ở lượt ôn tiếp theo!',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodyLarge,
                ),
                const SizedBox(height: 24),
                FilledButton.icon(
                  onPressed: widget.onBack,
                  icon: const Icon(Icons.arrow_back),
                  label: const Text('Quay lại bộ thẻ'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _ConfettiPainter extends CustomPainter {
  final Animation<double> progress;
  static final _rand = math.Random(7);
  static final _pieces = List.generate(
    70,
    (_) => (
      x: _rand.nextDouble(),
      speed: 0.6 + _rand.nextDouble() * 0.8,
      drift: (_rand.nextDouble() - 0.5) * 0.3,
      spin: _rand.nextDouble() * 6,
      color: Colors.primaries[_rand.nextInt(Colors.primaries.length)],
    ),
  );

  _ConfettiPainter(this.progress) : super(repaint: progress);

  @override
  void paint(Canvas canvas, Size size) {
    final t = progress.value;
    final paint = Paint();
    for (final p in _pieces) {
      final y = (t * p.speed * 1.3 - 0.15) * size.height;
      final x = (p.x + p.drift * t) * size.width;
      paint.color = p.color.withValues(alpha: (1 - t).clamp(0, 1));
      canvas
        ..save()
        ..translate(x, y)
        ..rotate(p.spin * t * math.pi)
        ..drawRect(const Rect.fromLTWH(-4, -2, 8, 4), paint)
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter old) => false;
}
