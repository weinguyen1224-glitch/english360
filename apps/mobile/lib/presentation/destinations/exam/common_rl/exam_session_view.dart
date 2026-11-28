import 'dart:async';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/services/exam/exam_models.dart';
import 'package:flutter_template/services/exam/exam_service.dart';
import 'package:flutter_template/presentation/destinations/exam/common_rl/question_widgets.dart';
import 'package:flutter_template/presentation/destinations/exam/common_rl/state_views.dart';

typedef MaterialBuilder = Widget Function(
    BuildContext context, TestDetail test, String attemptId, bool practice);

/// Khung làm bài R/L: tải đề, tạo/tiếp tục attempt, đồng hồ, tự lưu, nộp.
class ExamSessionView extends StatefulWidget {
  final String testId;
  final String title;
  final String materialLabel;
  final IconData materialIcon;
  final MaterialBuilder materialBuilder;

  /// Chạy sau khi tải đề, trước khi tạo attempt (đồng hồ chưa chạy). Vd tải audio.
  final Future<void> Function(TestDetail test)? prepare;
  final String preparingMessage;

  /// true: điện thoại hiển thị tài liệu ghim trên đầu danh sách câu (Listening)
  /// thay vì tab riêng (Reading).
  final bool pinMaterialOnPhone;

  const ExamSessionView({
    super.key,
    required this.testId,
    required this.title,
    required this.materialLabel,
    required this.materialIcon,
    required this.materialBuilder,
    this.prepare,
    this.preparingMessage = 'Đang chuẩn bị đề...',
    this.pinMaterialOnPhone = false,
  });

  @override
  State<ExamSessionView> createState() => _ExamSessionViewState();
}

