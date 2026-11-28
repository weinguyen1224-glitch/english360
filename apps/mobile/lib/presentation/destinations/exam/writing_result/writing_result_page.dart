import 'package:auto_route/auto_route.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/destinations/exam/common/grading_widgets.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/grading/grading_models.dart';
import 'package:get_it/get_it.dart';

@RoutePage()
class WritingResultPage extends StatelessWidget {
  final String attemptId;

  const WritingResultPage({
    super.key,
    @PathParam('attemptId') required this.attemptId,
  });

  @override
  Widget build(BuildContext context) {
    // Bài luyện đề mẫu: kết quả nằm trong RAM; còn lại đọc từ GET attempts/:id.
    final local = GetIt.I<GradingResultStore>().writing(attemptId);
    if (local != null) return _WritingResultView(tasks: [('Bài viết', local, null)]);
    if (attemptId.startsWith('local-')) {
      return Scaffold(
        appBar: AppBar(title: const Text('Kết quả Writing')),
        body: const Center(child: Text('Không tìm thấy kết quả chấm.')),
      );
    }
    return AttemptResultBuilder(
      attemptId: attemptId,
      type: 'essay',
      title: 'Kết quả Writing',
      builder: (context, r) => _WritingResultView(
        title: r.attempt.title,
        attemptBand: r.attempt.band,
        tasks: [
          for (final (i, g) in r.items.indexed)
            (
              g.question?.taskType == 'task1'
                  ? 'Task 1'
                  : g.question?.taskType == 'task2'
                      ? 'Task 2'
                      : 'Bài ${i + 1}',
              g.item.graded
                  ? WritingGrade.fromJson(g.item.grading!,
                      essay: g.item.value ?? '')
                  : null,
              g.item.gradingError ?? 'Chưa có kết quả chấm cho bài này.',
            ),
        ],
      ),
    );
  }
}

typedef _TaskResult = (String label, WritingGrade? grade, String? error);

class _WritingResultView extends StatefulWidget {
  final String? title;
  final double? attemptBand;
  final List<_TaskResult> tasks;

  const _WritingResultView(
      {required this.tasks, this.title, this.attemptBand});

  @override
  State<_WritingResultView> createState() => _WritingResultViewState();
}

class _WritingResultViewState extends State<_WritingResultView> {
  int _selected = 0;

  @override
  Widget build(BuildContext context) {
    final tasks = widget.tasks;
    if (tasks.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: const Text('Kết quả Writing')),
        body: const Center(child: Text('Không tìm thấy kết quả chấm.')),
      );
    }
    final (_, g, error) = tasks[_selected];
    final multi = tasks.length > 1;
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: Text(widget.title ?? 'Kết quả Writing',
              overflow: TextOverflow.ellipsis),
          bottom: PreferredSize(
            preferredSize: Size.fromHeight(multi ? 104 : 48),
            child: Column(children: [
              if (multi)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                  child: SegmentedButton<int>(
                    segments: [
                      for (final (i, t) in tasks.indexed)
                        ButtonSegment(value: i, label: Text(t.$1)),
                    ],
                    selected: {_selected},
                    onSelectionChanged: (s) =>
                        setState(() => _selected = s.first),
                  ),
                ),
              TabBar(tabs: [
                const Tab(text: 'Điểm'),
                Tab(text: 'Lỗi (${g?.errors.length ?? 0})'),
                const Tab(text: 'Bản cải thiện'),
              ]),
            ]),
          ),
        ),
        body: TabBarView(children: [
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (multi && widget.attemptBand != null) ...[
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.emoji_events_outlined),
                    title: const Text('Band Writing của bài thi'),
                    subtitle: const Text('Task 2 tính gấp đôi Task 1'),
                    trailing: Text(formatBand(widget.attemptBand!),
                        style: Theme.of(context).textTheme.headlineSmall),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              if (g != null)
                BandSummary(overall: g.overall, criteria: g.criteria)
              else
                GradingErrorCard(message: error ?? 'Chưa có kết quả.'),
            ],
          ),
          ListView(
            padding: const EdgeInsets.all(16),
            children: g == null
                ? [GradingErrorCard(message: error ?? 'Chưa có kết quả.')]
                : [
                    Text('Chạm vào đoạn tô màu để xem giải thích.',
                        style: Theme.of(context).textTheme.bodySmall),
                    const SizedBox(height: 8),
                    HighlightedEssay(
                        key: ValueKey(_selected),
                        essay: g.essay,
                        errors: g.errors),
                  ],
          ),
          ListView(
            padding: const EdgeInsets.all(16),
            children: [SelectableText(g?.improvedVersion ?? '')],
          ),
        ]),
      ),
    );
  }
}

/// Bài viết gốc, tô màu đoạn lỗi theo [WritingError.start]/[end]; chạm mở bottom sheet.
class HighlightedEssay extends StatefulWidget {
  final String essay;
  final List<WritingError> errors;

  const HighlightedEssay(
      {super.key, required this.essay, required this.errors});

  @override
  State<HighlightedEssay> createState() => _HighlightedEssayState();
}

class _HighlightedEssayState extends State<HighlightedEssay> {
  final _recognizers = <TapGestureRecognizer>[];

  @override
  void dispose() {
    for (final r in _recognizers) {
      r.dispose();
    }
    super.dispose();
  }

  /// Bỏ span chồng lấn / ngoài phạm vi để RichText không vỡ.
  List<WritingError> get _spans {
    final sorted = [...widget.errors]
      ..sort((a, b) => a.start.compareTo(b.start));
    final out = <WritingError>[];
    var cursor = 0;
    for (final e in sorted) {
      if (e.start < cursor || e.end > widget.essay.length || e.end <= e.start) {
        continue;
      }
      out.add(e);
      cursor = e.end;
    }
    return out;
  }

  @override
  Widget build(BuildContext context) {
    for (final r in _recognizers) {
      r.dispose();
    }
    _recognizers.clear();
    final theme = Theme.of(context);
    final children = <InlineSpan>[];
    var cursor = 0;
    for (final e in _spans) {
      children.add(TextSpan(text: widget.essay.substring(cursor, e.start)));
      final r = TapGestureRecognizer()..onTap = () => _show(e);
      _recognizers.add(r);
      children.add(TextSpan(
        text: widget.essay.substring(e.start, e.end),
        recognizer: r,
        style: TextStyle(
          backgroundColor: theme.colorScheme.errorContainer,
          color: theme.colorScheme.onErrorContainer,
          decoration: TextDecoration.underline,
          decorationColor: theme.colorScheme.error,
        ),
      ));
      cursor = e.end;
    }
    children.add(TextSpan(text: widget.essay.substring(cursor)));
    return Text.rich(
        TextSpan(style: theme.textTheme.bodyLarge, children: children));
  }

  void _show(WritingError e) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (context) {
        final theme = Theme.of(context);
        return Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Chip(label: Text(e.type)),
              const SizedBox(height: 8),
              Text(e.quote,
                  style: theme.textTheme.titleMedium?.copyWith(
                      decoration: TextDecoration.lineThrough,
                      color: theme.colorScheme.error)),
              const SizedBox(height: 4),
              Text(e.fix,
                  style: theme.textTheme.titleMedium
                      ?.copyWith(color: Colors.green.shade700)),
              const SizedBox(height: 12),
              Text(e.explanation, style: theme.textTheme.bodyLarge),
            ],
          ),
        );
      },
    );
  }
}
