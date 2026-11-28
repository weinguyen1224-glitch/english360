import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/destinations/daily/daily_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/vocab_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/widgets/flip_card.dart';
import 'package:flutter_template/presentation/destinations/vocab/widgets/state_views.dart';

@RoutePage()
class DailyPage extends StatefulWidget {
  const DailyPage({super.key});

  @override
  State<DailyPage> createState() => _DailyPageState();
}

class _DailyPageState extends State<DailyPage> {
  final _service = DailyService();
  DailyToday? _data;
  String? _error;
  bool _loading = true;

  /// 0 = từ vựng, 1 = câu luyện, 2 = tổng kết.
  int _step = 0;
  int _correct = 0;
  bool _completing = false;
  int? _newStreak;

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
      final d = await _service.fetchToday();
      if (!mounted) return;
      setState(() {
        _data = d;
        _step = d.words.isEmpty ? (d.questions.isEmpty ? 2 : 1) : 0;
        _correct = 0;
        _newStreak = null;
      });
    } on ApiFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _complete() async {
    setState(() => _completing = true);
    try {
      final streak = await _service.complete();
      if (mounted) setState(() => _newStreak = streak);
    } on ApiFailure catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(e.message),
        action: SnackBarAction(label: 'Thử lại', onPressed: _complete),
      ));
    } finally {
      if (mounted) setState(() => _completing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Bài học hôm nay')),
      body: _body(),
    );
  }

  Widget _body() {
    if (_loading && _data == null) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_data == null) {
      return RefreshIndicator(
        onRefresh: _load,
        child: MessageView.error(
            message: _error ?? 'Đã xảy ra lỗi.', onRetry: _load),
      );
    }
    final d = _data!;
    if (d.done || _newStreak != null) {
      return RefreshIndicator(
        onRefresh: _load,
        child: _StreakView(
          streak: _newStreak ?? d.streak,
          justCompleted: _newStreak != null,
          onBack: () => context.router.maybePop(),
        ),
      );
    }
    if (d.words.isEmpty && d.questions.isEmpty) {
      return RefreshIndicator(
        onRefresh: _load,
        child: const MessageView(
          icon: Icons.inbox_outlined,
          message: 'Hôm nay chưa có nội dung. Kéo xuống để tải lại.',
        ),
      );
    }

    return Column(
      children: [
        _StepHeader(step: _step),
        const Divider(height: 1),
        Expanded(
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 250),
            child: switch (_step) {
              0 => _WordsStep(
                  key: const ValueKey('words'),
                  words: d.words,
                  onRefresh: _load,
                  onNext: () =>
                      setState(() => _step = d.questions.isEmpty ? 2 : 1),
                ),
              1 => _QuestionsStep(
                  key: const ValueKey('questions'),
                  questions: d.questions,
                  onFinished: (correct) => setState(() {
                    _correct = correct;
                    _step = 2;
                  }),
                ),
              _ => _SummaryStep(
                  key: const ValueKey('summary'),
                  words: d.words.length,
                  correct: _correct,
                  total: d.questions.length,
                  streak: d.streak,
                  busy: _completing,
                  onComplete: _complete,
                ),
            },
          ),
        ),
      ],
    );
  }
}

