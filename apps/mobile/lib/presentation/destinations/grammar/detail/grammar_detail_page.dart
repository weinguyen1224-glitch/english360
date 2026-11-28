import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/grammar/grammar_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/vocab_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/widgets/state_views.dart';

@RoutePage()
class GrammarDetailPage extends StatefulWidget {
  final String slug;
  const GrammarDetailPage({
    super.key,
    @PathParam('slug') required this.slug,
  });

  @override
  State<GrammarDetailPage> createState() => _GrammarDetailPageState();
}

class _GrammarDetailPageState extends State<GrammarDetailPage> {
  final _service = GrammarService();
  GrammarDetail? _data;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = _data == null;
      _error = null;
    });
    try {
      final d = await _service.detail(widget.slug);
      if (mounted) setState(() => _data = d);
    } on ApiFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  // ChatRoute là tab trong MainShell, phải đi qua shell.
  void _askAi([String? message]) => context.router.root.navigate(
        MainShellRoute(children: [
          ChatRoute(grammarSlug: widget.slug, q: message),
        ]),
      );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_data?.title ?? 'Cấu trúc')),
      body: RefreshIndicator(onRefresh: _load, child: _body()),
    );
  }

  Widget _body() {
    if (_loading && _data == null) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_data == null) {
      return MessageView.error(
          message: _error ?? 'Đã xảy ra lỗi.', onRetry: _load);
    }
    final d = _data!;
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: Chip(
            avatar: const Icon(Icons.folder_outlined, size: 16),
            label: Text(d.group),
          ),
        ),
        const SizedBox(height: 8),
        if (d.formula.isNotEmpty)
          Card(
            elevation: 0,
            color: colors.primaryContainer,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Công thức',
                      style: theme.textTheme.labelLarge
                          ?.copyWith(color: colors.onPrimaryContainer)),
                  const SizedBox(height: 8),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: colors.surface,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: SelectableText(
                      d.formula,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.w600,
                        color: colors.primary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        if (d.usage.isNotEmpty)
          _Section(
            icon: Icons.lightbulb_outline,
            title: 'Cách dùng',
            child: Text(d.usage, style: theme.textTheme.bodyLarge),
          ),
        if (d.examples.isNotEmpty)
          _Section(
            icon: Icons.format_quote,
            title: 'Ví dụ',
            child: Column(
              children: [
                for (final e in d.examples)
                  Container(
                    width: double.infinity,
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      border: Border(
                          left: BorderSide(color: colors.primary, width: 3)),
                      color:
                          colors.surfaceContainerHighest.withValues(alpha: 0.5),
                    ),
                    child: Text(e,
                        style: theme.textTheme.bodyLarge
                            ?.copyWith(fontStyle: FontStyle.italic)),
                  ),
              ],
            ),
          ),
        if (d.commonMistakes.isNotEmpty)
          _Section(
            icon: Icons.report_gmailerrorred,
            title: 'Lỗi hay gặp',
            child: Column(
              children: [
                for (final m in d.commonMistakes) _MistakeTile(raw: m),
              ],
            ),
          ),
        const SizedBox(height: 24),
        Card(
          elevation: 0,
          color: colors.tertiaryContainer,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                FilledButton.icon(
                  onPressed: () => _askAi(),
                  icon: const Icon(Icons.auto_awesome),
                  label: const Text('Hỏi AI về cấu trúc này'),
                ),
                if (d.suggestedQuestions.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text('Câu hỏi gợi ý',
                      style: theme.textTheme.labelLarge
                          ?.copyWith(color: colors.onTertiaryContainer)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    children: [
                      for (final q in d.suggestedQuestions)
                        ActionChip(
                          avatar:
                              const Icon(Icons.chat_bubble_outline, size: 16),
                          label: Text(q),
                          onPressed: () => _askAi(q),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _Section extends StatelessWidget {
  final IconData icon;
  final String title;
  final Widget child;
  const _Section(
      {required this.icon, required this.title, required this.child});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(top: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 20, color: theme.colorScheme.primary),
              const SizedBox(width: 8),
              Text(title,
                  style: theme.textTheme.titleMedium
                      ?.copyWith(fontWeight: FontWeight.w700)),
            ],
          ),
          const SizedBox(height: 8),
          child,
        ],
      ),
    );
  }
}

/// Định dạng backend: "Giải thích: *câu sai* → câu đúng." (phần nào thiếu thì bỏ qua).
class _MistakeTile extends StatelessWidget {
  final String raw;
  const _MistakeTile({required this.raw});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final arrow = raw.indexOf('→');
    if (arrow < 0) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: _row(theme, Icons.warning_amber, Colors.orange, Text(raw)),
      );
    }
    var left = raw.substring(0, arrow).trim();
    final right = raw.substring(arrow + 1).trim();
    var note = '';
    final star = RegExp(r'\*(.+?)\*').firstMatch(left);
    if (star != null) {
      note = left.substring(0, star.start).trim();
      if (note.endsWith(':')) note = note.substring(0, note.length - 1);
      left = star.group(1)!.trim();
    }
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 10),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: theme.colorScheme.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (note.isNotEmpty) ...[
              Text(note, style: theme.textTheme.bodyMedium),
              const SizedBox(height: 8),
            ],
            _row(
              theme,
              Icons.close_rounded,
              Colors.red,
              Text(
                left,
                style: theme.textTheme.bodyLarge?.copyWith(
                  decoration: TextDecoration.lineThrough,
                  decorationColor: Colors.red,
                  color: Colors.red.shade700,
                ),
              ),
            ),
            const SizedBox(height: 6),
            _row(
              theme,
              Icons.check_rounded,
              Colors.green,
              Text(right,
                  style: theme.textTheme.bodyLarge?.copyWith(
                      color: Colors.green.shade800,
                      fontWeight: FontWeight.w600)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _row(ThemeData theme, IconData icon, Color color, Widget text) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(width: 8),
          Expanded(child: text),
        ],
      );
}
