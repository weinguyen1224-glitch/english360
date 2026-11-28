import 'dart:async';
import 'dart:math' as math;

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/theme/color/color_palette.dart';
import 'package:flutter/services.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/services/practice/practice_models.dart';
import 'package:flutter_template/services/practice/practice_service.dart';

@RoutePage()
class QuizPage extends StatefulWidget {
  final String sessionId;
  const QuizPage({
    super.key,
    @PathParam('sessionId') required this.sessionId,
  });

  @override
  State<QuizPage> createState() => _QuizPageState();
}

const _good = Warm.sage;

String _norm(String s) =>
    s.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');

class _QuizPageState extends State<QuizPage> with TickerProviderStateMixin {
  final _service = PracticeService();
  final _fillCtrl = TextEditingController();

  /// Đồng hồ câu hiện tại (null khi phiên không giới hạn giờ).
  AnimationController? _clock;

  /// Hiệu ứng sau khi trả lời: rung lắc (sai) hoặc phóng to nhẹ (đúng).
  late final AnimationController _fx = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 450),
  );
  bool _fxCorrect = true;

  PracticeSession? _session;
  List<PracticeItem> _items = [];
  int _index = 0;
  bool _loading = true;
  String? _error;
  bool _submitting = false;
  bool _retrying = false;
  Timer? _autoNext;

  final Map<String, List<String>> _hints = {};
  String? _hintLoadingFor;

  /// Bottom sheet gợi ý là route riêng: nghe biến này để vẽ lại.
  final _hintRev = ValueNotifier(0);

  bool get _finished => _session != null && _index >= _items.length;
  PracticeItem? get _current => _index < _items.length ? _items[_index] : null;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant QuizPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.sessionId != widget.sessionId) {
      _hints.clear();
      _load();
    }
  }

  @override
  void dispose() {
    _autoNext?.cancel();
    _clock?.dispose();
    _fx.dispose();
    _fillCtrl.dispose();
    _hintRev.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    _stopClock();
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final s = await _service.get(widget.sessionId);
      if (!mounted) return;
      final firstOpen = s.items.indexWhere((i) => !i.answered);
      setState(() {
        _session = s;
        _items = [...s.items];
        _index = firstOpen < 0 ? s.items.length : firstOpen;
        _loading = false;
      });
      _startQuestion();
    } on PracticeFailure catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  void _startQuestion() {
    _stopClock();
    _fillCtrl.clear();
    final secs = _session?.secondsPerQuestion;
    final item = _current;
    if (secs == null || item == null || item.answered) return;
    // ponytail: đồng hồ tính lại từ đầu ở client khi mở lại phiên; server vẫn là trọng tài (timedOut).
    _clock = AnimationController(vsync: this, duration: Duration(seconds: secs))
      ..addStatusListener((status) {
        if (status == AnimationStatus.completed) _submit('', timeout: true);
      })
      ..forward();
    setState(() {});
  }

  void _stopClock() {
    _clock?.dispose();
    _clock = null;
  }

  Future<void> _submit(String value, {bool timeout = false}) async {
    final item = _current;
    final session = _session;
    if (item == null || session == null || item.answered || _submitting) return;
    _clock?.stop();
    FocusScope.of(context).unfocus();
    setState(() => _submitting = true);
    try {
      final r = await _service.answer(session.id, item.questionId, value);
      if (!mounted) return;
      setState(() {
        _items[_index] = item.withResult(value, r);
        _submitting = false;
        _fxCorrect = r.correct;
      });
      if (r.correct) {
        HapticFeedback.mediumImpact();
      } else {
        HapticFeedback.vibrate();
      }
      _fx.forward(from: 0);
      if (timeout) {
        _autoNext = Timer(const Duration(seconds: 3), _next);
      }
    } on PracticeFailure catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      if (e.status == 409) {
        // Lệch thứ tự với server: đồng bộ lại.
        await _load();
        return;
      }
      _clock?.forward();
      _snack(e.message);
    }
  }

  void _next() {
    _autoNext?.cancel();
    if (!mounted || _current?.answered != true) return;
    setState(() => _index++);
    _startQuestion();
  }

  Future<void> _fetchHint(PracticeItem item) async {
    final session = _session;
    final have = _hints[item.questionId] ?? const [];
    if (session == null || have.length >= 2 || _hintLoadingFor != null) return;
    setState(() => _hintLoadingFor = item.questionId);
    _hintRev.value++;
    try {
      final h =
          await _service.hint(session.id, item.questionId, have.length + 1);
      if (!mounted) return;
      setState(() => _hints[item.questionId] = [...have, h]);
    } on PracticeFailure catch (e) {
      _snack(e.message);
    } finally {
      if (mounted) setState(() => _hintLoadingFor = null);
      _hintRev.value++;
    }
  }

  /// A6: mở sheet, lần đầu tự xin gợi ý mức 1; trong sheet có nút xin mức 2.
  Future<void> _hint() async {
    final item = _current;
    if (item == null) return;
    if ((_hints[item.questionId] ?? const []).isEmpty) {
      unawaited(_fetchHint(item));
    }
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => ValueListenableBuilder<int>(
        valueListenable: _hintRev,
        builder: (ctx, _, __) {
          final theme = Theme.of(ctx);
          final hints = _hints[item.questionId] ?? const [];
          final loading = _hintLoadingFor == item.questionId;
          void more() => _fetchHint(item);
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(children: [
                    Icon(Icons.lightbulb, color: theme.colorScheme.tertiary),
                    const SizedBox(width: 8),
                    Text('Gợi ý', style: theme.textTheme.titleLarge),
                  ]),
                  const SizedBox(height: 12),
                  for (var i = 0; i < hints.length; i++)
                    Card(
                      elevation: 0,
                      color: theme.colorScheme.tertiaryContainer,
                      child: ListTile(
                        title: Text('Mức ${i + 1}'),
                        subtitle: Text(hints[i]),
                        textColor: theme.colorScheme.onTertiaryContainer,
                      ),
                    ),
                  if (loading)
                    const Padding(
                      padding: EdgeInsets.all(16),
                      child: Center(child: CircularProgressIndicator()),
                    ),
                  const SizedBox(height: 8),
                  if (hints.length == 1 && !loading)
                    FilledButton.tonalIcon(
                      onPressed: more,
                      icon: const Icon(Icons.tips_and_updates_outlined),
                      label: const Text('Gợi ý rõ hơn (mức 2)'),
                    ),
                  if (hints.isEmpty && !loading)
                    FilledButton.tonal(
                      onPressed: more,
                      child: const Text('Thử lại'),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Future<void> _retryWrong() async {
    final session = _session;
    if (session == null) return;
    setState(() => _retrying = true);
    try {
      final s = await _service.retry(session.id);
      if (!mounted) return;
      await context.router.replace(QuizRoute(sessionId: s.id));
    } on PracticeFailure catch (e) {
      _snack(e.message);
    } finally {
      if (mounted) setState(() => _retrying = false);
    }
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final total = _items.length;
    return Scaffold(
      appBar: AppBar(
        title: Text(_finished
            ? 'Tổng kết'
            : total == 0
                ? 'Luyện quiz'
                : 'Câu ${_index + 1}/$total'),
        actions: [
          if (!_finished && _current != null && !_loading) _hintButton(),
        ],
        bottom: !_loading && !_finished && total > 0
            ? PreferredSize(
                preferredSize: const Size.fromHeight(4),
                child: TweenAnimationBuilder<double>(
                  tween: Tween(end: _index / total),
                  duration: const Duration(milliseconds: 300),
                  builder: (_, v, __) => LinearProgressIndicator(value: v),
                ),
              )
            : null,
      ),
      body: _body(theme),
    );
  }

  Widget _hintButton() {
    final item = _current!;
    final used = _hints[item.questionId]?.length ?? 0;
    final loading = _hintLoadingFor == item.questionId;
    return IconButton(
      tooltip: used == 0 ? 'Gợi ý' : 'Gợi ý thêm',
      onPressed: loading || item.answered ? null : _hint,
      icon: loading
          ? const SizedBox.square(
              dimension: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : Badge(
              isLabelVisible: used > 0,
              label: Text('$used'),
              child: Icon(used > 0 ? Icons.lightbulb : Icons.lightbulb_outline),
            ),
    );
  }

  Widget _body(ThemeData theme) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.cloud_off, size: 48, color: theme.colorScheme.error),
              const SizedBox(height: 12),
              Text(_error!, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton.tonal(
                  onPressed: _load, child: const Text('Thử lại')),
            ],
          ),
        ),
      );
    }
    if (_items.isEmpty) {
      return const Center(child: Text('Phiên này không có câu hỏi.'));
    }
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 250),
      transitionBuilder: (child, anim) => FadeTransition(
        opacity: anim,
        child: SlideTransition(
          position: Tween(begin: const Offset(0.05, 0), end: Offset.zero)
              .animate(anim),
          child: child,
        ),
      ),
      child: _finished
          ? _Summary(
              key: const ValueKey('summary'),
              items: _items,
              hinted: _hints.keys.toSet(),
              retrying: _retrying,
              onRetry: _retryWrong,
              onHome: () => context.router.maybePop(),
            )
          : KeyedSubtree(
              key: ValueKey(_current!.questionId),
              child: _question(theme, _current!),
            ),
    );
  }

  Widget _question(ThemeData theme, PracticeItem item) {
    final hints = _hints[item.questionId] ?? const [];
    return Column(
      children: [
        if (_clock != null ||
            (_session?.secondsPerQuestion != null && item.answered))
          _countdown(theme),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              AnimatedBuilder(
                animation: _fx,
                builder: (_, child) {
                  final t = _fx.value;
                  if (!item.answered || t == 0 || t == 1) return child!;
                  if (_fxCorrect) {
                    return Transform.scale(
                      scale: 1 + 0.04 * math.sin(t * math.pi),
                      child: child,
                    );
                  }
                  return Transform.translate(
                    offset: Offset(math.sin(t * math.pi * 6) * 10 * (1 - t), 0),
                    child: child,
                  );
                },
                child: _promptCard(theme, item),
              ),
              for (var i = 0; i < hints.length; i++)
                Card(
                  color: theme.colorScheme.tertiaryContainer,
                  margin: const EdgeInsets.only(top: 12),
                  child: ListTile(
                    leading: Icon(Icons.lightbulb,
                        color: theme.colorScheme.onTertiaryContainer),
                    title: Text('Gợi ý ${i + 1}'),
                    subtitle: Text(hints[i]),
                    textColor: theme.colorScheme.onTertiaryContainer,
                  ),
                ),
              const SizedBox(height: 16),
              if (item.type == 'fill' || item.choices.isEmpty)
                _fillInput(theme, item)
              else
                for (final c in item.choices) _option(theme, item, c),
              AnimatedSize(
                duration: const Duration(milliseconds: 240),
                curve: Curves.easeOutCubic,
                alignment: Alignment.topCenter,
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 220),
                  transitionBuilder: (child, animation) => FadeTransition(
                    opacity: animation,
                    child: SlideTransition(
                      position: Tween<Offset>(
                        begin: const Offset(0, 0.06),
                        end: Offset.zero,
                      ).animate(animation),
                      child: child,
                    ),
                  ),
                  child: item.answered
                      ? KeyedSubtree(
                          key: const ValueKey('answer-result'),
                          child: _result(theme, item),
                        )
                      : const SizedBox(
                          key: ValueKey('answer-pending'),
                          width: double.infinity,
                        ),
                ),
              ),
            ],
          ),
        ),
        if (item.answered)
          SafeArea(
            minimum: const EdgeInsets.all(16),
            child: FilledButton.icon(
              style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(52)),
              onPressed: _next,
              icon: Icon(_index + 1 >= _items.length
                  ? Icons.flag_outlined
                  : Icons.arrow_forward),
              label: Text(
                  _index + 1 >= _items.length ? 'Xem kết quả' : 'Câu tiếp'),
            ),
          ),
      ],
    );
  }

  Widget _countdown(ThemeData theme) {
    final clock = _clock;
    if (clock == null) {
      return const LinearProgressIndicator(value: 0, minHeight: 6);
    }
    final secs = _session!.secondsPerQuestion!;
    return AnimatedBuilder(
      animation: clock,
      builder: (_, __) {
        final left = 1 - clock.value;
        final color = Color.lerp(
          theme.colorScheme.error,
          theme.colorScheme.primary,
          (left * 2).clamp(0, 1),
        );
        return Column(
          children: [
            LinearProgressIndicator(
              value: left,
              minHeight: 6,
              color: color,
              backgroundColor: theme.colorScheme.surfaceContainerHighest,
            ),
            Padding(
              padding: const EdgeInsets.only(top: 4, right: 16),
              child: Align(
                alignment: Alignment.centerRight,
                child: Text(
                  '${(left * secs).ceil()} giây',
                  style: theme.textTheme.labelMedium?.copyWith(color: color),
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _promptCard(ThemeData theme, PracticeItem item) {
    final typeLabel = switch (item.type) {
      'fill' => 'Điền vào chỗ trống',
      'tfng' => 'True / False / Not Given',
      _ => 'Trắc nghiệm',
    };
    return Card(
      elevation: 0,
      color: theme.colorScheme.surfaceContainerLow,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                Chip(
                  label: Text(typeLabel),
                  visualDensity: VisualDensity.compact,
                ),
                for (final t in item.tags.take(2))
                  Chip(label: Text(t), visualDensity: VisualDensity.compact),
              ],
            ),
            const SizedBox(height: 12),
            Text(item.prompt, style: theme.textTheme.titleLarge),
          ],
        ),
      ),
    );
  }

  bool _isAnswer(PracticeItem item, String value) =>
      item.answer?.any((a) => _norm(a) == _norm(value)) ?? false;

  Widget _option(ThemeData theme, PracticeItem item, String choice) {
    final scheme = theme.colorScheme;
    final answered = item.answered;
    final isRight = answered && _isAnswer(item, choice);
    final isPicked = answered && _norm(item.value ?? '') == _norm(choice);
    final Color? accent = isRight
        ? _good
        : isPicked
            ? scheme.error
            : null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 250),
        decoration: BoxDecoration(
          color: accent?.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(16),
        ),
        child: OutlinedButton(
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(56),
            alignment: Alignment.centerLeft,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            side: BorderSide(
              color: accent ?? scheme.outlineVariant,
              width: accent == null ? 1 : 2,
            ),
            foregroundColor: accent ?? scheme.onSurface,
            disabledForegroundColor:
                accent ?? scheme.onSurface.withValues(alpha: 0.6),
          ),
          onPressed: answered || _submitting ? null : () => _submit(choice),
          child: Row(
            children: [
              Expanded(
                  child: Text(choice,
                      style:
                          theme.textTheme.bodyLarge?.copyWith(color: accent))),
              if (isRight) const Icon(Icons.check_circle, color: _good),
              if (isPicked && !isRight) Icon(Icons.cancel, color: scheme.error),
            ],
          ),
        ),
      ),
    );
  }

  Widget _fillInput(ThemeData theme, PracticeItem item) {
    if (item.answered) {
      final ok = item.correct == true;
      return InputDecorator(
        decoration: InputDecoration(
          enabled: false,
          labelText: 'Câu trả lời của bạn',
          border: const OutlineInputBorder(),
          disabledBorder: OutlineInputBorder(
            borderSide: BorderSide(
              color: ok ? _good : theme.colorScheme.error,
              width: 2,
            ),
          ),
          suffixIcon: Icon(ok ? Icons.check_circle : Icons.cancel,
              color: ok ? _good : theme.colorScheme.error),
        ),
        child: Text(
          (item.value?.isEmpty ?? true) ? '(bỏ trống)' : item.value!,
          style: theme.textTheme.bodyLarge,
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: _fillCtrl,
          autofocus: true,
          enabled: !_submitting,
          maxLength: 500,
          textInputAction: TextInputAction.done,
          decoration: const InputDecoration(
            labelText: 'Nhập đáp án',
            border: OutlineInputBorder(),
          ),
          onChanged: (_) => setState(() {}),
          onSubmitted: (v) {
            if (v.trim().isNotEmpty) _submit(v.trim());
          },
        ),
        FilledButton(
          onPressed: _submitting || _fillCtrl.text.trim().isEmpty
              ? null
              : () => _submit(_fillCtrl.text.trim()),
          child: _submitting
              ? const SizedBox.square(
                  dimension: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Text('Kiểm tra'),
        ),
      ],
    );
  }

  Widget _result(ThemeData theme, PracticeItem item) {
    final ok = item.correct == true;
    final color = ok ? _good : theme.colorScheme.error;
    final title = ok
        ? 'Chính xác!'
        : item.timedOut
            ? 'Hết giờ'
            : 'Chưa đúng';
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(top: 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: color.withValues(alpha: 0.5)),
      ),
      color: color.withValues(alpha: 0.08),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(ok ? Icons.celebration_outlined : Icons.info_outline,
                    color: color),
                const SizedBox(width: 8),
                Text(title,
                    style: theme.textTheme.titleMedium?.copyWith(color: color)),
              ],
            ),
            if (!ok && (item.answer?.isNotEmpty ?? false)) ...[
              const SizedBox(height: 8),
              Text.rich(TextSpan(children: [
                const TextSpan(text: 'Đáp án đúng: '),
                TextSpan(
                  text: item.answer!.join(' / '),
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
              ])),
            ],
            const SizedBox(height: 8),
            Text(
              item.explanation ?? 'Chưa có lời giải thích cho câu này.',
              style: theme.textTheme.bodyMedium,
            ),
          ],
        ),
      ),
    );
  }
}