class _ExamSessionViewState extends State<ExamSessionView>
    with SingleTickerProviderStateMixin {
  final _service = ExamService();
  late final _tabs = TabController(length: 2, vsync: this);
  final _scroll = ScrollController();

  TestDetail? _test;
  Attempt? _attempt;
  String? _error;
  String _loadingMessage = 'Đang tải đề...';

  final _answers = <String, String>{};
  final _debounces = <String, Timer>{};
  Set<String> _flags = {};
  final _hints = <String, List<String>>{};
  final _hintLoading = <String>{};
  final _keys = <String, GlobalKey>{};

  Timer? _ticker;
  Duration _remaining = Duration.zero;
  int _pending = 0;
  bool _practice = false;
  bool _submitting = false;
  int _tick = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _ticker?.cancel();
    // Lưu nốt các câu đang chờ debounce (vào hàng đợi cục bộ + gửi).
    final id = _attempt?.id;
    for (final e in _debounces.entries) {
      e.value.cancel();
      if (id != null) _service.saveAnswer(id, e.key, _answers[e.key] ?? '');
    }
    _tabs.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _error = null;
      _loadingMessage = 'Đang tải đề...';
    });
    try {
      final test = _test ?? await _service.getTest(widget.testId);
      if (!mounted) return;
      final practice =
          _service.savedPractice(widget.testId) ?? await _askMode();
      if (!mounted) return;
      if (practice == null) {
        await context.router.maybePop();
        return;
      }
      _practice = practice;
      await _service.savePractice(widget.testId, practice);
      if (widget.prepare != null) {
        setState(() => _loadingMessage = widget.preparingMessage);
        await widget.prepare!(test);
      }
      if (!mounted) return;
      setState(() => _loadingMessage = 'Đang bắt đầu bài làm...');
      final attempt = await _service.startOrResume(widget.testId);
      if (!mounted) return;
      _answers
        ..clear()
        ..addEntries(attempt.items
            .where((i) => i.value != null)
            .map((i) => MapEntry(i.questionId, i.value!)))
        ..addAll(_service.pendingAnswers(attempt.id));
      _flags = _service.flags(attempt.id);
      setState(() {
        _test = test;
        _attempt = attempt;
      });
      _startTimer();
      _flush();
    } on ExamFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (e) {
      if (mounted) setState(() => _error = 'Không thể chuẩn bị bài thi: $e');
    }
  }

  /// true = Luyện tập, false = Thi thử, null = thoát.
  Future<bool?> _askMode() => showDialog<bool>(
        context: context,
        barrierDismissible: false,
        builder: (context) => AlertDialog(
          icon: const Icon(Icons.tune_rounded),
          title: const Text('Chọn chế độ'),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            ListTile(
              leading: const Icon(Icons.timer_outlined),
              title: const Text('Thi thử'),
              subtitle: Text(widget.pinMaterialOnPhone
                  ? 'Giống thi thật: audio phát 1 lần, không gợi ý.'
                  : 'Giống thi thật: không gợi ý.'),
              onTap: () => Navigator.pop(context, false),
            ),
            ListTile(
              leading: const Icon(Icons.school_outlined),
              title: const Text('Luyện tập'),
              subtitle: Text(widget.pinMaterialOnPhone
                  ? 'Có gợi ý, tua và đổi tốc độ audio.'
                  : 'Có gợi ý 2 mức cho mỗi câu.'),
              onTap: () => Navigator.pop(context, true),
            ),
          ]),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Thoát')),
          ],
        ),
      );

  void _startTimer() {
    _ticker?.cancel();
    _updateRemaining();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      _updateRemaining();
      // Còn câu chờ gửi thì thử lại mỗi 15 giây.
      if (++_tick % 15 == 0 && _pending > 0) _flush();
    });
  }

  void _updateRemaining() {
    final deadline = _attempt?.deadlineAt;
    if (deadline == null) return;
    final left = deadline.difference(DateTime.now());
    setState(() => _remaining = left.isNegative ? Duration.zero : left);
    if (left <= Duration.zero && !_submitting) {
      _ticker?.cancel();
      _submit(auto: true);
    }
  }

  Future<void> _flush() async {
    final id = _attempt?.id;
    if (id == null) return;
    final n = await _service.flush(id);
    if (mounted) setState(() => _pending = n);
  }

  void _onAnswer(String questionId, String value) {
    setState(() => _answers[questionId] = value);
    _debounces[questionId]?.cancel();
    _debounces[questionId] = Timer(const Duration(seconds: 1), () async {
      _debounces.remove(questionId);
      final n = await _service.saveAnswer(_attempt!.id, questionId, value);
      if (mounted) setState(() => _pending = n);
    });
  }

  void _toggleFlag(String questionId) {
    setState(() {
      _flags.contains(questionId)
          ? _flags.remove(questionId)
          : _flags.add(questionId);
    });
    _service.setFlags(_attempt!.id, _flags);
  }

  Future<void> _hint(Question q) async {
    final level = (_hints[q.id]?.length ?? 0) + 1;
    if (level > 2) return;
    setState(() => _hintLoading.add(q.id));
    try {
      final h = await _service.hint(q.id, level, attemptId: _attempt?.id);
      if (!mounted) return;
      setState(() => (_hints[q.id] ??= []).add(h));
      _showHints(q);
    } on ExamFailure catch (e) {
      _snack('Không lấy được gợi ý: ${e.message}');
    } finally {
      if (mounted) setState(() => _hintLoading.remove(q.id));
    }
  }

  void _showHints(Question q) {
    final hints = _hints[q.id] ?? const [];
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Gợi ý câu ${q.number}',
                  style: Theme.of(context).textTheme.titleMedium),
              for (var i = 0; i < hints.length; i++)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading:
                      Icon(Icons.lightbulb_rounded, color: Colors.amber[700]),
                  title: Text('Mức ${i + 1}'),
                  subtitle: Text(hints[i]),
                ),
              if (hints.length < 2)
                Text('Bấm bóng đèn lần nữa để xem gợi ý mức 2.',
                    style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _confirmSubmit() async {
    final total = _test!.questions.length;
    final answered = _answeredCount;
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        icon: const Icon(Icons.assignment_turned_in_outlined),
        title: const Text('Nộp bài?'),
        content: Text([
          'Bạn đã trả lời $answered/$total câu.',
          if (answered < total) 'Còn ${total - answered} câu bỏ trống.',
          if (_flags.isNotEmpty) '${_flags.length} câu đang đánh dấu xem lại.',
          'Sau khi nộp không thể sửa câu trả lời.',
        ].join('\n')),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Làm tiếp')),
          FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Nộp bài')),
        ],
      ),
    );
    if (ok == true) await _submit();
  }

  Future<void> _submit({bool auto = false}) async {
    final attempt = _attempt!;
    setState(() => _submitting = true);
    // Đẩy ngay các câu đang debounce vào hàng đợi; submit sẽ gửi hàng đợi trước.
    for (final e in _debounces.entries.toList()) {
      e.value.cancel();
      await _service.saveAnswer(attempt.id, e.key, _answers[e.key] ?? '');
    }
    _debounces.clear();
    try {
      await _service.submit(attempt.id, widget.testId);
      if (!mounted) return;
      if (auto) _snack('Hết giờ, bài đã được nộp tự động.');
      await context.router.replace(ExamResultRoute(attemptId: attempt.id));
    } on ExamFailure catch (e) {
      // 409: server đã tự nộp (quá hạn) — xem kết quả luôn.
      if (e.status == 409 && mounted) {
        await context.router.replace(ExamResultRoute(attemptId: attempt.id));
        return;
      }
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Nộp bài thất bại: ${e.message}'),
        duration: const Duration(seconds: 8),
        action: SnackBarAction(
            label: 'Thử lại', onPressed: () => _submit(auto: auto)),
      ));
    }
  }

  int get _answeredCount =>
      _test!.questions.where((q) => (_answers[q.id] ?? '').isNotEmpty).length;

  void _jumpTo(Question q) {
    if (_tabs.index != 1) _tabs.animateTo(1);
    // Đợi tab chuyển xong rồi cuộn tới câu.
    Future.delayed(const Duration(milliseconds: 350), () {
      final ctx = _keys[q.id]?.currentContext;
      if (ctx != null && ctx.mounted) {
        Scrollable.ensureVisible(ctx,
            duration: const Duration(milliseconds: 300), alignment: .05);
      }
    });
  }

  void _openNavigator() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (context) => _NavigatorSheet(
        questions: _test!.questions,
        answers: _answers,
        flags: _flags,
        onTap: (q) {
          Navigator.pop(context);
          _jumpTo(q);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final test = _test;
    final attempt = _attempt;
    if (test == null || attempt == null) {
      return Scaffold(
        appBar: AppBar(title: Text(widget.title)),
        body: _error != null
            ? ErrorStateView(message: _error!, onRetry: _load)
            : LoadingStateView(message: _loadingMessage),
      );
    }

    final wide = MediaQuery.sizeOf(context).width >= 840;
    final material =
        widget.materialBuilder(context, test, attempt.id, _practice);

    return Stack(children: [
      Scaffold(
        appBar: AppBar(
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(widget.title),
              Text(test.title,
                  style: Theme.of(context).textTheme.bodySmall,
                  overflow: TextOverflow.ellipsis),
            ],
          ),
          actions: [
            _TimerChip(remaining: _remaining),
            IconButton(
              tooltip: 'Danh sách câu',
              onPressed: _openNavigator,
              icon: const Icon(Icons.grid_view_rounded),
            ),
          ],
          bottom: wide || widget.pinMaterialOnPhone
              ? null
              : TabBar(controller: _tabs, tabs: [
                  Tab(
                      text: widget.materialLabel,
                      icon: Icon(widget.materialIcon)),
                  const Tab(text: 'Câu hỏi', icon: Icon(Icons.quiz_outlined)),
                ]),
        ),
        body: Column(children: [
          if (_practice)
            _Banner(
              icon: Icons.school_outlined,
              text: 'Chế độ luyện: có gợi ý'
                  '${widget.pinMaterialOnPhone ? ', tua và đổi tốc độ audio' : ''}.',
            ),
          if (_pending > 0)
            _Banner(
              icon: Icons.cloud_upload_outlined,
              text: '$_pending câu chưa đồng bộ, sẽ tự gửi lại khi có mạng.',
              error: true,
            ),
          Expanded(
            child: wide
                ? Row(children: [
                    Expanded(child: material),
                    const VerticalDivider(width: 1),
                    Expanded(child: _questionList(test)),
                  ])
                : widget.pinMaterialOnPhone
                    ? Column(children: [
                        material,
                        const Divider(height: 1),
                        Expanded(child: _questionList(test)),
                      ])
                    : TabBarView(
                        controller: _tabs,
                        children: [material, _questionList(test)],
                      ),
          ),
        ]),
        bottomNavigationBar: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: Row(children: [
              Expanded(
                child: Text(
                  'Đã làm $_answeredCount/${test.questions.length}'
                  '${_flags.isEmpty ? '' : ' · ${_flags.length} đánh dấu'}',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              ),
              FilledButton.icon(
                onPressed: _submitting ? null : _confirmSubmit,
                icon: const Icon(Icons.send_rounded),
                label: const Text('Nộp bài'),
              ),
            ]),
          ),
        ),
      ),
      if (_submitting)
        const ColoredBox(
          color: Colors.black38,
          child: Center(
            child: Card(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  CircularProgressIndicator(),
                  SizedBox(height: 16),
                  Text('Đang nộp bài...'),
                ]),
              ),
            ),
          ),
        ),
    ]);
  }

  Widget _questionList(TestDetail test) {
    final multi = test.sections.length > 1;
    return ListView(
      controller: _scroll,
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
      children: [
        for (final s in test.sections) ...[
          if (multi && s.title != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 8, 4, 8),
              child: Text(s.title!,
                  style: Theme.of(context)
                      .textTheme
                      .titleSmall
                      ?.copyWith(fontWeight: FontWeight.w700)),
            ),
          for (final q in s.questions)
            Padding(
              key: _keys.putIfAbsent(q.id, GlobalKey.new),
              padding: const EdgeInsets.only(bottom: 12),
              child: QuestionCard(
                question: q,
                value: _answers[q.id],
                onChanged: (v) => _onAnswer(q.id, v),
                flagged: _flags.contains(q.id),
                onToggleFlag: () => _toggleFlag(q.id),
                onHint: _practice ? () => _hint(q) : null,
                hints: _hints[q.id] ?? const [],
                hintLoading: _hintLoading.contains(q.id),
                enabled: !_submitting,
              ),
            ),
        ],
      ],
    );
  }
}

