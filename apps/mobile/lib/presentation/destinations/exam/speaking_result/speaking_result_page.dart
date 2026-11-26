import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:flutter_template/presentation/destinations/exam/common/grading_widgets.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/grading/grading_models.dart';
import 'package:get_it/get_it.dart';

@RoutePage()
class SpeakingResultPage extends StatelessWidget {
  final String attemptId;

  const SpeakingResultPage({
    super.key,
    @PathParam('attemptId') required this.attemptId,
  });

  @override
  Widget build(BuildContext context) {
    final g = GetIt.I<GradingResultStore>().speaking(attemptId);
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Kết quả Speaking')),
      body: g == null
          ? const Center(child: Text('Không tìm thấy kết quả chấm.'))
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (g.warning != null)
                  Card(
                    color: theme.colorScheme.tertiaryContainer,
                    child: ListTile(
                      leading: const Icon(Icons.info_outline),
                      title: Text(g.warning!),
                    ),
                  ),
                BandSummary(overall: g.overall, criteria: g.criteria),
                const SizedBox(height: 16),
                Text('Transcript', style: theme.textTheme.titleMedium),
                const SizedBox(height: 8),
                if (g.pronunciation case final p? when p.words.isNotEmpty) ...[
                  ScoredTranscript(words: p.words),
                  const SizedBox(height: 8),
                  const _Legend(),
                ] else
                  SelectableText(g.transcript),
                const SizedBox(height: 16),
                Text('Góp ý', style: theme.textTheme.titleMedium),
                MarkdownBody(data: g.feedback),
              ],
            ),
    );
  }
}

Color wordColor(double score) => score < 60
    ? Colors.red.shade700
    : score < 80
        ? Colors.orange.shade800
        : Colors.green.shade700;

/// Từng từ tô màu theo điểm phát âm; chạm để xem điểm.
class ScoredTranscript extends StatelessWidget {
  final List<PronWord> words;
  const ScoredTranscript({super.key, required this.words});

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 4,
      runSpacing: 4,
      children: [
        for (final w in words)
          Tooltip(
            message: '${w.score.round()}/100'
                '${w.errorType == 'None' ? '' : ' · ${w.errorType}'}',
            triggerMode: TooltipTriggerMode.tap,
            child: Text(w.word,
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    color: wordColor(w.score), fontWeight: FontWeight.w600)),
          ),
      ],
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend();

  @override
  Widget build(BuildContext context) {
    Widget dot(double s, String label) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.circle, size: 10, color: wordColor(s)),
            const SizedBox(width: 4),
            Text(label, style: Theme.of(context).textTheme.bodySmall),
          ],
        );
    return Wrap(spacing: 12, children: [
      dot(90, '≥ 80 tốt'),
      dot(70, '60–79 tạm'),
      dot(40, '< 60 cần sửa'),
    ]);
  }
}