class _StepHeader extends StatelessWidget {
  final int step;
  const _StepHeader({required this.step});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    const labels = ['Từ vựng', 'Luyện tập', 'Hoàn thành'];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        children: [
          for (var i = 0; i < labels.length; i++) ...[
            if (i > 0)
              Expanded(
                child: Container(
                  height: 2,
                  color: i <= step
                      ? theme.colorScheme.primary
                      : theme.colorScheme.outlineVariant,
                ),
              ),
            Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircleAvatar(
                  radius: 14,
                  backgroundColor: i <= step
                      ? theme.colorScheme.primary
                      : theme.colorScheme.surfaceContainerHighest,
                  child: i < step
                      ? Icon(Icons.check,
                          size: 16, color: theme.colorScheme.onPrimary)
                      : Text('${i + 1}',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: i <= step
                                ? theme.colorScheme.onPrimary
                                : theme.colorScheme.onSurfaceVariant,
                          )),
                ),
                const SizedBox(height: 4),
                Text(labels[i], style: theme.textTheme.labelSmall),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _WordsStep extends StatefulWidget {
  final List<VocabCard> words;
  final VoidCallback onNext;
  final Future<void> Function() onRefresh;
  const _WordsStep(
      {super.key,
      required this.words,
      required this.onNext,
      required this.onRefresh});

  @override
  State<_WordsStep> createState() => _WordsStepState();
}

class _WordsStepState extends State<_WordsStep> {
  final _pager = PageController(viewportFraction: 0.88);
  int _index = 0;

  @override
  void dispose() {
    _pager.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final last = _index == widget.words.length - 1;
    return RefreshIndicator(
      onRefresh: widget.onRefresh,
      child: LayoutBuilder(
        builder: (context, c) => SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: c.maxHeight),
            child: Column(
              children: [
                const SizedBox(height: 16),
                Text(
                    'Từ ${_index + 1}/${widget.words.length} · vuốt để xem tiếp',
                    style: theme.textTheme.labelLarge),
                const SizedBox(height: 12),
                SizedBox(
                  height: 360,
                  child: PageView.builder(
                    controller: _pager,
                    itemCount: widget.words.length,
                    onPageChanged: (i) => setState(() => _index = i),
                    itemBuilder: (_, i) {
                      final w = widget.words[i];
                      return Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                        child: FlipCard(
                          key: ValueKey(w.id),
                          word: w.word,
                          ipa: w.ipa,
                          pos: w.pos,
                          cefr: w.cefr,
                          meaningVi: w.meaningVi,
                          example: w.example,
                          height: 340,
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    for (var i = 0; i < widget.words.length; i++)
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        width: i == _index ? 18 : 7,
                        height: 7,
                        decoration: BoxDecoration(
                          color: i == _index
                              ? theme.colorScheme.primary
                              : theme.colorScheme.outlineVariant,
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 24),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: SizedBox(
                    width: double.infinity,
                    child: last
                        ? FilledButton.icon(
                            onPressed: widget.onNext,
                            icon: const Icon(Icons.arrow_forward),
                            label: const Text('Sang phần luyện tập'),
                          )
                        : FilledButton.tonalIcon(
                            onPressed: () => _pager.nextPage(
                                duration: const Duration(milliseconds: 300),
                                curve: Curves.easeOut),
                            icon: const Icon(Icons.navigate_next),
                            label: const Text('Từ tiếp theo'),
                          ),
                  ),
                ),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _QuestionsStep extends StatefulWidget {
  final List<DailyQuestion> questions;
  final ValueChanged<int> onFinished;
  const _QuestionsStep(
      {super.key, required this.questions, required this.onFinished});

  @override
  State<_QuestionsStep> createState() => _QuestionsStepState();
}

class _QuestionsStepState extends State<_QuestionsStep> {
  final _fillCtrl = TextEditingController();
  int _index = 0;
  int _correct = 0;
  String? _picked;

  DailyQuestion get _q => widget.questions[_index];
  bool get _answered => _picked != null;

  @override
  void dispose() {
    _fillCtrl.dispose();
    super.dispose();
  }

  void _submit(String value) {
    if (_answered || value.trim().isEmpty) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _picked = value;
      if (_q.isCorrect(value)) _correct++;
    });
  }

  void _next() {
    if (_index == widget.questions.length - 1) {
      widget.onFinished(_correct);
      return;
    }
    setState(() {
      _index++;
      _picked = null;
      _fillCtrl.clear();
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final q = _q;
    final isFill = q.choices.isEmpty;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Text('Câu ${_index + 1}/${widget.questions.length}',
                style: theme.textTheme.labelLarge),
            const Spacer(),
            Chip(
              visualDensity: VisualDensity.compact,
              label: Text(switch (q.type) {
                'tfng' => 'True/False/Not Given',
                'fill' => 'Điền từ',
                'matching' => 'Nối',
                _ => 'Trắc nghiệm',
              }),
            ),
          ],
        ),
        const SizedBox(height: 4),
        LinearProgressIndicator(
          value: (_index + (_answered ? 1 : 0)) / widget.questions.length,
          borderRadius: BorderRadius.circular(4),
        ),
        const SizedBox(height: 20),
        Text(q.prompt, style: theme.textTheme.titleMedium),
        const SizedBox(height: 16),
        if (isFill) ...[
          TextField(
            controller: _fillCtrl,
            enabled: !_answered,
            textInputAction: TextInputAction.done,
            onSubmitted: _submit,
            decoration: const InputDecoration(
              labelText: 'Câu trả lời của bạn',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 12),
          if (!_answered)
            FilledButton(
              onPressed: () => _submit(_fillCtrl.text),
              child: const Text('Kiểm tra'),
            ),
        ] else
          for (final opt in q.choices)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _OptionTile(
                text: opt,
                state: !_answered
                    ? _OptState.idle
                    : q.isCorrect(opt)
                        ? _OptState.correct
                        : opt == _picked
                            ? _OptState.wrong
                            : _OptState.dim,
                onTap: () => _submit(opt),
              ),
            ),
        if (_answered) ...[
          const SizedBox(height: 12),
          _Feedback(
            correct: q.isCorrect(_picked!),
            answer: q.answer.join(' / '),
            explanation: q.explanation,
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: _next,
            icon: const Icon(Icons.arrow_forward),
            label: Text(_index == widget.questions.length - 1
                ? 'Xem kết quả'
                : 'Câu tiếp theo'),
          ),
        ],
        const SizedBox(height: 8),
        Text('Đúng $_correct câu',
            textAlign: TextAlign.center,
            style:
                theme.textTheme.labelMedium?.copyWith(color: colors.outline)),
      ],
    );
  }
}

enum _OptState { idle, correct, wrong, dim }

class _OptionTile extends StatelessWidget {
  final String text;
  final _OptState state;
  final VoidCallback onTap;
  const _OptionTile(
      {required this.text, required this.state, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final (Color border, Color? bg, IconData? icon) = switch (state) {
      _OptState.correct => (
          Colors.green,
          Colors.green.withValues(alpha: 0.12),
          Icons.check_circle
        ),
      _OptState.wrong => (
          Colors.red,
          Colors.red.withValues(alpha: 0.12),
          Icons.cancel
        ),
      _OptState.dim => (colors.outlineVariant, null, null),
      _OptState.idle => (colors.outline, null, null),
    };
    return Material(
      color: bg ?? Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: border, width: 1.4),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: state == _OptState.idle ? onTap : null,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          child: Row(
            children: [
              Expanded(child: Text(text)),
              if (icon != null) Icon(icon, color: border),
            ],
          ),
        ),
      ),
    );
  }
}

class _Feedback extends StatelessWidget {
  final bool correct;
  final String answer;
  final String explanation;
  const _Feedback(
      {required this.correct, required this.answer, required this.explanation});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = correct ? Colors.green : Colors.red;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(correct ? Icons.celebration : Icons.info_outline,
                  color: color.shade700),
              const SizedBox(width: 8),
              Text(correct ? 'Chính xác!' : 'Chưa đúng',
                  style: theme.textTheme.titleSmall?.copyWith(
                      color: color.shade700, fontWeight: FontWeight.bold)),
            ],
          ),
          if (!correct) ...[
            const SizedBox(height: 6),
            Text('Đáp án: $answer', style: theme.textTheme.bodyMedium),
          ],
          if (explanation.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(explanation, style: theme.textTheme.bodyMedium),
          ],
        ],
      ),
    );
  }
}

