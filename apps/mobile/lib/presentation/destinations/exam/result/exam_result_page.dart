import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/destinations/exam/common/grading_widgets.dart';
import 'package:flutter_template/services/exam/exam_models.dart';
import 'package:flutter_template/services/exam/exam_service.dart';
import 'package:flutter_template/presentation/destinations/exam/common_rl/state_views.dart';
import 'package:flutter_template/services/grading/grading_models.dart';

@RoutePage()
class ExamResultPage extends StatefulWidget {
  final String attemptId;
  const ExamResultPage({
    super.key,
    @PathParam('attemptId') required this.attemptId,
  });

  @override
  State<ExamResultPage> createState() => _ExamResultPageState();
}

class _ExamResultPageState extends State<ExamResultPage> {
  final _service = ExamService();
  Attempt? _attempt;
  Map<String, Question> _questions = {};
  String? _error;
  bool _loading = true;
  late String _lang = _service.explainLang;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = _attempt == null;
      _error = null;
    });
    try {
      final attempt = await _service.getAttempt(widget.attemptId);
      // Đề chỉ để hiện nội dung câu hỏi; lỗi thì vẫn hiện kết quả.
      final test = await _service
          .getTest(attempt.testId)
          .then<TestDetail?>((t) => t)
          .catchError((_) => null);
      if (!mounted) return;
      setState(() {
        _attempt = attempt;
        _questions = {for (final q in test?.questions ?? <Question>[]) q.id: q};
        _loading = false;
      });
    } on ExamFailure catch (e) {
      if (mounted) {
        setState(() {
          _error = e.message;
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_attempt?.title ?? 'Kết quả')),
      body: RefreshIndicator(onRefresh: _load, child: _body()),
    );
  }

  Widget _body() {
    final a = _attempt;
    if (_loading && a == null) {
      return const LoadingStateView(message: 'Đang tải kết quả...');
    }
    if (a == null) {
      return ErrorStateView(
          message: _error ?? 'Không tải được kết quả.', onRetry: _load);
    }
    if (a.status != 'submitted') {
      return EmptyStateView(
        icon: Icons.hourglass_top_rounded,
        title: a.inProgress ? 'Bài chưa nộp' : 'Đang chấm bài',
        message: 'Kéo xuống để cập nhật kết quả.',
      );
    }
    final objective = a.skill == 'reading' || a.skill == 'listening';
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (objective) _ScoreCard(attempt: a) else _subjectiveHeader(a),
        const SizedBox(height: 16),
        if (objective) ...[
          Row(children: [
            Expanded(
              child: Text('Chi tiết từng câu',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.w700)),
            ),
            ExplainLangToggle(
                value: _lang, onChanged: (v) => setState(() => _lang = v)),
          ]),
          const SizedBox(height: 12),
          for (var i = 0; i < a.items.length; i++)
            _ItemCard(
              key: ValueKey('${a.items[i].questionId}:$_lang'),
              index: i + 1,
              item: a.items[i],
              question: _questions[a.items[i].questionId],
              lang: _lang,
              service: _service,
            ),
        ] else
          for (final item in a.items) _GradingCard(item: item),
      ],
    );
  }

  Widget _subjectiveHeader(Attempt a) {
    final band = a.band;
    if (band == null) {
      return const EmptyStateView(
        icon: Icons.info_outline_rounded,
        title: 'Chưa có band tổng',
        message: 'Xem nhận xét từng phần bên dưới.',
      );
    }
    return BandSummary(overall: band, criteria: const []);
  }
}

class _ScoreCard extends StatelessWidget {
  final Attempt attempt;
  const _ScoreCard({required this.attempt});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final raw = attempt.raw ?? 0;
    final total = attempt.total ?? 0;
    final ratio = total == 0 ? 0.0 : raw / total;
    final onP = cs.onPrimary;
    return Semantics(
      label: 'Đúng $raw trên $total câu, band ${attempt.band ?? '-'}',
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          gradient: LinearGradient(
            colors: [cs.primary, cs.tertiary],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: Row(children: [
          SizedBox.square(
            dimension: 96,
            child: Stack(fit: StackFit.expand, children: [
              CircularProgressIndicator(
                value: ratio,
                strokeWidth: 9,
                strokeCap: StrokeCap.round,
                color: onP,
                backgroundColor: onP.withValues(alpha: .25),
              ),
              Center(
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text('$raw/$total',
                      style: theme.textTheme.titleLarge
                          ?.copyWith(color: onP, fontWeight: FontWeight.w800)),
                  Text('câu đúng',
                      style: theme.textTheme.labelSmall?.copyWith(color: onP)),
                ]),
              ),
            ]),
          ),
          const SizedBox(width: 20),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                    'Band ${attempt.skill == 'listening' ? 'Listening' : 'Reading'}',
                    style: theme.textTheme.titleSmall?.copyWith(color: onP)),
                Text(attempt.band == null ? '-' : formatBand(attempt.band!),
                    style: theme.textTheme.displaySmall
                        ?.copyWith(color: onP, fontWeight: FontWeight.w800)),
                if (attempt.cefr != null)
                  Container(
                    margin: const EdgeInsets.only(top: 4),
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: onP.withValues(alpha: .2),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text('CEFR ${attempt.cefr}',
                        style: theme.textTheme.labelLarge?.copyWith(
                            color: onP, fontWeight: FontWeight.w700)),
                  ),
              ],
            ),
          ),
        ]),
      ),
    );
  }
}