class _Summary extends StatelessWidget {
  final List<PracticeItem> items;
  final Set<String> hinted;
  final bool retrying;
  final VoidCallback onRetry;
  final VoidCallback onHome;

  const _Summary({
    super.key,
    required this.items,
    required this.hinted,
    required this.retrying,
    required this.onRetry,
    required this.onHome,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final correct = items.where((i) => i.correct == true).length;
    final ratio = items.isEmpty ? 0.0 : correct / items.length;
    final hasWrong = correct < items.length;
    final message = ratio >= 0.8
        ? 'Xuất sắc! Giữ vững phong độ nhé.'
        : ratio >= 0.5
            ? 'Khá tốt! Ôn lại câu sai để tiến bộ hơn.'
            : 'Đừng nản, luyện lại câu sai sẽ giúp bạn nhớ lâu hơn.';
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Center(
                child: TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0, end: ratio),
                  duration: const Duration(milliseconds: 900),
                  curve: Curves.easeOutCubic,
                  builder: (_, v, __) => SizedBox.square(
                    dimension: 160,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        CircularProgressIndicator(
                          value: v,
                          strokeWidth: 12,
                          strokeCap: StrokeCap.round,
                          color: Color.lerp(theme.colorScheme.error, _good, v),
                          backgroundColor:
                              theme.colorScheme.surfaceContainerHighest,
                        ),
                        Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('${(v * 100).round()}%',
                                  style: theme.textTheme.headlineMedium),
                              Text('chính xác',
                                  style: theme.textTheme.bodySmall),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Đúng $correct/${items.length} câu',
                textAlign: TextAlign.center,
                style: theme.textTheme.titleLarge,
              ),
              const SizedBox(height: 4),
              Text(message,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodyMedium
                      ?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
              const SizedBox(height: 16),
              Card(
                elevation: 0,
                color: theme.colorScheme.surfaceContainerLow,
                clipBehavior: Clip.antiAlias,
                child: Column(
                  children: [
                    for (final i in items)
                      ExpansionTile(
                        leading: Icon(
                          i.correct == true ? Icons.check_circle : Icons.cancel,
                          color: i.correct == true
                              ? _good
                              : theme.colorScheme.error,
                        ),
                        title: Text(
                          'Câu ${i.position}. ${i.prompt}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                        trailing: hinted.contains(i.questionId)
                            ? Tooltip(
                                message: 'Đã dùng gợi ý',
                                child: Icon(Icons.lightbulb,
                                    color: theme.colorScheme.tertiary),
                              )
                            : null,
                        expandedCrossAxisAlignment: CrossAxisAlignment.start,
                        childrenPadding:
                            const EdgeInsets.fromLTRB(16, 0, 16, 12),
                        children: [
                          Text(i.prompt),
                          const SizedBox(height: 6),
                          Text(
                            'Bạn chọn: ${i.timedOut ? '(hết giờ)' : (i.value?.isEmpty ?? true) ? '(bỏ trống)' : i.value}',
                          ),
                          if (i.answer != null)
                            Text('Đáp án: ${i.answer!.join(' / ')}',
                                style: const TextStyle(
                                    fontWeight: FontWeight.bold)),
                          if (i.explanation != null) ...[
                            const SizedBox(height: 6),
                            Text(i.explanation!,
                                style: theme.textTheme.bodySmall),
                          ],
                        ],
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
        SafeArea(
          minimum: const EdgeInsets.all(16),
          child: Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(52)),
                  onPressed: onHome,
                  icon: const Icon(Icons.home_outlined),
                  label: const Text('Về trang chủ'),
                ),
              ),
              if (hasWrong) ...[
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                        minimumSize: const Size.fromHeight(52)),
                    onPressed: retrying ? null : onRetry,
                    icon: retrying
                        ? const SizedBox.square(
                            dimension: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.replay),
                    label: const Text('Luyện lại câu sai'),
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