class _SummaryStep extends StatelessWidget {
  final int words;
  final int correct;
  final int total;
  final int streak;
  final bool busy;
  final VoidCallback onComplete;
  const _SummaryStep({
    super.key,
    required this.words,
    required this.correct,
    required this.total,
    required this.streak,
    required this.busy,
    required this.onComplete,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 24),
        Icon(Icons.flag_circle, size: 80, color: theme.colorScheme.primary),
        const SizedBox(height: 12),
        Text('Sắp xong rồi!',
            textAlign: TextAlign.center,
            style: theme.textTheme.headlineSmall
                ?.copyWith(fontWeight: FontWeight.bold)),
        const SizedBox(height: 20),
        Row(
          children: [
            Expanded(child: _Stat(value: '$words', label: 'Từ mới')),
            const SizedBox(width: 12),
            Expanded(
                child: _Stat(
                    value: total == 0 ? '-' : '$correct/$total',
                    label: 'Câu đúng')),
            const SizedBox(width: 12),
            Expanded(child: _Stat(value: '$streak', label: 'Chuỗi ngày')),
          ],
        ),
        const SizedBox(height: 32),
        FilledButton.icon(
          onPressed: busy ? null : onComplete,
          icon: busy
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.check),
          label: const Text('Hoàn thành'),
        ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  final String value;
  final String label;
  const _Stat({required this.value, required this.label});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      elevation: 0,
      color: theme.colorScheme.surfaceContainerHighest,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 16),
        child: Column(
          children: [
            Text(value,
                style: theme.textTheme.titleLarge
                    ?.copyWith(fontWeight: FontWeight.bold)),
            Text(label, style: theme.textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}

class _StreakView extends StatefulWidget {
  final int streak;
  final bool justCompleted;
  final VoidCallback onBack;
  const _StreakView(
      {required this.streak,
      required this.justCompleted,
      required this.onBack});

  @override
  State<_StreakView> createState() => _StreakViewState();
}

class _StreakViewState extends State<_StreakView>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 48),
        Center(
          child: AnimatedBuilder(
            animation: _c,
            builder: (_, child) {
              final t = Curves.easeInOut.transform(_c.value);
              return Transform.scale(
                scale: 1 + 0.12 * t,
                child: ShaderMask(
                  shaderCallback: (r) => LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                    colors: [
                      Colors.deepOrange,
                      Color.lerp(Colors.orange, Colors.amber, t)!,
                    ],
                  ).createShader(r),
                  child: child,
                ),
              );
            },
            child: const Icon(Icons.local_fire_department,
                size: 120, color: Colors.white),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          '${widget.streak} ngày liên tiếp',
          textAlign: TextAlign.center,
          style: theme.textTheme.headlineMedium
              ?.copyWith(fontWeight: FontWeight.bold, color: Colors.deepOrange),
        ),
        const SizedBox(height: 8),
        Text(
          widget.justCompleted
              ? 'Tuyệt vời! Bạn đã hoàn thành bài học hôm nay.'
              : 'Hôm nay bạn đã hoàn thành rồi. Hẹn gặp lại ngày mai!',
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyLarge,
        ),
        const SizedBox(height: 32),
        Center(
          child: FilledButton.tonalIcon(
            onPressed: widget.onBack,
            icon: const Icon(Icons.arrow_back),
            label: const Text('Quay lại'),
          ),
        ),
      ],
    );
  }
}
