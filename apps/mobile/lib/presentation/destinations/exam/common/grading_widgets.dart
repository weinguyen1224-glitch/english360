import 'package:flutter/material.dart';
import 'package:flutter_template/services/grading/exam_attempt_service.dart';
import 'package:flutter_template/services/grading/grading_models.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';

const criterionNames = {
  'TR': 'Task Response',
  'CC': 'Coherence & Cohesion',
  'LR': 'Lexical Resource',
  'GRA': 'Grammar Range & Accuracy',
  'FC': 'Fluency & Coherence',
  'P': 'Pronunciation',
};

String formatBand(double b) => b.toStringAsFixed(1);

/// Band tổng (thẻ gradient) + từng tiêu chí: band, thanh tiến độ, nhận xét.
class BandSummary extends StatelessWidget {
  final double overall;
  final List<Criterion> criteria;

  const BandSummary({super.key, required this.overall, required this.criteria});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          label: 'Band tổng ${formatBand(overall)}',
          excludeSemantics: true,
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              gradient: LinearGradient(
                colors: [cs.primary, cs.tertiary],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
            ),
            child: Row(children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Overall band',
                        style: theme.textTheme.titleMedium
                            ?.copyWith(color: cs.onPrimary)),
                    const SizedBox(height: 4),
                    Text(bandLevel(overall),
                        style: theme.textTheme.bodyMedium?.copyWith(
                            color: cs.onPrimary.withValues(alpha: .85))),
                  ],
                ),
              ),
              Text(formatBand(overall),
                  style: theme.textTheme.displayMedium?.copyWith(
                      color: cs.onPrimary, fontWeight: FontWeight.w800)),
            ]),
          ),
        ),
        const SizedBox(height: 16),
        for (final c in criteria) ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(
                      child: Text(criterionNames[c.name] ?? c.name,
                          style: theme.textTheme.titleSmall
                              ?.copyWith(fontWeight: FontWeight.w700)),
                    ),
                    Text(formatBand(c.band),
                        style: theme.textTheme.titleMedium?.copyWith(
                            color: cs.primary, fontWeight: FontWeight.w800)),
                  ]),
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: LinearProgressIndicator(
                      value: c.band / 9,
                      minHeight: 8,
                      backgroundColor: cs.surfaceContainerHighest,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(c.comment, style: theme.textTheme.bodyMedium),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
      ],
    );
  }
}

/// Mô tả ngắn theo IELTS band (≈ CEFR).
String bandLevel(double b) => b >= 8
    ? 'Very good user · C2'
    : b >= 7
        ? 'Good user · C1'
        : b >= 5.5
            ? 'Competent user · B2'
            : b >= 4
                ? 'Modest user · B1'
                : 'Limited user · A2';

/// Chọn ngôn ngữ giải thích vi/en.
class ExplainLangToggle extends StatelessWidget {
  final String value;
  final ValueChanged<String>? onChanged;

  const ExplainLangToggle({super.key, required this.value, this.onChanged});

  @override
  Widget build(BuildContext context) {
    return SegmentedButton<String>(
      segments: const [
        ButtonSegment(value: 'vi', label: Text('Giải thích: VI')),
        ButtonSegment(value: 'en', label: Text('EN')),
      ],
      selected: {value},
      onSelectionChanged: onChanged == null ? null : (s) => onChanged!(s.first),
    );
  }
}

/// Overlay chặn thao tác khi đang chấm (AI mất 10–60s).
class GradingOverlay extends StatelessWidget {
  const GradingOverlay({super.key});

  @override
  Widget build(BuildContext context) {
    return const ColoredBox(
      color: Colors.black38,
      child: Center(
        child: Card(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              CircularProgressIndicator(),
              SizedBox(height: 16),
              Text('AI đang chấm bài, có thể mất tới 1 phút...'),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Một câu đã chấm trong attempt, kèm câu hỏi gốc (nếu tải được đề).
class GradedItem {
  final ExamQuestion? question;
  final AttemptItem item;
  const GradedItem(this.question, this.item);
}

class AttemptResult {
  final Attempt attempt;
  final List<GradedItem> items;
  const AttemptResult(this.attempt, this.items);
}

/// Tải `GET attempts/:id` + đề (để có taskType/part), chỉ giữ câu loại [type].
Future<AttemptResult> loadAttemptResult(String attemptId, String type) async {
  final service = ExamAttemptService();
  final attempt = await service.fetch(attemptId);
  ExamTest? test;
  try {
    test = await service.fetchTest(attempt.testId);
  } on GradingFailure {
    test = null; // đề chỉ để gắn nhãn, thiếu vẫn hiện được kết quả
  }
  final byId = {for (final q in test?.questions ?? <ExamQuestion>[]) q.id: q};
  final items = [
    for (final i in attempt.items)
      if (test == null || byId[i.questionId]?.type == type)
        GradedItem(byId[i.questionId], i),
  ];
  return AttemptResult(attempt, items);
}

/// Loading / lỗi + thử lại cho màn kết quả tải từ máy chủ.
class AttemptResultBuilder extends StatefulWidget {
  final String attemptId;
  final String type;
  final String title;
  final Widget Function(BuildContext, AttemptResult) builder;

  const AttemptResultBuilder({
    super.key,
    required this.attemptId,
    required this.type,
    required this.title,
    required this.builder,
  });

  @override
  State<AttemptResultBuilder> createState() => _AttemptResultBuilderState();
}

class _AttemptResultBuilderState extends State<AttemptResultBuilder> {
  late Future<AttemptResult> _future = _load();

  Future<AttemptResult> _load() =>
      loadAttemptResult(widget.attemptId, widget.type);

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<AttemptResult>(
      future: _future,
      builder: (context, snap) {
        if (snap.hasData) return widget.builder(context, snap.data!);
        return Scaffold(
          appBar: AppBar(title: Text(widget.title)),
          body: Center(
            child: snap.hasError
                ? Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.error_outline, size: 48),
                      const SizedBox(height: 12),
                      Text(
                        snap.error is GradingFailure
                            ? (snap.error! as GradingFailure).message
                            : 'Không tải được kết quả.',
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      FilledButton.icon(
                        onPressed: () => setState(() => _future = _load()),
                        icon: const Icon(Icons.refresh),
                        label: const Text('Thử lại'),
                      ),
                    ]),
                  )
                : const CircularProgressIndicator(),
          ),
        );
      },
    );
  }
}

/// Thẻ báo câu chưa chấm được (`grading.error` hoặc chưa làm).
class GradingErrorCard extends StatelessWidget {
  final String message;
  const GradingErrorCard({super.key, required this.message});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Card(
      color: cs.errorContainer,
      child: ListTile(
        leading: Icon(Icons.warning_amber, color: cs.onErrorContainer),
        title: Text(message, style: TextStyle(color: cs.onErrorContainer)),
      ),
    );
  }
}
