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

/// Band tổng to + từng tiêu chí kèm nhận xét.
class BandSummary extends StatelessWidget {
  final double overall;
  final List<Criterion> criteria;

  const BandSummary({super.key, required this.overall, required this.criteria});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          label: 'Band tổng ${formatBand(overall)}',
          excludeSemantics: true,
          child: Column(children: [
            Text('Overall band', style: theme.textTheme.titleMedium),
            Text(formatBand(overall),
                style: theme.textTheme.displayMedium
                    ?.copyWith(color: theme.colorScheme.primary)),
          ]),
        ),
        const SizedBox(height: 8),
        for (final c in criteria)
          Card(
            child: ListTile(
              leading: CircleAvatar(child: Text(formatBand(c.band))),
              title: Text(criterionNames[c.name] ?? c.name),
              subtitle: Text(c.comment),
            ),
          ),
      ],
    );
  }
}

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
