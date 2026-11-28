import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/services/exam/exam_models.dart';
import 'package:flutter_template/presentation/destinations/exam/common_rl/exam_session_view.dart';

@RoutePage()
class ReadingPage extends StatelessWidget {
  final String testId;
  const ReadingPage({
    super.key,
    @PathParam('testId') required this.testId,
  });

  @override
  Widget build(BuildContext context) {
    return ExamSessionView(
      testId: testId,
      title: 'Reading',
      materialLabel: 'Bài đọc',
      materialIcon: Icons.article_outlined,
      materialBuilder: (context, test, _, __) => _Passages(test: test),
    );
  }
}

class _Passages extends StatelessWidget {
  final TestDetail test;
  const _Passages({required this.test});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final sections = test.sections.where((s) => s.passage != null).toList();
    if (sections.isEmpty) {
      return const Center(child: Text('Đề này không có bài đọc.'));
    }
    return Scrollbar(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          for (final s in sections) ...[
            if (s.title != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(s.title!,
                    style: theme.textTheme.titleLarge
                        ?.copyWith(fontWeight: FontWeight.w700)),
              ),
            Card(
              elevation: 0,
              color: theme.colorScheme.surfaceContainerLow,
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16)),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: SelectableText(
                  s.passage!,
                  style: theme.textTheme.bodyLarge?.copyWith(height: 1.6),
                ),
              ),
            ),
            const SizedBox(height: 20),
          ],
        ],
      ),
    );
  }
}