class _TimerChip extends StatelessWidget {
  final Duration remaining;
  const _TimerChip({required this.remaining});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final low = remaining.inMinutes < 5;
    final h = remaining.inHours;
    final mm = (remaining.inMinutes % 60).toString().padLeft(2, '0');
    final ss = (remaining.inSeconds % 60).toString().padLeft(2, '0');
    final label = h > 0 ? '$h:$mm:$ss' : '$mm:$ss';
    return Semantics(
      label: 'Thời gian còn lại $label',
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: low ? cs.errorContainer : cs.secondaryContainer,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.timer_outlined,
              size: 16,
              color: low ? cs.onErrorContainer : cs.onSecondaryContainer),
          const SizedBox(width: 4),
          Text(label,
              style: TextStyle(
                  fontFeatures: const [FontFeature.tabularFigures()],
                  fontWeight: FontWeight.w700,
                  color: low ? cs.onErrorContainer : cs.onSecondaryContainer)),
        ]),
      ),
    );
  }
}

class _Banner extends StatelessWidget {
  final IconData icon;
  final String text;
  final bool error;
  const _Banner({required this.icon, required this.text, this.error = false});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final fg = error ? cs.onErrorContainer : cs.onTertiaryContainer;
    return Material(
      color: error ? cs.errorContainer : cs.tertiaryContainer,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Row(children: [
          Icon(icon, size: 18, color: fg),
          const SizedBox(width: 8),
          Expanded(child: Text(text, style: TextStyle(color: fg))),
        ]),
      ),
    );
  }
}

