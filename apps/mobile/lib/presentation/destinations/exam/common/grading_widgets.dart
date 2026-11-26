import 'package:flutter/material.dart';
import 'package:flutter_template/services/grading/grading_models.dart';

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
