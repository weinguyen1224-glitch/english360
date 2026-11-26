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
    final g = GetIt.I<GradingResultStore>().writing(attemptId);
    if (g == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Kết quả Writing')),
        body: const Center(child: Text('Không tìm thấy kết quả chấm.')),
      );
    }
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Kết quả Writing'),
          bottom: TabBar(tabs: [
            const Tab(text: 'Điểm'),
            Tab(text: 'Lỗi (${g.errors.length})'),
            const Tab(text: 'Bản cải thiện'),
          ]),
        ),
        body: TabBarView(children: [
          ListView(
            padding: const EdgeInsets.all(16),
            children: [BandSummary(overall: g.overall, criteria: g.criteria)],
          ),
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text('Chạm vào đoạn tô màu để xem giải thích.',
                  style: Theme.of(context).textTheme.bodySmall),
              const SizedBox(height: 8),
              HighlightedEssay(essay: g.essay, errors: g.errors),
            ],
          ),
          ListView(
            padding: const EdgeInsets.all(16),
            children: [SelectableText(g.improvedVersion)],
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