class _NavigatorSheet extends StatelessWidget {
  final List<Question> questions;
  final Map<String, String> answers;
  final Set<String> flags;
  final ValueChanged<Question> onTap;

  const _NavigatorSheet({
    required this.questions,
    required this.answers,
    required this.flags,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    Widget legend(Color c, String t, {bool border = false}) =>
        Row(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 14,
            height: 14,
            decoration: BoxDecoration(
              color: c,
              borderRadius: BorderRadius.circular(4),
              border: border ? Border.all(color: cs.tertiary, width: 2) : null,
            ),
          ),
          const SizedBox(width: 6),
          Text(t, style: theme.textTheme.bodySmall),
        ]);
    return SafeArea(
      child: ConstrainedBox(
        constraints:
            BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * .7),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Danh sách câu hỏi',
                  style: theme.textTheme.titleMedium
                      ?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(spacing: 16, runSpacing: 4, children: [
                legend(cs.primary, 'Đã làm'),
                legend(cs.surfaceContainerHighest, 'Chưa làm'),
                legend(cs.surfaceContainerHighest, 'Đánh dấu', border: true),
              ]),
              const SizedBox(height: 16),
              Flexible(
                child: GridView.builder(
                  shrinkWrap: true,
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 56,
                    mainAxisSpacing: 8,
                    crossAxisSpacing: 8,
                  ),
                  itemCount: questions.length,
                  itemBuilder: (context, i) {
                    final q = questions[i];
                    final done = (answers[q.id] ?? '').isNotEmpty;
                    final flagged = flags.contains(q.id);
                    return Material(
                      color: done ? cs.primary : cs.surfaceContainerHighest,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                        side: flagged
                            ? BorderSide(color: cs.tertiary, width: 2.5)
                            : BorderSide.none,
                      ),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(12),
                        onTap: () => onTap(q),
                        child: Center(
                          child: Text('${q.number}',
                              style: theme.textTheme.titleSmall?.copyWith(
                                  color:
                                      done ? cs.onPrimary : cs.onSurfaceVariant,
                                  fontWeight: FontWeight.w700)),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