class _ItemCard extends StatefulWidget {
  final int index;
  final AttemptItem item;
  final Question? question;
  final String lang;
  final ExamService service;

  const _ItemCard({
    super.key,
    required this.index,
    required this.item,
    required this.question,
    required this.lang,
    required this.service,
  });

  @override
  State<_ItemCard> createState() => _ItemCardState();
}

class _ItemCardState extends State<_ItemCard> {
  Explanation? _exp;
  String? _error;
  bool _loading = false;
  bool _open = false;

  Future<void> _explain() async {
    if (_exp != null) return setState(() => _open = !_open);
    setState(() {
      _loading = true;
      _error = null;
      _open = true;
    });
    try {
      final e = await widget.service.explain(
          widget.item.questionId, widget.lang,
          userAnswer: widget.item.value);
      if (mounted) setState(() => _exp = e);
    } on ExamFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final item = widget.item;
    final correct = item.correct;
    final ok = Colors.green.shade600;
    final color = correct == null ? cs.outline : (correct ? ok : cs.error);
    final answer = item.answer?.join(' / ');
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: color.withValues(alpha: .6)),
      ),
      color: color.withValues(alpha: .06),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 12, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Icon(
                correct == null
                    ? Icons.help_outline_rounded
                    : correct
                        ? Icons.check_circle_rounded
                        : Icons.cancel_rounded,
                color: color,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text('Câu ${widget.index}',
                    style: theme.textTheme.titleSmall
                        ?.copyWith(fontWeight: FontWeight.w700)),
              ),
              if (item.hintUsed)
                Tooltip(
                  message: 'Đã dùng gợi ý mức ${item.hintLevel}',
                  child: Icon(Icons.lightbulb_rounded,
                      size: 20, color: Colors.amber[700]),
                ),
            ]),
            if (widget.question != null) ...[
              const SizedBox(height: 6),
              Text(widget.question!.prompt, style: theme.textTheme.bodyMedium),
            ],
            const SizedBox(height: 8),
            _AnswerLine(
              label: 'Bạn trả lời',
              value: (item.value ?? '').isEmpty ? '(bỏ trống)' : item.value!,
              color: correct == false ? cs.error : null,
              strike: correct == false,
            ),
            if (answer != null && correct != true)
              _AnswerLine(label: 'Đáp án', value: answer, color: ok),
            if (answer == null)
              _AnswerLine(
                  label: 'Đáp án',
                  value: 'Chưa có đáp án chính thức',
                  color: cs.outline),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton.icon(
                onPressed: _loading ? null : _explain,
                icon: _loading
                    ? const SizedBox.square(
                        dimension: 16,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : Icon(_open && _exp != null
                        ? Icons.expand_less_rounded
                        : Icons.auto_awesome_outlined),
                label: Text(_open && _exp != null ? 'Ẩn' : 'Giải thích'),
              ),
            ),
            if (_open && _error != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(children: [
                  Expanded(
                      child: Text(_error!, style: TextStyle(color: cs.error))),
                  TextButton(onPressed: _explain, child: const Text('Thử lại')),
                ]),
              ),
            if (_open && _exp != null) ...[
              if (_exp!.aiGenerated)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: Colors.amber.withValues(alpha: .18),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.amber.shade600),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(Icons.warning_amber_rounded,
                          size: 20, color: Colors.amber.shade800),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(_exp!.warning ??
                            'Câu này chưa có đáp án chính thức, lời giải do AI tự giải và có thể sai.'),
                      ),
                    ],
                  ),
                ),
              Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: SelectableText(_exp!.explanation,
                    style: theme.textTheme.bodyMedium?.copyWith(height: 1.5)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _AnswerLine extends StatelessWidget {
  final String label;
  final String value;
  final Color? color;
  final bool strike;

  const _AnswerLine({
    required this.label,
    required this.value,
    this.color,
    this.strike = false,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Text.rich(TextSpan(children: [
        TextSpan(
            text: '$label: ',
            style: theme.textTheme.bodyMedium
                ?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
        TextSpan(
          text: value,
          style: theme.textTheme.bodyMedium?.copyWith(
            color: color,
            fontWeight: FontWeight.w600,
            decoration: strike ? TextDecoration.lineThrough : null,
          ),
        ),
      ])),
    );
  }
}

/// Writing/Speaking: band + tiêu chí (BandSummary) và nhận xét từ map grading.
class _GradingCard extends StatelessWidget {
  final AttemptItem item;
  const _GradingCard({required this.item});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final g = item.grading;
    if (g == null || g['error'] != null || g['overall'] is! num) {
      return Card(
        child: ListTile(
          leading:
              Icon(Icons.error_outline_rounded, color: theme.colorScheme.error),
          title: const Text('Chưa có kết quả chấm cho phần này'),
          subtitle: g?['error'] != null ? Text('${g!['error']}') : null,
        ),
      );
    }
    final criteria = (g['criteria'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(Criterion.fromJson)
        .toList();
    final text = (g['feedback'] ?? g['improvedVersion']) as String?;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          BandSummary(
              overall: (g['overall'] as num).toDouble(), criteria: criteria),
          if (text != null && text.isNotEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(g['feedback'] != null ? 'Nhận xét' : 'Bài viết gợi ý',
                        style: theme.textTheme.titleSmall
                            ?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 8),
                    SelectableText(text),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
